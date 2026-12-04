// Batch 68 mppaintings: paintings, item frames and leash knots on the dedicated server.
//
// The single-player rules are reused, not copied: `Hanging` (src/hanging.js: EntityHanging.setDirection, onValidSurface, the painting's art pick from Entity.rand, onBroken drops,
// attackEntityFrom, EntityItemFrame.interactFirst, the 101st-update surface check, NBT) and the knots of EntityWorld (horse-gear-live.js: knotInteract, knotAttack, knotTickOne).
// One ServerHanging belongs to each ServerVehicles (server-vehicles.js), so the Overworld, the Nether and the End each keep their own list, save it under `vehicles.hanging`, and
// swap with the rest of the dimension's systems (`sim.vehicles.hanging`). It shares the vehicles' entity id counter.
//
// Wire (server -> client, riding on the existing `vehicles` message; no new message type): `hset` [record], `hdel` [key]. A record is the spawn packet of the tracker plus the data watcher:
//   painting  { k: 'h<id>', p: 'S10', id, x, y, z (the wall tile), dir, title }                              S10SpawnPainting (title = EnumArt name, direction byte)
//   item frame { k: 'h<id>', p: 'S0E', t: 71, id, x, y, z (tile * 32), data: dir, meta: [[5, 2, item], [0, 3, rotation]] }   S0EPacketSpawnObject type 71, watcher slots 2 (item) and 3 (rotation)
//   leash knot { k: 'k<id>', p: 'S0E', t: 77, id, x, y, z (floor(position * 32)), data: 0 }                    S0EPacketSpawnObject type 77
// A changed frame (item or rotation) is sent again whole, as an S1C would carry its watcher. Client -> server: the existing `vehUse` / `vehHit` with a 'h<id>' or 'k<id>' key
// (C02 interact / attack); a painting or frame item on a wall is the ordinary `edit` (ItemHangingEntity.onItemUse runs on the server's own block ray).
// Range: EntityTracker range 160 clamped to 144 (TRACKER_LIMIT), a square on x and z. Native rules used (see .shared-memory/notes/mppaintings-b68-track.md for how each was read).
import { Hanging, PAINTING_ITEM, FRAME_ITEM, ARTS, hangingArrowTargets } from '../hanging.js';
import { hitSide } from '../hanging-interaction.js';
import { TRACKER_LIMIT } from '../entity-tracker.js';
import { setVehicleInfo } from './server-cart-track.js'; // b107 console107: the packets /netstat counts for an hset record
import { fast88 } from '../mpperf88-fast.js'; // b88 mpperf88
import { useEntityInReach } from './use-entity-reach.js'; // b76 mpcauldron76
import { VIEW_DISTANCE } from './server-chunks.js';

export const HANG_RANGE = TRACKER_LIMIT; // min(160, 144)
const KEY = /^[hk]\d+$/;
const copyStack = s => (s ? structuredClone(s) : null);

// The record a player is sent for a hanging entity (see the header).
export function hangingRecord(e) {
  const base = { k: 'h' + e.id, id: e.id, dir: e.dir };
  if (e.kind === 'painting') return { ...base, p: 'S10', x: e.tx, y: e.ty, z: e.tz, title: ARTS[e.art]?.[0] ?? ARTS[0][0] };
  return { ...base, p: 'S0E', t: 71, x: e.tx * 32, y: e.ty * 32, z: e.tz * 32, data: e.dir, meta: [[5, 2, copyStack(e.item)], [0, 3, e.rotation | 0]] };
}
// EntityLeashKnot's S0E 77 at the knot's position (a placed knot stands at the fence centre, a summoned one at the command position).
export function knotRecord(k, id) {
  const c = knotCentre(k);
  return { k: 'k' + id, id, p: 'S0E', t: 77, x: Math.floor(c.x * 32), y: Math.floor(c.y * 32), z: Math.floor(c.z * 32), data: 0 };
}
export const knotCentre = k => (k.summoned ? { x: k.px, y: k.py, z: k.pz } : { x: k.x + 0.5, y: k.y + 0.5, z: k.z + 0.5 });
// b107 console107: what an `hset` record stands for in /netstat (net-packet-ids.js hangRecords): the first send is the tracker's spawn, a later one an S1C of the changed frame entries.
export function markHang(record, prevJson) {
  let info = { hang: true, join: true };
  if (prevJson !== undefined) { const a = JSON.parse(prevJson).meta, b = record.meta; info = { hang: true, join: false, item: JSON.stringify(a?.[0]?.[2]) !== JSON.stringify(b?.[0]?.[2]), rot: a?.[1]?.[2] !== b?.[1]?.[2] }; }
  setVehicleInfo(record, info); return record;
}
export class ServerHanging {
  // `host` is the ServerVehicles' host (world, players, items, mobs, leads); `ids` its EntityIds; `saved` what save() wrote.
  constructor(host, ids, saved = null) {
    this.host = host;
    this.h = new Hanging({ ids });
    this.ids = ids;
    if (Array.isArray(saved)) this.h.load(saved);
    this.knotIds = new WeakMap();
    this.views = new Map(); // player id -> { known: Map(key -> JSON) }
    this.order = new WeakMap(); // b106 mpobjects106: World.loadedEntityList place of each hanging entity / knot and of each player view (one counter, `n`)
    this.n = 0;
    this.parked = []; // b108 mpobjects108: { rec, x, z } saved with an unloaded column (see `unloadColumns`)
    this.unloadedNow = new Set(); // keys whose entity left with its column this tick
    this.stamps = new Map(); // key -> place of a live entity, kept until its S13 is settled (the entity itself is gone by then)
  }
  get entities() { return this.h.entities; }
  // b106 mpobjects106: what the dimension holds when a player joins stands before him in loadedEntityList (the player is appended); what is placed later stands after.
  stampAll() {
    for (const e of this.h.entities) if (!this.order.has(e)) this.order.set(e, ++this.n);
    for (const k of this.host.mobs?.mobs?.knotList ?? []) if (!this.order.has(k)) this.order.set(k, ++this.n);
  }
  addPlayer(p) { this.stampAll(); this.views.set(p.id, { known: new Map(), seen: new Set(), ref: null, late: [], stamp: ++this.n }); }
  removePlayer(p) { this.views.delete(p.id); }
  save() { return [...this.h.toJSON(), ...this.parked.map(q => q.rec)]; }
  owns(e) { return this.h.entities.includes(e); }

  // ---- placing, clicking, breaking ----
  // ItemHangingEntity.onItemUse for the player's server ray (target: { block, adjacent }). True when the click was used (a top or bottom face is not).
  useHeld(p, target) {
    const held = p.survival.held, id = held?.id;
    if (id !== PAINTING_ITEM && id !== FRAME_ITEM) return false;
    const side = hitSide(target);
    if (side < 0) return false;
    const out = this.h.use(id === PAINTING_ITEM ? 'painting' : 'frame', this.host.world, ...target.block, side);
    if (!out.used) return false;
    p.swing = 6;
    if (out.entity && !p.survival.creative) p.survival.take(id, 1); // Creative's stack comes back (ItemInWorldManager restores it)
    return true;
  }
  drops() { for (const d of this.h.drain()) this.host.items.spawn(copyStack(d.stack), d.x, d.posY, d.z, { delay: d.delay }); }
  knotWithId(key) {
    const list = this.host.mobs?.mobs?.knotList ?? [], id = Number(key.slice(1));
    return list.find(k => !k.dead && this.knotIds.get(k) === id) ?? null;
  }
  entityWithId(key) { const id = Number(key.slice(1)); return this.h.entities.find(e => !e.dead && e.id === id) ?? null; }
  // C02 UseEntity on a 'h<id>' / 'k<id>' key. Returns true when the click was handled.
  act(p, key, hit) {
    if (typeof key !== 'string' || !KEY.test(key) || p.survival.health <= 0) return false;
    const mobs = this.host.mobs?.mobs;
    if (key[0] === 'k') {
      const k = this.knotWithId(key);
      const c = k && knotCentre(k);
      if (!k || !useEntityInReach(this.host.world, p, { x: c.x, y: c.y, z: c.z, eye: 0 })) return false; // b76: NetHandlerPlayServer.processUseEntity, getDistanceSqToEntity from posY < 36 (< 9 without a line of sight)
      p.swing = 6;
      if (hit) { mobs.knotAttack(k); return true; } // b76: EntityHanging.hitByEntity (ss.j) ends EntityPlayer.attackTargetEntityWithCurrentItem: no exhaustion, no sprint knockback
      const leads = this.host.leads;
      return leads ? !!leads.as(p, () => mobs.knotInteract(k, p.survival)) : !!mobs.knotInteract(k, p.survival); // EntityLeashKnot.interactFirst: the clicker's own mobs join
    }
    const e = this.entityWithId(key);
    if (!e || !useEntityInReach(this.host.world, p, { x: e.x, y: e.y, z: e.z, eye: 0 })) return false; // b76: as the knot above
    const s = p.survival;
    if (hit) { // EntityHanging.attackEntityFrom with the player's source: a frame with an item gives only the item
      p.swing = 6;
      this.h.attack(e, { player: true, creative: !!s.creative }); // ss.j: attackEntityFrom(player, 0.0F) and return; no exhaustion
      this.drops();
      return true;
    }
    if (e.kind !== 'frame') return false; // a painting has no interactFirst
    const held = s.held, r = this.h.interact(e, held);
    if (!r.action) return false;
    p.swing = 6;
    if (r.action === 'insert' && !s.creative) s.take(held.id, 1);
    return true;
  }
  // The thrown-hit rule of the single-player entity list (entity-simulation.js thrownAtVehicleOrHanging): attackEntityFrom with the thrower's source (null: a dispenser).
  thrown(e, owner) {
    if (!this.owns(e)) return false;
    this.h.attack(e, owner?.survival ? { player: true, creative: !!owner.survival.creative } : null);
    this.drops();
    return true;
  }
  // The sweep targets of arrows and thrown balls in this dimension (boxes as the single-player hanging targets).
  targets() { return hangingArrowTargets(this.h); }
  // What bow.js (Arrows.hitEntity) calls on `ctx.hanging`, with the shooter's creative flag; `by` is { player: true } for an arrow a player shot.
  arrowHost(creative) {
    const self = this;
    return { get entities() { return self.h.entities; }, attack(e, by) { const r = self.h.attack(e, by ? { player: true, creative: !!creative } : null); self.drops(); return r; } };
  }
  explode(x, y, z, size) { if (this.h.entities.length) { this.h.explode(x, y, z, size); this.drops(); } }

  // ---- the world tick ----
  // EntityHanging.onUpdate only runs in a chunk that is ticking: here, one that a player of the dimension has within the view distance.
  active(e) {
    const vd = this.host.rules?.viewDistance ?? VIEW_DISTANCE; // b69 serverprops: view-distance
    for (const p of this.host.players.values()) {
      if (Math.abs(Math.floor(e.x / 16) - Math.floor(p.position.x / 16)) <= vd && Math.abs(Math.floor(e.z / 16) - Math.floor(p.position.z / 16)) <= vd) return true;
    }
    return false;
  }
  // b108 mpobjects108 (bytecode-read apx.d = Chunk.onChunkUnload: loaded = false, tile entities removed, `ahb.b(List)` = unloadEntities appends each entity list to unloadedEntityList; ahb.h
  // removes them from loadedEntityList and calls onEntityRemoved before the update loop, so the tracker's S13 goes into the player's cache and is flushed by that player's update in the
  // same tick; the entity was written with the chunk (Entities list) and is read back on a later load as a NEW entity: new id, tickCounter1 0, appended to loadedEntityList). Only where the
  // dimension has a residency model (`world.tickResident`, server-residency.js; off by default and Overworld only): a hanging entity in a column that is not resident is saved aside and leaves
  // the world (targets, explosions, pistons, the tracker); when its column is resident again it is rebuilt from its record. Leash knots (EntityLeashKnot is an EntityHanging too) follow
  // their mob registry and are not unloaded.
  resident(x, z) { const f = this.host.world?.tickResident; return !f || f(Math.floor(x), Math.floor(z)); }
  unloadColumns() {
    this.unloadedNow.clear();
    if (!this.host.world?.tickResident) return;
    if (this.parked.length) {
      const back = [], keep = [];
      for (const q of this.parked) (this.resident(q.x, q.z) ? back : keep).push(q);
      this.parked = keep;
      for (const q of back) { const e = this.h.fromRecord(q.rec); if (e) this.h.entities.push(e); } // a new id, a fresh counter and a place at the end of the list
    }
    const stay = [];
    for (const e of this.h.entities) {
      if (e.dead || this.resident(e.x, e.z)) { stay.push(e); continue; }
      this.parked.push({ rec: this.h.recordOf(e), x: e.x, z: e.z });
      this.unloadedNow.add('h' + e.id);
    }
    if (stay.length !== this.h.entities.length) this.h.entities = stay;
  }
  tick() {
    this.unloadColumns();
    if (!this.h.entities.length) return;
    this.h.tick(this.host.world, { active: e => this.active(e) });
    this.drops();
  }

  // ---- the tracker ----
  // b102 mpobjects102: EntityTracker.updateTrackedEntities for entries that never move (EntityHanging: range 160, frequency MAX_VALUE). my.a(List) re-lists only on an entry's first pass
  // (a new entity) and the player's own entry re-lists the world only when it moved over 4 blocks (squared 16), is new, or had a column sent (mn.a() 82..159, my.a(List) bytecode-read):
  // between those a tracked entity stays tracked and an untracked one stays untracked, whatever the distance. `view.ref` is the player's position at its last list.
  relists(view, id, p) {
    const pp = p.position, ref = view.ref;
    const fresh = !!this.host.chunkViews?.takeFresh?.(id, 'hanging');
    const relist = !ref || fresh || (pp.x - ref.x) ** 2 + ((pp.y ?? 0) - ref.y) ** 2 + (pp.z - ref.z) ** 2 > 16;
    if (relist) view.ref = { x: pp.x, y: pp.y ?? 0, z: pp.z };
    return relist;
  }
  // The key is tested when the player re-lists, the entity is new to the tracker (not in `view.seen`), or the player already tracks it (its record may change).
  testable(view, relist, key) { return relist || !view.seen.has(key) || view.known.has(key); }
  // b103 mpobjects103: tryStartWachingThis starts a tracker entry only when PlayerManager.isPlayerWatchingChunk(player, entity.chunkCoordX, chunkCoordZ) (my.b(mw) offsets 82..113,
  // bytecode-read: `o.contains` false, then `d(mw)` (mq.a(mw, ah, aj)) or `sa.n` (forceSpawn)). Nothing but a player's riding entity at login sets forceSpawn (the only putfield sa.n in the jar is
  // oi.a(mw, nbt), "Riding"), so a hanging entity starts only in a column the player was sent. A key already tracked stays tracked (the `o.contains` branch returns), as before.
  sent(id, t) { const cv = this.host.chunkViews; return !cv || cv.sees(id, Math.floor(t.x / 16), Math.floor(t.z / 16)); }
  // b103 mpobjects103: every S13 of an entity (EntityTrackerEntry.a() on death, a(mw) on leaving) goes through EntityPlayerMP.d(sa) into destroyedItemsNetCache, flushed by the player's next
  // onUpdate (mw.d, bytecode-read; the port's default player-first order as the mobs and items: one tick later than the rest). `hdel` keys wait one track() in `view.late`; a key tracked
  // again meanwhile is not deleted.
  // b106 mpobjects106 (bytecode-read, ahb.h): an entity that died is removed at its own place in loadedEntityList (list.remove, then ahb.b(sa) -> the tracker's S13 into the player's cache), and
  // EntityPlayerMP.onUpdate flushes the cache at the player's place: an entity listed before the player is flushed in the same tick, one after him a tick later. A key that only left the
  // player's range (the tracker pass, after the loop) is always a tick later. `live` is the set of keys still in the world.
  settle(view, hdel, gone, live) {
    const due = view.late ?? [], later = [], same = [];
    for (const key of gone) {
      const at = this.stamps.get(key), removed = !live.has(key);
      if (this.unloadedNow.has(key) || (removed && at !== undefined && at < view.stamp)) same.push(key); else later.push(key);
    }
    view.late = later;
    for (const key of due) if (!view.known.has(key)) hdel.push(key);
    for (const key of same) hdel.push(key);
  }
  // b107 console107 (bytecode-read my.b(mw), mn.a(mw, apx)): the spawn records a respawned player's new entry is sent for each painting, frame and knot in range of `pos` whose chunk is in `cols`
  // (a Set of local "x,z" keys, null = any). Nothing is stored: for /netstat only (the player's client keeps its copies).
  respawnRows(pos, cols = null) {
    const range = this.host.rules ? Math.min(160, this.host.rules.trackerLimit) : HANG_RANGE, out = [];
    const add = (x, z, record) => { if (Math.abs(x - pos.x) <= range && Math.abs(z - pos.z) <= range && (!cols || cols.has(`${Math.floor(x / 16)},${Math.floor(z / 16)}`))) out.push(markHang(record(), undefined)); };
    for (const e of this.h.entities) if (!e.dead) add(e.x, e.z, () => hangingRecord(e));
    for (const k of this.host.mobs?.mobs?.knotList ?? []) { if (k.dead) continue; const c = knotCentre(k); add(c.x, c.z, () => knotRecord(k, this.knotIds.get(k) ?? 0)); }
    return out;
  }
  // One `hset` / `hdel` delta for each player (their own packet fields to merge into `p.vehPackets`). Called after the tick; a dead entity has left `entities`.
  track(playerOf) {
    const live = this.h.entities.filter(e => !e.dead).map(e => ({ key: 'h' + e.id, x: e.x, z: e.z, record: () => hangingRecord(e), o: e }));
    for (const k of this.host.mobs?.mobs?.knotList ?? []) {
      if (k.dead) continue;
      let id = this.knotIds.get(k);
      if (!id) this.knotIds.set(k, (id = this.ids.take()));
      const c = knotCentre(k);
      live.push({ key: 'k' + id, x: c.x, z: c.z, record: () => knotRecord(k, id), o: k });
    }
    for (const t of live) if (!this.stamps.has(t.key)) { let s = this.order.get(t.o); if (s === undefined) this.order.set(t.o, s = ++this.n); this.stamps.set(t.key, s); }
    const out = new Map(), range = this.host.rules ? Math.min(160, this.host.rules.trackerLimit) : HANG_RANGE; // b69 serverprops: EntityTracker limit of the view distance
    if (fast88.mode !== 'off') { this.views.forEach((view, id) => this.trackOne88(view, id, playerOf, live, range, out)); this.dropStamps(live); return out; } // b88 mpperf88: no entry pair, iterator or key copy per player
    for (const [id, view] of this.views) {
      const p = playerOf(id);
      if (!p) { view.known.clear(); view.seen.clear(); view.ref = null; view.late = []; continue; } // a player of another dimension: the client rebuilt its world
      const hset = [], hdel = [], seen = new Set(), relist = this.relists(view, id, p);
      for (const t of live) {
        if (!this.testable(view, relist, t.key)) continue;
        if ((relist || !view.known.has(t.key)) && (Math.abs(t.x - p.position.x) > range || Math.abs(t.z - p.position.z) > range)) continue; // a tracked entity stays tracked until a re-list
        if (!view.known.has(t.key) && !this.sent(id, t)) continue; // b103: not tracked yet and the column was not sent
        const record = t.record(), json = JSON.stringify(record);
        seen.add(t.key);
        if (view.known.get(t.key) !== json) { markHang(record, view.known.get(t.key)); view.known.set(t.key, json); hset.push(record); }
      }
      const gone = [];
      for (const key of [...view.known.keys()]) if (!seen.has(key)) { view.known.delete(key); gone.push(key); }
      const now = new Set(live.map(t => t.key));
      this.settle(view, hdel, gone, now);
      view.seen = now;
      if (hset.length || hdel.length) out.set(id, { ...(hset.length ? { hset } : {}), ...(hdel.length ? { hdel } : {}) });
    }
    this.dropStamps(live);
    return out;
  }
  dropStamps(live) { if (this.stamps.size > live.length) { const now = new Set(live.map(t => t.key)); for (const key of [...this.stamps.keys()]) if (!now.has(key)) this.stamps.delete(key); } }
  // b88 mpperf88: one player's pass of track() with index and forEach loops. Deleting the key being visited inside Map.forEach visits the rest as the copied key list did.
  trackOne88(view, id, playerOf, live, range, out) {
    const p = playerOf(id);
    if (!p) { view.known.clear(); view.seen.clear(); view.ref = null; view.late = []; return; }
    const hset = [], hdel = [], seen = new Set(), known = view.known, relist = this.relists(view, id, p);
    for (let k = 0; k < live.length; k++) {
      const t = live[k];
      if (!this.testable(view, relist, t.key)) continue;
      if ((relist || !known.has(t.key)) && (Math.abs(t.x - p.position.x) > range || Math.abs(t.z - p.position.z) > range)) continue;
      if (!known.has(t.key) && !this.sent(id, t)) continue; // b103: not tracked yet and the column was not sent
      const record = t.record(), json = JSON.stringify(record);
      seen.add(t.key);
      if (known.get(t.key) !== json) { markHang(record, known.get(t.key)); known.set(t.key, json); hset.push(record); }
    }
    const gone = [];
    if (known.size !== seen.size) known.forEach((_, key) => { if (!seen.has(key)) { known.delete(key); gone.push(key); } }); // every known key was seen when the sizes match
    const now = new Set(); for (let k = 0; k < live.length; k++) now.add(live[k].key);
    this.settle(view, hdel, gone, now); view.seen = now;
    if (hset.length || hdel.length) out.set(id, { ...(hset.length ? { hset } : {}), ...(hdel.length ? { hdel } : {}) });
  }
}
