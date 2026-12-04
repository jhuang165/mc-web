// Batch 61 (mpdispense): what a dispenser on the dedicated server fires. The single-player dispense engine (src/dispense.js, the BlockDispenser behaviours of Bootstrap) already runs on
// the server's LiveRedstone (server-container-ticks.js); this module is its `host` for everything that needs an entity. It owns the entity systems single player uses, ticked in
// tickEntitySimulation's order (TNT, thrown balls, arrows, rockets; items already tick in the simulation, mobs and fireballs in ServerMobs): Arrows (bow.js), Projectiles (projectiles.js,
// snowballs and eggs), a second Projectiles inside WitchPotions (splash potions and Bottles o' Enchanting, witch-potions.js), primed TNT (explosion.js), FireworkRockets
// (fireworks-live.js). Small fireballs go into the mobs' own Fireballs (`ServerMobs.mobs.fireballs`), spawn eggs through `ServerMobs.mobs.create`/`spawnEggMob`.
// Clients see them as `dispEnts` (a snapshot of the entities near the player, each tick) and `dispFx` (explosions, potion breaks, rocket bursts, sounds); see client-dispense.js.
// Not connected: arrows and thrown balls do not hit players, minecarts and boats need the vehicle track (`sim.vehicles.dispenseBoat / dispenseCart`, absent: the stack is kept),
// nothing here is saved across a restart.
import { pickupSize } from '../sleeper-eye.js'; // b105 credit105
import { pickupPass, playerBox } from './server-pickup-order.js'; // b74 mppickup74
import { Arrows, arrowTargets } from '../bow.js';
import { impactEnderPearl } from '../ender-pearl.js';
import { arrowPunch } from '../player-knockback.js';
import { addStuckArrow } from '../stuck-arrows.js';
import { Projectiles, mobTargets, thrownHit } from '../projectiles.js';
import { WitchPotions } from '../witch-potions.js';
import { splashImpact } from '../witch.js';
import { primeTnt, TNT_POWER, TNT_Y_OFFSET } from '../explosion.js';
import { entityBaseSave, entityBaseRestore } from '../entity-base-nbt.js'; // b87 summon87
import { tickPrimedTnt, tickOneTnt } from '../entity-simulation.js';
import { canLightningStrikeAt } from '../weather.js'; // b83 rain83
import { rainedOn } from '../entity-wet.js'; // b83 rain83
import { BallTracks } from './fireball-copy.js'; // b81 blast81
import { TntTracks, GolemTracks } from './tnt-tracks.js'; // b92 console92: the native tracker's packets of a primed TNT, for /netstat only
import { setRowInfo } from './net-row-info.js'; // b92 console92
import { FireworkRockets, dispenseFirework } from '../fireworks-live.js';
import { spawnEggMob, eggMobType } from '../spawn-egg-use.js';
import { SUPPORTED } from './server-mobs.js';
import { ITEMS } from '../survival.js';
import { PHYSICS } from '../world.js';
import { orderTargets } from '../candidate-order.js'; // b77 spdispense77
import { mobCandidate, dressMob } from '../sp-dispense76.js'; // b78 loot78: the single-player mob selector and dressing
import { skullEntry, skullWire } from './skull-look.js'; // b81 mpcopies81
import { ThrownTracks } from './thrown-tracks.js'; // b84 mpthrown84
import { fallingTrackList } from './falling-lane.js'; // b89 mpobjects89
import { ServerEyes } from './server-eyes.js'; // b64 mpend2: the flying eye of ender

import { s27Reaches, s27Of } from './server-explosion-packet.js'; // b78 mpexplosion78
import { fast88 } from '../mpperf88-fast.js'; // b88 mpperf88
import { sendPosLook } from './server-pos-look.js'; // b102 horse102
const noRows88 = l => l === undefined || l === null || (Array.isArray(l) && l.length === 0); // b88 mpperf88: a list snapshot's loops would not enter
const NEAR = 64 * 64, NEAR_TNT = 160 * 160; // EntityTracker ranges: arrows, thrown entities, rockets 64 blocks; primed TNT 160
const f = Math.fround;

export class ServerDispense {
  constructor(sim, saved = null) {
    this.sim = sim;
    // b62: `dim` is the dimension whose players see and are hit by these entities; the Nether has its own instance (server-nether.js) whose own fields are the Nether's lane.
    // `extra` holds a stand-in lane for a dimension with no instance yet (a saved Nether arrow before anyone went there): the Nether instance adopts it when it is built.
    this.dim = 0; this.extra = new Map();
    this.arrows = new Arrows(Math.random);
    this.arrows.wet = (a) => rainedOn(this.rainAt, a.x, a.y, a.z, 0.5); // b83 rain83: EntityArrow.onUpdate's isWet() extinguish, rain half (bow.js; a.water is the other)
    this.rainAt = (x, y, z) => !this.dim && !!this.sim.weather && canLightningStrikeAt(this.sim.weather, this.sim.world, x, y, z); // b83 rain83: canLightningStrikeAt of the Overworld lane; nothing rains in the Nether or the End
    this.tntFizz = (s, x, y, z) => this.fx.push({ k: 'sound', name: s.name, x, y, z, volume: s.volume, pitch: s.pitch }); // b83 rain83: burning primed TNT in the rain (S29 from the entity's feet)
    this.balls = new Projectiles(Math.random); // snowballs and eggs; the poof particles belong to the clients (disp replicas die -> clientImpact)
    this.balls.clientParticles = true;
    this.potions = null; // WitchPotions over the server's EntityWorld, made on first use (ServerMobs is built after the container ticks)
    this.primed = [];
    this.ballTracks = new BallTracks(); // b81 blast81
    this.tntTracks = new TntTracks(); // b92 console92
    this.golemTracks = new GolemTracks(); // b93 console93
    // b84 mpthrown84: arrows, thrown balls, rockets and eyes of this instance's own dimension go out as tracker packets (thrown-tracks.js); a stand-in lane keeps the exact rows
    this.thrownTracks = this.makeTracks();
    sim.dispenseHome ??= this; // b86 lanes86: the first instance is the Overworld's (simulation.js); a dimension instance routes lane 0 to it (laneFor)
    this.rockets = new FireworkRockets();
    this.ids = new WeakMap(); this.nextId = 0;
    this.fx = [];  // dispFx of this tick, in order
    this.vehicles = null; // set by the vehicle track: { dispenseBoat(x, y, z), dispenseCart(type, x, y, z, stack) } -> boolean
    sim.redstone.hooks.primeTnt = (x, y, z) => this.prime(x + 0.5, y + 0.5, z + 0.5, true); // a powered TNT block (BlockTNT.onBlockAdded / onNeighborBlockChange: func_150114_a, no placer); flint and steel is simulation.js edit (b86 blastcover86)
    this.load(saved);
  }
  // b64 mpend2: the state object of a dimension (-1 the Nether, 1 the End), once built; null for the Overworld
  dimState(dim) { const d = this.sim.dimensions; return (dim | 0) === 1 ? d?.end?.n ?? null : dim ? d?.nether ?? null : null; }
  get mobs() { return this.dim ? (this.dimState(this.dim)?.mobs?.mobs ?? this.sim.mobs.mobs) : this.sim.mobs.mobs; } // the EntityWorld of this instance's dimension
  get world() { return this.dim ? (this.dimState(this.dim)?.world ?? this.sim.world) : this.sim.world; } // b62 lead: an instance is a lane too (lane.world / lane.mobs)
  id(e) { let i = this.ids.get(e); if (!i) this.ids.set(e, i = ++this.nextId); return i; }
  get eyeSystem() { return this._eyes ??= new ServerEyes(this); } // b64 mpend2: made on first use (the constructor's load may reach it first)
  // b86 lanes86: an EntityTracker per lane (this instance's dimension and each stand-in lane), each sending only to the players of its own dimension (flush)
  makeTracks() { const sim = this.sim; return new ThrownTracks({ limit: () => sim.rules?.trackerLimit ?? 144, watches: (pid, cx, cz) => sim.chunkViews?.sees ? sim.chunkViews.sees(pid, cx, cz) : true, fresh: pid => !!sim.chunkViews?.takeFresh?.(pid, 'thrown'), arrived: p => p.arrivedAt === sim.ticks /* b88 track88 */, idOf: e => this.id(e), shooterOf: e => this.shooterRef(e) }); }
  // b108 console108: the spawn rows of a respawned player's new entry for the arrows, thrown entities, rockets, eyes, hooks and falling blocks of the Overworld lanes (ThrownTracks.respawnRows).
  respawnRows(pid, pos, cols = null) { const out = []; for (const lane of this.lanes) if ((lane.dim | 0) === 0) out.push(...this.tracksOf(lane).respawnRows(pid, pos, cols)); return out; }
  tracksOf(lane) { return lane === this ? this.thrownTracks : lane.tracks ??= this.makeTracks(); }
  get any() { return this._eyes?.active || this.thrownTracks.active || [...this.extra.values()].some(l => l.tracks?.active) || this.primed.length + this.rockets.rockets.length + (this.mobs._fireballs?.list.length ?? 0) + (this.mobs._skulls?.list.length ?? 0) + (this.mobs._golemBalls?.balls.length ?? 0) > 0 || this.lanes.some(laneBusy); }
  get lanes() { return [this, ...this.extra.values()]; }

  // The host of dispense.js's engine (installDispensers). `stop(...)` is the old "put the stack back" for what has no entity path here.
  host(stop) {
    const v = () => this.vehicles;
    return {
      arrow: e => { const a = this.arrows.make(e, e.rand, { shooter: null, pickup: 1 }); this.arrows.list.push(a); },
      thrown: (kind, e) => this.thrown(kind, e),
      fireball: ({ x, y, z, ax, ay, az }) => { this.mobs.fireballs.launch({ large: false, owner: null, x, y, z, exact: [ax, ay, az] }); },
      firework: (stack, x, y, z, fx, fz) => { dispenseFirework(this.rockets, x, y, z, fx, fz, stack); },
      spawnTnt: (x, y, z) => { this.prime(x + 0.5, y + 0.5, z + 0.5, false); },
      // BehaviorDispenseSpawnEgg through ServerMobs' own limits: a mob type the clients have no copy of, or a full world, keeps the egg in the dispenser (native would spend it)
      spawnEgg: (stack, at, roll) => { const type = eggMobType(stack.damage); if (type && !SUPPORTED.has(type)) stop(); else { const e = spawnEggMob({ mobs: this.mobs }, stack.damage, at, stack.displayName, roll); if (e) e.summonKeep = true; } }, // b69 mpfixes69: native ItemMonsterPlacer.spawnCreature has no natural cap; summonKeep keeps the tick's cull off the mob
      cart: (type, x, y, z, stack) => { if (!v()?.dispenseCart(type, x, y, z, stack)) stop(); },
      boat: (x, y, z) => { if (!v()?.dispenseBoat(x, y, z)) stop(); },
      armorType: stack => ITEMS[stack.id]?.armor,
      equip: (cell, stack, position) => this.equip(cell, stack, position),
    };
  }
  prime(x, y, z, sound, { fuse, placer = null } = {}) {
    const e = primeTnt(x, y, z, { placer, ...(fuse !== undefined ? { fuse } : {}) }); // b81 blast81: a chained TNT block's fuse (ServerMobs.explode)
    this.primed.push(e);
    if (sound) this.fx.push({ k: 'sound', name: 'game.tnt.primed', x: e.x, y: e.y + 0.49, z: e.z, volume: 1, pitch: 1 });
    return e;
  }
  thrown(kind, e) {
    const ball = { x: e.x, y: e.y, z: e.z, mx: e.mx, my: e.my, mz: e.mz, yaw: e.yaw, pitch: e.pitch, kind, px: e.x, py: e.y, pz: e.z, prevYaw: e.yaw, prevPitch: e.pitch, ticks: 0, rand: e.rand, random: e.rand, dead: false };
    if (kind === 'potion' || kind === 'expBottle') {
      this.potions ??= new WitchPotions(this.mobs);
      this.potions.projectiles.balls.push({ ...ball, damage: e.damage ?? 0, ...(Array.isArray(e.custom) ? { custom: e.custom.map(x => ({ ...x })) } : {}), owner: null });
    } else this.balls.balls.push(ball);
  }
  // BehaviorDefault armour (ItemArmor, abc): the first living entity in the front cell with that armour slot empty. Players only; `position` is getArmorPosition (1 boots .. 4 helmet),
  // the player's armorInventory index `position - 1`. b78 loot78: a mob qualifies with canPickUpLoot (zombies, skeletons, pigmen roll it at spawn, any mob can carry it from NBT), as in single player.
  equip([i, j, k], stack, position) {
    // b77 spdispense77: the selector sits inside World.getEntitiesWithinAABB, so the first qualifying player in the native list order (chunk x, chunk z, slice, join) is chosen, not the first in the map.
    const cands = [];
    for (const p of this.sim.players.values()) {
      if (p.dead || !p.survival || (p.dimension | 0) !== this.dim) continue;
      const q = p.position, size = pickupSize(!!p.sleeping, PHYSICS.width, PHYSICS.height), hw = f(size.width / 2); // b105 credit105: the selector searches the sleeper's 0.2 x 0.2 box
      if (!(q.x + hw > i && q.x - hw < i + 1 && q.y + size.height > j && q.y < j + 1 && q.z + hw > k && q.z - hw < k + 1)) continue;
      if (p.survival.inventory.armor[position - 1]) continue; // the selector skips an entity that wears one already
      cands.push({ ref: p, pos: [q.x, q.y + f(1.62), q.z], player: true });
    }
    for (const e of this.mobs.entities) { const c = mobCandidate(e, [i, j, k], position, m => this.mobs.size(m)); if (c) cands.push(c); }
    const first = orderTargets(cands, cands, () => false)[0];
    if (!first) return false;
    if (!first.player) return dressMob(first.ref, stack, position);
    first.ref.survival.inventory.armor[position - 1] = { ...stack, count: 1 }; // sv.c(position - 1, copy of count 1); the invSet diff of ServerItems.settle tells the client
    return true;
  }


  // ---- b62: lanes. The Overworld's arrows, balls and potions are this object's own fields; another dimension has a lane object of the same shape (`world` is read when it ticks,
  // `mobs` is a stand-in with no mobs, which the potions' impact code needs). Every projectile sits in the lane of the dimension it was shot in.
  laneFor(dim) {
    dim |= 0;
    if (dim === this.dim) return this;
    const home = this.sim.dispenseHome;
    if (!dim && home && home !== this && !(home.dim | 0)) return home; // b86 lanes86: the Overworld's lane is the Overworld instance (dimState(0) is null), not a stand-in of the Nether's or the End's
    const own = this.dimState(dim)?.dispense; // b62 lead: the dimension's own instance, once it is built
    if (own && own !== this && (own.dim | 0) === dim) return own;
    let lane = this.extra.get(dim);
    if (!lane) {
      const sim = this.sim, self = this, balls = new Projectiles(Math.random);
      balls.clientParticles = true;
      lane = { dim, arrows: new Arrows(Math.random), balls, potions: null, tracks: this.makeTracks(), get world() { return self.dimState(dim)?.world ?? null; },
        mobs: { entities: [], events: [], worldRandom: sim.weather.random, joined() {}, attackEntityFrom() {}, get world() { return lane.world; } } };
      this.extra.set(dim, lane);
    }
    return lane;
  }
  potionsOf(lane) { return lane.potions ??= new WitchPotions(lane.mobs); }
  playerByName(name) { for (const p of this.sim.players.values()) if (p.name === name) return p; return null; }
  // The server player who shot or threw `e` (an arrow's `owner`, a ball's `thrower`; a saved one is found again by name).
  ownerOf(e) {
    const o = e.owner?.survival ? e.owner : e.thrower?.survival ? e.thrower : null;
    if (o) return o.id !== undefined && this.sim.players.get(o.id) === o ? o : null;
    return e.ownerName ? this.playerByName(e.ownerName) : null;
  }
  // The entity sweep targets of one lane: its mobs and the players of its dimension (a Creative player is `immune`: the arrow flies through). `ball` marks its thrower, who is
  // skipped for the first five ticks (EntityThrowable.onUpdate); a witch's potion skips the witch.
  targets(lane, ball = null, alive = false) {
    const live = alive ? lane.mobs.entities.filter(e => e.health > 0) : lane.mobs.entities, // a stand-in lane's mobs are none; // a dying mob is still collidable for arrows and balls
    out = mobTargets(live, null), f = Math.fround, hw = f(0.3);
    for (const p of this.sim.players.values()) {
      if (p.dead || !p.survival || p.survival.health <= 0 || (p.dimension | 0) !== lane.dim) continue;
      const q = p.position;
      const w = p.sleeping ? f(0.1) : hw, h = p.sleeping ? f(0.2) : f(1.8); // b104 credit104 (bytecode-read yz.a(III): setSize(0.2, 0.2)): a lying player is a 0.2 x 0.2 target
      out.push({ ref: p, immune: !!p.survival.creative, box: [q.x - w, q.y, q.z - w, q.x + w, q.y + h, q.z + w] });
    }
    out.push(...(this.hangingOf(lane.dim)?.targets() ?? [])); // b68 mppaintings: paintings and item frames are collidable
    if (ball && !ball.ownerBody) { const who = ball.thrower ?? ball.owner ?? this.ownerOf(ball); for (const t of out) if (t.ref === who) t.thrower = true; }
    return out;
  }
  // `attacker` of ServerAchievements: kills that happen inside `fn` are credited to `owner` (killEnemy, snipeSkeleton).
  // b104 credit104 (bytecode-read yv.b(sv), wt.a(ro): the village's aggressor and the reputation key are the hit's source entity, the shooter): the AI's player for a hit inside `fn` is the
  // shooter's view too (the old EntityPlayerMP body's after a respawn), not the one the last mob read, so a village villager's reputation and aggressor are the shooter's.
  credit(owner, fn, body = null, lane = this) {
    const a = this.sim.achievements, was = a?.attacker; if (a) a.attacker = owner ?? null;
    const sm = lane === this ? this.sim.mobs : this.dimState(lane.dim)?.mobs, ai = sm?.mobs?.ai, view = body ? sm?.corpseView?.(body) : owner ? sm?.views?.get(owner.id) : null, was1 = ai?.player, was2 = ai?.survival;
    if (view && ai) sm.use(view);
    try { return fn(); } finally { if (a) a.attacker = was ?? null; if (view && ai) { ai.player = was1; ai.survival = was2; } }
  }

  // EntityArrow's hit on a player (EntityArrow.onUpdate -> attackEntityFrom(causeArrowDamage)), through the same damagePlayer the mobs use. `ref` is the target's player record;
  // undefined for anything else. The source entity is the shooter (a mob, or the player as a named player entity so the death message and the knockback have one);
  // false lets the arrow ricochet. A burning arrow sets the victim on fire for five seconds, Punch pushes, a landed hit adds a stuck arrow (setArrowCountInEntity).
  hitPlayer(a, p, dmg, mobs) {
    if (!p?.survival || this.sim.players.get(p.id) !== p) return undefined;
    const s = p.survival, who = this.ownerOf(a), shooter = a.shooter;
    if (p.dead || s.health <= 0) return false;
    const from = who ? { x: (a.ownerBody ?? who).position.x, y: (a.ownerBody ?? who).position.y, z: (a.ownerBody ?? who).position.z, type: 'player', isPlayer: true, name: who.name } /* b90 credit90: where the old body was removed */ : shooter && typeof shooter === 'object' ? shooter : a;
    if (a.fire > 0) s.setFire?.(5);
    const hit = this.sim.damagePlayer(p, dmg, { name: 'an arrow', from, call: () => s.damage(dmg, 'an arrow', true, undefined, from) }) !== false;
    if (!hit) return false;
    // EntityArrow.onUpdate (zc, bytecode-read): a landed hit on another player from a player shooter sends S2B reason 6 to the shooter; NetHandlerPlayClient plays
    // random.successful_hit (volume 0.18, pitch 0.45) at (posX, posY + getEyeHeight, posZ): the client's posY is feet + 1.62 and EntityPlayer.getEyeHeight 0.12 (player-item-use.js), so feet + 1.74.
    if (who && (who !== p || a.ownerBody) && this.sim.players.get(who.id) === who) (who.soundsOut ??= []).push({ name: 'random.successful_hit', x: who.position.x, y: who.position.y + 1.74, z: who.position.z, volume: Math.fround(0.18), pitch: Math.fround(0.45) });
    if (s.health > 0) s.arrowCount = addStuckArrow(s.arrowCount);
    arrowPunch(s, a, v => Math.fround(Math.sqrt(v)));
    if (shooter && typeof shooter === 'object' && mobs?.entities?.includes(shooter)) // a hit by a mob's arrow runs the wearer's Thorns on the shooter
      s.thorns?.({ hurt: d => mobs.attackEntityFrom(shooter, d, { from: { x: p.position.x, z: p.position.z }, player: true, name: 'thorns' }),
        sound: () => this.fx.push({ k: 'sound', name: 'damage.thorns', x: shooter.x, y: shooter.y, z: shooter.z, volume: 0.5, pitch: 1, dim: 0 }) });
    else if (!who && p.survival.thorns && shooter === 'player' && a.owner?.survival && !a.ownerBody && this.sim.players.get(a.owner.id) !== a.owner) { // b100 credit100 (bytecode-read zc.h 1065-1088, afv.a, ahb.e(sa)): the removed shooter is still the arrow's living shooter, so the wearer's Thorns run on it (byPlayer visits the held item); the body takes the damage, a lethal one credits the wearer
      const gone = a.owner, vFrom = () => this.sim.pvpRules.fromOf(p);
      s.thorns({ byPlayer: true,
        hurt: d => { if (gone.dead || gone.survival.health <= 0) return false; const hit = gone.survival.damage(d, 'thorns', true, 'thorns', vFrom()) !== false; if (hit) this.sim.serverSurvival?.goneHit(gone, vFrom()); return hit; },
        sound: () => this.fx.push({ k: 'sound', name: 'damage.thorns', x: gone.position.x, y: gone.position.y, z: gone.position.z, volume: 0.5, pitch: 1, dim: gone.dimension | 0 }) });
    } else if (who && p.survival.thorns) { // b91 credit91 (bytecode-read zc.h 1065-1088, afv.a(sv, sa), agj.b): EnchantmentHelper.func_151384_a(victim, shooter) runs for any living shooter, a player's arrow too; a dead old body takes no damage (sv.a: health <= 0) but the sound still plays at it
      const body = a.ownerBody, at = (body ?? who).position, vFrom = () => this.sim.pvpRules.fromOf(p);
      s.thorns({ byPlayer: true /* b100 credit100 (afv.a: attacker instanceof yz) */, hurt: d => { if (!body) this.sim.damagePlayer(who, d, { name: 'thorns', from: vFrom(), call: () => who.survival.damage(d, 'thorns', true, 'thorns', vFrom()) }); },
        sound: () => this.fx.push({ k: 'sound', name: 'damage.thorns', x: at.x, y: at.y, z: at.z, volume: 0.5, pitch: 1, dim: who.dimension | 0 }) });
    }
    return true;
  }
  // b92 credit92 (bytecode-read zc.h 1065-1088, afv.a(sv, sa), agj.b): a player's landed arrow on a mob wearing Thorns hurts the shooter: damagePlayer with the mob as the source (a dead old body takes
  // none, sv.a: health <= 0, but the sound plays at it); the mob's Random rolls (thornsOfVictim).
  mobThornsOnShooter(a, ref, lane, mobs) {
    // b97 credit97 (bytecode-read zc.h, zc has no removal hook): an arrow keeps the EntityPlayerMP that shot it after the player logged out (ownerOf is then null, `a.owner` is the
    // stale record), so afv.a(victim, shooter) still rolls the mob's Thorns (Random, armour wear) and plays the sound at the removed body; its damage reaches nobody online.
    const who = this.ownerOf(a) ?? (a.shooter === 'player' && a.owner?.survival ? a.owner : null), body = a.ownerBody, gone = who !== null && this.sim.players.get(who.id) !== who;
    if (!who) return;
    const at = (body ?? who).position;
    mobs.thornsOfVictim(ref, {
      byPlayer: true,
      hurt: (n) => { if (body || who.dead) return false; if (gone) { /* b98 credit98: the removed body takes the hit (mw.a(ro, F) has no online test); a lethal one broadcasts its death and drops its items */ const hit = who.survival.damage(n, 'thorns', true, 'thorns', ref) !== false; if (hit) this.sim.serverSurvival?.goneHit(who, ref); return hit; } /* b99 credit99: hurt/death sound, deaths stat */ return this.sim.damagePlayer(who, n, { name: 'thorns', from: ref, call: () => who.survival.damage(n, 'thorns', true, 'thorns', ref) }); },
      sound: () => this.fx.push({ k: 'sound', name: 'damage.thorns', x: at.x, y: at.y, z: at.z, volume: 0.5, pitch: 1, dim: lane.dim }),
    });
  }
  // A snowball or egg that struck: a mob takes the 0-damage thrown hit (3 on a blaze); a player takes none (EntityPlayer.attackEntityFrom returns false for 0).
  // b68 mppaintings: the dimension's paintings and item frames (server-hanging.js)
  hangingOf(dim) { return (dim ? this.dimState(dim)?.vehicles : this.sim.vehicles)?.hanging; }
  // b92 credit92 (bytecode-read zk.j, zm.a): a ball keeps the EntityPlayerMP that threw it, so after respawnPlayer (or while the thrower lies dead) the thrower is the old body: its position, its frozen Creative flag.
  throwerBody(ball, o = this.ownerOf(ball)) { return ball.ownerBody ?? (o?.dead && this.sim.serverSurvival ? (ball.ownerBody = this.sim.serverSurvival.deadBody(o)) : null); }
  ballHit(mobs, e, ball) { const o = this.ownerOf(ball), who = this.throwerBody(ball, o) ?? o; for (const d of [0, -1, 1]) if (this.hangingOf(d)?.thrown(e, who)) return true; if (e?.survival) { this.sim.sleep?.attacked(e, 'thrown', who?.position ? this.sim.pvpRules.fromOf(who) : null); return false; } return thrownHit(mobs, e, who?.position ?? null, ball); } // b103 credit103 (bytecode-read yz.a(ro, F): the sleeper wakes before `if (amount == 0) return false`): a snowball or egg wakes a sleeping player and does nothing else // b89 credit89: no thrower (a dispensed ball) is null, not the ball
  // EntityEnderPearl.onImpact for a thrown pearl: the thrower (if online, alive and in this dimension) moves to the pearl, loses nothing but 5 fall damage and the fall distance.
  pearlImpact(lane, { pearl, hit }) {
    const p = this.ownerOf(pearl), mobs = lane.mobs, world = lane.world, body = p ? this.throwerBody(pearl, p) : null;
    // b92 credit92 (bytecode-read zm.a, nh.a(DDDFF), oi.a(mw, int, boolean)): the pearl holds the old EntityPlayerMP; its connection is still open and its world is where it was removed. Its
    // setPositionAndUpdate goes through the handler, whose entity is the NEW player (nh.b), so the new body is moved (no dismount: the old one rides nothing); the fall reset and the 5 damage
    // land on the old entity (sv.a: health <= 0 refuses it), so the new player keeps its fall distance and takes nothing.
    const ok = p && (body ? (body.dimension | 0) === lane.dim : !p.dead && (p.dimension | 0) === lane.dim);
    const stale = { fallDistance: 0 };
    const owner = ok ? { kind: 'playerMP', connected: true, world, riding: !body && !!p.mount, get fallDistance() { return body ? stale.fallDistance : p.fallDistance ?? 0; }, set fallDistance(v) { if (body) stale.fallDistance = v; else { p.fallDistance = v; p.landedFall = 0; } } } : null;
    impactEnderPearl(pearl, { world, owner, hit: hit?.survival ? null : hit }, {
      hit: (e) => { if (this.hangingOf(lane.dim)?.thrown(e, body ?? p)) return; if (e?.type) thrownHit(mobs, e, (body ?? p)?.position ?? null, pearl); }, // b89 credit89: an ownerless pearl's causeThrownDamage(this, null) has no entity
      dismount: () => this.sim.vehicles?.dismount?.(p),
      teleport: (_o, x, y, z) => { p.position.copy({ x, y, z }); p.previous.copy(p.position); Object.assign(p.velocity, { x: 0, y: 0, z: 0 }); sendPosLook(this.sim, p); /* b102 horse102: setPositionAndUpdate's S08 */ },
      damage: (_o, { amount }) => body ? false : this.sim.damagePlayer(p, amount, { name: 'a fall', from: undefined, call: () => p.survival.damage(amount, 'a fall', false) }),
    });
  }

  // One tick, after the players moved and before ServerMobs.tick (items, TNT, balls, arrows, rockets, then the mobs and their fireballs).
  tick() {
    for (const [dim, lane] of [...this.extra]) { const own = this.dimState(dim)?.dispense; if (own && own !== this && (own.dim | 0) === dim) this.adopt(own); } // b86 lanes86: a stand-in whose dimension has its own instance now moves there (it would never tick or be seen here)
    for (const lane of this.lanes) this.tracksOf(lane).birth(this.thrownList(lane)); // b85 mphook85: the join state of what the use / dispense / action pass spawned, before the entity pass (b86 lanes86: every lane)
    this.restorePotions(); this.restoreFireballs();
    const mobs = this.mobs;
    this.tntTicked = new WeakSet(); // b81 blast81: the TNT that had its update this tick (tickJoined)
    if (!this.any) return;
    if (this.primed.length) { for (const e of this.primed) this.tntTicked.add(e); tickPrimedTnt(this.sim.world, this.primed, { explode: (x, y, z, size, ctx) => this.explode(x, y, z, size, ctx), rain: this.rainAt, fizz: this.tntFizz }); }
    this.tickLane(this);
    this._eyes?.tick(); // b64 mpend2: eyes of ender in flight
    for (const lane of this.extra.values()) { // another dimension's lane runs with that dimension's items and orbs in place (server-dimensions.js swap)
      const n = this.dimState(lane.dim);
      if (n && laneBusy(lane)) this.sim.dimensions.swap(n, () => this.tickLane(lane));
    }
    if (this.rockets.rockets.length) this.rockets.tick(this.sim.world, {
      sound: (name, x, y, z, volume, pitch) => this.fx.push({ k: 'sound', name, x, y, z, volume, pitch }),
      clientCopies: true, // b84 mpthrown84: the trail and the burst belong to the client copy (its own onUpdate and the S1A 17 of the tracker lane)
      rain: this.rainAt, // b83 rain83: a burning rocket in the rain fizzes
    });
  }
  tickLane(lane) {
    const dim = lane.dim, world = lane.world, mobs = lane.mobs;
    if (lane.balls.balls.length) {
      for (const b of [...lane.balls.balls]) this.credit(this.ownerOf(b), () => lane.balls.tickOne(world, b, this.targets(lane, b), (e, ball) => this.ballHit(mobs, e, ball), imp => this.pearlImpact(lane, imp)), b.ownerBody, lane);
      lane.balls.reap();
      for (const h of lane.balls.drain()) { // EntityEgg.onImpact: the chicks join the mob list before the mob events drain; a splash sound goes to the clients
        if (h.sound) this.fx.push({ k: 'sound', name: h.sound, x: h.position.x, y: h.position.y, z: h.position.z, volume: h.volume, pitch: h.pitch, dim });
        else if (!dim) for (let i = 0; i < h.chicks; i++) mobs.hatch(h.x, h.y, h.z, h.yaw);
      }
    }
    if (lane.potions?.projectiles.balls.length) this.tickPotions(lane);
    if (lane.arrows.list.length) {
      const arrows = lane.arrows, ctx = this.arrowCtx(lane);
      for (const a of [...arrows.list]) this.tickArrow(lane, a, ctx);
      arrows.reap();
      this.collectArrows(lane);
    }
    this.drainArrows(lane);
  }
  // b89 mobpackets89: the arrow pass of tickLane split in two, so ServerProjectiles.tickJoined can update the arrows a skeleton shot during the mobs' pass
  arrowCtx(lane) {
    const mobs = lane.mobs, targets = arrowTargets(this.targets(lane), false);
    const ctx = { targets, mobs: lane === this ? mobs : undefined, survival: null, player: null, igniteTnt: lane === this ? (x, y, z, shooter) => this.igniteBlockTnt(x, y, z, ctx.tntPlacer ?? (shooter && typeof shooter === 'object' ? shooter : null)) : undefined, /* b87 blast87: aob.a(ahb,III,sa) takes zc.c when it is an EntityLivingBase: a skeleton's burning arrow makes it the placer */ hitPlayer: (a, ref, dmg) => this.hitPlayer(a, ref, dmg, mobs), thornsOnShooter: (a, ref) => this.mobThornsOnShooter(a, ref, lane, mobs) };
    return ctx;
  }
  tickArrow(lane, a, ctx) {
    if (a.ownerName && !a.owner) { a.owner = this.playerByName(a.ownerName) ?? undefined; if (a.owner) a.shooter = 'player'; } // a saved arrow finds its shooter again
    ctx.hanging = this.hangingOf(lane.dim)?.arrowHost((a.ownerBody ?? this.ownerOf(a))?.survival?.creative); // b68 mppaintings; b91 credit91: EntityHanging.attackEntityFrom reads the old shooter's capabilities (the body's frozen flag)
    ctx.tntPlacer = a.ownerBody ?? this.ownerOf(a) ?? (a.shooter === 'player' && a.owner?.survival ? a.owner : null); // b103 credit103 (zc.c is the old EntityPlayerMP after a respawn or a logout, still an EntityLivingBase): its body or stale record is the placer, as for TNT already primed (b90). b86 blastcover86: BlockTNT.onEntityCollidedWithBlock (aob.a(ahb,III,sa), bytecode-read): a burning arrow's TNT has the shooter as placer
    this.credit(this.ownerOf(a), () => lane.arrows.tickOne(lane.world, a, ctx), a.ownerBody, lane);
  }
  drainArrows(lane) { for (const ev of lane.arrows.drain()) if (ev.sound && ev.position) this.fx.push({ k: 'sound', name: ev.sound, x: ev.position.x, y: ev.position.y, z: ev.position.z, volume: ev.volume ?? 1, pitch: ev.pitch ?? 1, dim: lane.dim }); }
  // EntityArrow.onCollideWithPlayer: a stuck, still arrow (pickup 1, or 2 for a Creative player) goes into the inventory of a player touching it, with the pop sound (queued by
  // Arrows.collect) and the S0D collect (`projCollect`: the arrow row and who took it).
  collectArrows(lane) {
    const q = Math.fround;
    for (const p of this.sim.players.values()) {
      if (p.dead || !p.survival || p.survival.health <= 0 || (p.dimension | 0) !== lane.dim || !lane.arrows.list.some(a => a.inGround)) continue;
      const was = lane.arrows.list.filter(a => !a.dead);
      if (!pickupPass(this.sim, lane, p, playerBox(p), (lane.dim ? this.dimState(lane.dim)?.vehicles : this.sim.vehicles)?.ridingBox?.(p) ?? null)) continue; // b73 mpriders73: the ridden box widens the pickup box; b74 mppickup74: with dropped items in reach, one pass in list order
      for (const a of was) if (a.dead) (this.collected ??= []).push({ i: this.id(a), by: p.id, dim: lane.dim, x: a.x, y: a.y, z: a.z });
    }
  }
  // b81 blast81: World.spawnEntityInWorld appends to loadedEntityList and World.updateEntities walks it by index, so primed TNT that joins during the entity pass (a chained
  // TNT block of a blast in the TNT pass or the mobs' tick, a burning arrow's TNT) has its first update in this same pass, after the entities before it; it used to wait a tick
  // and so explode one tick late. Called after the mobs and vehicles; TNT a late TNT's blast primes joins the loop too.
  tickJoined() {
    const done = this.tntTicked;
    if (!done) return;
    for (let fresh = this.primed.filter(e => !done.has(e)); fresh.length; fresh = this.primed.filter(e => !done.has(e)))
      for (const e of fresh) { done.add(e); tickOneTnt(this.sim.world, this.primed, e, { explode: (x, y, z, size, ctx) => this.explode(x, y, z, size, ctx), rain: this.rainAt, fizz: this.tntFizz }); }
  }
  // A burning arrow lights a TNT block (EntityArrow.onUpdate -> BlockTNT.onBlockDestroyedByPlayer): the block goes, a primed TNT appears.
  igniteBlockTnt(x, y, z, placer = null) { if (this.sim.world.set(x, y, z, 0)) this.prime(x + 0.5, y + 0.5, z + 0.5, true, { placer }); }
  // Explosion.doExplosionA / B (ServerMobs.explode: mobs, players, blocks, drops), then the clients' burst and the random.explode sound (World.newExplosion plays it).
  explode(x, y, z, size, ctx = {}) {
    this.sim.mobs.explode({ x, y, z, size, source: ctx.exploder ?? null });
    this.fx.push({ k: 'explode', x, y, z, size, ...(this.sim.mobs.takeS27?.(x, y, z, size) ?? { knock: null, blocks: null }) });
  }
  // EntityPotion.onImpact / EntityExpBottle.onImpact. The splash on mobs is WitchPotions.impact (it also queues the loot events the mobs' drain turns into orbs);
  // the players in range take the same splashImpact steps (instant health or harm, then the timed effects). The glass break goes to the clients as `splash`.
  tickPotions(lane = this) {
    const dim = lane.dim, mobs = lane.mobs, potions = this.potionsOf(lane), p = potions.projectiles, world = lane.world;
    for (const ball of [...p.balls]) {
      p.tickOne(world, ball, this.targets(lane, ball, true));
      for (const ev of p.drain()) {
        const from = mobs.events.length;
        this.credit(this.ownerOf(ball), () => {
          if (ev.potion) { const who = this.throwerBody(ball) ?? this.ownerOf(ball); potions.impact(ev.potion, null, null, who ? { x: who.position.x, z: who.position.z, name: who.name, held: who.survival?.held ?? null } : null); this.splashPlayers(ev.potion, lane, ball); } else if (ev.expBottle) potions.expImpact(ev.expBottle);
        });
        for (let i = from; i < mobs.events.length; i++) {
          const e = mobs.events[i];
          if (e.splashBreak) {
            this.fx.push({ k: 'splash', x: e.splashBreak.x, y: e.splashBreak.y, z: e.splashBreak.z, damage: e.splashBreak.damage, volume: e.volume, pitch: e.pitch, dim });
            mobs.events.splice(i--, 1); // the clients play the smash with the break (the S29 filter would drop `game.potion.smash`)
          } else if (dim && e.xp) { this.sim.serverItems.xp.spawn(e.xp, e.position); mobs.events.splice(i--, 1); } // the lane has no mob drain: the orbs go to this dimension's
        }
      }
    }
    p.reap();
  }
  splashPlayers({ x, y, z, damage, custom, owner, hit }, lane = this, ball = null) {
    const victims = [], who = ball && (this.throwerBody(ball) ?? this.ownerOf(ball));
    for (const pl of this.sim.players.values()) if (!pl.dead && pl.survival?.health > 0 && (pl.dimension | 0) === lane.dim) victims.push({ x: pl.position.x, y: pl.position.y, z: pl.position.z, width: 0.6, height: 1.8, undead: false, ref: pl, direct: hit === pl });
    // the thrower is the DamageSource's entity: a player (named, so the death message and the knockback have one) or the witch
    const from = who ? { x: who.position.x, y: who.position.y, z: who.position.z, type: 'player', isPlayer: true, name: who.name } : owner?.x !== undefined ? owner : undefined;
    for (const r of splashImpact(damage, { x, y, z }, victims, owner, custom)) {
      const s = r.ref.survival;
      for (const step of r.steps) { // in effect order: a custom list can heal and harm
        if (step.hurt > 0) this.sim.damagePlayer(r.ref, step.hurt, { name: 'magic', from, call: () => s.damage(step.hurt, 'magic', false, undefined, from) });
        if (step.heal > 0) s.heal?.(step.heal);
      }
      for (const e of r.effects) s.effects?.add({ id: e.id, duration: e.duration, amplifier: e.amplifier });
    }
  }

  // The snapshot of what `player` sees this tick: [] when nothing flies. Only the entities of the player's own dimension are sent.
  // b86 lanes86: arrows, thrown balls and potions of every lane (stand-in lanes too) are tracker rows now (`trk`, flush); the exact rows (`k: 'a'`, `k: 'b'`) are left for TNT and the balls below.
  snapshot(player) {
    const out = [], q = player.position, near = (e, range = NEAR) => (e.x - q.x) ** 2 + (e.z - q.z) ** 2 < range, dim = player.dimension | 0;
    if (dim !== this.dim) return out; // TNT, rockets and fireballs belong to this instance's dimension
    if (fast88.mode !== 'off' && noRows88(this.primed) && noRows88(this.mobs._fireballs?.list) && noRows88(this.mobs._golemBalls?.balls) && noRows88(this.mobs._skulls?.list)) return out; // b88 mpperf88: nothing flies, so the loops below add nothing (five array iterators per player before)
    // b84 mpthrown84: eyes (b64 mpend2 rows) and rockets are tracker rows now
    // b82 fireext82: `f` for a TNT whose moveEntity counter is above 0 (natively the copy's own counter: xw never sets flag 0) and for a burning rocket or eye (flag 0)
    for (const t of this.primed) if (near(t, NEAR_TNT)) out.push(setRowInfo({ k: 't', i: this.id(t), x: t.x, y: t.y, z: t.z, fuse: t.fuse, ...(t.fire > 0 ? { f: 1 } : {}) }, { data: 0, velocity: true, watch: 11, kinds: this.tntTracks.kinds(t) })); // b92 console92: /netstat info (net-row-info.js)
    for (const r of []) if (near(r)) out.push({ k: 'r', i: this.id(r), x: r.x, y: r.y, z: r.z, ...(r.fire > 0 ? { f: 1 } : {}) });
    for (const b of this.mobs._fireballs?.list ?? []) if (!b.dead && near(b)) out.push(setRowInfo({ k: 'b', i: this.id(b), kind: b.kind, x: b.x, y: b.y, z: b.z, scale: b.scale, ...skullWire(b), t: this.ballTracks.row(b) }, { data: b.owner ? 6 : 0, velocity: false, watch: 11 })); // b81 blast81: `t` the tracker packets the client copy flies on (fireball-copy.js); b82 mpball82: the angle fields a skull row has (skull-look.js)
    for (const b of this.mobs._golemBalls?.balls ?? []) if (!b.dead && near(b)) out.push(setRowInfo({ k: 'b', i: this.id(b), kind: b.kind, x: b.x, y: b.y, z: b.z }, { data: 0, velocity: true, watch: 11, kinds: this.golemTracks.kinds(b) })); // b66 mpgolems; b93 console93: its tracker packets: a snow golem's snowball
    for (const b of this.mobs._skulls?.list ?? []) if (!b.dead && near(b)) out.push(setRowInfo({ k: 'b', i: this.id(b), kind: 'witherSkull', x: b.x, y: b.y, z: b.z, vx: b.vx, vy: b.vy, vz: b.vz, blue: b.blue ? 1 : 0, ...skullWire(b), t: this.ballTracks.row(b) }, { data: b.owner ? 6 : 0, velocity: false, watch: 13 })); // b63: wither skulls; b81 mpcopies81: the angle bytes of the S0E and of this tick's look packet (skull-look.js); b81 blast81: `t` the tracker packets the copy flies on (fireball-copy.js)
    return out;
  }
  // b84 mpthrown84: the live entities of the tracker lane, with their OBJECT_KINDS names (b86 lanes86: of any lane; rockets, eyes and hooks belong to this instance's own)
  thrownList(lane = this) {
    const out = [];
    // b103 mpperf103: indexed loops over the live lists (same order, an entry pushed during the walk is still reached) and no literal array per ball; unflagged, as the b84 loops were
    const arrows = lane.arrows.list, balls = lane.balls.balls, potions = lane.potions?.projectiles.balls;
    for (let i = 0; i < arrows.length; i++) { const a = arrows[i]; if (!a.dead) out.push({ e: a, kind: 'arrow' }); }
    for (let i = 0; i < balls.length; i++) { const b = balls[i]; if (!b.dead && (b.kind === 'snowball' || b.kind === 'egg' || b.kind === 'enderPearl')) out.push({ e: b, kind: b.kind }); }
    if (potions) for (let i = 0; i < potions.length; i++) { const b = potions[i]; if (!b.dead && (b.kind === 'potion' || b.kind === 'expBottle')) out.push({ e: b, kind: b.kind }); }
    if (lane !== this) return out;
    for (const r of this.rockets.rockets) if (!r.dead) out.push({ e: r, kind: 'firework' });
    for (const e of this._eyes?.system.eyes ?? []) if (!e.dead) out.push({ e, kind: 'eyeOfEnder' });
    out.push(...this.sim.fishing?.trackList(this.dim) ?? []); // b85 mphook85: fishing hooks (64 / 5 / velocity, S0E type 90 with the angler's id)
    out.push(...fallingTrackList(this)); // b89 mpobjects89: falling blocks (160 / 20 / velocity, S0E type 70 with id | meta << 16; falling-lane.js)
    return out;
  }
  // b85 mphook85: the entity an arrow's S0E data names (its shooter): a player's id or a mob's wire id (the wire carries it as the row's `sh`).
  shooterRef(e) {
    const who = this.ownerOf(e);
    if (who) return { p: who.id };
    const m = e.shooter;
    if (m && typeof m === 'object' && typeof m.id === 'string' && m.id.startsWith('mob-')) return { m: Number(m.id.slice(4)) };
    return null;
  }
  // Called by the simulation's tick tail: queues dispEnts / dispFx / projCollect on each player (`dispOut`, sent by server.js). A player who just saw entities gets one empty
  // snapshot to clear them. Every effect carries its dimension (`dim`, 0 when absent) and goes only to the players of that dimension.
  flush() {
    for (const lane of this.lanes) this.drainArrows(lane); // a skeleton's shot (made during the mobs' tick) is heard in the tick it was made
    const fx = this.fx.splice(0), taken = (this.collected ?? []).splice(0);
    const fireballs = this.mobs._fireballs?.list, skulls = this.mobs._skulls?.list; // b103 mpperf103: the two lists walked in place, no spread copy (the copy was only a snapshot; skullEntry adds nothing to either list)
    if (fireballs) for (let i = 0; i < fireballs.length; i++) { const b = fireballs[i]; if (!b.dead) b.track ??= skullEntry(b); }
    if (skulls) for (let i = 0; i < skulls.length; i++) { const b = skulls[i]; if (!b.dead) b.track ??= skullEntry(b); } // b81 mpcopies81: the S0E angles of the join (a ball that never ran the tickOne hooks)
    this.tntTracks.update(this.primed); // b92 console92
    this.golemTracks.update(this.mobs._golemBalls?.balls ?? []); // b93 console93: a snowball entry per golem ball (64 / 10 / velocity), after the entity pass
    this.ballTracks.update([...(this.mobs._fireballs?.list ?? []), ...(this.mobs._skulls?.list ?? [])]); // b81 blast81: the balls' shared tracker entries, after the entity pass; b82 mpball82: the one entry also sends the look packets and the burning flag's S1C (fireball-copy.js), and sets `lookSent` for skullWire
    // b84 mpthrown84: the tracker lane; b86 lanes86: one per lane, each sending only to the players of its own dimension
    const trk = new Map(), tracks = new Map();
    for (const lane of this.lanes) {
      const dim = lane.dim | 0, here = new Map(), t = this.tracksOf(lane);
      if (fast88.mode !== 'off') this.sim.players.forEach((p, id) => { if ((p.dimension | 0) === dim) here.set(id, p); }); // b88 mpperf88: Map.forEach, the same order without an entry pair per player
      else for (const [id, p] of this.sim.players) if ((p.dimension | 0) === dim) here.set(id, p);
      trk.set(dim, t.update(this.thrownList(lane), here)); tracks.set(dim, t);
    }
    for (const p of this.sim.players.values()) {
      const dim = p.dimension | 0;
      if (dim !== this.dim && !this.extra.has(dim)) continue; // b62: each dimension's instance serves its own players (a stand-in lane, until that dimension's instance adopts it)
      const ents = this.snapshot(p), events = fx.filter(e => ((e.dim ?? this.dim) | 0) === dim && (e.k === 'explode' ? s27Reaches(e, p.position) : (e.x - p.position.x) ** 2 + (e.z - p.position.z) ** 2 < NEAR)).map(e => e.k === 'explode' ? s27Of(e, p) : e);
      const msgs = p.dispOut ??= [];
      const rows = trk.get(dim)?.get(p.id) ?? null, live = !!tracks.get(dim)?.tracking(p.id);
      if (ents.length || p.dispSeen > 0 || rows || live) msgs.push({ type: 'dispEnts', ents, ...(rows || live ? { trk: rows ?? [] } : {}) }); // b84: while a copy exists the client needs a message each tick to update it
      p.dispSeen = ents.length ? (ents.some(e => e.t) ? 2 : 1) : Math.max(0, (p.dispSeen | 0) - 1); // b81 blast81: a ball's copy runs two more updates after its row is gone (fireball-copy.js), so two empty snapshots
      if (events.length) msgs.push({ type: 'dispFx', events });
      const got = taken.filter(c => c.dim === dim && (c.x - p.position.x) ** 2 + (c.z - p.position.z) ** 2 < NEAR);
      if (got.length) msgs.push({ type: 'projCollect', taken: got.map(c => ({ i: c.i, by: c.by, x: c.x, y: c.y, z: c.z })) });
    }
  }

  // ---- b62: saved with the world. Arrows (stuck ones too: Arrows.serialize), thrown balls and potions of every lane, each with its shooter's name (so a pearl or an arrow keeps
  // its owner across a restart while that player is online). Primed TNT, rockets and fireballs are not saved here.
  save() {
    this.restorePotions();
    const lanes = {}, all = [...this.lanes, ...[-1, 1].map(d => this.dimState(d)?.dispense).filter(o => o && o !== this)]; // b62 lead: the Nether instance's lane is saved here
    for (const lane of all) {
      const arrows = lane.arrows.list.filter(a => !a.dead), balls = lane.balls.balls, potions = lane.potions?.projectiles.balls.filter(b => !b.dead) ?? [], more = lane.extrasOut ? lane.extrasOut() : lane.pending ? ((({ tnt, rockets, fireballs }) => Object.fromEntries(Object.entries({ tnt, rockets, fireballs }).filter(([, v]) => v)))(lane.pending)) : null; // a stand-in lane re-saves what it holds
      if (!arrows.length && !balls.length && !potions.length && !(more && Object.keys(more).length)) continue;
      const names = list => list.map(e => this.ownerOf(e)?.name ?? e.ownerName ?? null), tag = (rows, list) => rows.map((r, i) => { const n = names(list)[i]; return n ? { ...r, by: n } : r; });
      lanes[lane.dim] = { arrows: lane.arrows.serialize() /* b89 credit89: EntityArrow.writeEntityToNBT (zc.b(dh), bytecode-read) writes no shooter, so a reloaded arrow is nobody's */, balls: tag(lane.balls.serialize(), balls), potions: tag(lane.potions?.serialize() ?? [], potions), ...more };
    }
    return Object.keys(lanes).length ? { version: 1, lanes } : null;
  }
  // b63 (mpprojectiles2): what an instance (not a stand-in lane) also writes. EntityTNTPrimed saves only `Fuse` (a byte; bytecode-read xw) next to Pos and Motion, so a reloaded
  // TNT has no placer; EntityFireworkRocket its Life, LifeTime and FireworksItem; EntityFireball xTile/yTile/zTile/inTile/inGround and `direction` (the motion; ze, bytecode-read), a
  // large one ExplosionPower, and no shooter. The records are the browser save's (main.js `active.tnt`, FireworkRockets.serialize, Fireballs.serialize), so single player and
  // the server read one format. Null when there is nothing to write.
  extrasOut() {
    const tnt = this.primed.filter(e => e.fuse > 0).map(e => ({ x: e.x, y: e.y, z: e.z, vx: e.vx, vy: e.vy, vz: e.vz, fuse: e.fuse, fire: e.fire | 0, ...entityBaseSave(e) })), rockets = this.rockets.rockets.filter(r => !r.dead).length ? this.rockets.serialize() : null,
      own = this.dim ? this.dimState(this.dim)?.mobs?.mobs : this.sim.mobs?.mobs, fireballs = [...(own?._fireballs?.serialize(this.dim) ?? []), ...(own?._skulls?.serialize(this.dim) ?? [])], out = {}; // b64: wither skulls (kind witherSkull) ride the same list, as the browser save's `active.fireballs`; dimState covers the Nether and the End (mpend2)
    if (tnt.length) out.tnt = tnt;
    if (rockets) out.rockets = rockets;
    if (fireballs.length) out.fireballs = fireballs;
    const eyes = this._eyes?.serialize(); if (eyes) out.eyes = eyes; // b64 mpend2
    return Object.keys(out).length ? out : null;
  }
  restoreExtras(d) {
    if (!d || typeof d !== 'object') return;
    for (const t of (Array.isArray(d.tnt) ? d.tnt : []).slice(0, 4096)) {
      if (!t || ![t.x, t.y, t.z, t.vx, t.vy, t.vz, t.fuse].every(Number.isFinite)) continue;
      this.primed.push(Object.assign(primeTnt(t.x, t.y + TNT_Y_OFFSET, t.z, { fuse: t.fuse }), { vx: t.vx, vy: t.vy, vz: t.vz, fire: Number.isInteger(t.fire) ? t.fire : 0 }, entityBaseRestore(t)));
    }
    if (d.eyes) this.eyeSystem.load(d.eyes); // b64 mpend2
    if (d.rockets) { const tmp = new FireworkRockets(); tmp.load(d.rockets); this.rockets.rockets.push(...tmp.rockets); if (d.rockets.random) this.rockets.random.restore(d.rockets.random); }
    if (Array.isArray(d.fireballs) && d.fireballs.length) this.pendingFireballs = d.fireballs; // the mobs (its owners' world) are built after this object: restored on the first tick
  }
  restorePotions() {
    if (!this.pendingPotions || !this.sim.mobs) return;
    const rows = this.pendingPotions; this.pendingPotions = null;
    const lane = this.potionsOf(this); lane.load(rows);
    lane.projectiles.balls.forEach((b, i) => { const n = rows[i]?.by; b.ownerName = typeof n === 'string' && n.length <= 16 ? n : undefined; });
  }
  restoreFireballs() {
    if (!this.pendingFireballs) return;
    const list = this.pendingFireballs, mobs = this.dim ? this.dimState(this.dim)?.mobs?.mobs : this.sim.mobs?.mobs; // this dimension's own mobs only
    if (!mobs) return;
    this.pendingFireballs = null;
    mobs.fireballs.load(list, this.dim);
    mobs.skulls.load(list, this.dim); // b64: EntityWitherSkull saves the fireball fields only (the blue flag is the port's own record, as in the browser save)
  }
  load(saved) {
    if (!saved || typeof saved !== 'object' || !saved.lanes) return;
    for (const [key, d] of Object.entries(saved.lanes)) {
      const dim = Number(key);
      if (!(dim === 0 || dim === -1 || dim === 1) || !d) continue; // the Overworld, the Nether (b62 lead: -1) and the End (b64 mpend2: 1)
      const lane = this.laneFor(dim), rows = Array.isArray(d.arrows) ? d.arrows : [], balls = Array.isArray(d.balls) ? d.balls : [], potions = Array.isArray(d.potions) ? d.potions : [];
      lane.arrows.load(rows); lane.balls.load(balls);
      if (lane === this && !this.sim.mobs) this.pendingPotions = potions; // b63: the server's mobs (the potions' world) do not exist yet while the simulation builds this object; restorePotions runs on the first tick
      else this.potionsOf(lane).load(potions);
      if (lane.restoreExtras) lane.restoreExtras(d); else lane.pending = d; // b63: a stand-in lane keeps them for the dimension's instance (adopt)
      const name = (row) => (typeof row?.by === 'string' && row.by.length <= 16 ? row.by : undefined);
      // b89 credit89: an arrow's `by` (written before batch 89) is ignored; native arrow NBT has no shooter (zc.a(dh) reads none), so it keeps make()'s null shooter
      lane.balls.balls.forEach((b, i) => { b.ownerName = name(balls[i]); });
      if (lane.potions) lane.potions.projectiles.balls.forEach((b, i) => { b.ownerName = name(potions[i]); });
    }
  }
}
// b62 lead: the dimension's instance (built with the Nether) takes over the stand-in lane a save left (`extra`).
ServerDispense.prototype.adopt = function (inst) {
  const dim = inst.dim | 0, lane = this.extra.get(dim);
  if (!lane || inst === this) return;
  this.extra.delete(dim);
  inst.arrows.list.push(...lane.arrows.list); inst.balls.balls.push(...lane.balls.balls);
  if (lane.potions) inst.potionsOf(inst).projectiles.balls.push(...lane.potions.projectiles.balls);
  if (lane.pending) inst.restoreExtras(lane.pending); // b63: its saved TNT, rockets and fireballs
};
const laneBusy = lane => lane.arrows.list.length + lane.balls.balls.length + (lane.potions?.projectiles.balls.length ?? 0) > 0;
