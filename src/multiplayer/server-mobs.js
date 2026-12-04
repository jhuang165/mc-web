// Mobs of the dedicated world (batch 59 mpmobs). One EntityWorld (src/entities.js, the simulation single player uses) runs on the server's world.
// Every server player is a target: before each mob updates, `EntityWorld.beforeMob` points the AI's player at the nearest one (World.getClosestPlayerToEntity).
// Each player has an own MobTracker (src/entity-tracker.js); only its server half runs (entries, S0F spawn, S14..S18 moves, S19 head, S12 velocity, S13 destroy), and the
// packets go to that player as `{ type: 'mobs', packets }`. The client (remote-mobs.js) replays them on ClientEntity copies and the existing MobRenderer draws them.
// Natural spawning runs ONCE per world tick over the union of every player's 17 x 17 chunk window (SpawnerAnimals.findChunksForSpawning, aho.a: bytecode-read, `spawnPass`),
// the cap scaled by the union's size / 256. Mob damage to players goes through `host.damagePlayer(player, amount, source)`; the player-state track replaces its no-op.
// Batch 60: the server's own sounds (S29), status 2 / 3 / 18 (S19) for the clients' hurt and death sounds and hearts, experience orbs of a kill (server-items.js), knockback on the
// hit player (`knock`), and one velocity / airBorne flag for every watcher (`track`). Not connected: other mob types, riding, leads, and the contents of a chest a creeper's blast breaks.
import { ServerInhabited, serverLocalDifficulty } from './server-inhabited.js'; // b108 mobrec108
import { serverCopyOf } from './server-copy-step.js'; // b82 mpplace82
import { fast85 } from '../mpperf85-fast.js'; // b85 mpperf85
import { fast86, fail86, seqOrder, seqScratch, seqDone, plainPacket, wireNum, parsedState, samePacket, stateDiffs86 } from '../mpperf86-fast.js'; // b86 mpperf86
import { fast87, fail87, shareDone } from '../mpperf87-fast.js'; // b87 mpperf87
import { fast88 } from '../mpperf88-fast.js'; // b88 mpperf88
import { stateDiffs } from '../mpperf77-fast.js'; // b77 mpperf77
import { nearestView, mobStateJson, dropViewList } from '../mpperf79-fast.js'; // b79 mpperf79
import { EntityWorld, SPAWN_RUNAWAY_GUARD } from '../entities.js';
import { MobTracker, packetSeq } from '../entity-tracker.js';
// b87 mpperf87: a packet's stamp and destinations through its entry (a SharedEntry keeps them beside its packets; packetSeq and `dest` otherwise)
const seqOf87 = (pk, en) => (en.entry.seqOf !== undefined ? en.entry.seqOf(pk) : packetSeq(pk));
const destOf87 = (en, pk) => (en.entry.destOf !== undefined ? en.entry.destOf(pk) : en.entry.dest.get(pk));
import { SharedMobTracker } from './server-mob-entries.js';
import { removedAtSpawn } from './server-properties.js'; // b69 serverprops
import { EntityIds } from '../entity-ids.js';
import { drainMobEvents } from '../living-simulation.js';
import { explosionBlocks, explosionOutcome, explosionResistance, explosionImpact } from '../explosion.js';
import { holdExplosionPops, releaseExplosionPops } from '../explosion-pops.js'; // b109 support109
import { JavaRandom } from '../java-random.js';
import { mobRows, nonLivingRows, tntRows, finishBlastRows } from '../explosion-simulation.js';
import { blastNear, runBlastRows } from '../explosion-extras.js'; // b83 blastorder83
import { livingEyeHeight } from '../ai.js';
import { CRYSTAL_EYE_HEIGHT } from '../ender-crystal.js'; // b89 mpobjects89
import { serverCritical, sendCritFx } from './server-crit-fx.js'; // b73 particles73
import { useEntityInReach } from './use-entity-reach.js'; // b70 mpclicks
import { serverPosY, serverEyeY, SLEEP_BOX } from '../sleeper-eye.js'; // b68 fixes68: a lying player's posY, eye and 0.2 box
import { entityBox, isWet, canSeeSky } from '../weather.js';
import { hurtOf, deathOf } from '../entities.js';
import { maxHealthOf } from '../mob-riding.js'; // b77 mphorseclient77
import { drainKnockback } from '../player-knockback.js';
import { blastKnockback } from '../armor-enchantments.js'; // b78 mpexplosion78
import { attackerSlowdown } from './server-attack-slowdown.js';
import { findChunksForSpawning, chunkPairHash } from '../spawner-animals.js';
import { skylightSubtracted, celestialAngle } from '../lighting.js';
import { PEACEFUL } from '../difficulty.js';
import { PHYSICS, raycast, FIRE, opaqueCube } from '../world.js';
import { makeStack } from '../inventory.js';
import { serverAnimalUse } from './animal-use.js';
import { entityUseHooks } from './server-use-entity.js'; // b75 mpusesweep75
import { resolveOwner, unkeyed, claim as stampOwner, ownedBy, stampLegacy } from './server-owners.js'; // b63
import { installServerWither, boundedSkullResistance } from './server-wither.js'; // b63 mpwither
import { DRAGON_KINDS, installServerDragon, dragonReach } from './server-dragon.js'; // b64 mpdragon
import { VILLAGE_KINDS, installServerVillagers } from './server-villagers.js'; // b66 mpvillage
import { GOLEM_KINDS, installServerGolems } from './server-golems.js'; // b66 mpgolems
import { fast100, fail100 } from '../mpperf100-fast.js'; // b100 mpperf100 (b100 lead: fail100 is used by the verify check)
import { skullEntry } from './skull-look.js'; // b82 mpball82: the fireballs' join angles (fireballWatch)

// The kinds the server keeps and the client has a copy for. Batch 61 added every natural Overworld spawn of 1.7.10: enderman, slime, witch, cave spider (the spawner and spider
// jockeys only), squid, bat, wolf, ocelot, horse and mooshroom. Zombie villagers and baby zombies are zombies with flags (mobState). Keep it a plain Set: other tracks union into it.
export const SUPPORTED = new Set(['pig', 'cow', 'sheep', 'chicken', 'zombie', 'skeleton', 'creeper', 'spider', 'enderman', 'slime', 'witch', 'cave_spider', 'squid', 'bat', 'wolf', 'ocelot', 'horse', 'mooshroom', 'pigman', 'ghast', 'magma_cube', 'blaze', 'wither_skeleton', 'wither']); // b63: the wither (server-wither.js); b62: the Nether's kinds (Overworld spawn lists never name them)
for (const k of VILLAGE_KINDS) SUPPORTED.add(k); // b66 mpvillage: villagers and the village's iron golems (server-villagers.js)
for (const k of DRAGON_KINDS) SUPPORTED.add(k); // b64 mpdragon: the Ender Dragon and the End crystals (the End's mobs)
for (const k of GOLEM_KINDS) SUPPORTED.add(k); // b66 mpgolems: iron and snow golems, silverfish
SUPPORTED.add('giant'); // b82 entities82: the giant (summon, spawners and region data only, as natively; the client draws it with MobRenderer's scaled zombie)
export const MOB_LIMIT = SPAWN_RUNAWAY_GUARD; // b73 mpspawn73: no flat cap any more (native has none); only the runaway guard. Natural spawning is limited per type by max * chunks / 256 (spawnPass), the wire per player by range (the trackers)
const ELIGIBLE = 17; // SpawnerAnimals' chunk window around one player (entities.js ELIGIBLE_CHUNKS is 17 x 17)
const num = e => Number(String(e.id).replace(/^mob-/, ''));
// One mob's state resend in track: the watcher's known string, then the packet (b86 mpperf86: the parse cached per string). b88 mpperf88: a module function, so track's
// index loop and its reference for-of share the body.
function stateRow(v, out, e, s, q86, m86) {
  v.known.set(e, s);
  if (!q86) out.push({ type: 'state', i: num(e), ...JSON.parse(s) });
  else { const c = { type: 'state', i: wireNum(e, num), ...parsedState(s) }; if (m86 === 'verify' && !samePacket(c, { type: 'state', i: num(e), ...JSON.parse(s) })) fail86('state packet'); out.push(c); }
}

// The HashMap<ChunkCoordIntPair, Boolean> SpawnerAnimals fills for ALL players (aho.a, bytecode-read): per player in list order, dx outer and dz inner over -8..8; an inner chunk is put as
// false (overriding an edge put of an earlier player), an edge chunk as true only when the key is missing. `capacity` is the table size kept since the last clear (the default map
// starts at 16 and doubles when size > 0.75 * capacity; clear() keeps the table). Iteration is by bucket, then insertion order. `centres`: [chunkX, chunkZ] per player in the
// port's chunk coordinates, `ox`/`oz` the origin shift to native ones. Returns { order: [[cx, cz, edge]] (port coordinates), size, capacity }.
export function unionChunkOrder(centres, ox = 0, oz = 0, capacity = 16) {
  const seen = new Map(), rows = [];
  for (const [pcx, pcz] of centres) for (let dx = -8; dx <= 8; dx++) for (let dz = -8; dz <= 8; dz++) {
    const nx = pcx + ox + dx, nz = pcz + oz + dz, edge = dx === -8 || dx === 8 || dz === -8 || dz === 8, k = nx * 4294967296 + nz, row = seen.get(k);
    if (!row) { const r = { nx, nz, edge, at: rows.length }; seen.set(k, r); rows.push(r); } else if (!edge) row.edge = false;
  }
  while (rows.length > capacity * 0.75) capacity *= 2;
  for (const r of rows) { const h = chunkPairHash(r.nx, r.nz); r.bucket = (h ^ (h >>> 16)) & (capacity - 1); }
  rows.sort((a, b) => a.bucket - b.bucket || a.at - b.at);
  return { order: rows.map(r => [r.nx - ox, r.nz - oz, r.edge]), size: rows.length, capacity };
}

// The tracker EntityWorld holds: it exists only so tickMobs finds one. The per-player trackers below do the real work.
class IdleTracker extends MobTracker { update() {} takeFx() { return []; } }

// What a client copy needs beyond the tracker's packets (the watched flags the renderer reads). Small and comparable as a string.
export function mobState(e) {
  const s = {};
  if (e.health <= 0) s.dead = 1;
  if (e.hurt > 0) s.hurt = 1;
  if (e.growingAge < 0) s.baby = 1;
  if (e.burn > 0 || e.fire > 0) s.burn = 1;
  // b61: the watched objects the renderers of the other kinds read (EntityEnderman 16/17/18, EntitySlime 16, EntityWolf 16/18/19, EntityOcelot 16/18, EntityHorse type and variant, EntityZombie villager)
  if (e.type === 'zombie' && e.villager) s.villager = 1;
  if (e.type === 'villager') s.prof = e.profession | 0; // b66: watcher 16, the profession the renderer picks the skin by
  if (e.type === 'enderman') { if (e.carried) { s.carried = e.carried; s.carriedData = e.carriedData || 0; } if (e.screaming) s.screaming = 1; }
  if (e.type === 'slime' || e.type === 'magma_cube') s.size = e.size ?? 1;
  if (e.type === 'witch' && e.held) s.held = { id: e.held.id, damage: e.held.damage || 0 };
  if (e.type === 'wolf') { s.tamed = e.owner ? 1 : 0; if (e.angry) s.angry = 1; if (e.sitting) s.sitting = 1; s.collar = e.collar ?? 14; s.hp = Math.ceil(e.health); }
  if (e.type === 'ocelot') { s.cat = e.catType | 0; if (e.owner) s.tamed = 1; if (e.sitting) s.sitting = 1; if (e.sneaking) s.sneaking = 1; if (e.sprinting) s.sprinting = 1; }
  if (e.type === 'horse' && e.horse) s.horse = { type: e.horse.type | 0, variant: e.horse.variant | 0, armor: e.horse.armor | 0, saddled: e.horse.saddled ? 1 : 0, chested: e.horse.chested ? 1 : 0, tame: e.horse.tame ? 1 : 0, hp: Math.ceil(e.health), max: maxHealthOf(e, e.horse.maxHealth) }; // b77 mphorseclient77: tame (the inventory key, click prediction), the health row of a rider
  if (e.type === 'bat' && e.batHanging) s.hang = 1;
  if (e.type === 'sheep') { s.color = e.color ?? 0; if (e.sheared) s.sheared = 1; }
  if (e.type === 'pig' && e.saddled) s.saddled = 1; // b61: the saddle on the model (set by the saddle item; riding is mpvehicles)
  if (e.type === 'wither') { const q = a => [a?.[0] ?? 0, a?.[1] ?? 0].map(v => Math.round(v * 2) / 2); s.hy = q(e.headYaw); s.hpi = q(e.headPitch); } // b63: the side heads' angles (watchers 17 / 18 name targets natively; the copy has no targets to turn to). Health and Invul travel in S1C (copy-meta.js)
  if (e.type === 'creeper') { s.fuse = e.fuseTime ?? 0; s.last = e.lastActive ?? 0; if (e.powered) s.powered = 1; }
  return s;
}

export class ServerMobs {
  // `host` is the DedicatedSimulation: world, weather, light, items, `darkness`, `ticks`, `damagePlayer(player, amount, source)`.
  constructor(host, saved = null, { naturalSpawning = true, legacyOwner = null, inhabited = null } = {}) {
    this.host = host;
    const world = host.world;
    // undefined list: EntityWorld.seedAnimals, the opening animals of a finite world below generation 11; a saved list (even empty) is restored as it was
    const list = Array.isArray(saved) ? saved.filter(r => SUPPORTED.has(r?.type)) : (host.rules?.spawnAnimals === false ? [] : undefined); // b69 serverprops: spawn-animals false seeds no opening animals (WorldServer.a(Entity, boolean) removes them)
    const mobs = this.mobs = new EntityWorld(world, list, undefined, new EntityIds(), { reload: Array.isArray(saved) }); // b95 portals95: the server builds its mobs once, from the saved world at start: a real load, port-only transients start over
    stampLegacy(mobs.entities, legacyOwner); // b63: wolves and ocelots tamed in a single-player save belong to the named player
    mobs.tracker = new IdleTracker();
    mobs.naturalSpawning = false; // run per player below (`spawn`)
    this.spawning = naturalSpawning;
    mobs.entities = mobs.entities.filter(e => SUPPORTED.has(e.type));
    mobs.isDaytime = () => host.darkness < 4;
    mobs.canSeeSky = (x, y, z) => canSeeSky(world, x, y, z);
    mobs.isRaining = () => host.weather.isRaining();
    mobs.isThundering = () => host.weather.isThundering();
    mobs.wet = (e, height) => isWet(host.weather, world, e, height);
    mobs.worldRandom = host.weather.random;
    host.inhabitedAnchor ??= host.ticks ?? 0; // b109 inhabit109: PlayerManager.h starts at the world's age when the server starts (a lazily built dimension shares it)
    this.inhabited = new ServerInhabited({ saved: inhabited, anchor: host.inhabitedAnchor, origin: () => [world.originX || 0, world.originZ || 0] }); // b108 mobrec108: World.func_147462_b (local difficulty) for spawns, eggs and spawners; it read 0 here before
    mobs.localDifficulty = (x, y, z) => serverLocalDifficulty(mobs.difficulty, host.time ?? 0, this.inhabited, world.height ?? 256, x, y, z);
    mobs.lightAt = (x, y, z) => host.light.level(x, y, z, host.darkness);
    mobs.skyLightAt = (x, y, z) => host.light.skyAt(x, y, z);
    mobs.thunderLightAt = (x, y, z) => host.light.level(x, y, z, 10);
    mobs.fullLightAt = (x, y, z) => host.light.level(x, y, z, 0);
    mobs.dimensionBlockLight = (x, y, z) => host.light.blockAt(x, y, z);
    mobs.lightSubtracted = () => host.darkness;
    mobs.spawnLightAt = (x, y, z) => host.light.level(x, y, z, host.spawnDarkness ?? host.darkness); // b90 tiles90: SpawnerAnimals reads the previous tick's skylightSubtracted (WorldServer.tick runs it before calculateSkylightSubtracted)
    mobs.spawnSubtracted = () => host.spawnDarkness ?? host.darkness;
    mobs.loadTotalTime(host.ticks ?? 0);
    mobs.explodeInline = ev => { this.explode(ev.explode); const e = ev.explode; this.burst(e.x, e.y, e.z, e.size); }; // b79 explfx79: a creeper's blast inside its own update sends its S27 and sound too (it used to leave only the knock record behind)
    Object.defineProperty(mobs, 'lootItems', { get: () => host.items }); // b78 loot78: EntityLiving.onLivingUpdate's pickup loop sees the server's item entities (host.items is built after this object)
    // b79 mplanes79: EntityLiving.onLivingUpdate's pickup calls onItemPickup, so the tracker sends S0D (collect) with the mob as collector: the row carries the mob's wire id and its place
    // (the client has no player to fly the item to). The list is the lane's (`host.serverItems.taken`; the Nether's and the End's hosts point it at their own list).
    mobs.itemPickedUp = (e, item) => { if (item?.eid != null) host.serverItems.taken.push({ i: item.eid, by: null, mob: num(e), at: { x: e.x, y: e.y, z: e.z } }); };
    // b79 spswing79: sw.e, the mob picks a thrown diamond up. b80 mpcmd80 (bytecode-read sw.e, ahb.a(String)): the thrower is looked up by name in the MOB's world
    // (World.getPlayerEntityByName walks that WorldServer's playerEntities), so only a player of this dimension (`views`) gets it; there is no collector or owner check.
    mobs.thrownDiamond = (name) => { const q = [...this.views.values()].map(v => v.player).find(x => x.name === name); if (q) host.achievements?.award(q, 'diamondsToYou'); };
    mobs.spawnLoot = events => { for (const ev of events) { if (ev.drop) host.items.dropMob(ev.drop, ev.count, ev.position, ev.damage, ev); if (ev.xp) host.serverItems.xp.spawn(ev.xp, ev.position, ev.xpWhole); } }; // the orbs of a kill (b60), sent by server-items.js tickFields
    this.statuses = []; // S19 entity status of this tick: { e (live mob), status }
    this.capacity = 16; // the eligibleChunksForSpawning table size (grows with the union, never shrinks)
    this.pass = null;
    // b108 mpobjects108 (bytecode-read ahb.h 323..360 and ahb.g(mount)): a rider on a boat or cart (a mount outside the mob tracker) is skipped at its own place and updated, with its
    // sv.h equipment check, right after its mount's update: its S04 stands where the loop reaches the mount's place (assigned at the first mob listed after it, else it keeps the tracker flush).
    mobs.beforeMob = (e) => {
      this.target(e);
      const g = this.tracker.gearNow;
      if (!g) return;
      const at = (x) => mobs.orderSeqs?.get(x), outside = (x) => { const m = x.ridingEntity; return m && !this.tracker.entries.has(m) && !mobs.walkOf?.has(m) /* b109: a walked mount updates its rider right after it, so this turn IS the mount's place */ && at(m) !== undefined ? at(m) : undefined; };
      const mine = at(e);
      if (mine !== undefined) for (const [r, v] of g) if (v < 0 && r !== e) { const q = outside(r); if (q !== undefined && q < mine) g.set(r, mobs.statusSeq | 0); }
      if (g.has(e) && outside(e) === undefined) g.set(e, mobs.statusSeq | 0); // b106 mpobjects106: where in the status order this mob's update begins (its S04 goes out there)
    };
    host.achievements?.watchMobs(mobs); // b60: killEnemy, snipeSkeleton, overkill for the attacker of the moment
    host.stats?.watchMobs(mobs); // b63 mpstats: kills, damage dealt, animalsBred for the attacker of the moment
    mobs.mobStatus = (e, status) => this.status(e, status);
    // b61: EntityAIMate.spawnBaby credits the player who fed the parents (func_146083_cb): breedCow goes through the same watcher as a kill does, with `attacker` set for the call.
    const born = mobs.spawnBaby;
    mobs.spawnBaby = function (a, b) {
      const who = host.players?.get(a.breeder ?? b.breeder), ach = host.achievements, was = ach?.attacker;
      if (who && ach) ach.attacker = who;
      try { return born.call(this, a, b); } finally { if (ach) ach.attacker = was; }
    };
    // b62: the puppy or kitten of a tamed parent belongs to the parent's owner (EntityTameable.func_152115_b(parent owner UUID)); puppyFields / kittenFields only copy the flag.
    const made = mobs.makeBaby;
    mobs.makeBaby = function (a, b) { const baby = made.call(this, a, b); if (baby?.owner && a.ownerUuid) baby.ownerUuid = a.ownerUuid; return baby; };
    installServerVillagers(this); // b66 mpvillage: reputation by player name, the village's player lookup
    installServerDragon(this); // b64 mpdragon: the dragon sees every player of its world
    installServerGolems(this, MOB_LIMIT); // b66 mpgolems: golem statuses, silverfish puffs
    installServerWither(this); // b63: wither skulls aim at the nearest player, killWither for the players near a dying wither
    this.fireballWatch(); // b62: a ball sweeps the player nearest to it, and a punched ball credits its puncher
    const rules = host.rules; this.tracker = new SharedMobTracker(rules?.chunkRadius ?? 10); if (rules) this.tracker.limit = rules.trackerLimit; // b69 serverprops: view-distance (chunk radius clamped 3..20, tracker limit from the raw value) // b61: the world's one EntityTracker (server half)
    this.tracker.placeOf = (x) => this.mobs.orderSeqs?.get(x); // b107 mpobjects107: a rider's mount outside the tracker (boat, cart) keeps its place in the world's list
    this.tracker.updates = (e) => !e.removedNow && this.mobs.isActive(e); // b107 mpobjects107: EntityWorld.tick skips these mobs, so their equipment check (sv.h) does not run
    this.tracker.birthList = () => this.mobs.entities; // b89 mobpackets89: the spawn state of mobs without an entry (server-mob-entries.js beforePass)
    this.views = new Map(); // player id -> { player, view (the AI's PlayerView), survival (the AI's adapter), tracker, known }
    this.probe = { x: 0, y: 0, z: 0 };
  }
  // b62: EntityFireball.onUpdate sweeps ONE player box here (`ai.player`, the view the last mob used). Before each ball updates the view nearest to the ball is chosen (the
  // server world's getClosestPlayer-style aim), and a ball a player punched (`punchedBy`) is updated as that player's, so the kill goes to them (the `ghast` achievement).
  fireballWatch() {
    const fb = this.mobs.fireballs, tickOne = fb.tickOne.bind(fb), impact = fb.impact.bind(fb), ach = this.host.achievements;
    fb.tickOne = b => { b.track ??= skullEntry(b); this.target(b); return tickOne(b); }; // b82 mpball82: the entry's S0E angles at the join, as the skulls (skull-look.js)
    fb.impact = (b, hit) => {
      const victim = this.useHit(hit); // b64: the player the sweep found is the one hurt
      // b101 credit101 (bytecode-read ze.a(ro, F), zg.a, mw.a(ro, F)): a deflected ball's shooter is its puncher, so the hit on a player is "fireball" with him as source entity (death message, playerKills)
      // and goes through damagePlayer: the pvp rules (EntityPlayerMP.attackEntityFrom refuses a player source when PvP is off) and the spawn protection.
      fb.playerBallHit = (ball, t, n) => { const who = ball.punchedBy, p = victim ?? [...this.views.values()].find(v => v.view === t.view)?.player, from = who && this.host.pvpRules?.fromOf?.(who), s = p?.survival; return !!s && this.host.damagePlayer(p, n, { name: 'fireball', from, call: () => s.damage(n, 'fireball', true, 'fireball', from) }) !== false; };
      const who = b.owner === 'player' ? b.punchedBy : null, v = who && (who.corpseOf ? this.corpseView(who) : this.views.get(who.id)), was = ach?.attacker; // b90 credit90: a dead body's ball keeps the body
      if (v) { this.use(v); if (ach) ach.attacker = who.corpseOf ?? who; }
      try { return impact(b, hit); } finally { if (v && ach) ach.attacker = was; }
    };
  }
  // b62: a left click at a ghast's fireball (EntityFireball.attackEntityFrom, ze.a): the ray of getMouseOver (3 blocks in Survival, 6 in Creative, nearer than the first block) picks the ball
  // and the player's look deflects it; `punchedBy` makes the kill of a ghast with it theirs (the `ghast` achievement, fireballWatch). True when a ball was hit (the click is used up).
  punchBall(p, look = p) {
    const fb = this.mobs._fireballs;
    if (!fb?.list.length || p.survival.health <= 0) return false;
    const reach = p.survival.creative ? 6 : 3, eye = { x: p.position.x, y: serverEyeY(p.position.y, p.sleeping), z: p.position.z };
    const { yaw, pitch } = look ?? p; // b89 credit89: the look the click arrived with (simulation.js clickLook), not one a later message of the same tick wrote
    const dir = { x: -Math.sin(yaw) * Math.cos(pitch), y: Math.sin(pitch), z: -Math.cos(yaw) * Math.cos(pitch) };
    const wall = raycast(this.host.world, eye, dir, p.survival.creative ? 5 : 4.5);
    const pos = p.position, lying = !!p.sleeping, w2 = (lying ? SLEEP_BOX : 0.6) / 2, py = serverPosY(pos.y, lying), viewer = [pos.x - w2, py, pos.z - w2, pos.x + w2, py + (lying ? SLEEP_BOX : 1.8), pos.z + w2]; // the viewer's box (getMouseOver's entity search area)
    const hit = fb.pick(eye, dir, reach, wall ? wall.distance : reach, viewer);
    if (!hit) return false;
    hit.entity.punchedBy = p;
    return fb.punch(hit.entity, [dir.x, dir.y, dir.z]);
  }
  // A player joins the world the mobs see.
  addPlayer(p) {
    if (this.views.has(p.id)) return;
    const mobs = this.mobs, view = new mobs.ai.player.constructor(), self = this;
    view.unticked = true; // the host moves the player; EntityWorld does not step this copy
    view.motion = serverCopyOf(p).motion; // b82 mpplace82: the AI's copy reads (witch aim) and takes (the kicks through this survival) the server copy's motion (server-copy-step.js)
    // The AI's survival of this player: the real object for everything it reads, with the damage path through the host's hook.
    const survival = Object.create(p.survival);
    Object.assign(survival, {
      scaledDamage: (amount, name, opts = {}) => self.hurt(p, amount, { name, from: opts.from ?? null, call: () => p.survival.scaledDamage(amount, name, opts) }),
      damage: (amount, name, ...rest) => self.hurt(p, amount, { name, from: rest[2] ?? null, call: () => p.survival.damage(amount, name, ...rest) }),
      setFire() {},
      thorns: (a) => p.survival.thorns(a), // b98 credit98: the wear and the broken-piece flag belong to the real survival, not this view
    });
    // b103 mobrec103: the walk's player turn (EntityWorld.tickMobs) runs the owed hurt-window countdown (Survival.deferCounters, b102) of every player of this world at once; the view
    // forwards both to the real survivals (a countdown run on the view would shadow `countersOwed` there). Natively each player counts down at his own list place.
    Object.defineProperties(survival, {
      countersOwed: { get: () => p.survival.countersOwed, configurable: true },
      countDown: { value: () => p.survival.countDown(), configurable: true }, // b104 mobrec104: this player's own countdown; the others run at their own list places (extraTurns, tick)
    });
    // b61: one SharedMobTracker for the world (one entry and one tick counter per mob, a watcher per player); the entry keeps its packets for the wire (the client half is remote-mobs.js)
    const watcher = this.tracker.addWatcher(p.id, () => p.position);
    const views = this.host.chunkViews; if (views) { watcher.watch.gate = (cx, cz) => views.sees(p.id, cx, cz); watcher.fresh = () => views.takeFresh(p.id, 'mobs'); } // b72 mpstream72: tracking needs the column sent
    { const at = this.host.ticks; watcher.sameTick = () => this.host.ticks === at; if (views) watcher.peek = () => !!views.watches?.get(p.id)?.fresh?.has('mobs'); } // b88 track88: the arrival's tick, and columns queued for this tick (SharedMobTracker.beforePass)
    dropViewList(this.views);
    this.views.set(p.id, { player: p, view, survival, watcher, known: new Map(), destroys: [], stamp: mobs.orderStamp() }); // b104 mobrec104: World.spawnEntityInWorld appends the player to loadedEntityList
    // b62: the creature that hurts this player is what the player's tamed wolves hit back (Survival.damage -> onRevenge; ai.js playerHurtBy would write to whichever view is current).
    p.survival.onRevenge = record => Object.assign(view, { hurtBy: record, hurtByTime: mobs.ai.clock });
  }
  removePlayer(id) { this.inhabited.leave(id, this.host.ticks ?? 0); dropViewList(this.views); this.views.delete(id); this.tracker.removeWatcher(id); }
  // b106 console106: the spawn packets a respawned player's new EntityPlayerMP is sent for every mob in range of `pos` (addEntityToTracker -> my.b(mw), bytecode-read), in the wire shape of
  // track() but built by TrackerEntry.dryStart: nothing is queued or sent, the entries keep their state. For /netstat only (the range test ignores the chunk gate: the columns follow in later ticks).
  respawnPackets(id, pos, cols = null) { // b107 console107: `cols` (a Set of local "x,z" chunk keys) keeps the entities whose chunk is in it (EntityTracker.func_85172_a)
    const out = [];
    if (!this.views.has(id)) return out;
    for (const en of this.tracker.entries.values()) {
      if (!en.entry.inRange(pos)) continue;
      const e = en.live, i = num(e);
      if (cols && !cols.has(`${Math.floor(e.x / 16)},${Math.floor(e.z / 16)}`)) continue;
      for (const pk of en.entry.dryStart()) {
        const { entity, vehicle, holder, after, ...rest } = pk;
        if (pk.type === 'attach' && (pk.mode !== 0 && pk.mode !== 1 || pk.mode === 1 && holder?.kind === 'mob')) continue;
        out.push(pk.type === 'spawn' ? { ...rest, i, mob: e.type, ...mobState(e) } : { ...rest, i });
      }
    }
    return out;
  }
  // Survival.scaledDamage of a mob's hit: the host decides (the player-state track); true means the hit landed.
  hurt(p, amount, source) { return this.host.damagePlayer(p, amount, source) !== false; }
  // World.getClosestPlayerToEntity for this mob: the AI reads `ai.player` and `ai.survival` for everything it does with the player.
  target(e) {
    let best = nearestView(this.views, e); // b79 mpperf79: first strictly nearest, as the plain loop
    // b62: a tamed wolf or ocelot serves its own owner: the owner's view is the AI's player while that player is here (ownerHere, owner-links.js), so following, sitting, defending
    // (EntityAIOwnerHurtByTarget / HurtTarget read the owner's view) and teleporting go to the owner and not to the nearest player. An owner who is offline: getOwner() is null.
    if (e.owner && (e.type === 'wolf' || e.type === 'ocelot')) { // b63: by key, name or legacy save (server-owners.js); a stale record is stamped for the nearest player
      const own = resolveOwner(e, this.views, best);
      e.ownerHere = !!own;
      if (own) best = own;
    }
    const held = e.leash?.holderId !== undefined ? this.host.leads.holder(e, this.views) : null; // b62: a led mob follows its holder (server-leads.js)
    if (held) best = held;
    const rider = e.rider?.ref && this.views.get(e.rider.ref.id); // b62: a ridden pig reads its rider's keys and stick, not the nearest player's
    if (rider) best = rider;
    const trader = this.host.trade?.customerView(e, this.views); // b66 mptrade: a villager reads its customer (EntityVillager.getCustomer)
    if (trader) best = trader;
    if (best) this.use(best);
  }
  // b64: a sweep hit on a player's view (Fireballs.sweep with `sweepPlayers`): that player becomes the AI's player for the impact.
  useHit(hit) {
    const view = hit?.entity?.view;
    if (!view) return;
    for (const v of this.views.values()) if (v.view === view) { this.use(v); return v.player; }
  }
  // b90 credit90 (bytecode-read oi.a(mw, int, boolean), sv.C 465-505): the AI's "player" for a dead body's blast is that dead entity (alive false, health 0), not the respawned record's view.
  corpseView(body) {
    if (body.aiView) return body.aiView;
    const view = new this.mobs.ai.player.constructor();
    view.unticked = true; view.alive = false;
    view.playerName = body.name; // b104 credit104: the village's reputation key for a dead body's hit (the record's name)
    Object.assign(view, { x: body.position.x, y: body.position.y, z: body.position.z });
    const survival = Object.create(body.survival);
    Object.assign(survival, { scaledDamage: () => false, damage: () => false, setFire() {} });
    return (body.aiView = { player: body, view, survival });
  }
  use(v) { this.mobs.ai.player = v.view; this.mobs.ai.survival = v.survival; }
  // Explosion.doExplosionA for the dedicated world: the rays, the mobs, primed TNT, every player in reach; then doExplosionB: the blocks.
  // b81 blast81 (bytecode-read agw.a(), agw.a(Z), wz.a, aob.a(ahb,IIIagw)): the rays draw World.rand before any entity is hurt; the rest of the block half reads the world
  // after the entities (an ender crystal hurt in the entity part explodes inside this one, through explodeInline), and a TNT block in the list becomes primed TNT at once.
  explode(ev) {
    const host = this.host, { world, weather, items } = host, { x, y, z, size } = ev;
    if (!(size > 0)) return;
    const list = explosionBlocks(world, x, y, z, size, weather.random, ev.blue ? boundedSkullResistance : explosionResistance);
    const primed = this.host.dispense?.primed; // the entity list doExplosionA took (the rows below): TNT a nested blast primes is not in it
    const placer = ev.source && 'fuse' in ev.source ? ev.source.placer ?? null : ev.source ?? null; // Explosion.getExplosivePlacedBy: a TNT's placer, a living exploder, else null
    // b82 spblast82 (bytecode-read agw.a()): doExplosionA hurts and pushes every entity in its list, so the server's items, orbs, arrows, thrown entities, falling blocks,
    // minecarts and boats (a broken one drops at once), rockets, eyes, hooks, fireballs and knots get the single-player treatment (nonLivingRows); only paintings and item
    // frames (b68 mppaintings) were reached before. The vehicles' world is the swapped dimension's (`host.vehicles`), as the primed TNT below.
    // b83 blastorder83: the mobs, those entities, the other primed TNT (b81 blast81, no damage) and every player in reach are ONE list in the world's list order (candidate-order.js),
    // taken before the first hurt (a kill's loot, a nested blast's orbs or TNT are in no row), as applyExplosion does.
    const vehicles = host.vehicles, drop = d => { if (d.stack) items.spawn(d.stack, d.x, d.posY, d.z, { delay: d.delay, motion: d.motion }); };
    // b86 blastcover86: a player's TNT (flint and steel, a burning arrow, a chain from either) is "explosion.player" with that player (ro.a(agw)), so EntityHanging.onBroken(player)
    // drops nothing for a Creative player, as nonLivingRows does in single player.
    // b87 blast87: a large fireball in the blast takes that player's look and becomes his (ze.a(ro, F), Fireballs.hitBall: owner "player", punchedBy him, as a punch); the mobs get
    // the placer as the source entity (mobRows: knockback, revenge, and for a player recentlyHit, XP, Looting and the kill, credited below through `attacker`). A TNT with no
    // placer (powered, dispensed, burnt) is a plain "explosion": no source entity, so no knockback (it used to push from the TNT itself).
    const byPlayer = placer?.survival ? placer : null;
    // b88 blast88 (bytecode-read ro.a(agw), mw.a(ro, F), sv.a(ro, F)): a player in the list is hurt by the same "explosion.player" source with getExplosivePlacedBy as its entity (a TNT's placer,
    // a creeper or wither; none for an unplaced TNT, a fireball or a bed): the death message, the knockback from that entity, the killer (playerKills) and the pvp test come from it.
    const blastFrom = byPlayer ? host.pvpRules?.fromOf?.(byPlayer) ?? null : placer && typeof placer === 'object' ? placer : null;
    const b = { world, x, y, z, size, exploder: ev.source ?? null, placer };
    const state = { world, mobs: this.mobs, items, xpOrbs: host.serverItems?.xp, arrows: host.dispense?.arrows, projectiles: host.dispense?.balls, falling: host.falling,
      hanging: vehicles?.hanging, minecarts: vehicles?.carts, boats: vehicles?.boats, rockets: host.dispense?.rockets, eyes: host.dispense?._eyes?.system,
      hooks: host.fishing?.hooksIn?.(host.dispense?.dim | 0) ?? [] }; // b87 sptrack87: every hook of the blast's world, its angler here or not
    const rows = [...mobRows({ world, mobs: this.mobs, position: byPlayer ? byPlayer.position : this.probe, survival: byPlayer?.survival ?? null }, { x, y, z, size, exploder: ev.source ?? null, attacker: byPlayer ? 'player' : placer, deadAttacker: !!byPlayer?.corpseOf }),
      ...nonLivingRows(state, b, { vehicleDrop: drop, creative: !!byPlayer?.survival.creative }), ...(primed ? tntRows(primed, b) : [])];
    const knock = new Map(); // b78 mpexplosion78: the S27 motion of each player (agw.l), the push before Blast Protection (d10, not agi.a's reduced d27)
    for (const v of this.views.values()) {
      const p = v.player.position, s = v.player.survival, lying = !!v.player.sleeping; // b68 fixes68: posY = minY + 0.2, a 0.2 x 0.2 box (sleeper-eye.js)
      if (s.health <= 0 || !blastNear(b, p.x, serverPosY(p.y, lying), p.z)) continue;
      rows.push({ key: v.player, pos: [p.x, serverPosY(p.y, lying), p.z], first: true, run: () => {
        if (s.health <= 0) return;
        const hit = explosionImpact(world, x, y, z, size, p.x, serverPosY(p.y, lying), p.z, serverEyeY(p.y, lying), entityBox(p, lying ? SLEEP_BOX : PHYSICS.width, lying ? SLEEP_BOX : PHYSICS.height));
        if (!hit) return;
        // b88 blast88: the source was the TNT entity with no damage scaling and the "explosion" reason the combat tracker does not know (a mob or generic death message); now the
        // placer's "explosion.player" (as applyExplosion). rp.r() scales a living non-player entity's only (a creeper's; the plain one is scaled too), so a player's TNT is unscaled.
        // pvp off (mw.a(yz)) refuses a player's TNT, his own too, but not the push below.
        if (!s.creative) this.hurt(v.player, hit.damage, { name: 'explosion', from: blastFrom, call: () => blastFrom?.isPlayer ? s.damage(hit.damage, 'an explosion', true, 'explosion', blastFrom) : s.scaledDamage(hit.damage, 'an explosion', { source: 'explosion', from: blastFrom ?? undefined }) }); // a creative player takes no damage but is pushed all the same (the push is in doExplosionA, not attackEntityFrom)
        const kick = blastKnockback(s.inventory?.armor ?? [], hit.impact), scale = hit.impact && kick !== hit.impact ? kick / hit.impact : 1; // agi.a: Blast Protection on the server's own motion only
        for (let i = 0; i < 3; i++) v.player.velocity['xyz'[i]] += hit.push[i] * scale;
        knock.set(v.player, [hit.push[0], hit.push[1], hit.push[2]]);
      } });
    }
    // b87 blast87: kills in this list are the placer's (server-stats.js / achievements read `attacker`), and the mobs' "player" (revenge, reinforcements) is his view.
    const ach = host.achievements, was = ach?.attacker, placerView = byPlayer && (byPlayer.corpseOf ? this.corpseView(byPlayer) : this.views.get(byPlayer.id)); // b90 credit90: a dead body is not the live record's view
    if (byPlayer) { if (placerView) this.use(placerView); if (ach) ach.attacker = byPlayer; }
    if (byPlayer?.corpseOf && ach) ach.attacker = byPlayer.corpseOf; // b89 credit89: a respawned placer's dead body (ServerSurvival.deadBody) shares his StatisticsFile (oi.a(yz) keys it by UUID): the kills go to the record
    try { runBlastRows(rows); } finally { if (byPlayer && ach) ach.attacker = was; }
    finishBlastRows(state);
    const out = { list, ...explosionOutcome(world, list, size, weather.random, { smoking: ev.smoking !== false, flaming: !!ev.flaming, ...(ev.flaming ? { own: new JavaRandom(Math.floor(Math.random() * 2 ** 48)) } : {}), opaque: opaqueCube }) }; // b80 lead: Explosion's own unseeded Random (explosionRNG) for the fire roll, drawn from Math.random rather than explodeBlocks' Date.now default so seeded runs repeat // b66 mpsleep: a bed's blast is flaming (BlockBed: newExplosion(.., true, true)) // b63: a charged wither skull caps the resistance (explosion-simulation.js)
    this.s27 = { x, y, z, size, map: knock, list: ev.smoking !== false ? out.list : [] }; // WorldServer.newExplosion clears the affected list when !smoking, so the S27 carries no offsets
    holdExplosionPops(world, out.pops); // b109 support109: popped crops, tall grass and cocoa pods spawn the stacks the cascade drew
    for (const b of out.broken) world.set(b.x, b.y, b.z, 0);
    releaseExplosionPops(world);
    for (const [fx, fy, fz] of out.fires) world.set(fx, fy, fz, FIRE, true, 0); // Explosion.doExplosionB: flaming fire on the opaque floor, one in three
    for (const d of out.drops) items.spawn(makeStack(d.id, 1, d.damage || 0, undefined, d.tags), d.x, d.y, d.z, { delay: 10 }); // b82 pots82: tags carry a pot drop's rawDamage
    for (const at of out.released) this.mobs.spawnSilverfishAt?.(...at); // b67: BlockSilverfish.dropBlockAsItemWithChance in doExplosionB (explosion.js released)
    // b81 blast81: BlockTNT.onBlockDestroyedByExplosion (aob.a(ahb,IIIagw), bytecode-read): EntityTNTPrimed at the cell centre, placer getExplosivePlacedBy, fuse rand.nextInt(20) + 10
    // (drawn in explosionOutcome), no sound. It used to be dropped here, so a server TNT block in a blast just vanished.
    for (const b of out.primed) this.host.dispense?.prime(b.x, b.y, b.z, false, { fuse: b.fuse, placer });
  }
  // The one SpawnerAnimals pass of the world tick (WorldServer.tick: aho.a(world, hostile, peaceful, totalTime % 400 == 0)): the chunks of every player, the cap
  // `max * size / 256` of the union's size, and "a player within 24 blocks" (World.getClosestPlayer, posY is the eye) from any player.
  spawnPass() {
    const mobs = this.mobs, { world } = this.host;
    if (String(this.host.gameRules?.doMobSpawning ?? 'true').toLowerCase() !== 'true') return 0;
    let s = this.pass;
    if (!s) {
      s = this.pass = mobs.spawnerState();
      const add = s.ctx.add;
      s.ctx.add = e => { if (SUPPORTED.has(e.type) && mobs.entities.length < MOB_LIMIT) add(e); }; // other kinds have no client copy here
      s.ctx.playerWithin = (x, y, z) => { for (const v of this.views.values()) { const p = v.player.position; if ((p.x - x) ** 2 + (p.y + PHYSICS.eye - y) ** 2 + (p.z - z) ** 2 < 576) return true; } return false; };
    }
    const ox = Math.floor((world.originX || 0) / 16), oz = Math.floor((world.originZ || 0) / 16), centres = [];
    for (const { player } of this.views.values()) centres.push([Math.floor(player.position.x / 16), Math.floor(player.position.z / 16)]);
    const key = centres.map(c => c.join(',')).join(';') + `|${ox},${oz}`;
    if (s.key !== key) {
      const u = unionChunkOrder(centres, ox, oz, this.capacity);
      this.capacity = u.capacity;
      Object.assign(s, { key, size: u.size });
      s.ctx.order = u.order;
      if (s.tops.length < u.order.length) s.tops = new Int16Array(u.order.length);
    }
    const { ctx, tops } = s, order = ctx.order;
    let simulated = 0;
    for (let i = 0; i < order.length; i++) if ((tops[i] = mobs.spawnChunkTop(order[i][0], order[i][1])) >= 0) simulated++;
    if (!simulated) return 0;
    s.env.time = this.host.time ?? 0;
    s.sub = skylightSubtracted(celestialAngle(s.env.time));
    ctx.capChunks = s.size;
    ctx.rand = mobs.worldRandom;
    const point = (mobs.cachedSpawnPoint ??= world.spawn());
    ctx.spawn = { x: Math.floor(point.x), y: Math.floor(point.y), z: Math.floor(point.z) };
    return findChunksForSpawning(ctx, mobs.difficulty !== PEACEFUL && this.host.rules?.spawnMonsters !== false, this.host.rules?.spawnAnimals !== false, // b69 serverprops: spawn-monsters / spawn-animals (ahb.a(hostile, peaceful))
       (mobs.worldTicks ?? 0) % 400 === 0);
  }
  // b69 serverprops: WorldServer.a(Entity, boolean) (mt.a) removes an animal, water mob or INpc as it is spawned when spawn-animals / spawn-npcs is false. Anything that appears after the
  // first tick (eggs, breeding, dispensers, spawners) is checked here; mobs loaded from the save are not (chunk loading does not call spawnEntityInWorld(Entity, boolean)).
  sweepSpawns() {
    const rules = this.host.rules;
    if (!rules?.restrictsSpawns) return;
    const list = this.mobs.entities;
    if (!this.seen) { this.seen = new WeakSet(list); return; }
    for (let i = list.length - 1; i >= 0; i--) { const e = list[i]; if (this.seen.has(e)) continue; if (removedAtSpawn(rules, e.type)) list.splice(i, 1); else this.seen.add(e); }
  }
  // b93 mpobjects93 (bytecode-read mt.b): SpawnerAnimals runs right after the sleep check and BEFORE tickPending / tickBlocks / updateEntities. The world tick calls this at that
  // point; the following tick() then skips its own pass once. Nothing happens while nobody is in the world (tick() returns early as well, so the flag is not left set).
  spawnStep() {
    if (!this.views.size || !this.spawning) return;
    if (Number.isInteger(this.host.difficulty)) this.mobs.difficulty = this.host.difficulty;
    this.spawnPass();
    this.spawnStepped = true;
  }
  // b96 mpobjects96 (bytecode-read mt.b: mq.b(), then wc.a() VillageCollection.tick and wb.a() VillageSiege.tick, then the portal forcer, ahp.a, and Z() the block events): the villages tick right after the
  // chunk flush, before the block events (a door a piston event changes this tick is counted next tick) and before the entity pass. EntityWorld.tickMobs then skips its own village tick once.
  villageStep() {
    this.inhabitedStep(); // b109 inhabit109: mq.b() (updatePlayerInstances) is this step's first call, right before the villages
    if (!this.views.size) return;
    const m = this.mobs;
    m.villages.tick();
    m.siege.tick();
    m.villageStepped = true;
  }
  // b109 inhabit109: the PlayerManager of this dimension (server-inhabited.js) with its players' places.
  inhabitedStep() {
    const t = this.host.ticks ?? 0;
    this.inhabited.tick(t, [...this.views].map(([id, v]) => ({ id, x: v.player.position.x, z: v.player.position.z })), this.host.rules?.chunkRadius ?? 10);
  }
  // One game tick. Nothing runs while nobody is in the world.
  tick() {
    const { mobs, views } = this;
    this.inhabitedStep(); // idempotent within a tick (villageStep ran it at its native place)
    if (!views.size) return;
    if (Number.isInteger(this.host.difficulty)) mobs.difficulty = this.host.difficulty; // b63 mpnether3: every WorldServer reads the one server difficulty (/difficulty), the Nether's host is a view of `sim`
    let first = null;
    for (const v of views.values()) {
      const p = v.player;
      v.view.sneaking = !!p.input?.sneak;
      v.view.sleeping = !!p.sleeping; // b67 mpsleep2: a lying player is a 0.2 x 0.2 target
      v.view.update({ x: p.position.x, y: p.position.y, z: p.position.z }, v.survival, p.survival.held?.id ?? 0);
      first ??= v;
    }
    if (this.spawning && !this.spawnStepped) {
      this.spawnPass(); // b93: the world tick calls spawnStep() at its native place (before the scheduled ticks); a direct tick() still spawns here
      // b73 mpspawn73: the flat cull at 80 is gone (native has no global cap; the per-type cap of spawnPass bounds natural spawns)
    }
    this.spawnStepped = false;
    this.use(first);
    this.loopFrom = this.mobs.statusSeq | 0; // b105: statuses with a later stamp were made by the entity loop
    // b108 mpobjects108: a boat or cart has a place in loadedEntityList (appended when first seen, as World.spawnEntityInWorld does); it orders the walk below, a mob rider's S04 check
    // (beforeMob, tracker.placeOf) and the `looked` rule.
    // b109 mpobjects109: with a vehicle in the world the walk updates it at that place (`walks`, ServerVehicles.walkers), as World.updateEntities does; without one the mobs walk alone.
    { const v = this.host.vehicles, lists = v ? [v.boats?.carts, v.carts?.carts] : []; if (lists.some(l => l?.length)) { mobs.orderStamp(); /* the mobs first seen get their places too */ for (const list of lists) for (const c of list ?? []) if (!mobs.orderSeqs.has(c)) { const at = mobs.orderStamp(); mobs.orderSeqs.set(c, at); } if (v.walkMap) mobs.walks = v.walkMap; } else if (mobs.walks === v?.walkMap) mobs.walks = null; }
    this.tracker.beforePass(); // b88 track88: the equipment check of each update and the copies for a watcher whose slot comes first (server-mob-entries.js)
    const lead = first.player.position;
    // b104 mobrec104: EntityPlayerMP.onUpdate (the countdown) runs at each player's own place in loadedEntityList; the lead's is the walk's player turn, the others' are `extraTurns`.
    if (views.size > 1) {
      if (mobs.playerStamp === undefined) { mobs.playerJoined(); mobs.playerStamp = first.stamp; mobs.orderSeqs.set(mobs.playerKey, first.stamp); } // the lead joined first: his place precedes theirs
      mobs.extraTurns = [...views.values()].filter((v) => v !== first).map((v) => ({ stamp: v.stamp, run: () => { if (v.player.survival.countersOwed) v.player.survival.countDown(); } }));
    } else mobs.extraTurns = null;
    mobs.tick({ x: lead.x, y: lead.y, z: lead.z }, first.survival, first.player.survival.held?.id ?? 0);
    const statusSounds = mobs.clientSounds.splice(0); // taken first: drainMobEvents would play them as server sounds
    // The orbs of a kill (ExperienceOrbs of server-items.js), the server's own sounds (S29) and explosions; the clients' status sounds become S19 below.
    drainMobEvents({ mobs, xpOrbs: this.host.serverItems.xp, items: this.host.items }, {
      explode: (x, y, z, size, opts) => { this.explode({ x, y, z, size, source: opts?.exploder, smoking: opts?.smoking, flaming: opts?.flaming, blue: opts?.blue }); this.burst(x, y, z, size); }, // b80 mpfx80: `flaming` was dropped here, so a server ghast fireball (zg.a: newExplosion(null, .., power, true, mobGriefing)) lit no fire
      sound: (s, ev) => this.sound(s, ev),
      blockEdit: (cells, ev) => { if (ev?.blockBreak) this.eatGrass(ev.blockBreak); }, // b63: World.func_147480_a(x, y, z, true) plays aux 2001 (the wither's block sweep)
      eatGrass: g => this.eatGrass(g),
    });
    for (const c of statusSounds) this.noteStatus(c);
    this.sweepSpawns(); // b69 serverprops
    this.track();
  }
  // The size of eligibleChunksForSpawning: the distinct chunks of the 17 x 17 windows around the players.
  eligibleChunks() {
    return unionChunkOrder([...this.views.values()].map(({ player }) => [Math.floor(player.position.x / 16), Math.floor(player.position.z / 16)])).size;
  }
  // World.playSoundAtEntity on a WorldServer: S29 to every player within 16 blocks (16 * volume above 1), the hit player included (simulation.deliverSounds).
  sound(s, ev = null) {
    if (ev?.aux?.local) { this.nearAux(ev.aux); return; } // b64: 1012 / 1014 are World.playAuxSFX: S28 within 64 blocks of this dimension's players, not an S29 sound
    if (ev?.aux) { this.broadcastAux(ev.aux); return; } // b63: World.playBroadcastSound (the wither's spawn, 1013) reaches every player, not the 16 blocks of a sound
    const at = s.position;
    if (!s.sound || !at || ![at.x, at.y, at.z].every(Number.isFinite)) return;
    this.host.soundsOut.push({ name: s.sound, x: at.x, y: at.y, z: at.z, volume: s.volume ?? 0.6, pitch: Number.isFinite(s.pitch) ? s.pitch : 1, except: null });
  }
  // b63: World.newExplosion's S27 and sound for a mob's blast: the clients' burst (dispFx explode, drawn like a TNT's) with the explosion sound, to this dimension's players within 160 blocks.
  burst(x, y, z, size) {
    if (!(size > 0)) return;
    const d = this.host.dispense;
    if (d) d.fx.push({ k: 'explode', x, y, z, size, ...this.takeS27(x, y, z, size) });
  }
  // b78 mpexplosion78: the per-player motion `explode` collected for this blast (S27's motion fields), or null when it was another blast's.
  takeKnock(x, y, z, size) { return this.takeS27(x, y, z, size).knock; }
  // b79 explfx79: the whole S27 payload of this blast: the motion map and the affected positions (for the offset bytes).
  takeS27(x, y, z, size) {
    const k = this.s27; this.s27 = null;
    return k && k.x === x && k.y === y && k.z === z && k.size === size ? { knock: k.map, blocks: k.list } : { knock: null, blocks: null };
  }
  // b63: S28 with the broadcast flag, to every player of the server (WorldServer.func_82739_e: sendPacketToAllPlayers, recalled).
  broadcastAux({ id, x, y, z, data = 0 }) {
    for (const p of this.host.players?.values() ?? []) (p.itemsOut ??= []).push({ type: 'aux', events: [{ id, x, y, z, data }] });
  }
  // b64: World.playAuxSFX(null, id, x, y, z, data): WorldManager.playAuxSFX -> sendToAllNearExcept(null, x, y, z, 64.0, dimension, S28) (bytecode-read, mp.a(yz,IIIII)): the players of THIS
  // dimension (`views`) within 64 blocks in all three axes (strict), nobody excluded.
  nearAux({ id, x, y, z, data = 0 }) {
    for (const v of this.views.values()) {
      const p = v.player, dx = x - p.position.x, dy = y - p.position.y, dz = z - p.position.z;
      if (dx * dx + dy * dy + dz * dz < 64 * 64) (p.itemsOut ??= []).push({ type: 'aux', events: [{ id, x, y, z, data }] });
    }
  }
  // b62: EntityAIEatGrass.updateTask -> World.playAuxSFX(2001, x, y, z, id) (grass block) or func_147480_a (tall grass, id + (meta << 12)): S28 to every player within 64 blocks, no
  // exception (bytecode-read, ud.e). The block change itself (EntityWorld.eatGrass edited the shared world) travels with the tick's changes.
  eatGrass({ x, y, z, block, meta = 0 }) {
    for (const v of this.views.values()) {
      const p = v.player, dx = x - p.position.x, dy = y - p.position.y, dz = z - p.position.z;
      if (dx * dx + dy * dy + dz * dz < 64 * 64) (p.itemsOut ??= []).push({ type: 'aux', events: [{ id: 2001, x, y, z, data: block + ((meta | 0) << 12) }] });
    }
  }
  // The status sounds of EntityLivingBase.attackEntityFrom / onDeath (clientSounds, played by each client copy) as S19 status 2 and 3.
  noteStatus(c) {
    const e = c.position;
    if (!e?.type || c.clientOnly || !this.mobs.entities.includes(e)) return;
    if (c.sound === hurtOf(e)) this.statuses.push({ e, status: 2, seq: c.seq, pre: this.setNow(e) }); else if (c.sound === deathOf(e)) this.statuses.push({ e, status: 3, seq: c.seq, pre: this.setNow(e) });
  }
  // EntityWorld.mobStatus (World.setEntityState): 6 / 7 smoke or hearts of taming, 18 the hearts of love.
  status(e, status) { this.statuses.push({ e, status, seq: this.mobs.nextStatusSeq?.(), pre: this.setNow(e) }); }
  // b104 mpobjects104: the players in the entry's set when setEntityState ran (before this tick's tracker pass); null = the entry is made later (a new mob: native made it at the spawn)
  setNow(e) { const en = this.tracker.entries.get(e); return en ? new Set(en.entry.set) : null; }
  // Entity.velocityChanged knockback of a mob hit this tick is sent by `track`; for a PLAYER hit by a mob the server's copy takes it before the next movePlayer
  // (EntityPlayerMP.knockBack on the server entity, the S12 the client applies is the position stream here: the server moves the player). Dead players drop it.
  knock(p) {
    const q = p.survival.knockQueue;
    if (!q?.length) return;
    if (p.dead) q.length = 0; else drainKnockback(p.survival, p.velocity, p.position);
  }
  // EntityTracker.updateTrackedEntities, the server half only: ONE tracker for the world (b61, `SharedMobTracker`): every entry ticks once and sends each packet to the players tracking
  // it, so the entry's `ticks` phase, its last sent position and the S12 velocity flags are the entity's, as natively. Packets leave in the order they were queued (packetSeq).
  track() {
    const mobs = this.mobs, t = this.tracker, quick = fast85.mode !== 'off';
    // b85 mpperf85: the size closure is made once (with `into`, for the tracker's scratch) and the state string is not memoised per tick (a pure function of the mob)
    const size = quick ? (this.sizeFn85 ??= Object.assign(e => mobs.size(e), typeof mobs.sizeInto === 'function' ? { into: (e, out) => mobs.sizeInto(e, out) } : {})) : e => mobs.size(e);
    const states = quick ? null : new Map();
    const stateOf = quick ? e => mobStateJson(e, mobState) : e => { let s = states.get(e); if (s === undefined) states.set(e, s = mobStateJson(e, mobState)); return s; };
    t.serverStep(mobs.entities, size);
    // b100 mpperf100: the Maps, each view's row and its out / destroys arrays are reused (nothing keeps them past this call: `out` is copied into mobPackets, `later` becomes v.destroys)
    const f100 = fast100.mode !== 'off', byWatcher = f100 ? (this.byW100 ??= new Map()) : new Map(), outs = f100 ? (this.outs100 ??= new Map()) : new Map();
    if (f100) { byWatcher.clear(); outs.clear(); }
    for (const v of this.views.values()) {
      byWatcher.set(v.watcher, v);
      if (!f100) { const lead = [...v.destroys]; outs.set(v, { out: lead, later: [], lead: lead.length }); v.destroys = []; } // the destroys held back from the last tick lead this one (b103: `lead` = how many)
      else {
        const row = v.row100 ??= { out: [], later: [] }, od = v.destroys, o = row.out;
        if (o.length !== 0) o.length = 0;
        for (let k = 0; k < od.length; k++) o.push(od[k]);
        row.lead = o.length; od.length = 0; row.later = v.later100 ??= []; // od (now empty) stays v.destroys during the tick; `later` swaps in at the end
        if (fast100.mode === 'verify' && row.later.length !== 0) fail100('later not empty');
        outs.set(v, row);
      }
    }
    const parts = t.queued(), m86 = fast86.mode, q86 = m86 !== 'off', m87 = fast87.mode;
    const send = (en, pk) => {
      const { entity, vehicle, holder, after, ...rest } = pk, e = en.live, i = num(e);
      if (pk.type === 'attach' && pk.mode === 1 && holder?.kind === 'mob') return; // b62: a lead held by a mob (no server path); players and knots are forwarded below
      if (pk.type === 'attach' && pk.mode !== 0 && pk.mode !== 1) return;
      for (const w of destOf87(en, pk) ?? []) {
        const v = byWatcher.get(w);
        if (!v) continue;
        const { out, later } = outs.get(v);
        if (pk.type === 'attach' && pk.mode === 1) out.push({ ...rest, i, holder: holder?.kind === 'player' ? { kind: 'player', id: e.leash?.holderId } : holder ?? null }); // b62: S1B(1) the lead, to every watcher
        else if (pk.type === 'attach') { if (vehicle === null || mobs.entities.includes(vehicle)) out.push({ ...rest, i, vehicle: vehicle ? num(vehicle) : null }); } // a mob on a mob (the spider jockey); other mounts belong to the vehicle track
        else if (pk.type === 'spawn') { out.push({ ...rest, i, mob: e.type, ...mobState(e) }); v.known.set(e, stateOf(e)); }
        else if (pk.type === 'destroy') { later.push({ ...rest, i }); v.known.delete(e); } // S13 is flushed by the player's next update: one tick later than the rest (batch 52, bytecode-read)
        else out.push({ ...rest, i });
      }
    };
    // b86 mpperf86: a packet with none of the dropped keys is copied whole (no rest object), the wire number is cached, a spawn's state string is asked once
    const plain = (en, pk) => {
      const type = pk.type;
      if (type === 'attach' || !plainPacket(pk)) { send(en, pk); return; }
      const ws = destOf87(en, pk);
      if (ws === undefined || ws.length === 0) return;
      const e = en.live, i = wireNum(e, num);
      let s, one; // b87 mpperf87: `one`, the copy every watcher gets of a packet that is not a spawn (nothing after track writes into a packet: see the mpperf87 note)
      for (let k = 0; k < ws.length; k++) {
        const v = byWatcher.get(ws[k]);
        if (!v) continue;
        const o = outs.get(v);
        let c;
        if (type === 'spawn') { o.out.push(c = { ...pk, i, mob: e.type, ...mobState(e) }); v.known.set(e, s ??= stateOf(e)); }
        else {
          if (m87 === 'off') c = { ...pk, i };
          else { c = one ??= shareDone({ ...pk, i }); if (m87 === 'verify' && !samePacket(c, { ...pk, i })) fail87('shared packet'); }
          if (type === 'destroy') { o.later.push(c); v.known.delete(e); } else o.out.push(c);
        }
        if (m86 === 'verify') { const { entity, vehicle, holder, after, ...rest } = pk; if (!samePacket(c, type === 'spawn' ? { ...rest, i: num(e), mob: e.type, ...mobState(e) } : { ...rest, i: num(e) })) fail86('track packet'); }
      }
    };
    if (m87 === 'verify') for (const en of parts) for (const pk of en.entry.packets) if (seqOf87(pk, en) !== packetSeq(pk) || (en.entry.dest !== undefined && destOf87(en, pk) !== en.entry.dest.get(pk))) fail87('packet stamp');
    const sc = q86 ? (this.seq86 ??= seqScratch()) : null, n = q86 ? seqOrder(parts, seqOf87, sc) : -1;
    if (n >= 0) {
      if (m86 === 'verify') { const ref = []; for (const en of parts) for (const pk of en.entry.packets) ref.push([seqOf87(pk, en), en, pk]); ref.sort((a, b) => a[0] - b[0]); if (ref.length !== n || ref.some(([, en, pk], k) => sc.pk[k] !== pk || sc.en[k] !== en)) fail86('packet order'); }
      for (let k = 0; k < n; k++) plain(sc.en[k], sc.pk[k]);
      seqDone(sc);
    } else {
      const queue = [];
      for (const en of parts) for (const pk of en.entry.packets) queue.push([seqOf87(pk, en), en, pk]);
      queue.sort((a, b) => a[0] - b[0]);
      for (const [, en, pk] of queue) (q86 ? plain : send)(en, pk);
    }
    if (fast88.mode !== 'off') for (let k = 0; k < parts.length; k++) parts[k].entry.packets.length = 0; // b88 mpperf88: index loops (no iterator result per entry or pair)
    else for (const en of parts) en.entry.packets.length = 0;
    t.dying.length = 0;
    let diffs; // b77 mpperf77: per entry's watcher set, not every (view, entry) pair
    if (!q86) diffs = stateDiffs(this.views.values(), t.entries, stateOf);
    else {
      diffs = stateDiffs86(this.views.values(), t.entries, stateOf); // b86 mpperf86: without the Map entry pairs and Set iterators
      if (m86 === 'verify') { const ref = stateDiffs(this.views.values(), t.entries, stateOf); if (ref.size !== diffs.size || [...ref].some(([v, l]) => { const m = diffs.get(v); return !m || m.length !== l.length || l.some(([e, s], k) => m[k][0] !== e || m[k][1] !== s); })) fail86('stateDiffs'); }
    }
    if (this.statuses.length > 1) this.statuses.sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0)); // b102: native order = the order setEntityState ran (stable for equal or missing seq)
    for (const v of this.views.values()) {
      const { out, later, lead } = outs.get(v);
      if (f100) { v.later100 = v.destroys; v.destroys = later; } else v.destroys = later;
      const dl88 = diffs.get(v) ?? [], ix88 = fast88.mode !== 'off' && Array.isArray(dl88);
      for (let k = 0; ix88 && k < dl88.length; k++) stateRow(v, out, dl88[k][0], dl88[k][1], q86, m86); // b88 mpperf88: an index loop (no iterator or pair destructure per row)
      if (!ix88) for (const [e, s] of dl88) stateRow(v, out, e, s, q86, m86);
      if (this.statuses.length) this.putStatuses(v, out, lead);
      if (out.length) { (v.player.mobPackets ??= []).push(...out); if (f100) out.length = 0; }
    }
    if (f100) { byWatcher.clear(); outs.clear(); } // no stale view or packet stays referenced between ticks
    this.statuses.length = 0;
  }
  // b103 mpobjects103: S19 to the players tracking the mob. World.setEntityState (mt.a(sa, byte)) sends through mn.b(sa, ft) -> my.b(ft) at once, to the entry's players, while the entity loop
  // runs (mt.h()), and the tracker's own packets (S12, S18, S1C, S04, S20 ...) go out afterwards in mn.a() (MinecraftServer's world loop: mt.b(), mt.h(), mn.a(); the network tick nc.c() after
  // every world; all bytecode-read). So a status leads the tick's tracker packets, after the S13 flush of the player's update (`lead` packets). A mob whose S0F is in this pass (it joined the
  // view now) keeps its status behind the spawn: natively either the spawn came first (made in the loop) or the player was not yet in the entry's set (the status was never sent to it).
  putStatuses(v, out, lead) {
    const t = this.tracker, early = [], net = [], from = this.loopFrom | 0, gear = t.gearNow ?? null;
    let spawned = null;
    const spawnedSet = () => { if (spawned === null) { spawned = new Set(); for (let k = lead | 0; k < out.length; k++) if (out[k].type === 'spawn') spawned.add(out[k].i); } return spawned; };
    // b106 mpobjects106: the S04 rows of mob `i` in this player's rows, taken out; `at` is where its own update began in the status order (ServerMobs.beforeMob), or null
    const takeGear = (i) => { const rows = []; for (let k = lead | 0; k < out.length; k++) if (out[k].type === 'equipment' && out[k].i === i) { rows.push(out[k]); out.splice(k--, 1); } return rows; };
    const slotOf = (e) => { const m = gear?.get(e); return m !== undefined && m >= 0 ? m + 0.5 : null; };
    const taken = new Set();
    for (const { e, status, pre, seq } of this.statuses) {
      const en = t.entries.get(e), loop = (seq ?? 0) > from; // b105: made in the entity loop (after beforePass), else in the network phase (a hit's S19 2, a command) before it
      if (!en?.entry.set.has(v.watcher)) continue;
      // b104: joined through this pass's re-list: setEntityState ran before it, so natively the player was not in trackingPlayers. b105 (item 3): a player tried at its own slot (`looked`)
      // is in the set only for the entities updated after it (en.seq > watcher.seq, the walk's order), so a loop status of an older entity never reaches it.
      if (pre && !pre.has(v.watcher)) { if (v.watcher.looked !== t.tick) continue; if (loop && !((t.slotOf?.(en) ?? en.seq) > v.watcher.seq)) continue; }
      const row = { type: 'mobStatus', i: num(e), status };
      if (spawnedSet().has(row.i)) { out.push(row); continue; }
      if (!loop) { net.push(row); continue; }
      // b105 (item 1): sv.h (EntityLivingBase.onUpdate) sends the S04 of a changed slot at once, at the start of that mob's update, so it precedes the same mob's loop status.
      // b106 (item 2): with the slot known the S04 stands at that point of the loop (a status another entity made earlier in the loop precedes it), else just before this status.
      if (!taken.has(row.i)) { taken.add(row.i); const rows = takeGear(row.i); if (rows.length) early.push({ k: slotOf(e) ?? seq - 0.25, rows }); }
      early.push({ k: seq ?? 0, rows: [row] });
    }
    // b106 mpobjects106 (item 2): a mob whose update changed gear but made no status (for this player) sends its S04 at its own place among the other mobs' loop statuses; one spawned in
    // this pass keeps it behind its S0F, and a mob whose update was never reached keeps it in the tracker flush.
    if (gear !== null) for (const [e, m] of gear) {
      const i = num(e);
      if (m < 0 || taken.has(i) || spawnedSet().has(i)) continue;
      const rows = takeGear(i);
      if (rows.length) early.push({ k: m + 0.5, rows });
    }
    if (early.length) { if (early.length > 1) early.sort((x, y) => x.k - y.k); out.splice(lead | 0, 0, ...early.flatMap((x) => x.rows)); }
    // b105 (item 2): the network phase (C02 processing) runs before the loop, so its statuses precede the player's own S13 flush too; the crit S0B of the hit sits right behind them (server.js)
    if (net.length) { out.splice(0, 0, ...net); v.player.mobNetLead = (v.player.mobPackets?.length | 0) + net.length; }
  }
  // b89 mpobjects89: the target's getEyeHeight for the reach check's canEntityBeSeen ray: the crystal's is 0 (wz has no sa.g()F override, bytecode-read); a living mob's
  // is its setSize height * 0.85F (sv.g()F). The old read of a height field on the record was undefined on the server, so the ray ended at NaN for every mob.
  useEye(mob) { return mob.type === 'ender_crystal' ? CRYSTAL_EYE_HEIGHT : livingEyeHeight(mob.type, this.mobs.size(mob)[1]); }
  // C02 UseEntity, attack: the reach is the server's (the client aims), the damage the held weapon's (EntityWorld.attack). True when the hit landed.
  attack(p, wireId) {
    const v = this.views.get(p.id), mob = v && this.mobs.entities.find(e => num(e) === wireId);
    if (!mob || (mob.health <= 0 && mob.type !== 'ender_dragon') || p.survival.health <= 0) return false; // b80: a dying dragon's part still answers the hit (xa.a(wy, ro, F))
    if (this.host.vehicles?.horses.rides(p, mob)) return false; // b77 mphorserules77: wi.a(ro, F) ignores damage from its own rider
    if (mob.type === 'ender_dragon' ? !dragonReach(p, mob) : !useEntityInReach(this.host.world, p, { x: mob.x, y: mob.y, z: mob.z, eye: this.useEye(mob) })) return false; // b70: nh.a(ja), posY to posY // 6 blocks, a little over the creative reach of 5; the dragon's parts are the targets (b64)
    this.use(v);
    if (this.host.achievements) this.host.achievements.attacker = p; // b60: kills in this call are credited to p
    // b73 particles73: the jump-attack critical (damage * 1.5F) and its S0B animations 4 / 5 for the players in range
    const critical = serverCritical(p), info = {};
    try { const landed = this.mobs.attack(mob, p.survival.held?.id ?? 0, v.survival, { x: p.position.x, y: p.position.y, z: p.position.z, yaw: p.yaw }, p.motion?.sprinting ? 1 : 0 /* b74 mpcombat74: the sprint knockback */, critical, info); if (landed) { this.mobs.saddleHit?.(mob, v.survival) /* b75 mpusesweep75: ItemSaddle.hitEntity (single-player pig-saddle-live.js) */; attackerSlowdown(p, info);  const t = this.mobs.fxTarget(mob), at = { x: t.x, y: t.minY, z: t.z, w: t.width, h: t.height, mx: t.mx, my: t.my, mz: t.mz, mob: wireId /* b74: the client follows the live copy */ }; if (info.critical ?? critical) sendCritFx(this.host, p, at, false) /* b81: none on a dragon part */; if (info.enchantCritical) sendCritFx(this.host, p, at, true); } return landed; } finally { if (this.host.achievements) this.host.achievements.attacker = null; }
  }
  // C02 UseEntity, interact (b61, animal-use.js): same reach as the attack; the server's own rules decide, `p.animHandled` tells the network tick to drop the click's item use.
  interact(p, wireId, claim = false) {
    const v = this.views.get(p.id), mob = v && this.mobs.entities.find(e => num(e) === wireId);
    if (!mob || p.survival.health <= 0) return false; // b79: nh.a(ja) has no health test; a corpse in its death animation takes every interact (sw.c, the mob's own interact, the item's itemInteractionForEntity)
    if (!useEntityInReach(this.host.world, p, { x: mob.x, y: mob.y, z: mob.z, eye: this.useEye(mob) })) return false; // b70: nh.a(ja), posY to posY
    this.use(v);
    // b62: taming. Only the owner is "the owner" for the click (sitting, feeding); a wolf or ocelot tamed by this click is stamped with the player's resume key.
    const owned = mob.type === 'wolf' || mob.type === 'ocelot', was = !!mob.owner;
    if (owned) { if (unkeyed(mob)) stampOwner(mob, p); mob.ownerHere = ownedBy(mob, p); if (mob.ownerHere && mob.ownerUuid !== p.resumeKey) stampOwner(mob, p); } // b63: a legacy record is the clicker's (server-owners.js)
    const inv = p.survival.inventory, done = serverAnimalUse(this.mobs, p, mob, { extra: entityUseHooks(this.host, this.mobs, p) /* b75 mpusesweep75 */, ride: (q, e) => this.host.vehicles.pigs.mount(q, e), lead: (q, e) => this.host.leads.use(q, e), villager: (q, e) => !!this.villagerUse?.(q, e) /* b66: mptrade's installTrade (simulation.js) */, drop: st => this.host.items.dropPlayer(st, p.position, p.yaw, p.pitch) });
    if (owned && !was && mob.owner) { stampOwner(mob, p); mob.ownerHere = true; } // EntityTameable.func_152115_b(player UUID)
    if (inv.held && inv.held.count <= 0 && !p.survival.creative) inv.main[inv.current] = null; // interactWith destroys a held stack left at size <= 0
    if (!done && claim) p.seen[inv.current] = { id: -1, count: -1 }; // the client predicted a use the server refused: ServerItems.settle sends the real slot
    p.animHandled = done && !claim ? (this.host.ticks ?? 0) + 1 : 0; // a click the client did not predict is followed by its item-use message: dropped for two ticks
    return done;
  }
  save() { return this.mobs.entities.filter(e => e.health > 0 || (e.type === 'ender_dragon' && !e.dragonGone)) /* b64: a dying dragon restarts its death */.map(e => this.mobs.serializeOne(e)); }
}
