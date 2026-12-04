// The entities of the Overworld's spawn area during an away run (batch 31, public/research/dimensions.md "Batch 31").
//
// Natively (WorldServer.updateEntities, mt.h: `P++ >= 1200` with an empty player list, `P` reset by mt.i while a player is present) entities
// and tile entities update for exactly 1200 ticks after the last player leaves. This runs the live item, experience orb, primed TNT,
// minecart and boat systems on the headless away world for those ticks. The saved records of entities that sit in a column the run did not
// load stay as they were (they are not in a loaded chunk). Nothing here is a new rule: ItemEntities, ExperienceOrbs, tickTnt, Minecarts,
// Boats and applyExplosion are the same modules the live game ticks.
//
// Batch 32 adds the mobs (EntityWorld with no player), arrows, thrown projectiles, rockets, potions, fireballs and hanging entities. With no
// player World.getClosestPlayerToEntity is null, so EntityLiving.despawnEntity does nothing (bytecode-read, sw.w: the whole distance block sits
// behind `player != null`): mobs run their AI and physics, take fall, fire, lava, drowning and explosion damage, and stay for as long as they
// live; their entityAge keeps counting, so EntityAIWander (which needs age < 100) stops after the first 100 ticks. Natural spawning, spawners
// and sieges need players and do not run.
import { ItemEntities } from "./item-entities.js";
import { ExperienceOrbs } from "./experience.js";
import { primeTnt, TNT_Y_OFFSET } from "./explosion.js";
import { entityBaseSave, entityBaseRestore } from "./entity-base-nbt.js"; // b87 summon87
import { entityWalkers, watchJoin, vehicleTargets, thrownAtVehicleOrHanging } from "./entity-simulation.js";
import { applyExplosion } from "./explosion-simulation.js";
import { Minecarts } from "./minecarts.js";
import { Boats } from "./boats.js";
import { EntityPortals, entityDeparture, mobLinks } from "./entity-portal.js";
import { JavaRandom } from "./java-random.js";
import { EntityWorld, ENTITY_TYPES } from "./entities.js";
import { Survival } from "./survival.js";
import { WitchPotions } from "./witch-potions.js";
import { Arrows, arrowTargets } from "./bow.js";
import { Projectiles, mobTargets, thrownHit, saveTntPlacer, loadTntPlacer } from "./projectiles.js";
import { FireworkRockets } from "./fireworks-live.js";
import { Hanging, hangingArrowTargets } from "./hanging.js";
import { drainMobEvents, explodeEvent, spawnLoot } from "./living-simulation.js";
import { isWet, canSeeSky, canLightningStrikeAt } from "./weather.js";
import { skylightSubtracted, celestialAngle } from "./lighting.js";
import { copyStack } from "./inventory.js";
import { EntityIds } from "./entity-ids.js";
import { finishMinecartSimulation, finishBoatSimulation } from "./structure-simulation.js";
import { linkVehicleRiders } from "./vehicle-riders.js";
import { AwayTrace } from "./away-trace.js";
import { orderGroups, stampSavedOrder, restoreSavedOrder, restoreExtraOrder, topSavedOrder } from "./saved-order.js";

// Cart kinds a headless run can tick (cart-variants.js TYPE): empty (0), chest (1), furnace (2), TNT (3), spawner (4) and hopper (5) carts.
// A spawner cart only moves: MobSpawnerBaseLogic needs a player within 16 blocks, so nothing spawns with nobody there. The hopper cart
// transfers through the run's Hoppers host. The command cart (6) needs the command interpreter and stays frozen as saved.
const CART_TYPES = new Set([0, 1, 2, 3, 4, 5]); // 6 (command cart) joins when the run has a command host (away-commands.js)
// Mobs the run leaves as saved: the dimension bosses (and any unit with a member that is outside the loaded rule or whose lead holder is missing; see simMob).
const FROZEN_MOBS = new Set(["ender_dragon", "ender_crystal", "wither"]);
const PLAYER_FAR = 1e9; // the stand-in position of the absent player (never read as a target: `absent` and not alive)
const num = (v) => Number.isFinite(v);

export function awayEntities(plan, { world, ticking, entityTicks = ticking, rt, fire, weather, tiles, readStack, maxStack, transfer = null, sound = () => {}, light = null, runCommand = null, cycling = () => true, shadowBody = null, shadowStrike = null }) {
  const e = plan.entities;
  if (!e) return null;
  // Entities update only where every chunk within 32 blocks is loaded (entityTicks, away-world.js); tile entities and block writes use `ticking`.
  const at = (r) => num(r?.x) && num(r?.z) && entityTicks(r.x, r.z);
  const split = (list) => { const inside = [], rest = []; for (const r of Array.isArray(list) ? list : []) (at(r) ? inside : rest).push(r); return { inside, rest }; };
  const seed = Number(BigInt.asUintN(32, BigInt(plan.editSequence | 0) * 40503n + BigInt(plan.ticks | 0)));
  const rng = new JavaRandom(BigInt(seed) * 2654435761n + 11n);
  const random = () => rng.nextDouble();

  const drops = split(e.drops), orbs = split(e.xpOrbs), tnt = split(e.tnt);
  const mobList = Array.isArray(e.mobs) ? e.mobs : [];
  const cartList = Array.isArray(e.minecarts?.carts) ? e.minecarts.carts : [], boatList = Array.isArray(e.boats) ? e.boats : [];
  // Batch 43: riders, mounts and leashed mobs tick as natively. World.updateEntities ticks a mount through updateEntityWithOptionalForce and the mount then updates its rider
  // (the rider's own list entry is skipped while it is mounted, bytecode-read), so a mounted pair is one unit: it runs when every member is in the 32-block rule and is
  // left as saved otherwise. Units are the connected sets of the saved `riding` links (mob -> mob, mob -> "cart-N" or "boat-N"). The player who rode a mob or cart when he left
  // is gone (his seat is empty natively), so `playerRides` and a cart's `rider: true` do not hold a unit back.
  const unit = new Map(), root = (k) => { while (unit.get(k) !== k) { unit.set(k, unit.get(unit.get(k))); k = unit.get(k); } return k; };
  const touch = (k) => { if (!unit.has(k)) unit.set(k, k); return k; };
  const join = (a, b) => unit.set(root(touch(a)), root(touch(b)));
  for (const m of mobList) if (m && typeof m.id === "string") { touch(m.id); if (typeof m.riding === "string") join(m.id, m.riding); }
  const leashHolderOf = (m) => (m.leash?.holder === "mob" && typeof m.leash.holderUuid === "string" ? mobList.find((o) => o?.uuid === m.leash.holderUuid) : null);
  for (const m of mobList) { const h = m && leashHolderOf(m); if (h && typeof m.id === "string" && typeof h.id === "string") join(m.id, h.id); }
  const cartOk = (c) => at(c) && (CART_TYPES.has(c.type) || (c.type === 6 && runCommand)), boatOk = (b) => at(b);
  // A lead to a knot runs when the knot's column ticks (horse-gear-live.js recreates the knot from the record and the fence check keeps it); a lead to the absent player
  // stays on (td.bL steps only when the holder is in the mob's own world, bytecode-read; away-entities sets `mobs.ai.player.absent`); a lost lead stays as saved.
  const leashOk = (m) => !m.leash || (!m.leash.lost && (m.leash.holder === "player" || (m.leash.holder === "mob" ? !!leashHolderOf(m) : [m.leash.knot?.x, m.leash.knot?.y, m.leash.knot?.z].every(Number.isInteger) && entityTicks(m.leash.knot.x, m.leash.knot.z))));
  const mobOk = (m) => m && at(m) && ENTITY_TYPES[m.type] && !FROZEN_MOBS.has(m.type) && leashOk(m);
  const bad = new Set(); // roots of units with a member that cannot run
  for (const m of mobList) if (m && typeof m.id === "string" && !mobOk(m)) bad.add(root(m.id));
  for (const m of mobList) if (m && typeof m.riding === "string" && /^(cart|boat)-/.test(m.riding)) {
    const v = (m.riding.startsWith("cart") ? cartList.find((c) => `cart-${c.id}` === m.riding) : boatList.find((b) => `boat-${b.id}` === m.riding));
    if (!v || !(m.riding.startsWith("cart") ? cartOk(v) : boatOk(v))) bad.add(root(m.id));
  }
  for (const m of mobList) if (m && typeof m.riding === "string" && !/^(cart|boat)-/.test(m.riding) && !mobList.some((o) => o?.id === m.riding)) bad.add(root(m.id)); // a mount the list does not hold
  const simMob = (m) => !!m && (typeof m.id !== "string" || !bad.has(root(m.id))) && mobOk(m);
  const mobSplit = { inside: mobList.filter(simMob), rest: mobList.filter((m) => !simMob(m)) };
  const simVehicle = (key, ok) => ok && !(unit.has(key) && bad.has(root(key)));
  const arrowSplit = split(e.arrows);
  const ballSplit = (() => { const inside = [], rest = []; for (const r of Array.isArray(e.projectiles) ? e.projectiles : []) (at(r) ? inside : rest).push(r); return { inside, rest }; })();
  const potionSplit = split(e.potions);
  const rocketList = Array.isArray(e.rockets?.rockets) ? e.rockets.rockets : [], rocketSplit = { inside: rocketList.filter(at), rest: rocketList.filter((r) => !at(r)) };
  const fireList = Array.isArray(e.fireballs) ? e.fireballs : [], fireIn = (r) => (r?.dimension ?? 0) === 0 && at(r);
  const hangList = Array.isArray(e.hanging) ? e.hanging : [], hangAt = (r) => (num(r?.x) && num(r?.z) ? entityTicks(r.x, r.z) : num(r?.tx) && num(r?.tz) && entityTicks(r.tx, r.tz)); // the rule reads posX/posZ, which sit up to 0.5625 off the tile (EntityHanging.func_82330_g)
  const hangSplit = { inside: hangList.filter(hangAt), rest: hangList.filter((r) => !hangAt(r)) };
  const simCart = (c) => simVehicle(`cart-${c.id}`, cartOk(c));
  const simBoat = (b) => simVehicle(`boat-${b.id}`, boatOk(b));
  const carts = { inside: cartList.filter(simCart), rest: cartList.filter((c) => !simCart(c)) };
  const boatsSplit = { inside: boatList.filter(simBoat), rest: boatList.filter((b) => !simBoat(b)) };

  // One Entity.nextEntityID for every list of the run, starting above the live counter (plan.idBase: the next free id of the page, set by finishAway) and above every id in the saved lists.
  const ids = new EntityIds(Math.max(plan.idBase ?? 1, 1 + Math.max(0, ...[mobList, cartList, boatList, hangList].flatMap((l) => (Array.isArray(l) ? l : []).map((r) => (typeof r?.id === "string" ? Number(r.id.replace("mob-", "")) : r?.id | 0)).filter(num)))));
  const items = new ItemEntities(random);
  items.load(drops.inside, readStack, 0);
  const xp = new ExperienceOrbs(orbs.inside, random, ids);
  // Each item and orb has its own Entity.rand (live: freshEntityRandom). The run must replay, so the streams are seeded from a separate
  // generator, one per entity in the order each first draws; the shared `random` above is left untouched by items and orbs.
  const seeder = new JavaRandom(BigInt(seed) * 2654435761n + 13n);
  const ownRandom = () => { const r = new JavaRandom(Math.floor(seeder.nextDouble() * 2 ** 48)); return () => r.nextFloat(); };
  items.entityRandom = ownRandom; xp.entityRandom = ownRandom;
  const primed = tnt.inside.filter((t) => [t.x, t.y, t.z, t.vx, t.vy, t.vz, t.fuse].every(num))
    .map((t) => Object.assign(primeTnt(t.x, t.y + TNT_Y_OFFSET, t.z, { fuse: t.fuse, random }), loadTntPlacer(t), { vx: t.vx, vy: t.vy, vz: t.vz, fire: Number.isInteger(t.fire) ? t.fire : 0 }, entityBaseRestore(t))); // b105 spcopy105: the stash keeps the placer
  const minecarts = Minecarts.fromJSON({ version: 1, carts: carts.inside }, { ids });
  const boats = Boats.fromJSON(boatsSplit.inside, { ids });
  minecarts.blockHook = (x, y, z) => { rt.redstone.collide(x, y, z); rt.flush(); };
  const arrows = new Arrows(random), projectiles = new Projectiles(random), rockets = new FireworkRockets(new JavaRandom(BigInt(seed) * 40503n + 3n)), hanging = Hanging.fromJSON(hangSplit.inside, { ids });
  arrows.load(arrowSplit.inside); projectiles.load(ballSplit.inside);
  rockets.load({ rockets: rocketSplit.inside });
  arrows.wet = (a) => isWet(weather, world, { x: a.x, y: a.y, z: a.z, inWater: a.water }, 0.5);
  // b83 rain83: the rain half of Entity.isWet for the rest of moveEntity's users (entity-wet.js), as main.js: items, orbs, carts, primed TNT and rockets. The fizz has no sound here.
  const rain = (x, y, z) => canLightningStrikeAt(weather, world, x, y, z);
  items.rain = rain;
  xp.wet = (o) => isWet(weather, world, { x: o.x, y: o.posY, z: o.z, inWater: false }, 0.5);
  // The mobs: EntityWorld on the away world with no player. `absent` keeps despawnEntity out (ai.js); the survival has health 0, so the stand-in
  // player is not alive and is never a target, a push partner or a victim. `isActive` is the run's loaded area (the saved world is Superflat-shaped).
  const player = { x: PLAYER_FAR, y: PLAYER_FAR, z: PLAYER_FAR };
  const mobSv = new Survival({}, "survival");
  mobSv.health = 0;
  const mobs = new EntityWorld(world, mobSplit.inside, random, ids);
  mobs.ai.player.absent = true;
  // b107 spcopy107: a mob hurt by the player's stashed TNT keeps him as the revenge target at his coordinates in the dimension he is in (the trace's, raw): see MobAI.revengePlayer.
  mobs.ai.placerAt = () => { const b = shadowBody?.(); return b?.position ? { x: b.position.x, y: b.position.y, z: b.position.z, alive: !(b.survival?.health <= 0), creative: !!b.survival?.creative, strike: shadowStrike ? (fn) => shadowStrike(fn, mobs.difficulty) : null } : null; };
  mobs.explodeInline = (ev) => explodeEvent(ev, (x, y, z, size, opts) => self.explode(x, y, z, size, opts)); // a creeper explodes inside its own update (entities.js)
  linkVehicleRiders(mobs.entities, boats.carts, minecarts.carts, (m) => mobs.size(m)[1]); // mobs saved riding a boat or cart (main.js does the same on load)
  if (Number.isInteger(plan.difficulty)) mobs.difficulty = plan.difficulty;
  // b92 tiles92: `plan.time` is the clock at the END of the trip (away-commands.js `now`), so the run starts ticks earlier; `clock` is the world time as WorldServer.tick finds it
  // BEFORE its increment (it only counts while doDaylightCycle is on). Native reads skylightSubtracted = calculateSkylightSubtracted(1.0F) from that time, so the darkness is
  // the angle at (clock + 1) / 24000 (lighting.celestialAngle partial 1), whether or not the clock then moves; the entities see the time AFTER the increment. A /time command
  // block fires in tickUpdates, after the darkness was computed, so `shifted` keeps its change out of this tick's read. Before this the run started at the end time and read
  // the darkness one tick early.
  // b93 tiles93: `beginTick` (away-world.js, before tickUpdates) fixes the tick's increment (the rule as WorldServer.tick reads it) and its darkness (`snap`); a /time shift
  // or /gamerule by a command block, or a /time from the tile pass, then reaches the NEXT tick's begin, wherever in this tick it was made. Without a begin (the unit tests that
  // tick the gate alone) the darkness is read from the live clock.
  let snap = null, step = cycling() ? 1 : 0, driven = false;
  let clock = (Number.isFinite(plan.time) ? plan.time : 0) - (cycling() ? plan.ticks | 0 : 0);
  const subtracted = () => snap ?? skylightSubtracted(celestialAngle(clock, 1), weather.rainStrength(1), weather.weightedThunder(1));
  mobs.isActive = (m) => entityTicks(m.x, m.z); // World.updateEntityWithOptionalForce, re-read every tick: a mob that walks to the edge stops
  mobs.worldRandom = weather.random;
  mobs.wet = (m, height) => isWet(weather, world, m, height);
  mobs.isDaytime = () => subtracted() < 4;
  mobs.canSeeSky = (x, y, z) => canSeeSky(world, x, y, z);
  mobs.isRaining = () => weather.isRaining();
  mobs.isThundering = () => weather.isThundering();
  // Spawning is off.
  // Block light (away-light.js) joins it: World.getBlockLightValue is the larger of the two (LightVolume.level).
  // Batch 35: the sky half is the run's sky volume (light under cover, away-light.js skyAt) less the darkening; a column the run did not hold falls back to open sky.
  const skyHalf = (x, y, z) => { const raw = light?.skyAt(x, y, z); return Math.max(0, (raw ?? (canSeeSky(world, x, y, z) ? 15 : 0)) - subtracted()); };
  mobs.lightAt = (x, y, z) => Math.max(skyHalf(x, y, z), light ? light.blockAt(x, y, z) : 0);
  if (light) mobs.dimensionBlockLight = (x, y, z) => light.blockAt(x, y, z);
  mobs.shoot = (m, target, scale) => arrows.skeletonShoot(m, target, scale, mobs.difficulty);
  mobs.ignite = (x, y, z) => fire.ignite(x, y, z);
  mobs.potions = new WitchPotions(mobs, random);
  mobs.potions.load(potionSplit.inside);
  // Batch 45: World.updateEntities walks ONE loadedEntityList. The run now ticks items, orbs, TNT, thrown entities, arrows, falling blocks, witch potions, snow golem balls,
  // wither skulls and leash knots in the mobs' own walk (EntityWorld.tickMobs, the entityWalkers of entity-simulation.js the live game uses), in join order, instead of one
  // system after another. Batch 46 adds carts, boats, hanging entities and rockets (a mob rider follows its mount in the list). Each walked
  // entity keeps the 32-block rule (`entityTicks`), read at its place in the list. Spawns during the pass join the end of the list through `joined` stamps, as in main.js.
  // Batch 46: carts, boats, hanging entities and rockets join it. The player is absent: `alive: false` keeps him out of the vehicles' blockers and pushes, and `position` is the far
  // stand-in (an orb or potion sees nobody near).
  const walkState = { world, items, primed, projectiles, arrows, rockets, mobs, xpOrbs: xp, survival: mobSv, position: player, minecarts, boats, hanging, velocity: { x: 0, y: 0, z: 0 }, rider: null, alive: false, width: 0.6, height: 1.8,
    get falling() { return self.falling; } };
  const cartHost = { runCommand, explode: (cart, x, y, z, power) => { self.explode(x, y, z, power, {}); }, particle() {}, sound() {}, changed() {}, transfer, rain };
  const dropVehicle = (d) => { if (d.stack) self.spill(d.stack, d.x, d.posY, d.z, d.delay ?? 10); };
  // b105 spcopy105: a stashed TNT lit by the player blasts as its placer: the old body when he died (frozen), else the traced player (away-commands.js shadow: position and held item at this tick).
  const tntPlacer = (ctx) => { if (ctx.attacker !== "player") return {}; const body = ctx.placerBody ?? shadowBody?.(); return body ? { attacker: "player", placerBody: body } : {}; };
  const walkHooks = {
    maxStack, explodeTnt: (x, y, z, power, ctx) => self.explode(x, y, z, power, { exploder: ctx.exploder, ...tntPlacer(ctx) }), tntRain: rain, rocketHooks: () => ({ rain }),
    arrowOptions: () => ({ targets: [...arrowTargets(mobTargets(mobs.entities, null), true), ...hangingArrowTargets(hanging)], hanging, mobs, survival: mobSv, player: null,
      igniteTnt: (x, y, z, placer) => { primed.push(primeTnt(x + 0.5, y + 0.5, z + 0.5, { placer, random })); world.set(x, y, z, 0); rt.fluidChanges([[x, y, z, 46, 0]]); } }),
    // Batch 47: the ball's ray takes the carts, boats and hanging entities too (vehicleTargets / thrownAtVehicleOrHanging, as in main.js); no player threw it, so the hit has no owner.
    projectileTargets: () => [...mobTargets(mobs.entities, null), ...vehicleTargets(walkState)],
    projectileHit: (ref, b) => ref !== "player" && (thrownAtVehicleOrHanging(walkState, ref, walkHooks, null) || thrownHit(mobs, ref, b)), projectilePearlImpact: (hit) => pearlLands(hit),
    mobExplosion: (ev) => explodeEvent(ev, (...a) => self.explode(...a)),
    projectileEvent: (h) => { if (!h.sound) for (let i = 0; i < h.chicks; i++) mobs.hatch(h.x, h.y, h.z, h.yaw); }, // EntityEgg.onImpact: the chick joins the list in the egg's own update
    carts: { drop: dropVehicle, cartHost }, boats: { drop: dropVehicle, rain }, // b84 rain84: the boat's moveEntity isWet; the fizz has no sound here hangingActive: (h) => entityTicks(h.x, h.z),
    hangingDrop: (d) => items.spawn(copyStack(d.stack), d.x, d.posY, d.z, { delay: d.delay }),
  };
  const walks = entityWalkers(() => ({ state: walkState, hooks: walkHooks }));
  // A firework rocket (EntityFireworkRocket) is a loaded entity too: the "rocket" walker of entityWalkers (the live game's, since batch 47) puts it at its join place.
  for (const [kind, w] of walks) {
    if (kind === "knot") continue; // a knot's own column check is in knotTickOne (horse-gear-live.js)
    const tick = w.tick;
    w.tick = (en) => { if (num(en?.x) && num(en?.z) && !entityTicks(en.x, en.z)) { stats.held++; return; } tick(en); };
  }
  mobs.walks = walks;
  mobs.spawnLoot = (evs) => spawnLoot({ xpOrbs: xp, items }, evs); // batch 48: a death's drops and orbs join the list in the dying entity's own turn (entities.js flushLoot)
  minecarts.joined = (en) => mobs.joined(en, "cart"); boats.joined = (en) => mobs.joined(en, "boat"); hanging.joined = (en) => mobs.joined(en, "hanging"); rockets.joined = (en) => mobs.joined(en, "rocket");
  items.joined = (en) => mobs.joined(en, "item"); xp.joined = (en) => mobs.joined(en, "orb"); projectiles.joined = (en) => mobs.joined(en, "thrown"); arrows.joined = (en) => mobs.joined(en, "arrow");
  watchJoin(primed, (en) => mobs.joined(en, "tnt"));
  if (fireList.some(fireIn)) { const mine = fireList.filter(fireIn); mobs.fireballs.load(mine, 0); mobs.skulls.load(mine, 0); }
  if (e.villages) mobs.villages.loadJSON(e.villages);
  // b52so: the saved list order (src/saved-order.js): the run's entities take the places their records were stamped with, so the walk starts in the order a native chunk load gives.
  const savedLists = (inside) => ({ mobs: inside.mobs, drops: inside.drops, xpOrbs: inside.xpOrbs, tnt: inside.tnt, arrows: inside.arrows, projectiles: inside.projectiles, minecarts: { carts: inside.carts }, boats: inside.boats,
    hanging: inside.hanging, rockets: { rockets: inside.rockets }, potions: inside.potions, fireballs: inside.fireballs });
  const savedSys = { mobs, items, xpOrbs: xp, primed, arrows, projectiles, minecarts, boats, hanging, rockets, get falling() { return self.falling; } }; // b58so: the falling blocks of the run (away-world.js attaches them) are in the walk too
  // EntityEnderPearl.onImpact (zm.a, bytecode-read): an entity hit takes thrown damage 0 from the thrower, 32 portal particles, and the teleport needs a
  // thrower that is an EntityPlayerMP in the pearl's own world (mw.o == this.o). The thrower is null (an unloaded save looks it up in a world with no
  // player) or the player in the Nether/End, so nothing teleports: the pearl just dies. The hit mob gets the same 0-damage hurt a snowball does.
  const pearlLands = ({ pearl, hit }) => { if (hit && hit !== "player") thrownHit(mobs, hit, pearl); pearl.dead = true; };
  // Batch 37: the 32-block rule is read every tick, as World.updateEntities does for every loaded entity (it calls updateEntityWithOptionalForce(e, true) each tick, bytecode-read),
  // not only for the position an entity had at departure. An entity that has moved to where a chunk within 32 blocks is not loaded keeps its place in its list and does not tick
  // (park takes it out of the list for the length of the system's tick and puts it back after the others). `obj[key]` is the list; it may be replaced by the system's tick.
  const park = (obj, key, fn) => {
    const list = obj[key];
    if (!list?.length) return fn();
    const frozen = list.filter((en) => !entityTicks(en.x, en.z));
    if (!frozen.length) return fn();
    const gone = new Set(frozen);
    obj[key] = list.filter((en) => !gone.has(en));
    stats.held += frozen.length;
    try { return fn(); } finally { obj[key] = [...obj[key], ...frozen]; }
  };
  const stats = { held: 0 };
  // b61 (away-trace.js): the tracker-visible state of every moving entity after each entity tick, so the return can replay the tracker's ticks
  const trace = new AwayTrace(() => [...mobs.entities, ...items.items, ...xp.orbs, ...primed, ...arrows.list, ...projectiles.balls, ...(self.falling?.entities ?? []), ...minecarts.carts, ...boats.carts, ...rockets.rockets, ...mobs.potions.balls, ...(mobs._fireballs?.list ?? []), ...(mobs._skulls?.list ?? []), ...hanging.entities, ...(mobs.knotList ?? [])]); // b62: hanging entities and knots are sampled too (a broken one leaves its tracker entry)
  mobs.traceBorn = trace.born; // b65: EntityWorld.joined / noteGoneMobs report spawns and removed mobs to the trace (transients)
  const primedList = { get list() { return primed; }, set list(v) { primed.splice(0, primed.length, ...v); } };
  const late = []; // spills after the gate: an item entity that would never tick, kept as a saved record
  let open = true;

  // Explosion.doExplosionA/B over the run's own entity systems (mobs, arrows, projectiles and hanging entities included).
  const survival = { health: 0, furnaces: tiles.furnaces, chests: tiles.chests, dispensers: tiles.dispensers, brewing: tiles.brewing, hoppers: tiles.hoppers };
  // drainMobEvents with the run's hooks: sounds, particles and block redraws are not drawn; deaths drop and give experience, mob explosions explode.
  const drainMob = () => {
    drainMobEvents({ mobs, xpOrbs: xp, items }, { explode: (x, y, z, size, opts) => self.explode(x, y, z, size, opts) });
    mobs.drainClientSounds();
    xp.sounds.splice(0); items.sounds?.splice(0);
  };
  const self = {
    items, xp, primed, minecarts, boats, mobs, arrows, projectiles, rockets, hanging, falling: null,
    explode(x, y, z, size, { exploder = null, attacker = null, smoking = true, flaming = false, blue = false, placerBody = null } = {}) {
      // b83 blastorder83: the run's minecarts and boats are in the blast's list too (hurt, pushed, a broken one drops at once through the walk's own drop); the run holds no eyes of
      // ender or fishing hooks (eyes stay in the dimension's saved record, a hook belongs to its absent angler), so there are none to push.
      const out = applyExplosion({ world, weather, mobs, items, xpOrbs: xp, arrows, projectiles, rockets /* b82 spblast82 */, hanging, falling: self.falling, primed, minecarts, boats, survival,
        position: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, farming: { observe() {} } },
      { x, y, z, size, exploder, attacker, smoking, flaming, blue, placerBody }, { ignite: (fx, fy, fz) => fire.ignite(fx, fy, fz), sound, vehicleDrop: dropVehicle });
      rt.fluidChanges(out.changes.filter((c) => c[4] === 0 && c[3] !== 0));
      return out;
    },
    // A drop or spill: a live item entity while the gate is open, a saved record once it is closed.
    spill(stack, x, y, z, delay = 10) {
      if (open) items.spawn(stack, x, y, z, { delay });
      else late.push({ stack: { ...stack }, x, y, z, age: 0, delay });
    },
    prime(x, y, z) { primed.push(primeTnt(x, y, z, { placer: null, random })); },
    // One game tick of the entity gate, in the order of the live player tick (living simulation, then the entity simulation, rockets and
    // hanging entities, then carts and boats) is now the one walk (batch 45, 46): every kind at its join place, then the post-walk drains and portal travel.
    tick() {
      if (!driven) step = cycling() ? 1 : 0;
      mobSv.time = clock + step;
      // The one list walk: mobs, orbs, items, TNT, thrown entities, arrows, potions, balls and skulls in the order they joined (EntityWorld.tickMobs with `walks`).
      if (mobs.entities.length || mobs.potions.balls.length || mobs._fireballs?.list.length || mobs._skulls?.list.length || items.items.length || xp.orbs.length || primed.length || projectiles.balls.length || arrows.list.length || self.falling?.entities.length || minecarts.carts.length || boats.carts.length || hanging.entities.length || rockets.rockets.length) {
        mobs.lootItems = items;
        mobs.tick(player, mobSv, 0);
      }
      // After the walk (finishEntitySimulation without the player's part): mob events, thrown entities' events and their hatchlings, arrows' drains.
      drainMob();
      projectiles.tickEffects?.(world);
      for (const h of projectiles.drain()) if (!h.sound) for (let i = 0; i < h.chicks; i++) mobs.hatch(h.x, h.y, h.z, h.yaw);
      arrows.drain();
      drainMob();
      // Carts, boats, hanging entities and rockets ticked in the walk at their join place; what follows is the part of finishEntitySimulation they have (the passenger links, leftover drops).
      if (minecarts.carts.length) { finishMinecartSimulation(walkState, walkHooks.carts); portalTravel("cart", minecarts, minecarts.carts); }
      if (boats.carts.length) { finishBoatSimulation(walkState, walkHooks.boats); portalTravel("boat", boats, boats.carts); }
      for (const d of hanging.drain()) walkHooks.hangingDrop(d);
      drainMob();
      portalTravel("mob", mobs, mobs.entities);
      portalTravel("item", items, items.items);
      portalTravel("orb", xp, xp.orbs);
      portalTravel("arrow", arrows, arrows.list); // b91 entnbt91: zc.h (sa.h -> sa.C, then I() = doBlockCollisions) and zf.h (moveEntity) reach a portal block like the live tick's (dimension-live.js tickEntities)
      portalTravel("rocket", rockets, rockets.rockets);
      tickNo++;
      if (!driven) clock += step;
      trace.sample();
    },
    close() { open = false; },
    park, stats,
    beginTick() { driven = true; snap = null; step = cycling() ? 1 : 0; snap = subtracted(); },
    endTick() { clock += step; },
    shiftTime(d) { clock += d; }, // /time set or add by a command block or a tile
    // Every list in its saved form: the records outside the run unchanged, the run's entities serialized.
    finish() {
      // b52so: the run's entities are stamped with their place in the native save walk, above the records the run left alone
      const run = { mobs: mobs.serialize(), drops: items.serialize(), xpOrbs: xp.serialize(), tnt: primed.map((t) => ({ x: t.x, y: t.y, z: t.z, vx: t.vx, vy: t.vy, vz: t.vz, fuse: t.fuse, fire: t.fire | 0, ...entityBaseSave(t), ...saveTntPlacer(t) })), arrows: arrows.serialize(), projectiles: projectiles.serialize(),
        carts: minecarts.carts.length ? minecarts.toJSON().carts : [], boats: boats.carts.length ? boats.toJSON() : [], hanging: hanging.toJSON(), rockets: rockets.serialize(), potions: mobs.potions.serialize(),
        fireballs: [...(mobs._fireballs?.serialize(0) ?? []), ...(mobs._skulls?.serialize(0) ?? [])], // b53so: stamped like the other records
        falling: self.falling?.serialize() ?? [] }; // b58so: the falling blocks are stamped like the rest (their records are returned in `falling`)
      const groups = orderGroups(savedSys, { ...savedLists({ ...run, rockets: run.rockets.rockets }), falling: run.falling }), pairs = groups.flatMap((g) => g.live.map((e, i) => [e, g.records[i]]));
      stampSavedOrder(mobs, groups, 1 + topSavedOrder(drops.rest, orbs.rest, tnt.rest, carts.rest, boatsSplit.rest, mobSplit.rest, arrowSplit.rest, ballSplit.rest, potionSplit.rest, rocketSplit.rest, hangSplit.rest, fireList.filter((r) => !fireIn(r))),
        mobs.loadFrame ?? (Array.isArray(plan.spawn) && plan.spawn.length >= 3 ? { spawn: plan.spawn, player: null, view: 0 } : null)); // b57so: nobody is logged in here: the Overworld's own spawn grid is all a reload has loaded
      return {
        drops: [...drops.rest, ...run.drops, ...late], xpOrbs: [...orbs.rest, ...run.xpOrbs],
        tnt: [...tnt.rest, ...run.tnt],
        minecarts: { version: 1, carts: [...carts.rest, ...run.carts] },
        boats: [...boatsSplit.rest, ...run.boats],
        mobs: [...mobSplit.rest, ...run.mobs],
        arrows: [...arrowSplit.rest, ...run.arrows], projectiles: [...ballSplit.rest, ...run.projectiles],
        potions: [...potionSplit.rest, ...run.potions],
        rockets: e.rockets || rockets.rockets.length ? { ...(e.rockets ?? {}), ...run.rockets, rockets: [...rocketSplit.rest, ...run.rockets.rockets] } : null,
        fireballs: [...fireList.filter((r) => !fireIn(r)), ...run.fireballs],
        falling: self.falling ? run.falling : null,
        hanging: [...hangSplit.rest, ...run.hanging],
        portalTravel: travellers, trace: trace.finish(pairs), // b61: the replay of the tracker's ticks (away-trace.js), keyed by the records' `ord`
        counts: { items: items.items.length, orbs: xp.orbs.length, tnt: primed.length, carts: minecarts.carts.length, boats: boats.carts.length,
          mobs: mobs.entities.length, arrows: arrows.list.length, thrown: projectiles.balls.length, rockets: rockets.rockets.length, hanging: hanging.entities.length, held: stats.held,
          // Batch 44: records outside the run (their column was not copied or the 32-block rule holds them): kept as saved, not ticked, so an entity absent from a delivery can be traced to it.
          outside: [drops, orbs, tnt, carts, boatsSplit, mobSplit, arrowSplit, ballSplit, potionSplit, rocketSplit, hangSplit].reduce((n, s) => n + s.rest.length, 0) },
      };
    },
  };
  // EntityMinecartTNT and the furnace cart: the explosion; smoke and sounds are not drawn.
  // Batch 38 (carts, boats) and 39 (mobs, items, orbs): the run's entities travel through the Overworld's portals as the live tick's do (entity-portal.js: Entity.onEntityUpdate and
  // the two cart/boat copies run the same portal block). A traveller leaves its list at once and is returned in finish().portalTravel with the run tick it left at; the main thread
  // (dimension-live.js finishAway) delivers it into the destination's inbox with the shared Teleporter when the player is back, at the total time of that tick.
  function portalTravel(kind, owner, list) {
    if (!list.length) return;
    const getId = (x, y, z) => world.get(x, y, z), vehicle = kind === "cart" || kind === "boat";
    let gone = null;
    for (const c of list) {
      if (c.dead) continue;
      // Entities outside the 32-block rule do not update (and so do not run Entity.onEntityUpdate's portal step); a mob with a rider or a vehicle is not a portal collider.
      if (!entityTicks(c.x, c.z)) continue;
      const links = kind === "mob" ? mobLinks(c) : null; // b99 portals99: the live and server split; only a mob that rides something is held back, a ridden one runs the countdown without colliding
      const shot = kind === "arrow" || kind === "rocket"; // b91 entnbt91: their own update ran sa.C's countdown; an arrow that started in the ground touched no portal
      const r = portals.step(c, kind, { dim: 0, getId, riding: !!links?.riding, ridden: links ? links.ridden : vehicle && !!(c.rider || c.passenger), ...(shot ? { counted: true, noCollide: kind === "arrow" && c.groundAtStart === true } : {}) });
      if (!r) continue;
      const d = entityDeparture(portals, kind, c, r, owner);
      // Live depart(): a mob that mounted the vehicle after the collision stays behind, unmounted (the copy is made from the vehicle's own NBT).
      if (vehicle && c.passenger) { if (c.passenger.ridingEntity === c) c.passenger.ridingEntity = null; c.passenger = null; }
      travellers.push({ kind, tick: tickNo, ...d, leashed: kind === "mob" && c.leash?.holder === "player" });
      (gone ??= new Set()).add(c);
    }
    if (gone) { const keep = list.filter((c) => !gone.has(c)); list.length = 0; list.push(...keep); }
  }
  let tickNo = 0;
  const portals = new EntityPortals(), travellers = [];
  restoreSavedOrder(mobs, orderGroups(savedSys, savedLists({ mobs: mobSplit.inside, drops: drops.inside, xpOrbs: orbs.inside, tnt: tnt.inside, arrows: arrowSplit.inside, projectiles: ballSplit.inside, carts: carts.inside,
    boats: boatsSplit.inside, hanging: hangSplit.inside, rockets: rocketSplit.inside, potions: potionSplit.inside, fireballs: fireList.filter(fireIn) })));
  // b58so: the run's falling blocks (away-world.js builds them from the plan's records after this system) take the places their records were stamped with.
  self.attachFalling = (falling, records) => { self.falling = falling; restoreExtraOrder(mobs, falling.entities, records); };
  return self;
}
