// Batch 61 mpnether: dimension travel on the dedicated multiplayer server (the Nether; the End is not connected).
//
// What this module does, and the evidence behind it:
//   * A second finite world for the Nether, built the first time somebody needs it. Its 8 x 8 columns come from the single-player generator
//     (DimensionWorld.generateTerrainChunk for dimension -1, the same seed rules), about one second of work once. Edits to it are kept like the
//     Overworld's (`world.edits`) and saved with the world; its item entities are not saved (a gap, see the track note).
//   * Every server player has a `dimension` (0 or -1) and a `world`. movePlayer already reads the player's own world.
//   * Standing in a lit portal runs PortalState (Entity.onEntityUpdate, 80 ticks in Survival, 1 in Creative: dimensions.js). The trip is
//     transferEntityToWorld: coordinates scaled by 8 (transferTarget), then the Teleporter (placeInExistingPortal, radius 128, makePortal).
//     The finite worlds are 128 wide, so coordinates are scaled about the middle (64, 64) and the target is kept 24 blocks inside the edge.
//   * `dimRespawn` (S07 Respawn plus the new world) tells the client to swap its world; the server sends it before that player's next tick message.
//     Each player gets the tick message of their own dimension (`alt`), with only that dimension's players, items and cell changes.
//   * Flint and steel lights fire on the server; BlockFire.onBlockAdded then tries the portal (NetherLive, the same rules as single player).
//   * The `portal` achievement (pc.y, bytecode-read in EntityPlayerMP.travelToDimension) goes to a player on every trip that is not to or from the End.
// Batch 62 (mpnether2): the Nether's fluids, fire, random ticks, falling blocks, redstone, containers, mobs and saved state live in server-nether.js; the End is not connected.
import { DimensionWorld } from '../dimension-world.js';
import { javaSeed } from '../java-world.js';
import { JavaRandom } from '../java-random.js';
import { materialSolid } from '../plants.js';
import { ItemEntities } from '../item-entities.js';
import { Signs, isSign } from '../signs.js';
import { Skulls } from '../skull.js';
import { Beacons } from '../pyramid.js';
import { MobSpawners } from '../mob-spawner.js';
import { Weather } from '../weather.js';
import { Torches } from '../torches.js';
import { Doors } from '../doors-panes.js';
import { Beds } from '../bed.js';
import { Rails } from '../rails.js';
import { Plants } from '../plants.js';
import { ITEMS } from '../survival.js';
import { NetherLive } from '../nether-portal-live.js';
import { PORTAL, FIRE } from '../nether-portal.js';
import { describeTiles, describeCell } from '../tile-sync.js';
import { PortalState, Teleporter, transferTarget, GAME_IDS, portalCooldown } from '../dimensions.js';
import { encodeColumn, splitChanges } from './protocol.js';
import { FiniteDimensionWorld, NETHER } from './client-dimensions.js';
import { ServerEnd } from './server-end.js'; // b63 mpend: the End
import { ExperienceOrbs } from '../experience.js';
import { pinOverworldVehicles } from './server-nether-vehicles.js'; // b63: vehicles, leads and animal clicks in the Nether
import { NETHER_CONTEXT, buildNetherSystems, buildNetherInside, saveNether, tickNether, applyPopulation } from './server-nether.js';
import { swapTiles } from './server-tile-swaps.js'; // b88 tiles88
import { ServerPortalShots } from './server-portal-shots.js'; // b91 entnbt91: arrows and rockets through portals
import { ServerPortalTravel } from './server-portal-travel.js'; // b92 portals92: mobs, items, orbs, carts and boats through portals
import { expectPosLook, sendPosLook } from './server-pos-look.js'; // b102 horse102

const OVERWORLD = 0, END = 1, MIDDLE = 64, MARGIN = 24, SIZE = 128;
const noop = () => {};
// Entity yaw: the game's radians (0 looks toward -z) <-> Minecraft degrees (0 looks toward +z); the same two lines as dimension-live.js.
export const gameYaw = degrees => Math.PI - degrees * Math.PI / 180;
export const mcYaw = yaw => (Math.PI - yaw) * 180 / Math.PI;
const solidId = id => id !== 0 && materialSolid(id);
const clamp = v => Math.max(MARGIN, Math.min(SIZE - MARGIN, v));
const TILE_KEYS = ['chests', 'furnaces', 'dispensers', 'hoppers', 'brewing', 'enderTiles', 'tableNames'];
// Simulation methods a player's own message reaches (by player id); each runs inside that player's dimension.
const ENTRY_POINTS = ['pickup', 'invClick', 'invAck', 'invClose', 'closeWindow', 'clickWindow', 'windowInventory', 'confirmTransaction', 'station', 'dropHeld', 'updateSign', 'chooseBeacon', 'tradeSelect', 'setBeaconPayment', 'queueVehicle', 'horseJump', 'horseInventory'];

export class ServerDimensions {
  constructor(sim, saved = {}) {
    this.sim = sim; this.saved = saved ?? {}; this.nether = null; this.depth = 0; this.alt = {}; this.clearWeather = new Weather().save();
    this.teleporters = new Map(); this.overworld = sim.world; this.shots = new ServerPortalShots(this); this.travel = new ServerPortalTravel(this); this.end = new ServerEnd(this); // b63 mpend: the End (server-end.js)
    // sim.world is swapped while a Nether player's action runs
    pinOverworldVehicles(sim, this); // b63: the Overworld's vehicles see Overworld players only; the Nether has its own (server-nether-vehicles.js)
    // Overworld: a fire block lights a complete frame and a portal block without its frame goes (nether-portal-live.js, chained after Fire).
    new NetherLive(sim.world, { random: sim.weather.random, apply: noop, drop: (...d) => sim.serverItems.stacksDrop(...d) /* b83 mppiston83: a wart losing its soul sand drops, as in single player */ }).watch();
    for (const name of ENTRY_POINTS) {
      if (typeof sim[name] !== 'function') continue;
      const original = sim[name].bind(sim);
      sim[name] = (id, ...rest) => this.within(sim.players.get(id), () => original(id, ...rest));
    }
    // A Nether player who respawns starts at the Overworld spawn (their bed or the world spawn), so the world swap follows ServerSurvival.respawn.
    const respawn = sim.serverSurvival.respawn.bind(sim.serverSurvival);
    sim.serverSurvival.respawn = p => { if (p?.conquered && !p.dead) return this.end.finishCredits(p); if (p) p.conquered = false; /* b64 mpdragon: C16 after the credits */ const was = p?.dimension; const done = respawn(p); if (done && was) this.arrive(p, OVERWORLD, { at: p.position }); return done; };
    // Each tick the simulation finishes, the portals are checked and the Nether (items, cell changes) is ticked and described: `alt` is its message.
    const tick = sim.tick.bind(sim);
    sim.tick = () => { const message = tick(); this.afterTick(message); return message; };
  }
  get active() { return !!this.nether; }
  // The Nether, built on first use.
  ensureNether() {
    if (this.nether) return this.nether;
    const sim = this.sim, seed = sim.world.seed, world = new FiniteDimensionWorld(seed, NETHER), source = new DimensionWorld(seed, NETHER);
    for (let cx = 0; cx < SIZE / 16; cx++) for (let cz = 0; cz < SIZE / 16; cz++) {
      const column = world.chunks.get(`${cx},${cz}`), made = source.generateTerrainChunk(cx, cz);
      column.blocks.set(made.blocks); column.meta.set(made.metadata);
    }
    const saved = this.saved.nether ?? {}, edits = Array.isArray(saved.edits) ? saved.edits : [];
    for (let i = 0; i < edits.length; i += 100000) world.restore(edits.slice(i, i + 100000));
    const n = { world, changes: new Map(), items: new ItemEntities(), itemsSent: 0, dirtyTiles: new Set(), xp: new ExperienceOrbs(saved.xpOrbs), taken: [], overMobs: sim.mobs }; // b63: the Nether's own orbs and pickup list
    n.items.joined = e => { e.eid = ++sim.nextItemId; };
    sim.stats?.watchItems(n.items); // b63 mpstats: drops in the Nether count too
    buildNetherSystems(sim, n, source, saved); // b62: tiles, tile entities, redstone, containers, light, fluids, fire, trees, plants, falling, farming, weather
    if (!saved.tiles) applyPopulation(n, source); // a Nether nobody has saved yet: the fortress chests' loot and the blaze spawners
    const put = world.put.bind(world), swaps = { get signs() { return n.tileEntities?.signs; }, get containers() { return n.containers; }, own: () => sim.world === world }; // b88 tiles88
    world.put = (x, y, z, b, m = 0, track = true) => {
      const old = world.get(x, y, z), meta = world.getMeta(x, y, z), result = put(x, y, z, b, m, track);
      if (result && (old !== b || meta !== m)) { n.changes.set(`${x},${y},${z}`, [x, y, z, b, m]); n.settled?.delete(`${x},${y},${z}`); } // b96 mpobjects96: a later put re-opens the cell for the next flush's light and tiles
      if (result && old !== b && isSign(old)) n.tileEntities?.signs.remove(x, y, z); // b87 tiles87: a 63 <-> 68 swap starts a fresh tile (simulation.js)
      if (result) swapTiles(swaps, x, y, z, old, meta, b, m); // b88 tiles88: meta-only sign rewrite, chest <-> trapped chest (server-tile-swaps.js; inside this dimension's swap only)
      return result;
    };
    // The block rules that need no clock: neighbours dropping torches, doors, beds, rails and plants, and the portal itself.
    const drop = (...a) => sim.serverItems.stacksDrop(...a);
    for (const System of [Rails, Torches, Doors, Beds]) new System(world, { drop, apply: noop }).watch();
    new NetherLive(world, { random: sim.weather.random, apply: noop, drop }).watch(); // b83 mppiston83: + drop (BlockNetherWart support loss, as single player)
    this.nether = n; // set before the inside build: ServerContainers.adopt and the mobs may call back
    this.swap(n, () => buildNetherInside(sim, n, saved)); // systems that register on `sim.*` while they are built (dispensers, hoppers, the mobs)
    sim.dispense?.adopt?.(n.dispense); // b62 lead: saved Nether arrows, balls and potions (the Overworld's stand-in lane) move to the Nether's own instance
    return n;
  }
  // The stand-ins `sim` reads while a Nether player's action runs (sim.world is the Overworld otherwise).
  context(n) { return Object.fromEntries(NETHER_CONTEXT.map(key => [key, n[key]])); } // b62: + tiles, fluids, fire, falling, light, dispense, mobs; b63: + vehicles, leads
  swap(n, fn) {
    const sim = this.sim, context = this.context(n), keep = {}, xp = sim.serverItems.xp, taken = sim.serverItems.taken;
    for (const key of Object.keys(context)) { keep[key] = sim[key]; sim[key] = context[key]; }
    sim.serverItems.xp = n.xp; sim.serverItems.taken = n.taken; this.depth++; // b63: the Nether's orbs and S0D list
    try { return fn(); } finally { this.depth--; sim.serverItems.xp = xp; sim.serverItems.taken = taken; for (const key of Object.keys(keep)) sim[key] = keep[key]; }
  }
  // b63: the state object of a dimension (-1 the Nether, 1 the End), built on first use; the world and the Overworld mob view by dimension.
  state(d) { return d === END ? this.end.ensure() : this.ensureNether(); }
  worldOf(d) { return d ? this.state(d).world : this.overworld; }
  mobsOf(d) { return d === END ? this.end.n.mobs : d ? this.nether.mobs : (this.nether?.overMobs ?? this.end.n?.overMobs ?? this.sim.mobs); }
  // Runs `fn` as the player's dimension: a Nether player's block edits, digs, drops and windows touch the Nether's world, items and tile entities.
  within(p, fn) {
    if (!p?.dimension || this.depth) return fn();
    const n = this.state(p.dimension), tiles = {};
    for (const key of TILE_KEYS) { tiles[key] = p.survival[key]; p.survival[key] = n.tiles[key]; } // chests, furnaces ... are keyed by cell only
    try { return this.swap(n, fn); } finally { for (const key of TILE_KEYS) p.survival[key] = tiles[key]; }
  }
  // ItemFlintAndSteel.onItemUse: the cell on the clicked face, if it is air and inside the build limits, takes a fire block; the tool wears (Survival).
  // The sound is the server's. Returns true when the held item was flint and steel (the click is used up either way).
  useItem(p, target, id) {
    if (this.end.useItem(p, target, id)) return true; // b63 mpend: an eye of ender on an end portal frame
    if (ITEMS[id]?.kind !== 'flint_and_steel') return false;
    const sim = this.sim, w = this.worldOf(p.dimension), q = target.adjacent;
    if (!q || q[1] === 0 || q[1] >= 256 || !w.inside(...q)) return true;
    if (w.get(...q) === 0) {
      sim.soundsOut.push({ name: 'fire.ignite', x: q[0] + 0.5, y: q[1] + 0.5, z: q[2] + 0.5, volume: 1, pitch: Math.fround(Math.fround(sim.soundRand.nextFloat() * Math.fround(0.4)) + Math.fround(0.8)), except: null, dim: p.dimension | 0 });
      if (p.dimension) w.set(q[0], q[1], q[2], FIRE, true, 0); else sim.fire.ignite(...q);
    }
    if (!p.survival.creative) p.survival.wear(id);
    sim.stats?.used(p, id); // b64 mpstats2: ItemFlintAndSteel.onItemUse returned true (the use stat)
    return true;
  }
  // ---- joining, saving and describing ----
  // A player saved in the Nether comes back to it.
  adopt(p, saved) {
    if (saved?.dimension === END) { this.end.adopt(p); p.portal = new PortalState(); p.portal.timeUntilPortal = portalCooldown(true); return; } // b63 mpend
    if (saved?.dimension !== NETHER) return;
    p.world = this.ensureNether().world; p.dimension = NETHER; p.portal = new PortalState(); p.portal.timeUntilPortal = portalCooldown(true);
    const n = this.nether;
    n.overMobs.removePlayer(p.id); n.mobs.addPlayer(p); // the Overworld's mobs must not target a player who is not there; the Nether's do
  }
  // b78 mphorse78: the ServerVehicles instance that owns this player's dimension (the Overworld's `sim.vehicles` is not swapped in outside an action).
  vehiclesOf(p) { return p?.dimension === NETHER ? this.nether?.vehicles : p?.dimension ? this.end.n?.vehicles : this.sim.vehicles; }
  // A player who disconnects leaves the Nether's mob view as well (simulation.removePlayer hook).
  removePlayer(id) { this.nether?.mobs.removePlayer(id); this.nether?.vehicles?.views.delete(id); this.end.n?.mobs.removePlayer(id); this.end.n?.vehicles?.views.delete(id); }
  savedFields(p) { return p.dimension ? { dimension: p.dimension } : {}; }
  saveField() {
    const n = this.nether, out = {};
    if (n) out.nether = { edits: [...n.world.edits], ...saveNether(n) }; else if (this.saved.nether) out.nether = this.saved.nether;
    const end = this.end.saveField(); if (end) out.end = end; // b63 mpend
    return Object.keys(out).length ? { dimensions: out } : {};
  }
  list(items) { return items.items.filter(e => !e.dead).map(e => ({ i: e.eid, stack: e.stack, x: e.x, y: e.y, z: e.z, age: e.age, hover: e.hover, delay: e.delay, mx: e.mx, my: e.my, mz: e.mz, ...(e.fire > 0 ? { b: 1 } : {}), ...(e.velocityChanged ? { vc: 1 } : {}) })); } // b82 fireext82: `b` the fire flag; b83 tracker83: `vc` velocityChanged (simulation.js itemList)
  // The world snapshot a player in another dimension joins or arrives with (null for an Overworld player).
  snapshotFor(playerId) {
    const p = this.sim.players.get(playerId);
    if (!p?.dimension) return null;
    const n = this.state(p.dimension), sim = this.sim;
    return { gameMode: sim.gameMode, ...(sim.hardcore ? { hardcore: true } : {}), items: this.list(n.items), seed: n.world.seed, biome: n.world.biome, generationVersion: n.world.generationVersion, dimension: p.dimension, ...(n.world.endWindow ? { window: n.world.endWindow } : {}), // b65 mpendwindow: the End's layout
      time: sim.time, ticks: sim.ticks, columns: sim.chunkViews.columnsFor(playerId, n.world) /* b71 mpchunks */, chunkView: true, players: sim.presence(p.dimension), weather: this.clearWeather, redstone: { lit: [...n.redstone.lit] }, contTiles: this.swap(n, () => n.containers.describeAll()) };
  }
  // ---- per tick ----
  afterTick(base) {
    const sim = this.sim;
    // b94 mpobjects94 (bytecode-read mt.b: ahp.a(getTotalWorldTime) is WorldServer.tick's step before its entities): the OVERWORLD teleporter's sweep precedes every arrival there (the Nether's and the End's
    // entity passes follow the Overworld's whole tick), so an entry unused for 600 ticks is gone at a multiple of 100 before a trip from the Nether finds it. The Nether's sweep stays below, after the
    // Overworld's entity pass (a trip into the Nether runs there) and before the Nether's own tick.
    this.sweepTeleporters(sim, d => d === OVERWORLD);
    for (const p of [...sim.players.values()]) if (!p.dead) this.checkPortal(p);
    this.shots.step(); // b91 entnbt91: the arrows and rockets of every dimension in portals
    this.travel.step(OVERWORLD); // b92 portals92: the Overworld's mobs, items, orbs, carts and boats (the Nether's and the End's are walked after their own tick, netherMessage)
    this.sweepTeleporters(sim, d => d !== OVERWORLD);
    this.alt = {};
    if (this.nether) this.alt[NETHER] = this.netherMessage(base);
    if (this.end.n) this.alt[END] = this.netherMessage(base, this.end.n, END); // b63 mpend
  }
  sweepTeleporters(sim, pick) { for (const [d, t] of this.teleporters) if (pick(d)) t.removeStale(sim.ticks); } // Teleporter.removeStalePortalLocations tests the multiple of 100 itself
  // BlockPortal.onEntityCollidedWithBlock (the box overlaps a portal block) and Entity.onEntityUpdate's timer; `p.previous` is the last tick's position.
  checkPortal(p) {
    if (this.end.checkPortal(p)) return; // b63 mpend: BlockEndPortal
    const w = p.world, at = p.position, hw = 0.3 - 0.001;
    p.portal ??= new PortalState();
    let inside = false;
    for (let x = Math.floor(at.x - hw); x <= Math.floor(at.x + hw) && !inside; x++) for (let z = Math.floor(at.z - hw); z <= Math.floor(at.z + hw) && !inside; z++) for (let y = Math.floor(at.y + 0.001); y <= Math.floor(at.y + 1.8 - 0.001); y++) {
      if (w.get(x, y, z) === PORTAL) { inside = true; break; }
    }
    if (inside) p.portal.setInPortal(p.previous.x, p.previous.z, at.x, at.z);
    if (this.sim.rules?.allowNether === false) { if (p.portal.timeUntilPortal > 0) p.portal.timeUntilPortal--; return; } // b69 serverprops: allow-nether false, Entity.onEntityUpdate (sa.C) never counts up (inPortal is not reset)
    const go = p.portal.tick(p.dimension | 0, { isPlayer: true, creative: p.survival.creative, riding: false });
    if (go !== null) this.arrive(p, go);
  }
  teleporterFor(dimension) {
    let t = this.teleporters.get(dimension);
    if (t) return t;
    const sim = this.sim, w = this.worldOf(dimension), seed = javaSeed(w.seed);
    const adapter = { get: (x, y, z) => w.get(x, y, z), notify: noop, get time() { return sim.ticks; }, actualHeight: dimension ? 128 : 256, dimension, seed,
      set: (x, y, z, id, meta = 0, flags = 3) => { if (flags === 2) w.put(x, y, z, id, meta, true); else w.set(x, y, z, id, true, meta); } };
    this.teleporters.set(dimension, t = new Teleporter(adapter, { isSolid: solidId, random: new JavaRandom(seed) }));
    return t;
  }
  // transferEntityToWorld for `e` (Minecraft units, `x`/`y`/`z`/`yaw`) leaving `from` for `to`: the End's platform, or the coordinates scaled about the middle and the Teleporter in the destination's context.
  // Shared by the player's trip (arrive) and the arrows and rockets that cross portals (server-portal-shots.js, b91 entnbt91).
  placeEntity(e, from, to, teleporter = true) {
    if (to === END) { this.end.place(e, from, e.yaw); return; } // b63 mpend: the platform at the End's entrance
    const dest = this.worldOf(to), tt = transferTarget(from, to, e.x - MIDDLE, e.y, e.z - MIDDLE, e.yaw);
    Object.assign(e, { x: clamp(tt.x + MIDDLE), y: tt.y, z: clamp(tt.z + MIDDLE), yaw: tt.yaw });
    // the Teleporter's writes run neighbour rules (a torch beside the frame drops): in the destination's context
    if (!teleporter) return; // b91 entnbt91: a copy whose saved Dimension is 1 (oi.a runs the Teleporter only when j != 1)
    const place = () => this.teleporterFor(to).placeInPortal(e, e.x, e.y, e.z, e.yaw);
    if (to) this.swap(dest === this.overworld ? this.ensureNether() : this.ensureNether(), place); else place();
  }
  // The trip: the destination is built, the Teleporter places the player, and a `dimRespawn` is queued for the connection. `at` skips the search (a respawn).
  arrive(p, to, { at = null, exit = false } = {}) {
    const sim = this.sim, from = p.dimension | 0;
    if (to === from) return false;
    const dest = this.worldOf(to);
    const e = { x: p.position.x, y: p.position.y, z: p.position.z, vx: 0, vy: 0, vz: 0, yaw: mcYaw(p.yaw), pitch: 0, teleportDirection: p.portal?.teleportDirection ?? 0 };
    if (at) Object.assign(e, { x: at.x, y: at.y, z: at.z });
    else this.placeEntity(e, from, to);
    // The player leaves the old dimension: the mob view goes (or comes back), and everything aimed at the old world is dropped.
    sim.vehicles?.dismount(p); // b61 lead: a rider leaves the vehicle (Entity.travelToDimension mounts nothing across)
    this.mobsOf(from).removePlayer(p.id); this.mobsOf(to).addPlayer(p); // b62: each dimension's mobs see only its own players
    p.world = dest; p.dimension = to;
    p.arrivedAt = sim.ticks; // b88 track88: the port tick of the transfer (ThrownTracks `arrived`: a destination ticked later in this port tick lists its spawns before the player)
    p.position.copy({ x: e.x, y: e.y, z: e.z }); p.previous.copy(p.position);
    Object.assign(p.velocity, { x: 0, y: 0, z: 0 }); Object.assign(p, { fallDistance: 0, landedFall: 0, grounded: false });
    if (!at) p.yaw = gameYaw(e.yaw);
    p.pitch = 0; p.itemInUse = null; p.dig.abort(); if (p.window) sim.closeWindow(p.id);
    p.blocks = p.resendCells = p.mobPackets = p.cracksOut = p.openSign = p.openBeacon = null;
    p.portal ??= new PortalState(); p.portal.timeUntilPortal = portalCooldown(true); p.portal.inPortal = false;
    if (!this.end.award(p, from, to, exit) && !at) sim.achievements.award(p, 'portal'); // b63: theEnd / theEnd2 for the End's trips // pc.y: every trip that is not to or from the End (bytecode-read)
    sim.serverSurvival?.resendEffects(p); // b61 lead: ServerConfigurationManager.transferPlayerToDimension sends every active effect as S1D (mphealth2's burst)
    if (from === OVERWORLD && to === END && !at) sendPosLook(sim, p, { x: 100, y: 50, z: 0, yaw: 0, pitch: 0 }); // b103 horse103: mw.b(int) (bytecode-read) sends S08(entrance 100, 50, 0, yaw 0, pitch 0) before oi.a(mw, int) for a trip from dimension 0 to 1 only; its C06 is a second one
    expectPosLook(sim, p); // b102 horse102: oi.a(mw, int) ends with setPlayerLocation (S08), answered by the client's apply of dimRespawn
    (p.dimOut ??= []).push({ type: 'dimRespawn', dimension: to, world: sim.playerTracker.snapshot(p.id, sim.objectTracker.snapshot(p.id, sim.snapshot(p.id)), to) /* b72 mpcadence72: cut by the item range; b74 mptrack74: and by the player tracker */, self: sim.savePlayer(p), abilities: sim.abilitiesOf(p) /* b100 abilities100: the relaunch keeps the speeds (no S39 of its own: a portal trip sends none) */ });
    return true;
  }
  // Sent by the connection before the player's next tick message.
  flush(deliver) { for (const p of this.sim.players.values()) if (p.dimOut) { for (const m of p.dimOut) deliver(p.id, m); p.dimOut = null; } }
  // The Nether's items tick and its cell changes become a tick message (the same fields the Overworld's carries, without weather, redstone or XP).
  netherMessage(base, n = this.nether, dim = NETHER) {
    const sim = this.sim, w = n.world, here = [...sim.players.values()].filter(p => p.dimension === dim);
    const ticked = here.length > 0 && sim.rules?.allowNether !== false;
    if (ticked) this.swap(n, () => tickNether(sim, n, here)); /* b70 serverprops2: MinecraftServer.v (bytecode-read) ticks world i only if i == 0 || getAllowNether(): allow-nether false stops the Nether and the End ticking */ // b62: the world systems of the Nether (nobody there: nothing is loaded, so nothing runs)
    else { n.changes.clear(); n.dirtyTiles.clear(); n.settled?.clear(); n.flushed = null; }
    // b96 mpobjects96: the tick's changes / chunks / tiles are the flush tickNether ran at mq.b's place (server-nether.js flushDimension); later changes of the tick wait for the next one.
    const { changes = [], chunks, tiles, lit } = ticked ? n.flushed ?? {} : {}; // b97 mpobjects97: `lit` is the flush moment's set
    n.flushed = null;
    let out;
    this.swap(n, () => {
      const list = this.list(n.items), items = !list.length && !n.itemsSent ? {} : { items: list };
      for (const e of n.items.items) e.velocityChanged = false; // b83 tracker83: cleared once its S12 is decided (my.a(List) tail)
      n.itemsSent = list.length;
      out = { type: 'tick', tick: base.tick, time: base.time, changes, ...(chunks?.length ? { chunks } : {}), ...(tiles?.length ? { tiles } : {}), players: sim.presence(dim), weather: this.clearWeather, redstone: { lit: lit ?? [...n.redstone.lit] }, ...items, ...sim.serverItems.xpField(), ...(n.taken.length ? { taken: n.taken.splice(0) } : {}), ...n.containers.actionsField() }; // b63: this dimension's orbs and pickups (Nether or End)
    });
    if (ticked) this.travel.step(dim); // b92 portals92: this dimension's travellers leave after its tick and its message (the destroy and the spawn go out with the next one, as a native S13 follows the update that moved the entity)
    return out;
  }
}
