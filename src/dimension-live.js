// Travel between the Overworld, the Nether and the End: how one saved world holds the three dimensions, the portal checks the
// player runs every tick, the arrival (Teleporter + transferEntityToWorld, dimensions.js) and the overlay/sounds.
//
// Save model. The Overworld is the world record itself (old saves load unchanged, byte for byte). In a dimension, `active` is a
// *view* record: id `${root}~${dimension}` (the key its block edits are stored under, as any streamed world), the player/global
// fields of the root, and the coordinate-keyed runtime fields (DIM_KEYS) and tile entities (TILE_KEYS) of that dimension only.
// save() stores `stored(view, root)` on the shelf instead: the root with the view's global fields, `dimension` (where the player
// is) and `dimensions[d] = { state, tiles }`. The Overworld's own fields stay at the top level of the root untouched.
import { TRANSIENT_MOB } from "./mob-transient.js";
import { DimensionWorld, TerrainPeek } from "./dimension-world.js";
import { World } from "./world.js";
import { javaSeed } from "./java-world.js";
import { JavaRandom } from "./java-random.js";
import { materialSolid } from "./plants.js";
import { BED, BED_DIR, isBedHead } from "./bed.js";
import { readChunkEdits, listBaseColumns, readBaseColumns, readChunkColumns, writeChunkColumns } from "./world-storage.js";
import { placeAwayDeath } from "./away-death.js";
import { stateColumns, awayPlan, MAX_AWAY_TICKS, spawnOf } from "./away-plan.js";
import { buildStoredIndex } from "./stored-peek.js";
import { restoreImportedFortress } from "./fortress-restore.js";
import { drain, runSteps } from "./steps.js";
import { ExitPrewarm } from "./exit-prewarm.js";
import { OVERWORLD, NETHER, END, PortalState, Teleporter, transferTarget, GAME_IDS, providerOf, actualHeight, portalCooldown, readPlayerPortalState } from "./dimensions.js";
import { EntityPortals, entityDeparture, placeAfterTravel, POS_Y, mobYawToMc, mcToMobYaw, mobLinks } from "./entity-portal.js";
import { mountEntity as mobUnmount } from "./mob-riding.js"; // b98 portals98
import { travelRoute, endArrival } from "./entity-portal.js"; // b89 entnbt89
import { ringEntityActive } from "./streaming-ticks.js";
import { LEAD_ITEM } from "./horse-gear.js";

// Per-dimension runtime state: everything main.js's save() writes that is keyed by block coordinates or holds entities.
export const DIM_KEYS = ["drops", "projectiles", "eyes", "rockets", "fishing", "thrownPotions", "fireballs", "arrows", "tnt", "fluidTicks", "fireTicks", "redstone", "pistons", "commandBlocks", "musicTiles", "entities", "villages", "farms", "pots", "xpOrbs", "falling", "fallingTicks", "foreignTicks", "spawners", "minecarts", "boats", "hanging", "signs", "skulls", "beacons", "populatedColumns", "containerScope", "editSequence", "dragonSpawned", "simulation"];
// Tile entities that survival.serialize() keeps in the player record, by block coordinate.
export const TILE_KEYS = ["furnaces", "chests", "dispensers", "brewing", "hoppers"];
const VIEW_ONLY = new Set(["id", "rootId", "chunked", "biome", "edits", "runtimeChunked", "dimensions", "dimension", "transit", "portalArrivals", "pendingArrivals"]);
const pick = (o, keys) => { const r = {}; for (const k of keys) if (o && o[k] !== undefined) r[k] = o[k]; return r; };

export const dimensionOf = (record) => record?.dimension ?? OVERWORLD;
export const rootIdOf = (record) => record?.rootId ?? record?.id;
export const viewId = (rootId, d) => `${rootId}~${d}`;

// The record `launch` runs while the player is in dimension d (a copy; the root is not modified).
export function viewRecord(root, d) {
  const blob = root.dimensions?.[d] ?? {}, v = { ...root };
  for (const k of DIM_KEYS) delete v[k];
  for (const k of VIEW_ONLY) delete v[k];
  Object.assign(v, structuredClone(blob.state ?? {}));
  v.player = { ...(root.player ?? {}) };
  for (const k of TILE_KEYS) v.player[k] = structuredClone(blob.tiles?.[k] ?? {});
  if (root.transit) v.transit = root.transit; // an arrival in flight (consumed by DimensionLive.arrive)
  if (root.portalArrivals?.[d]) v.pendingArrivals = root.portalArrivals[d]; // entities that travelled here while it was unloaded (applyWrites)
  return Object.assign(v, { id: viewId(root.id, d), rootId: root.id, chunked: true, biome: "javaStreamed", edits: [], dimension: d });
}
// The root record that goes on the shelf for a running view (see the header).
export function storedRecord(view, root) {
  const out = { ...root }, d = view.dimension;
  for (const k of Object.keys(view)) if (!VIEW_ONLY.has(k) && !DIM_KEYS.includes(k)) out[k] = view[k];
  out.player = { ...(view.player ?? {}) };
  for (const k of TILE_KEYS) { if (root.player?.[k] !== undefined) out.player[k] = root.player[k]; else delete out.player[k]; }
  if (root.portalArrivals?.[d] && !root.portalArrivals[d].late) { const rest = { ...root.portalArrivals }; delete rest[d]; if (Object.keys(rest).length) out.portalArrivals = rest; else delete out.portalArrivals; } // delivered by applyWrites
  out.dimension = d;
  out.dimensions = { ...(root.dimensions ?? {}), [d]: { state: structuredClone(pick(view, DIM_KEYS)), tiles: structuredClone(pick(view.player, TILE_KEYS)) } };
  return out;
}

// Dimension rules the rest of the game asks for (WorldProvider / ItemBucket / BlockBed / ItemCompass / ItemClock).
export function rulesOf(world) {
  const d = world?.dimension ?? OVERWORLD, p = providerOf(d);
  return {
    dimension: d,
    waterEvaporates: p.isHellWorld, // ItemBucket.a(ahb,III)Z bytecode: ahb.t.f (isHellWorld, Nether only) with water -> random.fizz + smoke, no block
    bedExplodes: !p.canRespawnHere, // BlockBed.onBlockActivated: !provider.canRespawnHere() || biome == hell
    compassSpins: d !== OVERWORLD, // ItemCompass/TextureCompass: !worldProvider.isSurfaceWorld
    clockSpins: d !== OVERWORLD, // ItemClock/TextureClock: !worldProvider.isSurfaceWorld
  };
}

const solidId = (id) => id !== 0 && materialSolid(id);
// World.get for an ordinary (finite or resident) World, with writes recorded for the later real apply.
class LivePeek {
  constructor(world) { this.world = world; this.writes = []; this.dimension = 0; this.time = 0; this.actualHeight = 256; }
  get(x, y, z) { return this.world.get(x, y, z); }
  set(x, y, z, id, meta = 0, flags = 3) { this.writes.push([x, y, z, id, meta, flags]); }
  notify() {}
}
// LivePeek whose own writes are readable (a later traveller's Teleporter sees the portal an earlier one built).
class FinitePeek extends LivePeek {
  constructor(world) { super(world); this.over = new Map(); }
  get(x, y, z) { const v = this.over.get(`${x},${y},${z}`); return v !== undefined ? v & 255 : super.get(x, y, z); }
  set(x, y, z, id, meta = 0, flags = 3) { this.over.set(`${x},${y},${z}`, id | (meta << 8)); super.set(x, y, z, id, meta, flags); }
  preset(x, y, z, id, meta = 0) { this.over.set(`${x},${y},${z}`, id | (meta << 8)); }
}
// Entity yaw in the game (radians, three.js, 0 looks toward -z) <-> Minecraft degrees (0 looks toward +z).
export const gameYaw = (mcDegrees) => Math.PI - (mcDegrees * Math.PI) / 180;
export const mcYaw = (yaw) => ((Math.PI - yaw) * 180) / Math.PI;

const PREWARM_TICKS = 5; // a brush against a portal does not start workers; the standing countdown is 80 ticks (4 s)
const TRACE_EVERY = 20, TRACE_SAMPLES = 4000, TRACE_STATES = 300, TRACE_PATH = 60000; // the away trace (traceAway): about a second between samples, bounded

// The loading screens' ticks (the server keeps ticking): WorldInfo total time (mobs.worldTicks), weather timers and the day clock. See `clock` below.
export function advanceWorldClock({ mobs, weather, survival, scene }, n) {
  if (!(n > 0)) return;
  if (mobs?.worldTicks !== undefined) mobs.worldTicks += n;
  weather.advance(n);
  if (!survival.timeFrozen) { survival.time += n; scene.setTime?.(survival.time); }
}
export class DimensionLive {
  // host: { active(), world(), worlds(), save(), openWorld(record), sound(name, opts) }
  constructor(host) {
    this.host = host; this.state = new PortalState(); this.busy = false; this.listSkip = false; this.overlayAmount = 0; this.writes = [];
    this.portals = new EntityPortals(); this.peeks = new Map(); this.exitCache = new Map(); this.queue = Promise.resolve(); this.flights = 0; this.arrivalPre = null;
    this.readEdits = readChunkEdits; this.readColumns = readChunkColumns; this.writeColumns = writeChunkColumns; this.away = null; this.awayLog = null; this.makeAwayWorker = () => new Worker(new URL("./away-worker.js", import.meta.url), { type: "module" }); this.listBases = listBaseColumns; this.readBases = readBaseColumns; this.storedIndexes = new Map(); this.onDragonSpawn = () => {}; this.exitWarm = new ExitPrewarm(); this.prewarmEnabled = true; this.quiet = false; this.overlay = null; this.trigger = false;
  }
  // main.js openWorld hooks ------------------------------------------------------------
  // A record saved while the player was in a dimension opens as that dimension's view.
  openRecord(record, joined) { return record.dimension && !record.rootId ? viewRecord(joined, record.dimension) : record; }
  createWorld(record) { return record.rootId ? new DimensionWorld(record.seed, record.dimension) : new World(record.seed, record.biome, record.generationVersion ?? 1, record.worldType, record.generatorOptions); }
  // Called after the world exists and before the saved position is read. Sets record.position for a travel arrival.
  // `pause` (an async frame wait) spreads the Teleporter's scans over frames and `warm` ({ window, columns } of travel-loading.js
  // arrivalWarmer) builds the terrain they read ahead of them; without them (every caller but a loading-screen trip) it runs at once.
  async arrive(prepared, record, { pause = null, warm = null } = {}) {
    await restoreImportedFortress(prepared, record); // imported data/Fortress.dat starts (Nether views only)
    const t = record.transit; delete record.transit; this.writes = []; this.exit = false; this.peeks.clear(); this.exitPortals = null; this.arrivalPre = null;
    if (!t) return;
    const to = dimensionOf(record), from = t.from;
    if (t.death || from === END) delete record.portalState; // A new player is created on respawn.
    else if ((from === NETHER || to === NETHER) && !record.portalState?.t) {
      // Scripted travel has no preceding portal tick. Guard its arrival too.
      record.portalState = { c: 0, t: portalCooldown(true) };
    }
    if (t.death) { record.position = null; return; } // the respawn handler picks the bed / world spawn
    if (from === END) { // leaving the End: the bed or world spawn (EntityPlayerMP.travelToDimension(1) -> respawnPlayer)
      const bed = record.bed?.spawn;
      record.position = bed ? { x: bed[0] + 0.5, y: bed[1], z: bed[2] + 0.5, yaw: record.position?.yaw ?? 0, pitch: 0 } : null;
      this.exit = !!bed;
      return;
    }
    const tt = transferTarget(from, to, t.x, t.y, t.z, mcYaw(t.yaw ?? 0));
    const edits = to === OVERWORLD && !record.chunked ? null : new Map(await this.readEdits(record.id));
    const inbox = record.rootId ? record.pendingArrivals : record.portalArrivals?.[0];
    if (edits) for (const [x, y, z, id, meta] of inbox?.writes ?? []) edits.set(`${x},${y},${z}`, id | (meta << 8)); // portals built for travelling mobs
    const world = prepared.streaming ? new TerrainPeek(prepared, edits ?? new Map()) : new FinitePeek(prepared); // b97 spcopy97: the Teleporter reads what it just wrote (peekFor and the early hint do)
    world.dimension = to; world.actualHeight = actualHeight(to);
    world.seed = javaSeed(record.seed);
    if (prepared.streaming && (record.wholeSave || record.rootId)) world.stored = await this.warmStored(record.rootId ? this.host.worlds?.().find((w) => w.id === record.rootId) ?? record : record, to);
    if (warm) await this.exitWarm.adopt(prepared, "start"); // cells the portal wait built for this world (exit-prewarm.js)
    const e = { x: tt.x, y: tt.y, z: tt.z, vx: t.motion?.x ?? 0, vy: t.motion?.y ?? 0, vz: t.motion?.z ?? 0, yaw: tt.yaw, pitch: 0, teleportDirection: t.dir ?? 0 }; // b89 spcopy89: the copy's motion goes through the Teleporter
    const teleporter = new Teleporter(world, { isSolid: solidId, random: new JavaRandom(world.seed) });
    // destinationCoordinateCache lives as long as the destination world does (natively the whole session): a repeat trip to the same column within about
    // 600 ticks reuses the portal picked before, even one that has been broken since. The Teleporter here is made per trip, so it is kept per root and dimension.
    // The mobs, items and orbs that travel (peekFor, deliver) use the same cache, as natively (one Teleporter per WorldServer, driven by the world's total time).
    const ckey = `${record.rootId ?? record.id}:${to}`, now = this.clock(record);
    world.time = now;
    const kept = this.sharedCache(ckey, now, world.seed);
    teleporter.cache = kept.cache; teleporter.keys = kept.keys; teleporter.random = kept.random;
    if (warm && !prepared.noPrefetch) { // (Nether/End peeks read cheap terrain, and their window is built after the arrival) the columns the search and the portal-site scan will read: the window round the target and every saved portal in reach
      const reuse = teleporter.cache.get(`${Math.floor(tt.x)},${Math.floor(tt.z)}`); // a cache hit searches nothing: the window round the cached portal is the exit's
      const found = reuse ? null : world.portalColumns?.(GAME_IDS.portal, Math.floor(tt.x) - 128, Math.floor(tt.x) + 128, Math.floor(tt.z) - 128, Math.floor(tt.z) + 128);
      if (reuse) await warm.window(reuse.x + 0.5, reuse.z + 0.5);
      else if (found?.length) {
        // The search ends at the saved portal nearest the target (Teleporter.placeInExistingPortal) and the arrival window (main.js openWorld:
        // World.streamAround at the exit) is built round it, up to 100 blocks from the target: fetch that window, not the target's, so the exit
        // needs no second fetch (a whole window's cells, about 1.4-1.9 s, when the portal was in another population cell).
        let near = found[0], best = Infinity;
        for (const [x, z] of found) { const d = (x + 0.5 - tt.x) ** 2 + (z + 0.5 - tt.z) ** 2; if (d < best) { best = d; near = [x, z]; } }
        await warm.window(near[0] + 0.5, near[1] + 0.5);
        await warm.columns(found);
      } else await warm.window(tt.x, tt.z, 18); // a portal is built within 16 blocks of the target: the window round it (and, in spare lanes, the windows round the spots it may be built at, so the exit's window is held too)
    }
    const steps = teleporter.placeInPortalSteps(e, tt.x, tt.y, tt.z, tt.yaw);
    if (pause) await runSteps(steps, pause); else drain(steps);
    this.writes = world.writes;
    record.position = { x: e.x, y: e.y, z: e.z, yaw: gameYaw(e.yaw), pitch: 0 };
    t.arrivalMotion = { x: e.vx, y: e.vy, z: e.vz }; // b89 spcopy89: placeInExistingPortal turned (or zeroed) it, the End's platform zeroed it; main.js launch gives it to the new world's copy
    if (warm) await this.exitWarm.adopt(prepared, "end"); // Nether columns the portal wait built (the arrival window takes them)
  }
  // The kept portal cache of a root and dimension after the sweeps up to `now` (Teleporter.removeStalePortalLocations runs when the world time is a multiple of 100 and
  // drops entries unused for 600 ticks; the latest sweep has the strictest limit). A clock that went back (the world was reopened) drops the cache.
  exitCacheFor(key, now) {
    const kept = this.exitCache.get(key);
    if (!kept) return null;
    for (const p of kept.cache.values()) if (p.time > now) { this.exitCache.delete(key); return null; }
    const sweep = Math.floor(now / 100) * 100;
    Teleporter.prototype.removeStale.call(kept, sweep);
    return kept;
  }
  // The Teleporter cache of a root and dimension, created when missing: one per destination world, shared by the player's arrivals and every travelling entity.
  sharedCache(key, now, seed = 0) {
    let kept = this.exitCacheFor(key, now);
    if (!kept) this.exitCache.set(key, kept = { cache: new Map(), keys: [], random: new JavaRandom(seed) }); // the Teleporter's Random(worldSeed) lives as long as its cache
    return kept;
  }
  // The destination world's getTotalWorldTime for the cache sweep and entry times (bytecode-read: Teleporter.removeStalePortalLocations(WorldServer.getTotalWorldTime()) runs in
  // WorldServer.tick, and a Nether or End WorldServer's DerivedWorldInfo returns the Overworld's total time). The port keeps that one clock in the loaded world's mobs
  // (host.totalTime), saved as the record's totalTime; the page tick counter is the fallback. It does not advance while a dimension is unloaded or a loading screen shows.
  clock(record) {
    const live = this.host.totalTime?.();
    if (Number.isSafeInteger(live) && live >= 0) return live;
    if (Number.isSafeInteger(record?.totalTime) && record.totalTime >= 0) return record.totalTime;
    return this.host.ticks?.() ?? 0;
  }
  // The portal a repeat trip to the target's column reuses (Teleporter cache hit), or null.
  cachedExit(root, to, tt) {
    const kept = this.exitCacheFor(`${root.id}:${to}`, this.clock(root)), hit = kept?.cache.get(`${Math.floor(tt.x)},${Math.floor(tt.z)}`);
    return hit ? { x: hit.x, y: hit.y, z: hit.z } : null;
  }
  restorePlayer(record) {
    this.state.restore(readPlayerPortalState(record.portalState));
    this.setOverlay(0);
  }
  // After the resident columns (and their saved edits) are loaded: the portal frames/platform the Teleporter placed.
  applyWrites(prepared, record, { verifyBed } = {}) {
    this.deliverArrivals(prepared, record);
    for (const [x, y, z, id, meta] of this.writes) prepared.set(x, y, z, id, true, meta);
    this.writes = [];
    if (this.exit) { // bed spawn of the Overworld: still a bed with a free cell beside it, else the world spawn
      this.exit = false;
      const cell = verifyBed?.(prepared, record.bed.spawn);
      record.position = cell ? { ...cell, yaw: record.position.yaw, pitch: 0 } : null;
    }
    if (record.dimension === END && !record.dragonSpawned) { record.dragonSpawned = true; this.onDragonSpawn({ x: 0, y: 128, z: 0 }); } // first entry: the dragon spawn hook
  }
  // Entities that travelled here while this dimension was unloaded join its saved lists (Entity.travelToDimension spawned them in it).
  deliverArrivals(prepared, record) {
    const inbox = record.rootId ? record.pendingArrivals : record.portalArrivals?.[0];
    delete record.pendingArrivals;
    if (!record.rootId && record.portalArrivals) { const rest = { ...record.portalArrivals }; delete rest[0]; if (Object.keys(rest).length) record.portalArrivals = rest; else delete record.portalArrivals; }
    if (!inbox) return;
    if (record.rootId) { const root = this.host.worlds?.().find((w) => w.id === record.rootId), mine = root?.portalArrivals?.[dimensionOf(record)]; if (mine?.late) delete mine.late; } // b89 entnbt89: delivered now, so storedRecord drops it
    for (const k of ["entities", "drops", "xpOrbs"]) if (inbox[k]?.length) record[k] = [...(record[k] ?? []), ...inbox[k]];
    // Minecarts (saved as { version, carts }) and boats (a list) that travelled here (batch 37).
    if (inbox.carts?.length) record.minecarts = { version: 1, ...record.minecarts, carts: [...(record.minecarts?.carts ?? []), ...inbox.carts] };
    if (inbox.boats?.length) record.boats = [...(Array.isArray(record.boats) ? record.boats : []), ...inbox.boats];
    if (inbox.arrows?.length) record.arrows = [...(Array.isArray(record.arrows) ? record.arrows : []), ...inbox.arrows]; // b90 entnbt90
    if (inbox.rockets?.length) record.rockets = { ...(record.rockets && typeof record.rockets === "object" ? record.rockets : {}), rockets: [...(Array.isArray(record.rockets?.rockets) ? record.rockets.rockets : []), ...inbox.rockets] };
    for (const [x, y, z, id, meta] of inbox.writes ?? []) prepared.set(x, y, z, id, true, meta);
  }
  // Entity portals --------------------------------------------------------------------
  rootRecord() { const a = this.host.active(); return a?.rootId ? this.host.worlds().find((w) => w.id === a.rootId) : a; }
  // Resolves when the entities in flight have reached their dimension's inbox (before save() writes the shelf).
  settle() { return this.queue; }
  // Per physics tick, after the mobs/items/orbs moved (Entity.onEntityUpdate + doBlockCollisions of each). Travellers leave the
  // live lists at once; their arrival (Teleporter in the target dimension) resolves asynchronously into the target's inbox.
  // `carts` (Minecarts) and `boats` (Boats) travel as well: their lists are `.carts`, their box `bb`, riders block the portal collision.
  tickEntities(world, { mobs, items, xpOrbs, carts, boats, arrows, rockets } = {}) {
    if (this.busy || !world || this.host.active()?.transit || this.host.remote?.()) return; // b61 mpnether: the server's entities never travel on this side
    const dim = world.dimension ?? OVERWORLD, getId = (x, y, z) => world.get(x, y, z), at = { dim, getId };
    const root = this.rootRecord();
    if (!root) return;
    const lists = [["mob", mobs?.entities], ["item", items?.items], ["orb", xpOrbs?.orbs], ["cart", carts?.carts], ["boat", boats?.carts], ["arrow", arrows?.list], ["rocket", rockets?.rockets]]; // b90 entnbt90: arrows (zc.h) and rockets (zf.h) run sa.h -> sa.C and moveEntity/I() like the others
    for (const [kind, list] of lists) {
      if (!list?.length) continue;
      let gone = null;
      for (const e of list) {
        // BlockPortal and BlockEndPortal collide only with an entity that has no rider and no vehicle (mob jockeys too).
        const links = kind === "mob" ? mobLinks(e) : null; // b98 portals98: only a mob that rides something is held back; a ridden one that already counted down travels and drops its rider
        if (links?.riding) { this.portals.step(e, kind, { ...at, riding: true }); continue; }
        if (!ringEntityActive(world, e)) continue; // Entity.onEntityUpdate's portal step runs for every updated entity, ring ones too
        if ((kind === "cart" || kind === "boat" || kind === "arrow" || kind === "rocket") && e.dead) continue;
        // A vehicle with a rider: the collision ignores it (so a ridden vehicle never starts a countdown), but one already counting down (the player mounted it after it
        // touched the portal) still travels at the threshold; its player rider is dismounted where it stood and stays behind (World.removeEntity -> mountEntity(null)).
        const r = this.portals.step(e, kind, kind === "cart" || kind === "boat" ? { ...at, ridden: !!(e.rider || e.passenger) } : links?.ridden ? { ...at, ridden: true } : kind === "arrow" || kind === "rocket" ? { ...at, counted: true, noCollide: kind === "arrow" && e.groundAtStart === true } : at);
        if (!r) continue;
        if ((kind === "cart" || kind === "boat") && e.rider?.player) {
          const owner = kind === "cart" ? carts : boats;
          if (e.rider.vehicle === e) owner.dismount(world, e.rider); else e.rider = null;
        }
        if (links?.ridden) { // World.removeEntity (ahb.e): riddenBy.mountEntity(null) before the copy is written; the rider stays where the mount stood
          if (e.rider) mobs.riderSneakOff?.(e); // the player is put down by dismountEntity, as the water / sneak let-go does (horse-live.js)
          else if (e.riddenBy) mobUnmount(e.riddenBy, null, (m) => mobs.size(m)[1]);
        }
        (gone ??= new Set()).add(e);
        this.depart(root, dim, kind, e, r, { mob: mobs, item: items, orb: xpOrbs, cart: carts, boat: boats, arrow: arrows, rocket: rockets }[kind]);
      }
      if (gone) { const keep = list.filter((e) => !gone.has(e)); list.length = 0; list.push(...keep); }
    }
  }
  depart(root, from, kind, e, r, owner) {
    const vehicle = kind === "cart" || kind === "boat";
    const { rec, mc, source } = entityDeparture(this.portals, kind, e, r, owner);
    if (source !== undefined) from = source; // b89 entnbt89: travelToDimension's source is the saved Dimension (entity-portal.js travelRoute)
    if (vehicle && e.passenger) { // the copy is made from the vehicle's own NBT: a mob that mounted it after the collision stays behind, unmounted (Entity.updateRidden)
      if (e.passenger.ridingEntity === e) e.passenger.ridingEntity = null;
      e.passenger = null;
    }
    const leashed = kind === "mob" && e.leash?.holder === "player";
    const rootId = root.id;
    this.flights++;
    this.queue = this.queue.then(() => this.deliver(rootId, from, kind, rec, mc, r.arg, leashed)).catch(() => {}).then(() => { this.flights--; });
  }
  // The stored-column index (stored-peek.js) of an imported whole save's dimension d, built once per world: null for a world that
  // holds no stored columns. Concurrent callers share the one build.
  storedIndex(root, d) {
    if (!root?.wholeSave) return Promise.resolve(null);
    const key = `${root.id}:${d}`;
    let p = this.storedIndexes.get(key);
    if (!p) {
      const world = d === OVERWORLD ? root.id : viewId(root.id, d);
      p = buildStoredIndex({ list: () => this.listBases(world), read: (cols) => this.readBases(world, cols), marker: GAME_IDS.portal })
        .then((index) => (index.tops.size ? index : null)).catch(() => null);
      this.storedIndexes.set(key, p);
    }
    return p;
  }
  // /spreadplayers' top block + 1 of a stored column that is not resident: synchronous, so it reads the finished index only
  // (undefined while it builds or for a column the save does not store).
  storedTop(root, d, x, z) { return this.storedDone?.get(`${root?.id}:${d}`)?.topY(x, z); }
  async warmStored(root, d) {
    const index = await this.storedIndex(root, d);
    if (index) (this.storedDone ??= new Map()).set(`${root.id}:${d}`, index);
    return index;
  }
  // Teleporter state per target dimension, kept while the player stays in the loaded one.
  async peekFor(root, to) {
    const key = `${root.id}:${to}`;
    let peek = this.peeks.get(key);
    if (peek) return peek;
    const writes = root.portalArrivals?.[to]?.writes ?? [];
    if (to !== OVERWORLD) {
      const edits = new Map(await this.readEdits(viewId(root.id, to)));
      for (const [x, y, z, id, meta] of writes) edits.set(`${x},${y},${z}`, id | (meta << 8));
      peek = new TerrainPeek(new DimensionWorld(root.seed, to), edits);
    } else {
      const w = new World(root.seed, root.biome, root.generationVersion ?? 1, root.worldType, root.generatorOptions);
      if (w.streaming) {
        const edits = new Map(root.chunked ? await this.readEdits(root.id) : []);
        for (const [x, y, z, id, meta] of writes) edits.set(`${x},${y},${z}`, id | (meta << 8));
        peek = new TerrainPeek(w, edits);
      } else {
        w.restore(root.edits ?? []);
        peek = new FinitePeek(w);
        for (const [x, y, z, id, meta] of writes) peek.preset(x, y, z, id, meta);
      }
    }
    peek.dimension = to; peek.actualHeight = actualHeight(to); peek.seed = javaSeed(root.seed);
    if (peek.portalColumns) peek.stored = await this.warmStored(root, to);
    peek.teleporter = new Teleporter(peek, { isSolid: solidId, random: new JavaRandom(peek.seed) });
    this.peeks.set(key, peek);
    return peek;
  }
  // The peek's Teleporter on the destination's shared cache at the world's current total time (the player's arrival may have replaced or swept the cache since the last call).
  // `time`: the total time of a delivery that happened earlier than now (an away run's traveller leaves at the tick it reached the portal, finishAway).
  shareTeleporter(root, to, peek, time) {
    const now = time ?? this.clock(root), kept = this.sharedCache(`${root.id}:${to}`, now, peek.seed);
    peek.time = now; peek.teleporter.cache = kept.cache; peek.teleporter.keys = kept.keys; peek.teleporter.random = kept.random;
    return peek.teleporter;
  }
  async deliver(rootId, from, kind, rec, mc, arg, leashed, time) {
    const root = this.rootRecord();
    if (!root || root.id !== rootId) return;
    const to = travelRoute(from, arg).to, peek = await this.peekFor(root, to), before = peek.writes.length;
    const spawn = root.worldSpawn ? { x: root.worldSpawn[0], z: root.worldSpawn[2] } : { x: 0, z: 0 };
    const heightAt = (x, z) => { for (let y = peek.actualHeight - 1; y > 0; y--) if (solidId(peek.get(x, y, z))) return y + 1; return 0; };
    const { e } = placeAfterTravel({ from, arg, entity: mc, teleporter: this.shareTeleporter(root, to, peek, time), spawn, heightAt });
    // b89 entnbt89: a mismatched Dimension can send the copy into the dimension the player is in (sa.b(I) spawns it in that world at once). The port cannot add it to
    // the live lists here: it waits in a `late` inbox, which storedRecord keeps and the next load of that dimension delivers (deliverArrivals).
    // b90 entnbt90 (bytecode-read sa.b(I): dst.spawnEntityInWorld(copy) runs for every destination, the player's own world included): when the host can add a record to its live
    // lists (host.arriveLive, main.js) the copy joins them at once. Without that hook, or when it declines, it waits in the `late` inbox as before.
    const a = this.host.active?.(), same = !!a?.rootId && a.rootId === root.id && dimensionOf(a) === to, live = same && typeof this.host.arriveLive === "function";
    const real = () => {
      if (same && !root.portalArrivals?.[to]?.late) (root.portalArrivals ??= {})[to] = { late: true, entities: [], drops: [], xpOrbs: [], writes: [] };
      return ((root.portalArrivals ??= {})[to] ??= { entities: [], drops: [], xpOrbs: [], writes: [] });
    };
    const inbox = live ? { entities: [], drops: [], xpOrbs: [], writes: [] } : real();
    for (const w of peek.writes.slice(before)) inbox.writes.push(w);
    const y = e.y - POS_Y[kind];
    if (kind === "mob") {
      delete rec.id;
      for (const k of TRANSIENT_MOB) delete rec[k]; // b94 lead: copyDataFrom moves NBT only, as the server's arrive does (portals93)
      Object.assign(rec, { x: e.x, y, z: e.z, yaw: mcToMobYaw(e.yaw), portalMotion: { vx: e.vx, vy: e.vy, vz: e.vz } });
      if (endArrival(from, arg)) delete rec.rotationPitch; // b97 portals97: a trip into the End sets pitch 0 before the copy is made
      if (leashed && !same) { delete rec.leash; inbox.drops.push({ stack: { id: LEAD_ITEM, count: 1, damage: 0 }, x: e.x, y, z: e.z, mx: Math.random() * 0.2 - 0.1, my: 0.2, mz: Math.random() * 0.2 - 0.1, age: 0, delay: 10, hover: 0 }); } // b94 portals94: a holder in another world cannot be found by sw.bP (UUID lookup in the destination), so the lead drops; when the player IS in the destination the record keeps { holder: 'player' } and the copy's first leashed tick (leashRestore = sw.bP) keeps or drops it by the 10-block box. EntityItem's constructor motion
      inbox.entities.push(rec);
    } else if (kind === "cart" || kind === "boat") {
      // Entity.copyDataFrom keeps the contents and UUID (NBT); Pos, Motion and Rotation come from transferEntityToWorld. A rider does not travel with it.
      delete rec.rider;
      Object.assign(rec, { x: e.x, y, z: e.z, motion: [e.vx, e.vy, e.vz], rotation: [e.yaw, e.pitch] });
      delete rec.id; // a new id in the destination (passengers name their vehicle by id; Minecarts/Boats.fromJSON keep an id only when unused there)
      (kind === "cart" ? (inbox.carts ??= []) : (inbox.boats ??= [])).push(rec);
    } else if (kind === "arrow") { // b90 entnbt90: Entity.copyDataFrom keeps the NBT (life, inGround, inTile, pickup, damage; the shooter is not saved); Pos, Motion and Rotation come from the transfer
      Object.assign(rec, { x: e.x, y, z: e.z, mx: e.vx, my: e.vy, mz: e.vz, yaw: e.yaw, pitch: e.pitch });
      (inbox.arrows ??= []).push(rec);
    } else if (kind === "rocket") { // Life, LifeTime and FireworksItem ride in the record; setLocationAndAngles puts the previous position and angles at the new place
      Object.assign(rec, { x: e.x, y, z: e.z, px: e.x, py: y, pz: e.z, mx: e.vx, my: e.vy, mz: e.vz, yaw: e.yaw, pitch: e.pitch, prevYaw: e.yaw, prevPitch: e.pitch });
      (inbox.rockets ??= []).push(rec);
    } else if (kind === "item") {
      Object.assign(rec, { x: e.x, y, z: e.z, mx: e.vx, my: e.vy, mz: e.vz });
      inbox.drops.push(rec);
    } else {
      Object.assign(rec, { x: e.x, y, z: e.z, vx: e.vx, vy: e.vy, vz: e.vz }); // b94 portals94: OnGround is NBT (sa.e/sa.f), so the copy keeps the saved flag
      inbox.xpOrbs.push(rec);
    }
    if (live) { // the live lists took what they could; the rest waits for the dimension's next load
      const KINDS = { entities: "mob", drops: "item", xpOrbs: "orb", carts: "cart", boats: "boat", arrows: "arrow", rockets: "rocket" };
      for (const [list, k] of Object.entries(KINDS)) for (const rec of inbox[list] ?? []) { let ok = false; try { ok = this.host.arriveLive(k, rec) === true; } catch (error) { console.warn("live arrival failed:", error); } if (!ok) (real()[list] ??= []).push(rec); }
      for (const w of inbox.writes) { let ok = false; try { ok = this.host.arriveLive("write", w) === true; } catch (error) { console.warn("live arrival failed:", error); } if (!ok) real().writes.push(w); }
    }
    this.host.dirty?.();
  }
  // Away ticks (away-world.js, dimensions.md "Batch 30"): leaving the Overworld copies its spawn-area work and starts a worker; the run
  // happens on return, for the ticks the player was gone (host.ticks()) plus the loading screens' (milliseconds / 50).
  async beginAway(root) {
    this.endAway();
    const h = this.host;
    if (!h.chunks || !h.ticks || root.biome !== "javaStreamed") return;
    try {
      const cols = stateColumns(root);
      if (!cols.length) return;
      const chunks = h.chunks(cols), have = new Set(chunks.map((c) => `${c.x},${c.z}`)), list = cols.filter(([x, z]) => have.has(`${x},${z}`));
      if (!chunks.length) return;
      const records = await this.readColumns(root.id, list);
      const worker = this.makeAwayWorker(), ready = new Promise((resolve) => { worker.onmessage = ({ data }) => { if (data.type === "ready") resolve(true); }; worker.onerror = () => resolve(false); });
      this.away = { rootId: root.id, ticks0: h.ticks(), wall0: Date.now(), tripMs: 0, chunks, records, columns: list, worker, ready, trace: { samples: [], states: [] }, lastTrace: -TRACE_EVERY, traceKey: null };
      this.traceAway(OVERWORLD, h.player?.() ?? {}, true); // the state he leaves with (away-commands.js shadow player)
    } catch (error) { console.warn("away run not prepared:", error); this.away = null; }
  }
  // Batch 36: the player's trace while away, for the run's shadow player (away-commands.js): a [t, dimension, x, y, z] sample about every second (capped) and, whenever his state
  // (inventory, experience, game mode) differs from the last snapshot, a [t, state] snapshot (capped; the last one is replaced when full). t counts as the run's ticks do.
  traceAway(dimension, pos, force = false) {
    const a = this.away, h = this.host;
    if (!a?.trace || !h.awayPlayer) return;
    const now = h.ticks();
    // b108 spcopy108: the position on every tick (see away-commands.js tracePath): only a change of dimension or position adds an entry, and the list is capped.
    {
      const p = a.trace.path ??= [], n = p.length;
      const t0 = Math.max(0, now - a.ticks0 + Math.round(a.tripMs / 50));
      if (n < TRACE_PATH * 5 && !(n && p[n - 4] === dimension && p[n - 3] === pos.x && p[n - 2] === pos.y && p[n - 1] === pos.z)) p.push(t0, dimension, pos.x, pos.y, pos.z);
    }
    if (!force && now - a.lastTrace < TRACE_EVERY) return;
    a.lastTrace = now;
    const t = Math.max(0, now - a.ticks0 + Math.round(a.tripMs / 50)), { samples, states } = a.trace;
    const snap = h.awayPlayer(), st = snap?.state ?? {};
    // Batch 37: each sample also carries the player's body, [health, food, saturation, exhaustion, effects], for the shadow's health, hunger and effects (away-commands.js).
    if (samples.length < TRACE_SAMPLES) samples.push([t, dimension, pos.x, pos.y, pos.z, Number.isFinite(st.health) ? [st.health, st.food, st.saturation, st.exhaustion, Array.isArray(st.effects) ? st.effects.map((e) => ({ id: e.id, duration: e.duration, amplifier: e.amplifier })) : []] : null]);
    // A snapshot is kept only when something the shadow reads from it changed (inventory, experience, game mode): the body's numbers change every few ticks and live in the samples.
    const { health, food, saturation, exhaustion, timer, air, time, fire, effects, absorption, ...rest } = st; // eslint-disable-line no-unused-vars
    const key = JSON.stringify({ ...snap, state: rest });
    if (key === a.traceKey) return;
    a.traceKey = key;
    if (states.length < TRACE_STATES) states.push([t, snap]); else states[states.length - 1] = [t, snap];
  }
  // The tracker ticks the Overworld's spawn area ran while the player was away (entity-tracker.js idleCatchUp); read once by the world open that follows the return.
  takeIdle() { const i = this.awayIdle ?? null; this.awayIdle = null; return i; }
  endAway() { try { this.away?.worker?.terminate(); } catch { /* already gone */ } this.away = null; }
  // The run for `ticks`; patches the root record (runtime and tile maps in place, drops appended) and stores the edited columns.
  async finishAway(root) {
    const a = this.away;
    this.away = null;
    if (!a || a.rootId !== root.id) { a?.worker?.terminate(); return null; }
    const rawTicks = (this.host.ticks() - a.ticks0) + Math.round(a.tripMs / 50), ticks = Math.min(MAX_AWAY_TICKS, rawTicks);
    try {
      if (ticks <= 0 || !(await Promise.race([a.ready, new Promise((r) => setTimeout(() => r(false), 4000))]))) return null;
      const plan = { ...awayPlan(root, a.columns, ticks, this.host.difficulty?.(), Date.now(), a.wall0, rawTicks), chunks: a.chunks, records: a.records, tickBase: a.ticks0, trace: a.trace, idBase: this.host.entityIds?.next, totalTime: this.clock(root) }; // b86 awaystore86: totalTime, the beacons' 80-tick clock
      Object.assign(plan.player, this.host.awayPlayer?.() ?? {}); // the player's live state: the run's shadow player (away-commands.js)
      const msg = await new Promise((resolve) => {
        const t = setTimeout(() => resolve({ type: "error", message: "timeout" }), 12000);
        a.worker.onmessage = ({ data }) => { clearTimeout(t); resolve(data); };
        a.worker.onerror = (e) => { clearTimeout(t); resolve({ type: "error", message: String(e?.message ?? e) }); };
        a.worker.postMessage(plan, a.chunks.flatMap((c) => [c.blocks.buffer, c.meta.buffer]));
      });
      if (msg.type !== "result" || !msg.result) { if (msg.type === "error") console.warn("away run failed:", msg.message); return null; }
      const r = msg.result;
      root.fluidTicks = r.fluidTicks; root.fireTicks = r.fireTicks; root.fallingTicks = r.fallingTicks; root.falling = r.falling;
      root.redstone = r.redstone; root.pistons = r.pistons;
      if (r.skulls) { if (r.skulls.length) root.skulls = r.skulls; else delete root.skulls; } // b85 pickup85: skull tiles the run consumed
      for (const k of ["signs", "beacons", "pots", "musicTiles"]) if (Array.isArray(r[k])) { if (r[k].length) root[k] = r[k]; else delete root[k]; } // b86 awaystore86: the run's other tile stores, whole
      if (Array.isArray(r.spawners) && Array.isArray(root.spawners)) root.spawners = r.spawners; // b87 tiles87: whole, and kept even when empty (an absent list means a fresh world)
      root.player = { ...(root.player ?? {}), ...r.tiles };
      if (r.entities) { // away-entities.js: the saved entity lists, whole
        root.drops = r.entities.drops; root.xpOrbs = r.entities.xpOrbs; root.tnt = r.entities.tnt;
        root.minecarts = r.entities.minecarts; if (r.entities.boats.length) root.boats = r.entities.boats; else delete root.boats;
        // Batch 32: mobs, arrows, thrown projectiles, rockets, potions, fireballs and hanging entities (the run returns whole lists).
        root.entities = r.entities.mobs; root.arrows = r.entities.arrows; root.projectiles = r.entities.projectiles; root.thrownPotions = r.entities.potions;
        root.rockets = r.entities.rockets; root.fireballs = r.entities.fireballs; root.hanging = r.entities.hanging;
        // Batch 38: the carts and boats that went through the Overworld's portals during the run are delivered to their destination's inbox now.
        // Batch 39: mobs, items and orbs too, and each arrives at the total time of the tick it left the run at (the Teleporter's cache entries and 100-tick sweeps are keyed by it).
        const now = this.clock(root), t0 = now - (this.host.ticks() - a.ticks0) - Math.round(a.tripMs / 50);
        let last = -Infinity;
        for (const t of r.entities.portalTravel ?? []) { this.flights++; try { await this.deliver(root.id, t.source ?? OVERWORLD, t.kind, t.rec, t.mc, t.arg, !!t.leashed, last = Math.max(last, Math.min(now, Math.max(0, t0 + (t.tick | 0))))); } catch (error) { console.warn("away portal delivery failed:", error); } finally { this.flights--; } }
      }
      // Batch 33 (away-commands.js): command block tiles, world rules a command changed, and what the main thread applies (clock shift, weather, chat lines).
      if (r.commandBlocks) root.commandBlocks = r.commandBlocks;
      if (r.world) Object.assign(root, r.world);
      if (r.playerDeath) r.deathPlaced = placeAwayDeath(root, r.playerDeath); // batch 43: a shadow kill puts its drops in the dimension he died in; awayResult kills the live player
      this.host.awayResult?.(r, root);
      if (r.drops.length) root.drops = [...(root.drops ?? []), ...r.drops];
      if (r.columns.length) await this.writeColumns(root.id, r.columns);
      root.editSequence = Math.max(root.editSequence | 0, r.editSequence | 0);
      this.awayLog = { ...r.stats, ticks };
      this.awayIdle = { ticks: rawTicks, spawn: [...spawnOf(root)], trace: r.entities?.trace ?? null }; // batch 59: the Overworld's spawn-area entities were tracked (silently) for every tick of the trip; takeIdle() hands it to the world's open once
      this.host.dirty?.();
      return this.awayLog;
    } catch (error) { console.warn("away run failed:", error); return null; } finally { a.worker.terminate(); }
  }
  // Travel ---------------------------------------------------------------------------
  async travel(target, { exit = false, death = false } = {}) {
    if (this.busy) return false;
    this.busy = true;
    this.listSkip = !exit && !death; // b92 spcopy92: transferPlayerToDimension (removePlayerEntityDangerously) steps World.updateEntities over the next entity; the End exit (removeEntity) and a death do not
    try {
      const h = this.host, rec = h.active(), p = h.player();
      // b96 spcopy96: natively the Teleporter runs inside the portal tick (no tick in between). With the destination's saved edits read during the portal wait and no delivery in
      // flight, the arrival is computed here, before the first await; otherwise (no wait: a scripted trip, the End portal) after the settle as in batch 95.
      // (`target` is 0 for the Overworld: the old `target &&` tests skipped every trip to it)
      const early = !exit && !death && this.flights === 0 && this.announceNow(rec, p, target);
      await this.settle();
      this.peeks.clear();
      if (!exit && !death && !early) await this.announceArrival(rec, p, target); // b95 spcopy95: transferPlayerToDimension runs the Teleporter before the old world's save point
      await h.save();
      this.awayIdle = null;
      const root = h.worlds().find((w) => w.id === rootIdOf(rec));
      if (!root) return false;
      // b100 spcopy100: GuiWinGame.doesGuiPauseGame is true (bytecode), so the integrated server stops for the credits unless the LAN server is public (Minecraft.isGamePaused);
      // a public one keeps ticking, so the credits' wall time counts like a loading screen's (creditsRuns: lan.js).
      let creditsMs = 0;
      if (exit) { const c0 = performance.now(); await h.showCredits?.(); if (h.creditsRuns?.()) creditsMs = performance.now() - c0; }
      if (this.away) this.away.tripMs += creditsMs;
      if (!target && dimensionOf(rec) !== OVERWORLD && this.away) { if (await this.finishAway(root)) await h.save(); }
      else if (target && dimensionOf(rec) === OVERWORLD) await this.beginAway(root);
      const next = { ...root, transit: { from: dimensionOf(rec), x: p.x, y: p.y, z: p.z, yaw: p.yaw, dir: this.state.teleportDirection, exit, death } };
      if (target) next.dimension = target; else delete next.dimension;
      if (p.motion) next.transit.motion = { x: p.motion.x, y: p.motion.y, z: p.motion.z }; // b89 spcopy89: the server copy's motion at the transfer (transferPlayerToDimension keeps the EntityPlayerMP)
      this.quiet = true;
      h.sound("portal.travel", { volume: 0.25, pitch: 0.8 + Math.random() * 0.4 });
      const t0 = performance.now();
      await h.openWorld(next);
      const ms = performance.now() - t0;
      if (this.away) this.away.tripMs += ms;
      this.tripLog = { ms: Math.round(ms), to: target };
      h.advanceTicks?.(Math.round((ms + creditsMs) / 50)); // the loading screen's ticks the Overworld clock and weather timers did not run (every trip, not only the return)
      return true;
    } finally { this.busy = false; this.quiet = false; this.setOverlay(0); }
  }
  // b95 spcopy95: the player's arrival, known before the old world's save point. Natively oi.a(mw,int) -> oi.a(sa,int,mt,mt) places the entity with the Teleporter first (the old world
  // keeps ticking with the EntityPlayerMP at the arrival); the port builds the new world only after the save, so the same Teleporter runs here on a peek of the destination with COPIES of
  // the shared portal cache and random (arrive repeats it for real and reaches the same spot: same terrain, edits, cache, clock). Any failure leaves the trip as before (no hint).
  // host.arrivalHint gets { x, y, z, scaled: {x, y, z} }, `scaled` being the position the old world listed the entity at (transferTarget, before the Teleporter).
  // b96 spcopy96: an Overworld destination reads the columns the exit prewarm already built during the portal wait (exit-prewarm.js shell cells: the same cells the trip adopts), and
  // stops with no hint when one is missing (no generation on this thread, so no stall). The destination's saved edits are read once during the wait (armArrival) so the whole
  // computation can run synchronously in the portal tick (announceNow).
  async armArrival(root, target) {
    const key = `${root.id}:${target}`;
    if (this.arrivalPre?.key === key) return this.arrivalPre.ready;
    const pre = this.arrivalPre = { key, edits: null, stored: null, finite: null };
    pre.ready = (async () => {
      if (target === OVERWORLD && !root.chunked) { // b97 spcopy97: a finite Overworld root: its terrain is built here (as peekFor does for travelling mobs), after this tick, not inside it
        await null;
        const w = new World(root.seed, root.biome, root.generationVersion ?? 1, root.worldType, root.generatorOptions);
        w.restore(root.edits ?? []);
        pre.finite = w; pre.edits = new Map(); return;
      }
      pre.edits = new Map(target === OVERWORLD ? (root.chunked ? await this.readEdits(root.id) : []) : await this.readEdits(viewId(root.id, target)));
      pre.stored = await this.warmStored(root, target);
    })().catch(() => { if (this.arrivalPre === pre) this.arrivalPre = null; });
    return pre.ready;
  }
  // The destination's terrain for the early peek: Nether and End generate cheap columns; the Overworld only what the exit prewarm built (throws when a column is missing).
  arrivalTerrain(root, target) {
    if (target !== OVERWORLD) return new DimensionWorld(root.seed, target);
    const shell = this.exitWarm?.shell;
    if (!shell || this.exitWarm.id !== `${root.id}:${OVERWORLD}` || shell.dimension) throw new Error("no prewarmed Overworld");
    return { dimension: OVERWORLD, generateTerrainChunk: (cx, cz) => {
      const column = shell.baseColumns?.get(`${cx},${cz}`) ?? shell.population.cells.map.get(`${cx >> 3},${cz >> 3}`)?.columns.get(`${cx},${cz}`);
      if (!column) throw new Error(`column ${cx},${cz} not built`);
      return column;
    } };
  }
  announceNow(rec, p, target, pre = this.arrivalPre) {
    const h = this.host;
    if (typeof h.arrivalHint !== "function" || !pre?.edits || pre.key !== `${rootIdOf(rec)}:${target}`) return false;
    try {
      const root = h.worlds().find((w) => w.id === rootIdOf(rec));
      if (!root) return false;
      const from = dimensionOf(rec), tt = transferTarget(from, target, p.x, p.y, p.z, mcYaw(p.yaw ?? 0));
      const edits = new Map(pre.edits);
      for (const [x, y, z, id, meta] of root.portalArrivals?.[target]?.writes ?? []) edits.set(`${x},${y},${z}`, id | (meta << 8));
      const peek = pre.finite ? new FinitePeek(pre.finite) : new TerrainPeek(this.arrivalTerrain(root, target), edits); // finite: arrive() does not read the inbox's writes for it either
      peek.stored = pre.stored; peek.dimension = target; peek.actualHeight = actualHeight(target); peek.seed = javaSeed(root.seed); peek.time = this.clock(root);
      const kept = this.sharedCache(`${root.id}:${target}`, peek.time, peek.seed), random = new JavaRandom(0);
      random.restore(kept.random.save());
      const teleporter = new Teleporter(peek, { isSolid: solidId, random });
      teleporter.cache = new Map([...kept.cache].map(([k, v]) => [k, { ...v }])); teleporter.keys = [...kept.keys];
      const e = { x: tt.x, y: tt.y, z: tt.z, vx: p.motion?.x ?? 0, vy: p.motion?.y ?? 0, vz: p.motion?.z ?? 0, yaw: tt.yaw, pitch: 0, teleportDirection: this.state.teleportDirection ?? 0 };
      drain(teleporter.placeInPortalSteps(e, tt.x, tt.y, tt.z, tt.yaw));
      if (!this.busy) return false;
      h.arrivalHint({ x: e.x, y: e.y, z: e.z, scaled: { x: tt.x, y: tt.y, z: tt.z } });
      return true;
    } catch (error) { if (!/not built|no prewarmed/.test(String(error?.message))) console.warn("arrival preview failed:", error); return false; }
  }
  // b98 spcopy98: waits (bounded, as ExitPrewarm.adopt does) for the exit prewarm's window round the target; starts it when the portal wait never did. The window is the whole
  // 8 x 8 chunk square round the Teleporter's focus (every cell it touches, so a target near a cell border has its neighbour cell too), built by workers, never on this thread.
  async waitExitWindow(root, from, to, p, ms = 15000) {
    const id = `${root.id}:${to}`;
    if (this.exitWarm.id !== id) {
      const tt = transferTarget(from, to, p.x, p.y, p.z, mcYaw(p.yaw ?? 0));
      const list = await this.savedPortals(root, to, [Math.floor(tt.x) - 160, Math.floor(tt.x) + 160], [Math.floor(tt.z) - 160, Math.floor(tt.z) + 160]).catch(() => []);
      if (!this.busy || !this.exitWarm.start(root, to, tt, list, this.cachedExit(root, to, tt))) return;
    }
    const need = this.exitWarm.need;
    if (!need) return;
    let t;
    await Promise.race([need, new Promise((r) => { t = setTimeout(r, ms); })]); clearTimeout(t);
  }
  async announceArrival(rec, p, target) {
    if (typeof this.host.arrivalHint !== "function") return;
    try {
      const root = this.host.worlds().find((w) => w.id === rootIdOf(rec));
      if (!root) return;
      await this.armArrival(root, target);
      if (!this.announceNow(rec, p, target) && target === OVERWORLD && this.prewarmEnabled) { // b98 spcopy98: the wait ended before the window was built (or a scripted trip had no wait): ask for it and give the hint when the worker has delivered it (no generation here)
        await this.waitExitWindow(root, dimensionOf(rec), target, p);
        this.announceNow(rec, p, target);
      }
    } catch (error) { console.warn("arrival preview failed:", error); }
  }
  // Per physics tick (EntityPlayerSP.onLivingUpdate / Entity.onEntityUpdate / BlockPortal / BlockEndPortal). `prev`/`pos`: feet
  // positions of the previous and current tick. Returns whether the player is standing in a nether portal (overlay input).
  tick(world, prev, pos, { creative = false, riding = false, alive = true } = {}) {
    if (this.busy || !alive || !world) return false;
    const d = world.dimension ?? OVERWORLD;
    if (this.away) this.traceAway(d, pos);
    const hw = 0.3 - 0.001;
    let inPortal = false, endPortal = false;
    for (let x = Math.floor(pos.x - hw); x <= Math.floor(pos.x + hw); x++) for (let z = Math.floor(pos.z - hw); z <= Math.floor(pos.z + hw); z++) for (let y = Math.floor(pos.y + 0.001); y <= Math.floor(pos.y + 1.8 - 0.001); y++) {
      const b = world.get(x, y, z);
      if (b === GAME_IDS.portal) inPortal = true; else if (b === GAME_IDS.endPortal) endPortal = true;
    }
    const remote = !!this.host.remote?.(); // b61 mpnether: on the dedicated server the server runs the portal timer and the trip; here only the overlay state
    if (!remote && d !== END && !this.busy && (endPortal || (this.endScan = ((this.endScan ?? -1) + 1) % 10) === 0) && (endPortal || this.nearEndPortal(world, pos))) { // b97 spcopy97: the End portal has no wait, so the destination's edits are read when the player is close to one
      const root = this.rootRecord();
      if (root) this.armArrival(root, END);
    }
    if (endPortal && !riding && !remote) { this.travel(d === END ? OVERWORLD : END, { exit: d === END }); return false; }
    if (inPortal && !riding) this.state.setInPortal(prev.x, prev.z, pos.x, pos.z);
    const shown = this.state.inPortal;
    const go = this.state.tick(d, { creative, riding });
    if (go !== null && !remote) this.travel(go);
    else if (shown && !remote && !creative && !riding && this.prewarmEnabled && d !== END && this.state.portalCounter >= PREWARM_TICKS) this.warmExit(d, pos);
    return shown;
  }
  nearEndPortal(world, pos) {
    const x0 = Math.floor(pos.x), y0 = Math.floor(pos.y), z0 = Math.floor(pos.z);
    for (let x = x0 - 3; x <= x0 + 3; x++) for (let z = z0 - 3; z <= z0 + 3; z++) for (let y = y0 - 2; y <= y0 + 2; y++) if (world.get(x, y, z) === GAME_IDS.endPortal) return true;
    return false;
  }
  // The player has stood in a portal for PREWARM_TICKS of its countdown: build the terrain round the exit now (exit-prewarm.js). The trip ends the request.
  warmExit(from, pos, yaw = 0) {
    const to = from === NETHER ? OVERWORLD : NETHER;
    try {
      const root = this.rootRecord(), tt = transferTarget(from, to, pos.x, pos.y, pos.z, yaw);
      if (root) this.armArrival(root, to); // b96 spcopy96: the destination's saved edits, read before the trip so the arrival can be computed in the portal tick
      // The saved portals of the destination, read once per trip (batch 34): the exit is the one the Teleporter picks, not the target. Nothing is asked until they are known.
      const key = `${root?.id}:${to}`;
      let known = this.exitPortals;
      if (known?.key !== key) {
        const mine = known = this.exitPortals = { key, list: null };
        const box = (v) => [Math.floor(v) - 160, Math.floor(v) + 160];
        const ready = () => { if (this.exitPortals === mine && !this.busy) try { this.exitWarm.start(root, to, tt, mine.list, this.cachedExit(root, to, tt)); } catch (e) { console.warn(`exit prewarm: ${e.message}`); } }; // the tick that asked has gone by: start with its target
        this.savedPortals(root, to, box(tt.x), box(tt.z)).then((list) => { mine.list = list; }, () => { mine.list = []; }).then(ready);
      }
      if (known.list) this.exitWarm.start(root, to, tt, known.list, this.cachedExit(root, to, tt));
    } catch (e) { console.warn(`exit prewarm: ${e.message}`); }
  }
  // The portal columns the Teleporter's search would list in the destination (the same edits, arrivals and imported columns peekFor reads) as [x, z], sorted by x then z.
  // peekFor itself is not used: for the Overworld it builds a World, whose constructor would take the parked resident cell the return trip is waiting for (spawn-presolve.js).
  async savedPortals(root, to, [x0, x1], [z0, z1]) {
    const peek = this.peeks.get(`${root.id}:${to}`);
    if (peek) return peek.portalColumns?.(GAME_IDS.portal, x0, x1, z0, z1) ?? [];
    if (to === OVERWORLD && !(root.chunked && root.generationVersion >= 13)) return []; // finite worlds and below generation 13 build no cells to prewarm
    const edits = new Map(await this.readEdits(to === OVERWORLD ? root.id : viewId(root.id, to)));
    for (const [x, y, z, id, meta] of root.portalArrivals?.[to]?.writes ?? []) edits.set(`${x},${y},${z}`, id | (meta << 8));
    const lister = new TerrainPeek({ dimension: to }, edits);
    lister.stored = await this.warmStored(root, to);
    return lister.portalColumns(GAME_IDS.portal, x0, x1, z0, z1);
  }
  // EntityPlayerSP.onLivingUpdate: the first tick in a portal plays portal.trigger (volume 0.25, pitch 0.8-1.2); the overlay follows timeInPortal.
  portalFrame(timer, inPortal) {
    if (inPortal && timer.prev === 0 && timer.cur > 0) this.host.sound("portal.trigger", { volume: 0.25, pitch: 0.8 + Math.random() * 0.4 });
    this.setOverlay(timer.cur);
  }
  // Death inside a dimension: the respawn happens in the Overworld (WorldProvider.canRespawnHere is false in both others).
  async leaveByDeath() {
    if (!(await this.travel(OVERWORLD, { death: true }))) return false;
    return true;
  }
  // GuiIngame.renderPortalOverlay's alpha from EntityPlayerSP.timeInPortal (PortalTimer.cur): squared twice, then 0.8x + 0.2.
  setOverlay(timeInPortal) {
    if (typeof document === "undefined") return;
    if (!this.overlay) {
      const el = document.createElement("div");
      el.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:4;display:none;background:url(/media/1.7.10/blocks/portal.png) 0 0/100% 3200% no-repeat;image-rendering:pixelated";
      document.body.appendChild(el); this.overlay = el;
    }
    let f = timeInPortal;
    if (f > 0) { if (f < 1) { f *= f; f *= f; f = f * 0.8 + 0.2; } }
    this.overlay.style.display = f > 0 ? "block" : "none";
    this.overlay.style.opacity = String(Math.min(1, f));
  }
}

// BlockBed.onBlockActivated where !provider.canRespawnHere() (Nether, End): the head cell and the foot beside it become air and the
// bed explodes at the head cell centre with power 5, flaming and smoking. NOT probed (recalled from the 1.7.10 class; see dimensions.md).
// Returns the explosion centre and the cleared cells, or null when the bed works normally.
export function bedExplosion(world, x, y, z) {
  if (!rulesOf(world).bedExplodes || world.get(x, y, z) !== BED) return null;
  let meta = world.getMeta(x, y, z);
  if (!isBedHead(meta)) {
    const [dx, dz] = BED_DIR[meta & 3];
    x += dx; z += dz;
    if (world.get(x, y, z) !== BED) return { cells: [], handled: true };
    meta = world.getMeta(x, y, z);
  }
  const cells = [[x, y, z]];
  world.put(x, y, z, 0, 0);
  const [dx, dz] = BED_DIR[meta & 3];
  if (world.get(x - dx, y, z - dz) === BED) { world.put(x - dx, y, z - dz, 0, 0); cells.push([x - dx, y, z - dz]); }
  return { cells, x: x + 0.5, y: y + 0.5, z: z + 0.5, size: 5, handled: true };
}
