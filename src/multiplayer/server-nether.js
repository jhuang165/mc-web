// Batch 62 mpnether2: the dedicated server's Nether as a living world (the systems behind server-dimensions.js).
//
// Batch 61 gave the Nether terrain, portals and the world swap (`within` / `swap`). This module builds the rest of what DedicatedSimulation.tick runs for the Overworld, as a second
// set of the same classes over the Nether world, and ticks it inside `swap` (the context carries them as `sim.fluids`, `sim.fire`, ... so the existing code paths, which read `sim.*`,
// reach the Nether's copy while a Nether player acts or while the Nether ticks):
//   * Fluids with `nether: true, skyless: true` (BlockDynamicLiquid on WorldProvider.isHellWorld: lava level step 1, so it flows farther, and tick rate 10: fluids.js, executed in
//     dimension-ticks-reference.json), Fire (netherrack burns forever, fire.js), FallingBlocks, Farming, Trees, Plants, LiveRedstone, LightVolume (no sky), random ticks
//     (Weather.tickDimension: the Nether has no weather, WorldServer's chunk loop runs unchanged), beacons, hoppers, dispensers, furnaces and brewing stands (ServerContainers and
//     ContainerTicks, one instance per dimension), and the Nether's own dispensed entities (ServerDispense, `dim` -1).
//   * Mobs: a second ServerMobs over the Nether's EntityWorld (world.dimension -1: the zombie pigman, ghast and magma cube list, and the fortress list in a fortress's bounds, from
//     the same generator's bridge). Its views are the Nether players only; it has its own SharedMobTracker, so a mob is tracked only to players of its dimension.
//   * Persistence: the Nether's items, containers, beacons, spawners, scheduled ticks, crops, redstone and mobs are saved with the world (`saveField`).
// Fortress chests and the blaze spawner of the throne room come from the generator's population records (DimensionWorld.netherChunk keeps them per chunk).
// Batch 63 (mpnether3): experience orbs (`n.xp` is a real ExperienceOrbs, ticked and sent like the Overworld's), spawner ticking (server-spawners.js), minecarts, boats, pig riding, leads and
// animal clicks (server-nether-vehicles.js), and the Nether's mobs read the server difficulty (server-mobs.js tick). Not here: the End.
import { installFluidHooks } from './server-bucket.js';
import { Fluids } from '../fluids.js';
import { Fire } from '../fire.js';
import { Farming } from '../farming.js';
import { FallingBlocks } from '../falling.js';
import { serverFallingTile } from './server-falling-tiles.js'; // b78 falling78
import { CommandBlockTiles, installServerCommandBlocks } from './server-command-blocks.js'; // b79 mplanes79
import { Trees } from '../trees.js';
import { Plants } from '../plants.js';
import { Weather } from '../weather.js';
import { LiveRedstone } from '../redstone-live.js';
import { watchSupportLoss } from './server-support-loss.js';
import { serverRedstoneDrop, installServerSkullBreak } from './server-redstone-drops.js'; // b83 mppiston83
import { ServerPistons } from './server-pistons.js'; // b66 mppistons
import { installMusic } from './server-music.js'; // b66 mpbooks
import { LightVolume, lightEmission } from '../lighting.js';
import { tickScheduledSystems, tickTileSystems, tickBlockEvents } from '../world-tick.js';
import { attachTickTree } from '../tile-ticks.js';
import { tickBeacons } from '../pyramid-live.js';
import { describeTiles, describeCell } from '../tile-sync.js';
import { splitChanges } from './protocol.js';
import { Survival, ITEMS } from '../survival.js';
import { PlayerInventory, makeStack } from '../inventory.js';
import { LAVA, PHYSICS, MOB_SPAWNER } from '../world.js';
import { newChest } from '../chest.js';
import { isChestBlock } from '../chest-blocks.js';
import { Beacons } from '../pyramid.js';
import { MobSpawners } from '../mob-spawner.js';
import { Signs } from '../signs.js';
import { Skulls } from '../skull.js';
import { restorePots, potsField } from '../stone-utility.js'; // b103 tiles103
import { NETHER_BRICK } from '../nether-blocks.js';
import { fortressMonsterSpawnList } from '../fortress.js';
import { itemFromOriginal } from '../region-import.js';
import { ServerContainers } from './server-containers.js';
import { ContainerTicks } from './server-container-ticks.js';
import { ServerProjectiles } from './server-projectiles.js';
import { ServerMobs } from './server-mobs.js';
import { buildNetherVehicles, viewNetherPlayers } from './server-nether-vehicles.js'; // b63: carts, boats, pig riding and leads
import { tickSpawners, netherLight } from './server-spawners.js'; // b63: blaze spawners

const NETHER = -1, noop = () => {};
const reader = new PlayerInventory(ITEMS);
// The tile stores a Survival keeps for the world (and saves); the player fields of its serialize() are not part of a dimension.
const TILE_SAVE = ['furnaces', 'chests', 'dispensers', 'brewing', 'hoppers', 'tableNames'];
// What `sim.<key>` is while the Nether runs (the existing systems read these through `sim`).
export const NETHER_CONTEXT = ['world', 'items', 'changes', 'farming', 'trees', 'containers', 'redstone', 'tileEntities', 'dirtyTiles', 'tiles', 'fluids', 'fire', 'falling', 'light', 'dispense', 'mobs', 'vehicles', 'leads']; // b63: + vehicles, leads

// DimensionWorld.netherChunk keeps the chests (with their loot) and spawners of each generated structure column; a fresh Nether takes them as tile entities.
export function applyPopulation(n, source) {
  const records = source.population?.records;
  if (!records) return;
  const w = n.world;
  for (const r of records.values()) {
    for (const t of r.chests ?? []) {
      if (!isChestBlock(w.get(t.x, t.y, t.z))) continue;
      const tile = newChest(t.facing);
      for (const s of t.items ?? []) { const m = itemFromOriginal(s.id, s.damage); if (m && s.slot >= 0 && s.slot < 27) tile.items[s.slot] = makeStack(m.id, s.count, m.damage, s.stored); }
      n.tiles.chests[`${t.x},${t.y},${t.z}`] = tile;
    }
    for (const t of r.spawners ?? []) if (w.get(t.x, t.y, t.z) === MOB_SPAWNER && !n.tileEntities.spawners.get(t.x, t.y, t.z)) n.tileEntities.spawners.add({ x: t.x, y: t.y, z: t.z, EntityId: t.entityId });
  }
}

// Builds every system of the Nether over `n.world` (n already holds world, items, changes, dirtyTiles, xp). `saved` is what saveField wrote.
export function buildNetherSystems(sim, n, source, saved = {}) {
  const w = n.world, drop = (...a) => sim.serverItems.stacksDrop(...a);
  n.weather = new Weather(); // no rain, snow or thunder here; it owns the random-tick stream (WorldServer.updateLCG of this dimension)
  n.tiles = new Survival(saved.tiles ?? {}, 'creative');
  const te = saved.tileEntities ?? {};
  restorePots(w, te.pots); // b103 tiles103
  n.tileEntities = { world: w, signs: Signs.fromJSON(saved.signs), skulls: Skulls.fromJSON(saved.skulls), beacons: new Beacons().fromJSON(te.beacons), spawners: MobSpawners.fromJSON(te.spawners), commandBlocks: CommandBlockTiles.fromJSON(te.commandBlocks) /* b79 mplanes79 */, chests: n.tiles.chests, enders: n.tiles.enderTiles };
  if (source.provider) w.fortressSpawns = (x, y, z) => fortressMonsterSpawnList(source.provider.bridge, (bx, by, bz) => (w.get(bx, by, bz) === NETHER_BRICK ? 112 : 0), x, y, z);
  watchSupportLoss(w, drop); // b84 drops84
  installServerSkullBreak(sim, w, () => n.tileEntities.skulls, () => n.items); // b84 drops84
  n.redstone = new LiveRedstone(w, {
    entitiesIn: (box, mode) => mode === 'minecart' || mode === 'inventory' ? n.vehicles?.cartsIn(box, mode) ?? [] : [...sim.players.values()].filter(p => p.dimension === (n.dim ?? NETHER) && p.position.x + .3 > box[0] && p.position.x - .3 < box[3] && p.position.y + 1.8 > box[1] && p.position.y < box[4] && p.position.z + .3 > box[2] && p.position.z - .3 < box[5]).map(p => ({ ...p.position })),
    environment: () => ({ sky: 0, skylightSubtracted: 0, celestialAngle: 0, noSky: true }),
    skyLight: () => 0,
    drop: serverRedstoneDrop(sim, () => n.items), skulls: () => n.tileEntities.skulls, // b83 mppiston83 (server-redstone-drops.js)
  });
  n.redstone.restore(saved.redstone);
  installMusic(sim, n.redstone, n.dim ?? NETHER, saved.redstone); // b66 mpbooks: note blocks and jukeboxes of this dimension
  installServerCommandBlocks(sim, n.redstone, n, n.dim ?? NETHER); // b80 mpcmd80: this dimension's command blocks run in it
  n.containers = new ServerContainers(sim); n.containers.dim = n.dim ?? NETHER; // b63: the End is built by the same function with n.dim = 1
  n.light = new LightVolume(w, (x, y, z, b) => lightEmission(b, n.redstone.lit.has(`${x},${y},${z}`) || n.containers.litFurnaces.has(`${x},${y},${z}`)));
  w.blockLight = (x, y, z) => n.light.blockAt(x, y, z);
  w.fullLight = (x, y, z) => n.light.level(x, y, z, 0);
  n.fluids = new Fluids(w, { random: n.weather.random, nether: (n.dim ?? NETHER) === NETHER, skyless: true });
  n.fluids.load(saved.fluidTicks);
  installFluidHooks(n.fluids, sim, n.dim ?? NETHER, () => n.items); // b75 mpbuckets75
  n.fire = new Fire(w, { weather: () => n.weather, stillLava: (x, y, z) => !n.fluids.pending.has(n.fluids.key(x, y, z, LAVA)) });
  // BlockFire.updateTick and EntityLightningBolt read World.difficultySetting (ahb.r), the same value in every dimension (setDifficultyForAllWorlds): follow the simulation's, as ServerLightning does for the Overworld fire (b108 fire108).
  Object.defineProperty(n.fire.L, 'difficulty', { get: () => sim.difficulty, set() {}, configurable: true });
  n.fire.watch(); n.fire.sharedRandomTicks = true; n.fire.load(saved.fireTicks);
  n.trees = new Trees(w, { random: n.weather.random, apply: noop, drop, light: (x, y, z) => n.light.level(x, y, z, 0) }).watch();
  n.plants = new Plants(w, { drop, broken: noop, apply: noop }).watch();
  n.falling = new FallingBlocks(w, { drop: (...a) => sim.serverItems.fallingDrop(...a), apply: noop, tile: serverFallingTile(n) /* b78 falling78 */ }, saved.falling).watch();
  n.falling.load(saved.fallingTicks);
  n.tickTree = attachTickTree({ fluids: n.fluids, fire: n.fire, falling: n.falling, redstone: { redstone: n.redstone, tickBegin: () => n.redstone.beginTick() } }); // b93 mpobjects93: one tree per dimension (see simulation.js)
  n.farming = new Farming(w, saved.farms);
  n.farming.lightLevel = (x, y, z) => n.light.level(x, y, z, 0);
  n.farming.rained = () => false;
  n.weather.activeChunkSource = sim.chunkSets.sourceFor(n.dim ?? NETHER); // b67 serverchunks
  n.farming.sharedRandomTicks = true; n.farming.random = n.farming.stemRandom = n.weather.random; // b68 chunkscan2
  n.weather.blockTick = (x, y, z, b) => n.fire.randomTick(x, y, z, b) || n.trees.randomTick(x, y, z, b) || n.plants.randomTick(x, y, z, b) || n.farming.randomTick(x, y, z, b);
}

// Systems that need `sim.*` to be the Nether while they are built (ContainerTicks registers on sim.redstone, hoppers and dispensers read sim.tiles), and the mobs.
export function buildNetherInside(sim, n, saved = {}) {
  n.dispense = sim.dispense = new ServerProjectiles(sim); n.dispense.dim = n.dim ?? NETHER; /* b62 lead: the full projectile system, so bows and throws work here */ // hooks THIS world's redstone (TNT primed by flint and steel)
  n.containers.ticks = new ContainerTicks(sim); n.containers.ticks.dim = n.dim ?? NETHER; // registers the hopper / dispenser / trapped chest behaviours on THIS redstone
  // The mobs: a ServerMobs whose host is `sim` with the Nether's world, light, items, weather and sound tag (dimension -1) laid over it.
  const host = Object.create(sim, {
    world: { value: n.world }, light: { value: n.light }, items: { value: n.items }, weather: { value: n.weather }, darkness: { value: 0 },
    serverItems: { value: Object.create(sim.serverItems, { xp: { value: n.xp }, taken: { get: () => n.taken } }) }, // b79 mplanes79: taken is this dimension's S0D list also outside a swap
    soundsOut: { value: { push: s => sim.soundsOut.push({ ...s, dim: n.dim ?? NETHER }) } },
  });
  n.mobs = new ServerMobs(host, Array.isArray(saved.mobs) ? saved.mobs : [], { naturalSpawning: n.overMobs.spawning, inhabited: saved.inhabited }); // b109 inhabit109
  n.mobs.mobs.ignite = (x, y, z) => n.fire.ignite(x, y, z); // a fireball sets fire where it lands
  sim.mobs = n.mobs;
  buildNetherVehicles(sim, n, saved.vehicles ?? null); // b63: after the mobs and the dispenser (a pig's seat, a dispenser's boat)
  n.pistons = new ServerPistons({ sim, dim: n.dim ?? NETHER, redstone: n.redstone, world: n.world, mobs: () => n.mobs, items: () => n.items, xp: () => n.xp, dispense: () => n.dispense, falling: () => n.falling, vehicles: () => n.vehicles }); // b66 mppistons
  if (saved.items) n.items.load(saved.items, s => reader.read(s), 0, { reload: true });
}

// What the Nether adds to the save (read back through `saveField`).
export function saveNether(n) {
  const tiles = n.tiles.serialize(), picked = {};
  for (const key of TILE_SAVE) picked[key] = tiles[key];
  return {
    tiles: picked, signs: n.tileEntities.signs.toJSON(), skulls: n.tileEntities.skulls.toJSON(),
    tileEntities: { beacons: n.tileEntities.beacons.toJSON(), spawners: n.tileEntities.spawners.toJSON(), commandBlocks: n.tileEntities.commandBlocks.toJSON(n.world), ...potsField(n.world) },
    items: n.items.serialize(), fluidTicks: n.fluids.save(), fireTicks: n.fire.save(), falling: n.falling.serialize(), fallingTicks: n.falling.save(),
    farms: n.farming.serialize(), redstone: n.redstone.save(), mobs: n.mobs ? n.mobs.save() : [], inhabited: n.mobs?.inhabited.save(), xpOrbs: n.xp.serialize(), vehicles: n.vehicles?.save(),
  };
}

// One game tick of the Nether, run with the context swapped in (`sim.*` is the Nether). `players` are the Nether's. Mirrors DedicatedSimulation.tick's order for the world systems.
export function tickNether(sim, n, players) {
  const w = n.world, beforeLit = new Set(n.redstone.lit);
  n.containers.tick();
  if (n.items.items.length) {
    n.items.tick(w);
    if (n.items.items.length > 300) n.items.items.splice(0, n.items.items.length - 300);
  }
  n.items.sounds.length = 0;
  sim.serverItems.tickOrbs(n.dim ?? NETHER); // b63: this dimension's orbs (sim.serverItems.xp is n.xp inside the swap) after the items, as the Overworld's tick
  n.mobs.mobs.cachedSpawnPoint ??= n.overMobs.mobs.cachedSpawnPoint; // SpawnerAnimals keeps 24 blocks from the OVERWORLD spawn in every dimension
  // b91 mpobjects91: WorldServer.tick's random block ticks run before World.updateEntities and the tracker flush (bytecode-read mt.b), as in simulation.js.
  // b92 mpobjects92 (mt.b: tickPending before tickBlocks): the scheduled tickUpdates and the queued block events precede the random ticks and the entities; the tile entities follow the entities.
  n.mobs.spawnStep(); // b93 mpobjects93: SpawnerAnimals before tickPending (mt.b); n.mobs.tick() below skips its own pass
  tickScheduledSystems({ falling: n.falling, farming: n.farming, fluids: n.fluids, fire: n.fire, redstone: n.redstone, tickTree: n.tickTree, eventsLater: true },
    { time: sim.time, daylight: 0, x: 64, z: 64 }, { farming: noop, fluids: noop, fire: noop });
  n.weather.tickDimension(w, null); // the three random block ticks per section, over the whole finite world (as the Overworld's weather.tick(world))
  n.weather.drain();
  n.flushed = flushDimension(sim, n, beforeLit); // b96 mpobjects96: mt.b's mq.b() for this dimension, after the random ticks and before the villages, the block events and the entity pass
  n.mobs.villageStep(); // b96 mpobjects96: wc.a() / wb.a() (see ServerMobs.villageStep)
  tickBlockEvents({ redstone: n.redstone }); // b94 mpobjects94: sendQueuedBlockEvents is mt.b's last step, after the random ticks
  n.dispense.tick();
  viewNetherPlayers(n, players); n.vehicles.riderInput(); // b63: a pig steers on this tick's keys
  n.mobs.tick();
  n.vehicles.tick();
  n.dispense.tickJoined?.(); // b81 blast81
  tickSpawners({ mobs: n.mobs, spawners: n.tileEntities.spawners, random: n.weather.random, players, light: netherLight(n), time: sim.time, vehicles: n.vehicles, viewDistance: sim.rules?.viewDistance }); // b70 serverprops2: tracker clamp (undefined = 10) // b65: + vehicles; b63: MobSpawnerBaseLogic (blaze spawners), after the entities
  n.falling.tickEntities(); // b92: the scheduled part ran above; b90 mpobjects90: before the tracker pass (see simulation.js)
  tickTileSystems({ hoppers: n.containers.ticks.hoppers, redstone: n.redstone }); // b92: the end of updateEntities
  n.dispense.flush();
  n.pistons.flush(); // b66 mppistons
  tickBeacons(n.tileEntities.beacons, { world: w, time: sim.ticks /* b87 tiles87: getTotalWorldTime (DerivedWorldInfo reads the Overworld's) */, apply: (pl, e) => {
    const p = pl.player;
    p.survival.effects.add(e);
    (p.effectsOut ??= []).push({ id: e.id, amplifier: e.amplifier, duration: e.duration, ambient: !!e.ambient });
  }, players: players.map(p => ({ x: p.position.x, y: p.position.y, z: p.position.z, width: PHYSICS.width, height: PHYSICS.height, player: p })) });
  dimensionLitDiff(n, beforeLit);
  settleDimension(sim, n); // b96: what the entity pass, block events and tile entities changed waits for the next tick's flush; its light and tiles settle now
}

// b96 mpobjects96 (the Overworld's flushChanges, simulation.js b95, for the Nether and the End): the lamp / rail diff since `beforeLit` joins the changes; `beforeLit` then advances.
function dimensionLitDiff(n, beforeLit) {
  const w = n.world, settled = n.settled ??= new Set();
  for (const key of new Set([...beforeLit, ...n.redstone.lit])) if (beforeLit.has(key) !== n.redstone.lit.has(key)) {
    const [x, y, z] = key.split(',').map(Number);
    n.changes.set(key, [x, y, z, w.get(x, y, z), w.getMeta(x, y, z)]);
    settled.delete(key);
  }
  beforeLit.clear(); for (const k of n.redstone.lit) beforeLit.add(k);
}
// Light flood (one per merged box) and tile cleanup once per cell; `settled` is cleared by a later put of the cell (the dimension's put hook).
function settleDimension(sim, n) {
  const settled = n.settled ??= new Set(), w = n.world;
  const fresh = [...n.changes].filter(([k]) => !settled.has(k)).map(([, v]) => v);
  n.light.updateMany(fresh); // b78 mpexplosion78
  for (const [x, y, z] of fresh) { sim.dropTiles(x, y, z, w.get(x, y, z)); settled.add(`${x},${y},${z}`); }
}
// The dimension's chunk-update flush: the tick message's changes / chunks / tiles. Runs inside the dimension's swap.
function flushDimension(sim, n, beforeLit) {
  const w = n.world;
  dimensionLitDiff(n, beforeLit);
  settleDimension(sim, n);
  const final = [...n.changes.values()].map(([x, y, z]) => [x, y, z, w.get(x, y, z), w.getMeta(x, y, z)]);
  n.changes.clear(); n.settled.clear();
  const { changes, chunks } = splitChanges(final, (cx, cz) => w.chunks.get(`${cx},${cz}`), (cx, cz, mask) => describeTiles(n.tileEntities, cx, cz, mask));
  const tiles = [], seen = new Set(), covered = (x, y, z) => chunks.some(c => c.x === x >> 4 && c.z === z >> 4 && (c.mask >> (y >> 4) & 1));
  for (const [x, y, z] of [...changes, ...[...n.dirtyTiles].map(k => k.split(',').map(Number))]) {
    const key = `${x},${y},${z}`;
    if (seen.has(key) || covered(x, y, z)) continue;
    seen.add(key);
    const t = describeCell(n.tileEntities, x, y, z);
    if (t) tiles.push(t);
  }
  n.dirtyTiles.clear();
  return { changes, ...(chunks.length ? { chunks } : {}), ...(tiles.length ? { tiles } : {}), lit: [...beforeLit] /* b97 mpobjects97: the lit set at the flush (dimensionLitDiff advanced beforeLit to it), what the S23 / S22 cells of this message show */ };
}
