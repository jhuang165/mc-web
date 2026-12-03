// Browser-independent ordering for the non-living entity segment of the live
// player tick. Entity systems own their state; callers provide world-specific
// targets and synchronous effects at the same points used by main.js.
import { isFrozen } from "./saved-order.js"; // b62
import { tickTnt, TNT_POWER } from "./explosion.js";
import { hangingArrowTargets } from "./hanging.js";
import { collectPickups } from "./pickup-order.js"; // b73
import { pickupSize } from "./sleeper-eye.js"; // b105 credit105
import { ringEntityActive } from './streaming-ticks.js';
import { tickMinecartOne, finishMinecartSimulation, tickBoatOne, finishBoatSimulation, pushMobOnVehicles } from "./structure-simulation.js";

/**
 * Advance primed TNT in insertion order using a snapshot, as main.js did.
 * Smoke is emitted synchronously from tickTnt; a detonating entity is removed
 * before its explosion callback runs, so chained effects observe the same list.
 *
 * @param {object} world World read/write interface consumed by tickTnt.
 * @param {Array<object>} primed Mutable live primed-TNT list.
 * @param {{smoke?: Function|null, explode?: Function}} hooks Presentation-free
 *        smoke and explosion observers. explode receives (x,y,z,power,context).
 */
export function tickPrimedTnt(world, primed, hooks = {}) {
  if (!primed.length) return;
  for (const entity of [...primed]) tickOneTnt(world, primed, entity, hooks);
}
/** One primed TNT's update (EntityTNTPrimed.onUpdate); a detonation is removed from `primed` before its explosion runs. */
// b83 rain83: `rain(x, y, z)` (canLightningStrikeAt) and `fizz(sound, x, y, z)` are moveEntity's isWet and wet-burning fizz (explosion.js tickTnt).
export function tickOneTnt(world, primed, entity, { smoke = null, explode = () => {}, rain = null, fizz = null } = {}) {
  if (!ringEntityActive(world, entity)) return;
  const at = tickTnt(world, entity, smoke, { rain, fizz });
  if (!at) return;
  primed.splice(primed.indexOf(entity), 1);
  explode(at.x, at.y, at.z, TNT_POWER, { exploder: entity, attacker: entity.placer, ...(entity.placerBody ? { placerBody: entity.placerBody } : {}) });
}

/**
 * Run the current non-living entity segment in its live tick order:
 * item motion, TNT, player item pickup, thrown projectiles and their queued
 * hatch/sound events, mob events, then arrows and arrow pickup.
 *
 * All callbacks are synchronous. This matters when TNT explosions alter the
 * world before items/projectiles run, a thrown egg adds chicks before mob
 * events, or arrow hits prime TNT for the next tick. Presentation and UI stay
 * with the caller.
 *
 * `state` has the shape `{ world, items, primed, projectiles, arrows, mobs,
 * survival, position, width, height }`. Hooks may provide `maxStack`,
 * `smoke`, `explodeTnt`, `itemPicked`, `itemsCollected`, `projectileTargets`,
 * `projectileHit`, `projectileEvent`, `handleEntityEvents`, `arrowOptions`,
 * `arrowsCollected`, and `flushArrows`.
 */
export function tickEntitySimulation(state, hooks = {}) {
  if (isWalked(state.mobs)) return; // the walk in EntityWorld.tickMobs ticks these entities where they stand in the list; finishEntitySimulation follows it
  const { world, items, primed, projectiles, arrows } = state;
  const { maxStack = () => 64, smoke = null, explodeTnt = () => {}, projectileTargets = () => [], projectileHit = () => {}, projectilePearlImpact,
    projectileEvent = () => {}, handleEntityEvents = () => {}, arrowOptions = () => ({}) } = hooks;

  // b88 track88: `born()` (main.js, no walk) copies the objects that joined since the last call before anything else moves them (ObjectTracker.birth): the drops and the TNT one
  // explosion spawns keep their spawn state when a later explosion or projectile hit in this pass pushes them (natively their S0E is built in spawnEntityInWorld, mp.a(sa) -> mn.a(sa))
  const born = hooks.born ?? null;
  items.tick(world, maxStack);
  tickPrimedTnt(world, primed, { smoke, explode: born ? (...a) => { explodeTnt(...a); born(); } : explodeTnt, rain: hooks.tntRain ?? null, fizz: hooks.tntFizz ?? null });
  collectItems(state, hooks);

  projectiles.tick(world, projectileTargets(state), born ? (...a) => { const r = projectileHit(...a); born(); return r; } : projectileHit, projectilePearlImpact);
  for (const event of projectiles.drain()) projectileEvent(event);
  born?.(); // b88 track88: the hatch events' spawns

  if (state.mobs) handleEntityEvents();

  arrows.tick(world, arrowOptions(state));
  collectArrows(state, hooks);
  state.rockets?.tick(world, hooks.rocketHooks?.(state) ?? {}); // no walk (no mob system): the rockets tick after the rest, as before batch 47
}

function collectItems(state, hooks) {
  const { items, survival, position } = state, { width, height } = pickupSize(state.sleeping, state.width, state.height), { itemPicked = () => {}, itemsCollected = () => {} } = hooks;
  if (survival.health <= 0) return;
  const picked = items.collect(position, width, height, (stack) => survival.inventory.add(stack));
  for (const result of picked) itemPicked(result);
  if (picked.length) itemsCollected(picked);
}

// The player's box and the ridden entity's (EntityPlayer.onLivingUpdate's trigger box inputs).
function pickupBoxes(state) {
  const { arrows, position } = state, { width, height } = pickupSize(state.sleeping, state.width, state.height); // b105 credit105: a sleeper's 0.2 box
  const { x, y, z } = position, half = Math.fround(width) / 2; // b72: setSize(0.6F, 1.8F) keeps the floats (ChunkOrderProbe trigger scenes sit on the box edges)
  const playerBox = [x - half, y, z - half, x + half, y + Math.fround(height), z + half];
  // b72: a living ridden entity (cart, boat or mount) widens the pickup box to the union (EntityPlayer.onLivingUpdate; executed in ArrowTriggerProbe)
  const v = state.rider?.vehicle, mob = v && !v.bb && state.mobs?.size ? state.mobs.size(v) : null;
  const ridingBox = !v || v.dead ? null : v.bb ?? (mob ? [v.x - mob[0] / 2, v.y, v.z - mob[0] / 2, v.x + mob[0] / 2, v.y + mob[1], v.z + mob[0] / 2] : null);
  return { playerBox, ridingBox };
}
function collectArrows(state, hooks) {
  const { arrows, survival } = state, { arrowsCollected = () => {}, flushArrows = () => {} } = hooks;
  const { playerBox, ridingBox } = pickupBoxes(state);
  if (survival.health > 0 && arrows.collect(playerBox, survival, undefined, ridingBox)) arrowsCollected();
  flushArrows();
}
// b73 (pickup-order.js): after the list walk items and stuck arrows are taken in ONE pass, in the world's list order, as EntityPlayer.onLivingUpdate does; each arrow's pop sound
// is flushed at once so it stays between the items' sounds.
function collectItemsAndArrows(state, hooks) {
  const { items, arrows, survival, position } = state, { width, height } = pickupSize(state.sleeping, state.width, state.height), { itemPicked = () => {}, itemsCollected = () => {}, arrowsCollected = () => {}, flushArrows = () => {} } = hooks;
  if (survival.health > 0) {
    const { playerBox, ridingBox } = pickupBoxes(state);
    const orbs = state.xpOrbs && hooks.orbTaken ? state.xpOrbs : null; // b74 order74: orbs in the same pass (main.js hooks orbTaken, living-simulation.js then leaves them out)
    const got = collectPickups({ items, arrows, orbs, survival, feet: position, width, height, playerBox, ridingBox, add: (stack) => survival.inventory.add(stack) }, { itemPicked, arrowTaken: flushArrows, orbTaken: (v) => { for (const e of orbs.sounds.splice(0)) hooks.orbSound?.(e); hooks.orbTaken(v); /* random.orb first, then addExperience's level sound */ } });
    if (got.items.length) itemsCollected(got.items);
    if (got.arrows) arrowsCollected();
  }
  flushArrows();
}

export const isWalked = (mobs) => !!mobs?.walks?.size;

/**
 * World.updateEntities walks one loadedEntityList. When `mobs.walks` holds the kinds below (entityWalkers), the walk in EntityWorld.tickMobs ticks
 * them in insertion order among the mobs, so tickEntitySimulation does not. This is the rest of that function, run after the walk (the server
 * player's collideWithNearbyEntities, the packet handlers and the arrow pickup follow the world tick): item pickup, thrown-entity events, mob events,
 * arrow pickup.
 */
export function finishEntitySimulation(state, hooks = {}) {
  if (!isWalked(state.mobs)) return;
  const { projectiles, mobs } = state, { projectileEvent = () => {}, handleEntityEvents = () => {} } = hooks;
  collectItemsAndArrows(state, hooks); // b73: one pass (the arrows used to follow the events below)
  projectiles.tickEffects?.(state.world);
  for (const event of projectiles.drain()) projectileEvent(event);
  if (mobs) handleEntityEvents();
  hooks.flushArrows?.(); // the arrow redraw after the events, as collectArrows ended before
  // The vehicles' pushes on the player and the mobs (their own collideWithNearbyEntities) and the leftover drops of the hanging entities.
  if (mobs.walks.has("cart")) finishMinecartSimulation(state, hooks.carts ?? {});
  if (mobs.walks.has("boat")) finishBoatSimulation(state, hooks.boats ?? {});
  if (mobs.walks.has("hanging")) drainHanging(state, hooks);
}
function drainHanging({ hanging }, hooks) { if (hanging) for (const d of hanging.drain()) hooks.hangingDrop?.(d); }

// The carts and boats as the targets of a thrown potion or snowball's sweep (every collidable entity is a candidate there; the entity box is the cart's `bb`).
// Paintings and item frames are collidable entities too (EntityThrowable's ray takes any canBeCollidedWith entity in the sweep box).
export const vehicleTargets = ({ minecarts, boats, hanging }) => [...(minecarts?.carts ?? []), ...(boats?.carts ?? [])].filter((v) => !v.dead && !isFrozen(v)).map((v) => ({ ref: v, box: v.bb })).concat(hangingArrowTargets(hanging));
// EntitySnowball / EntityEgg / EntityEnderPearl.onImpact on a vehicle or a hanging entity: attackEntityFrom(thrown snowball, 0), which wobbles a cart or boat (EntityMinecart / EntityBoat
// .attackEntityFrom) without damage and breaks a painting or frame (a frame with an item loses only the item); `by` is the thrower when it is the player. The indirect thrown source's
// entity is the thrower, so a Creative player's hit breaks the cart or boat outright (no drop) and a painting without a drop (executed: EntityListProbe pthrow-* records).
function vehicleThrownHit(state, v, hooks, by = null) {
  const { minecarts, boats, hanging } = state;
  if (hanging?.entities.includes(v)) { hanging.attack(v, by); drainHanging(state, hooks); return; } // the broken one's drop joins the list at once
  (boats?.carts.includes(v) ? boats : minecarts)?.attack(v, 0, { creative: !!(by?.player && by.creative) });
}
/** The player's thrown ball struck `e`: when it is a cart, boat, painting or item frame, hit it as above and return true (otherwise false: a mob). */
export function thrownAtVehicleOrHanging(state, e, hooks, by) {
  const { minecarts, boats, hanging } = state;
  if (!(hanging?.entities.includes(e) || boats?.carts.includes(e) || minecarts?.carts.includes(e))) return false;
  vehicleThrownHit(state, e, hooks, by);
  return true;
}

function spawnBottleOrbs({ mobs, xpOrbs }, from) {
  if (!xpOrbs) return;
  for (let i = from; i < mobs.events.length; i++) if (mobs.events[i].bottle) { const [ev] = mobs.events.splice(i--, 1); xpOrbs.spawn(ev.xp, ev.position); }
}

/**
 * The kinds the loaded-entity walk ticks besides the mobs and fireballs: [kind, { list, tick, reap }] in the order a tick used to run them.
 * `ctx()` returns the tick's `{ state, hooks }` (the ones tickEntitySimulation takes); the callbacks read the current one, so a dimension change that
 * builds new lists is followed. Each kind's `list()` is the live array; the walk copies it once per pass.
 */
export function entityWalkers(ctx) {
  const st = () => ctx().state, hk = () => ctx().hooks;
  return new Map([
    ["item", { list: () => st().items.items, tick: (e) => st().items.tickOne(st().world, e, hk().maxStack), reap: () => st().items.reap() }],
    ["arrow", { list: () => st().arrows.list, tick: (e) => st().arrows.tickOne(st().world, e, hk().arrowOptions?.(st()) ?? {}), reap: () => st().arrows.reap() }],
    ["thrown", { list: () => st().projectiles.balls,
      // EntityEgg.onImpact spawns its chicks in the ball's own update (World.spawnEntityInWorld joins the list being walked: the chick updates in this pass), so the ball's events run here.
      tick: (e) => { st().projectiles.tickOne(st().world, e, hk().projectileTargets?.(st()) ?? [], hk().projectileHit, hk().projectilePearlImpact); for (const ev of st().projectiles.drain()) hk().projectileEvent?.(ev); }, reap: () => st().projectiles.reap() }],
    ["tnt", { list: () => st().primed, tick: (e) => tickOneTnt(st().world, st().primed, e, { smoke: hk().smoke, explode: hk().explodeTnt, rain: hk().tntRain ?? null, fizz: hk().tntFizz ?? null }), reap: () => {} }],
    ["orb", { list: () => st().xpOrbs?.orbs ?? [], tick: (e) => st().xpOrbs.tickOne(st().world, e, st().position), reap: () => st().xpOrbs?.reap() }],
    ["falling", { list: () => st().falling?.entities ?? [], tick: (e) => st().falling.tickOne(e), reap: () => st().falling?.reap() }],
    // Minecarts and boats: the rider (a mob) is updated right after its mount (EntityWorld.seatRiders); the player's own seat follows in main.js.
    ["cart", { list: () => st().minecarts?.carts ?? [], tick: (e) => tickMinecartOne(st(), hk().carts ?? {}, e), reap: () => st().minecarts?.reap(), pushMob: (m) => pushMobOnVehicles(st(), st().minecarts, m) }],
    ["boat", { list: () => st().boats?.carts ?? [], tick: (e) => tickBoatOne(st(), hk().boats ?? {}, e), reap: () => st().boats?.reap(), pushMob: (m) => pushMobOnVehicles(st(), st().boats, m) }],
    // Paintings and item frames: EntityHanging.onUpdate with its 100-tick surface check; a broken one's drops join the list at once.
    ["hanging", { list: () => st().hanging?.entities ?? [], tick: (e) => { st().hanging.tickOne(st().world, e, hk().hangingActive); drainHanging(st(), hk()); }, reap: () => {} }],
    // Firework rockets (EntityFireworkRocket): `rocketHooks(state)` is the live game's ring, tracking, sound, spark and clientCopies hooks (fireworks-live.js tickOne).
    ["rocket", { list: () => st().rockets?.rockets ?? [], tick: (e) => st().rockets.tickOne(st().world, e, hk().rocketHooks?.(st()) ?? {}), reap: () => st().rockets?.reap() }],
    ["knot", { list: () => st().mobs?.knotList ?? [], tick: (e) => st().mobs.knotTickOne(e), reap: () => {} }],
    // Witch and dispenser potions, snow golem snowballs and wither skulls (a skull's explosion runs in its own update, as World.newExplosion does).
    // EntityExpBottle.onImpact spawns its orbs in the bottle's own update (World.spawnEntityInWorld joins the list being walked, so each orb updates in this pass): the
    // bottle's `xp` events are taken out of the mob event queue and spawned here; every other event keeps its place for the usual drain.
    ["potion", { list: () => st().mobs?.potions?.balls ?? [], tick: (e) => { const mobs = st().mobs, from = mobs.events.length; mobs.potions.tickOne(e, st().position, st().survival, vehicleTargets(st())); spawnBottleOrbs(st(), from); }, reap: () => st().mobs?.potions?.reap() }],
    ["golemBall", { list: () => st().mobs?._golemBalls?.balls ?? [], tick: (e) => st().mobs._golemBalls.tickOne(e, vehicleTargets(st()), (v) => vehicleThrownHit(st(), v, hk())), reap: () => st().mobs?._golemBalls?.reap() }],
    ["skull", { list: () => st().mobs?._skulls?.list ?? [],
      tick: (e) => { const mobs = st().mobs; mobs._skulls.tickOne(e); if (hk().mobExplosion) for (const ev of mobs.takeExplosions()) hk().mobExplosion(ev); }, reap: () => st().mobs?._skulls?.reap() }],
  ]);
}

/** Makes `list.push` report each entity that joins (the primed-TNT array is replaced and spliced by several callers). */
export function watchJoin(list, joined) {
  Object.defineProperty(list, "push", { value(...v) { const n = Array.prototype.push.apply(this, v); for (const e of v) joined(e); return n; }, configurable: true, writable: true, enumerable: false });
  return list;
}
