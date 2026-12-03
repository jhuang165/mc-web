// EntityTrackerEntry, EntityTracker.updateTrackedEntities and the client's view of a tracked entity, for the one integrated-server
// player (natural-spawning.md "Batch 40", tools/probes/TrackerProbe.java, public/research/tracker-reference.json).
// Executed (the unchanged EntityTrackerEntry `my` and Entity$EnumEntitySize `se`, replayed by entity-tracker.test.js):
//  - sendLocationToAllClients: positions go out as int(x * 32) (x and z rounded by the entity's size class, y floored), every
//    updateFrequency ticks (3 for mobs) or at once for an airborne flag or a changed data watcher, as a relative move when the
//    change is 4/32 block or more (or every 60th tick), a look packet for 4/256 turn steps, a teleport when a delta leaves
//    -128..127 or 400 ticks passed since the last teleport;
//  - the tracking list is re-evaluated only when the entity itself moved more than 4 blocks from where it was last evaluated, or when
//    the player's own entry did (the player moved more than 4 blocks); the test is the entry's last sent position divided by 32 with
//    Java integer division (truncation toward zero), a square of the entry's range, and entering needs the player to be watching the
//    entity's chunk; leaving needs only the range.
// Bytecode-read (not executed): EntityTracker clamps every range to 144 (IntegratedPlayerList sets the view distance 10 before the
// worlds exist; EntityTracker keeps (10 * 16 - 16)), PlayerManager's watched chunk square and managed position, and the client:
// S0F places the entity at pos / 32; S14 moves serverPos by the delta and sets a target pos / 32 reached in 3 steps (pos += (target -
// pos) / n); S18 sets serverPos and the target y + 1/64; S13 destroy is queued by EntityPlayerMP.func_152339_d and flushed in the
// player's next onUpdate, so the client entity lives one client tick longer than the tracking list says.
// Batch 41 (tracker-reference.json clientWalk, clientKnock, clientFall, clientTeleport, clientSpawn, clientUnloaded; the client entity is an
// executed EntityChicken on a remote world double, the packet handlers are replicated in TrackerProbe.handle): S12 velocity packets
// (my: motion change over 0.02 squared, or a motion of exactly zero after a change, sent before the position packet; Entity.velocityChanged
// at the end; the spawn packet carries the motion), the client's motion (setVelocity = packet / 8000, spawn (float) / 8000f), and
// EntityLivingBase.onLivingUpdate on the client: interpolation, else 0.98 drag, the 0.005 cut, then moveEntityWithHeading(0, 0).
// Batch 43 (tracker-mounts-reference.json; tools/probes/TrackerMountsProbe.java executes the real client classes): S1B attach (EntityTrackerEntry sends
// attach(0) when ridingEntity differs from the last one sent (null at the start) or every 60th tick while riding, in tryStartWachingThis for a rider, and
// attach(1) for a leashed EntityLiving at the start and whenever the leash changes), the client's mountEntity / updateRidden / updateRiderPosition (the mount
// updates first, then its rider, then the seat snaps the rider's position), the client's rotation (S0F/S14/S16/S17/S18 angles, the interpolation, the head packet)
// and the body yaw of an AI mob (EntityBodyHelper) that the chicken's seat reads, and the client's own water flags.
// Not modelled: the chunk send queue (chunks are watched at once), a mount the player rides (it keeps its live position for the camera), every entity
// that is not a mob, client movement of flying and swimming mobs (CLIENT_PHYSICS_OFF: they are interpolated only).
import { trackingRange, trackerLimit } from "./ring-events.js";
import { mountEntity, seatPosition, NOT_CREATURES } from "./mob-riding.js";
import { wrapFloat, wrapDouble, wingFlapPitch, moveNoClip, setPosition as setDragonPosition, updateParts, PART_SIZES, partBox, DRAGON_MAX_HEALTH, DRAGON_CRYSTAL_RANGE } from "./dragon.js";
import { squidState } from "./squid-bat.js";
import { JavaRandom } from "./java-random.js";
import { JavaHashSetOrder } from "./java-hashset-order.js";
import { horseFlagsOf } from "./horse-copy.js";
import { copyDeathUpdate } from "./death-fx.js";
import { copyMetaOf, copyMetaDiff, copyMetaDirty, applyCopyMeta, copyPotionSwirl } from "./copy-meta.js"; // batch 61: the watched values a copy draws from
import { fast85, fail85, SIZE_SCRATCH } from "./mpperf85-fast.js"; // b85 mpperf85
import { fast86, fail86 } from "./mpperf86-fast.js"; // b86 mpperf86
import { transientIds } from "./tracker-transient.js"; // b64: entities that spawned and died inside one tick

export const TRACKER_LIMIT = trackerLimit(10); // EntityTracker.e with the integrated view distance 10
export const MOB_UPDATE_FREQUENCY = 3; // EntityTracker.trackEntity: IAnimals, EntityBat, EntityWither, EntityDragon, EntitySquid
export const CLIENT_INTERPOLATION = 3; // setPositionAndRotation2(..., 3)
// Mobs whose client class is not run at all: the dragon moves by its ring buffer of positions (dragon.js) and keeps its live position. The
// ghast (EntityFlying), squid, bat, wither and blaze run their own client onUpdate (entities.js moveClient, clientEnvironment and
// clientAfterMove), as the executed flyGhast / flySquid / flyBat / flyWither / flyBlaze records show.
export { NOT_CREATURES };
// The dragon's client onLivingUpdate is its own (ClientEntity.dragonUpdate); it has no moveEntityWithHeading call, so only the body turn runs after it.
const CLIENT_PHYSICS_OFF = new Set(["ender_dragon"]);
// hy / fz: motion clamped to 3.9, (int)(m * 8000)
export const velocityInt = (v) => Math.trunc(Math.max(-3.9, Math.min(3.9, v)) * 8000) + 0; // + 0: Java ints have no negative zero

const floor = Math.floor;
const f = Math.fround;
const ceilInt = (d) => { const i = Math.trunc(d); return d > i ? i + 1 : i; }; // MathHelper.ceiling_double_int
const floorFloat = (v) => { const i = Math.trunc(v); return v < i ? i - 1 : i; }; // MathHelper.floor_float
const idiv = (a, b) => Math.trunc(a / b); // Java int division
const DRY_FIELDS = ['lastVX', 'lastVY', 'lastVZ', 'lastHead', 'lastHang', 'lastHealth', 'lastAir', 'lastHorse', 'lastLeash', 'lastMeta']; // b106 console106: what startPackets (and watched()) set

// Entity$EnumEntitySize.getXPosition (se.a(double)): the fraction of x within its block picks floor or ceil of x * 32 for each size class.
export function sizeClass(width) {
  const r = f(width) % 2; // Entity.setSize: width % 2 against 0.375, 0.75, 1, 1.375, 1.75
  return r < 0.375 ? 1 : r < 0.75 ? 2 : r < 1 ? 3 : r < 1.375 ? 4 : r < 1.75 ? 5 : 6;
}
export function encodeAxis(size, v) {
  const d = v - (floor(v) + 0.5), s = v * 32;
  if (size === 3) return d > 0 ? floor(s) : ceilInt(s);
  if (size === 6) return d > 0 ? ceilInt(s) : floor(s);
  const edge = size <= 2 ? 0.3125 : 0.1875;
  const low = d < 0 ? d < -edge : d < edge; // sizes 1 and 4 round up there, sizes 2 and 5 round down
  return (size === 1 || size === 4) === low ? ceilInt(s) : floor(s);
}
export const encodeY = (v) => floor(v * 32);
const byte = (v) => (v << 24) >> 24; // the position packets' rotation fields are bytes (the entry compares the ints)
const angle = (deg) => floorFloat(f(f(f(deg) * 256) / 360));
export const angleByteOf = (deg) => byte(angle(deg)); // b83 tracker83: the wire byte of an angle (S0E / S16 / S17 / S18 write it with writeByte)
// S0FPacketSpawnMob's constructor casts (byte)(int)(angle * 256 / 360): truncation, unlike the tracker entry's floor_float for its look packets
const spawnAngle = (deg) => Math.trunc(f(f(f(deg) * 256) / 360));
const unangle = (b) => f(f(byte(b) * 360) / 256); // (float)(packet byte * 360) / 256.0F
const wrap180 = (d) => { d %= 360; return d >= 180 ? d - 360 : d < -180 ? d + 360 : d; }; // MathHelper.wrapAngleTo180_double
// The leash holder of a live mob as the S1B(1) packet names it, or null: the player, another mob (by uuid) or a knot's block.
const holderOf = (l) => l?.holder === "player" ? { kind: "player" } : l?.holder === "mob" && l.holderUuid ? { kind: "mob", uuid: l.holderUuid } : l?.knot ? { kind: "knot", x: l.knot.x, y: l.knot.y, z: l.knot.z } : null;
const leashKey = (e) => { const h = holderOf(e.leash); return h ? `${h.kind}:${h.uuid ?? ""}${h.x ?? ""},${h.y ?? ""},${h.z ?? ""}` : ""; };

// Batch 50: the order the entries put their packets on the (one) connection. The client applies packets in arrival order, so a flush of several entries sorts by this
// stamp (a WeakMap, so the packet objects tests compare stay as they were).
const SEQ = new WeakMap();
let seqCounter = 0, joinCounter = 0;
export const packetSeq = (p) => SEQ.get(p) ?? 0;
// b87 mpperf87: the next stamp, and the WeakMap stamp itself, for an entry that keeps its stamps beside its packets (server-mob-entries.js SharedEntry).
export const nextPacketSeq = () => ++seqCounter;
export const stampPacketSeq = (p, s) => { SEQ.set(p, s); };

// The tracker entry for one mob and one player. `view` is { player, watches(cx, cz) }.
export class TrackerEntry {
  constructor(e, { range, frequency = MOB_UPDATE_FREQUENCY, velocity = true, size = 2, arrow = false, object = null, limit = TRACKER_LIMIT }, view) { // b69 serverprops: `limit` is trackerLimit(view-distance)
    this.e = e;
    this.object = object; // not a mob: { kind, data } of the S0E spawn packet, or { orb: true } for S11 (object-tracker.js)
    this.range = Math.min(range, limit);
    this.frequency = frequency;
    this.velocity = velocity;
    this.size = size;
    this.arrow = arrow;
    this.view = view;
    this.lastX = floor(e.x * 32); this.lastY = floor(e.y * 32); this.lastZ = floor(e.z * 32);
    this.lastYaw = angle(e.rotationYaw ?? 0); this.lastPitch = angle(e.rotationPitch ?? 0); this.lastHead = angle(e.rotationYawHead ?? 0);
    this.refX = this.refY = this.refZ = 0;
    this.initialised = false;
    this.ticks = 0;
    this.sinceTeleport = 0;
    this.ridden = false;
    this.tracked = false; // trackingPlayers contains the player
    this.lastVX = this.lastVY = this.lastVZ = 0; // j, k, l: the motion last sent
    this.packets = []; // what the client will process, oldest first
    this.lastRiding = null; // EntityTrackerEntry.w: the vehicle last sent in S1B(0)
    this.lastHang = !!e.batHanging; // the bat's hanging flag in the data watcher the client last got
    this.lastHealth = e.health; // the dragon's health (data watcher index 6) the client last got
    this.lastAir = e.air ?? 300; // the squid's air (data watcher index 1) the client last got
    this.lastHorse = e.type === "horse" ? horseFlagsOf(e) : 0; // the horse's data watcher 16 (flag bits) the client last got
    this.lastLeash = ""; // the leash holder last sent in S1B(1) (a key of leashKey)
    this.lastMeta = null; // batch 61: copy-meta.js watched values the client last got (set by watched() at the spawn)
    this.dry = null; // b106 console106: while dryStart runs, emit() collects here instead of queueing
  }
  emit(packet) { if (this.dry !== null) { this.dry.push(packet); return; } SEQ.set(packet, ++seqCounter); this.packets.push(packet); this.view.log?.(packet); } // to the client's queue (and a test log)
  send(packet) { if (this.tracked) this.emit(packet); }
  sendAttributes() {} // b90 mobpackets90: the S20 hook (SharedEntry overrides it)
  // EntityTrackerEntry.sendLocationToAllClients
  sendLocation(airBorne = false, dataChanged = false) {
    const e = this.e;
    this.updated = false;
    // S1B(1): EntityLiving.setLeashedToEntity / clearLeashed tell everyone tracking at once (bytecode-read), so before this tick's packets
    const key = leashKey(e);
    if (key !== this.lastLeash) { this.lastLeash = key; this.send({ type: "attach", mode: 1, entity: e, holder: holderOf(e.leash) }); }
    const dx0 = e.x - this.refX, dy0 = e.y - this.refY, dz0 = e.z - this.refZ;
    if (!this.initialised || dx0 * dx0 + dy0 * dy0 + dz0 * dz0 > 16) {
      this.refX = e.x; this.refY = e.y; this.refZ = e.z;
      this.initialised = true;
      this.updated = true;
      this.updatePlayerList();
    }
    // S1B(0): the vehicle changed, or every 60th tick while riding (my.a(List), before the position packets)
    if (this.lastRiding !== (e.ridingEntity ?? null) || (e.ridingEntity && this.ticks % 60 === 0)) {
      this.lastRiding = e.ridingEntity ?? null;
      this.send({ type: "attach", mode: 0, entity: e, vehicle: this.lastRiding });
    }
    let gated = false, headPacket = null;
    if (this.ticks % this.frequency === 0 || airBorne || dataChanged) {
      const yaw = angle(e.rotationYaw ?? 0), pitch = angle(e.rotationPitch ?? 0);
      if (!e.ridingEntity) {
        this.sinceTeleport++;
        const i = encodeAxis(this.size, e.x), j = encodeY(e.y), k = encodeAxis(this.size, e.z);
        const dx = i - this.lastX, dy = j - this.lastY, dz = k - this.lastZ;
        const move = Math.abs(dx) >= 4 || Math.abs(dy) >= 4 || Math.abs(dz) >= 4 || this.ticks % 60 === 0;
        const look = Math.abs(yaw - this.lastYaw) >= 4 || Math.abs(pitch - this.lastPitch) >= 4;
        let pos = null; // the position packet, sent after the velocity one
        if (this.ticks > 0 || this.arrow) {
          const small = dx >= -128 && dx < 128 && dy >= -128 && dy < 128 && dz >= -128 && dz < 128;
          if (small && this.sinceTeleport <= 400 && !this.ridden) {
            if (move && look) pos = { type: "moveLook", dx, dy, dz, yaw: byte(yaw), pitch: byte(pitch) };
            else if (move) pos = { type: "move", dx, dy, dz };
            else if (look) pos = { type: "look", yaw: byte(yaw), pitch: byte(pitch) };
          } else {
            this.sinceTeleport = 0;
            pos = { type: "teleport", x: i, y: j, z: k, yaw: byte(yaw), pitch: byte(pitch) };
          }
        }
        // sendVelocityUpdates: the motion moved by more than 0.02 (squared sum), or any at all while the entity stands at zero motion
        if (this.velocity) {
          const vx = e.vx ?? 0, vy = e.vy ?? 0, vz = e.vz ?? 0;
          const dvx = vx - this.lastVX, dvy = vy - this.lastVY, dvz = vz - this.lastVZ, d3 = dvx * dvx + dvy * dvy + dvz * dvz;
          if (d3 > 0.02 * 0.02 || (d3 > 0 && vx === 0 && vy === 0 && vz === 0)) {
            this.lastVX = vx; this.lastVY = vy; this.lastVZ = vz;
            this.send({ type: "velocity", vx: velocityInt(vx), vy: velocityInt(vy), vz: velocityInt(vz) });
          }
        }
        if (pos) this.send(pos);
        if (move) { this.lastX = i; this.lastY = j; this.lastZ = k; }
        if (look) { this.lastYaw = yaw; this.lastPitch = pitch; }
        this.ridden = false;
      } else {
        // a rider only turns; the entry keeps its encoded position (the client moves the rider with its mount)
        if (Math.abs(yaw - this.lastYaw) >= 4 || Math.abs(pitch - this.lastPitch) >= 4) { this.send({ type: "look", yaw: byte(yaw), pitch: byte(pitch) }); this.lastYaw = yaw; this.lastPitch = pitch; }
        this.lastX = encodeAxis(this.size, e.x); this.lastY = encodeY(e.y); this.lastZ = encodeAxis(this.size, e.z);
        this.ridden = true;
      }
      // b90 mobpackets90: the head S19 (ht) is built after the S1C / S20 (my.b(), bytecode-read: my.a(List) 974 / 1188 call it, the head test starts at 1200), so it is held until the metadata below
      const head = angle(e.rotationYawHead ?? 0);
      if (Math.abs(head - this.lastHead) >= 4) { headPacket = { type: "head", head: byte(head) }; this.lastHead = head; }
      gated = true;
    }
    // sendMetadataToAllAssociatedPlayers: the bat's hanging flag (data watcher index 16) is the one watched object that moves a client entity
    if (e.type === "bat" && !!e.batHanging !== this.lastHang) { this.lastHang = !!e.batHanging; this.send({ type: "meta", batHanging: this.lastHang }); }
    // Batch 56 (executed: horseMeta cases): the horse's watcher 16 is an ordinary watched object, so a change goes out as an S1C in this entry's own update (DataWatcher.hasChanges also forced the location above)
    if (e.type === "horse") { const flags = horseFlagsOf(e); if (flags !== this.lastHorse) { this.lastHorse = flags; this.send({ type: "meta", horseFlags: flags }); } }
    // The same S1C also carries the dragon's health (the boss bar and the client's death branch read it) and the squid's air (EntityWaterMob.onEntityUpdate
    // changes it every tick out of the water, so the watched object is dirty and the entry sends its location every tick: observe)
    if ((e.type === "ender_dragon" && e.health !== this.lastHealth) || (e.type === "squid" && (e.air ?? 300) !== this.lastAir)) {
      const meta = { type: "meta" };
      if (e.type === "ender_dragon") meta.health = this.lastHealth = e.health; else meta.air = this.lastAir = e.air ?? 300;
      this.send(meta);
    }
    // Batch 61: the other watched objects a copy draws from (air, potion colour, invisible, enderman scream, wither invul and health): one S1C for what changed
    if (this.lastMeta) { const d = copyMetaDiff(this.lastMeta, e); if (d) this.send({ type: "meta", ...d }); }
    // b90 mobpackets90: inside the gated branch, S20 of the dirty attributes (the mob entry's hook), then the head S19, then the S12 below
    if (gated) { this.sendAttributes(); if (headPacket) this.send(headPacket); }
    // Entity.velocityChanged (knockback): the motion goes out at once, to everyone tracking
    if (e.velocityChanged) { this.send({ type: "velocity", vx: velocityInt(e.vx ?? 0), vy: velocityInt(e.vy ?? 0), vz: velocityInt(e.vz ?? 0) }); e.velocityChanged = false; }
    this.ticks++;
  }
  // The data watcher values the S0F spawn packet carries for the mobs whose client copy reads one (S0F's metadata list, applied after the constructor)
  watched() {
    const e = this.e;
    this.lastMeta = copyMetaOf(e) ?? {}; // batch 61: the S0F list also holds air, potion colour, scream and wither values
    const meta = { ...this.lastMeta };
    if (e.type === "ender_dragon") return { health: this.lastHealth = e.health };
    if (e.type === "squid") return { air: this.lastAir = e.air ?? 300 };
    if (e.type === "horse") return { ...meta, horseFlags: this.lastHorse = horseFlagsOf(e) }; // the S0F's watcher list holds index 16 as it was at the spawn
    return meta;
  }
  updatePlayerList() { this.tryStart(); }
  // EntityTrackerEntry.tryStartWachingThis: the square test on lastScaledPosition / 32 with integer division
  tryStart() {
    const p = this.view.player, e = this.e;
    if (!p) return;
    if (this.inRange(p)) {
      if (!this.tracked && this.view.watches(floor(e.x / 16), floor(e.z / 16))) {
        this.tracked = true;
        this.startPackets();
      }
    } else if (this.tracked) {
      this.tracked = false;
      this.emit({ type: "destroy" });
    }
  }
  inRange(p) { const dx = p.x - idiv(this.lastX, 32), dz = p.z - idiv(this.lastZ, 32); return dx >= -this.range && dx <= this.range && dz >= -this.range && dz <= this.range; }
  // b106 console106: the packets startPackets would send a player that starts watching now, collected (not queued, not stamped, no destination) and the entry's last-sent fields put back, so
  // /netstat can count the spawns a respawned player's new EntityPlayerMP gets (EntityTracker.addEntityToTracker -> my.b(mw) for every tracked entity, bytecode-read) without sending them twice.
  dryStart() {
    const keep = DRY_FIELDS.map((k) => this[k]), out = this.dry = [];
    try { this.startPackets(); } finally { this.dry = null; DRY_FIELDS.forEach((k, n) => { this[k] = keep[n]; }); }
    return out;
  }
  // The packets a player that starts watching the entity gets: the spawn, the bat's S1C, the rider's and the leash's S1B (EntityTrackerEntry.tryStartWachingThis; batch 61 split it out so
  // a server entry shared by several watchers, multiplayer/server-mob-entries.js, can send it to the one that joins).
  startPackets() {
    const e = this.e;
    {
      {
        this.lastVX = e.vx ?? 0; this.lastVY = e.vy ?? 0; this.lastVZ = e.vz ?? 0;
        if (this.object) {
          // EntityTrackerEntry.func_151260_c: S0E / S11 at floor(pos * 32) (not the size class rounding), the motion in S0E only when its data
          // is above 0, and a following S12 for every entry that sends velocity (a non-S0F spawn is followed by sendVelocityUpdates' packet).
          const vx = velocityInt(this.lastVX), vy = velocityInt(this.lastVY), vz = velocityInt(this.lastVZ), carried = this.object.data > 0;
          this.emit({ type: "spawn", ...this.object, id: e.id, x: e.tile ? e.tile[0] * 32 : floor(e.x * 32), y: e.tile ? e.tile[1] * 32 : floor(e.y * 32), z: e.tile ? e.tile[2] * 32 : floor(e.z * 32), yaw: angle(e.rotationYaw ?? 0), pitch: angle(e.rotationPitch ?? 0), vx: carried ? vx : 0, vy: carried ? vy : 0, vz: carried ? vz : 0 });
          if (this.velocity) this.emit({ type: "velocity", vx, vy, vz });
        } else { this.lastHead = angle(e.rotationYawHead ?? 0); this.emit({ type: "spawn", x: encodeAxis(this.size, e.x), y: encodeY(e.y), z: encodeAxis(this.size, e.z), yaw: byte(spawnAngle(e.rotationYaw ?? 0)), pitch: byte(spawnAngle(e.rotationPitch ?? 0)), head: byte(spawnAngle(e.rotationYawHead ?? 0)), vx: velocityInt(this.lastVX), vy: velocityInt(this.lastVY), vz: velocityInt(this.lastVZ), ...this.watched() }); } // the spawn packet's builder (my.c) takes the head angle it carries as the last one sent
        if (e.type === "bat") { this.lastHang = !!e.batHanging; this.emit({ type: "meta", batHanging: this.lastHang }); } // the spawn's S1C
        // after the spawn: S1B(0) for a rider and S1B(1) for a leashed mob (the periodic one in sendLocation still goes out at the entry's first tick)
        if (e.ridingEntity) this.emit({ type: "attach", mode: 0, entity: e, vehicle: e.ridingEntity });
        const held = holderOf(e.leash);
        if (held) { this.lastLeash = leashKey(e); this.emit({ type: "attach", mode: 1, entity: e, holder: held }); }
      }
    }
  }
  // EntityTrackerEntry.removePlayerFromTracker, when the entity leaves the world
  remove() { if (this.tracked) { this.tracked = false; this.emit({ type: "destroy" }); } }
}

// The client's entity (NetHandlerPlayClient S0F/S14/S18/S12/S13/S1B handlers, EntityLivingBase.onLivingUpdate). It is also the `e` that
// moveEntityWithHeading moves (x y z vx vy vz onGround ...), and carries the previous tick's position for RenderManager's partial tick.
// `ctx` (the MobTracker) resolves what an attach packet names: ctx.clientOf(liveMob) and ctx.holderOf(descriptor).
export class ClientEntity {
  constructor(type = "") {
    this.type = type; this.present = false;
    this.x = this.y = this.z = 0; this.px = this.py = this.pz = 0; this.tx = this.ty = this.tz = 0;
    this.vx = this.vy = this.vz = 0; this.onGround = false; this.fallDistance = 0; this.increments = 0; this.sx = this.sy = this.sz = 0; this.pendingDestroy = 0;
    this.rotationYaw = this.prevRotationYaw = this.rotationPitch = this.prevRotationPitch = this.tyaw = this.tpitch = 0;
    this.rotationYawHead = this.prevRotationYawHead = this.renderYawOffset = this.prevRenderYawOffset = 0;
    this.bodyTicks = 0; this.bodyHeadYaw = 0; // EntityBodyHelper's counters
    this.batHanging = false; // EntityBat's data watcher flag, from S1C
    this.height = 0; this.width = 0.6; this.deathTime = 0; this.deathDone = false; // the client class's own size, kept by the tracker; EntityLivingBase.deathTime (death-fx.js)
    // Entity.rand of the client copy (unseeded in Java; the replay seeds it): the squid's rotation speed re-roll reads it
    this.rand = type === "squid" || type === "ender_dragon" || type === "ender_crystal" ? ClientEntity.makeRandom() : null;
    this.crystalFire = null; // optional client block layer hook for the crystal copy (EntityEnderCrystal.onUpdate sets fire on the client world too)
    this.crystals = null; // the client dragon's world: () => the present crystal copies in the order getEntitiesWithinAABB walks them (MobTracker.clientTick)
    this.innerRotation = 0; this.age = 0; // EntityEnderCrystal.innerRotation (rand.nextInt(100000), then +1 a tick) and the beam's ticks
    this.squid = null; // EntitySquid's client fields (squidPitch ... tentacleAngle), set at spawn
    this.dragon = null; // EntityDragon's client fields: ringBuffer, ringBufferIndex, prevAnimTime, animTime, deathTicks, the box and the seven parts
    // The data watcher values the client holds for the mobs that read one: the dragon's health (index 6, from the spawn packet and S1C; null = the
    // live health stands in) and the squid's air (index 1, from the same packets, then the client's own EntityWaterMob.onEntityUpdate).
    this.health = null; this.air = 300;
    this.horseFlags = 0; // EntityHorse's data watcher 16 as the client holds it (S0F list, S1C): the copy's animation and its steering read this, not the live horse
    this.fx = []; // what the client copy does that the live entity cannot: { sound | particle, ... }, taken by MobTracker.takeFx
    this.fire = 0; // Entity.fire of the copy: a client arrow's setFire(5) sets it, the copy's next onEntityUpdate zeroes it (World.isRemote)
    this.leash = null; // EntityLiving.leashedToEntity: { player: true }, a ClientEntity, or { knot: true, x, y, z }
  }
  static makeRandom() { return new JavaRandom(BigInt(Math.floor(Math.random() * 2 ** 48))); }
  apply(p, ctx = null) {
    if (p.type === "spawn") {
      if (this.type === "squid") this.squid = squidState(this.rand); // the constructor rolls rotationVelocity from Entity.rand
      if (this.type === "ender_crystal") this.innerRotation = this.rand.nextInt(100000); // EntityEnderCrystal's constructor: its own Entity.rand
      if (this.type === "ender_dragon") {
        // EntityDragon's constructor on the client: setHealth(max) (200), the seven parts, then the spawn packet's data watcher list sets the health
        this.dragon = { ring: new Float64Array(64 * 3), ri: -1, prevAnim: 0, anim: 0, deathTicks: 0, ryv: 0, talk: 0, bb: null, healer: null, age: 0,
          parts: PART_SIZES.map(([w, h]) => ({ width: w, height: h, box: partBox(0, 0, 0, w, h) })) };
        this.health = 200;
      }
      if (p.health !== undefined) this.health = p.health;
      if (p.air !== undefined) this.air = p.air;
      if (p.horseFlags !== undefined) this.horseFlags = p.horseFlags;
      applyCopyMeta(this, p);
      if (p.air !== undefined) this.air = p.air;
      this.present = true; this.sx = p.x; this.sy = p.y; this.sz = p.z;
      this.x = this.tx = this.px = p.x / 32; this.y = this.ty = this.py = p.y / 32; this.z = this.tz = this.pz = p.z / 32; this.increments = 0;
      this.onGround = false;
      if (this.dragon) setDragonPosition(this, this.x, this.y, this.z); // setLocationAndAngles -> setPosition: the dragon's 16 x 8 box
      // setLocationAndAngles (a new client entity has no previous angle), then the head from the packet; renderYawOffset starts at 0
      this.rotationYaw = this.prevRotationYaw = this.tyaw = unangle(p.yaw ?? 0);
      this.rotationPitch = this.prevRotationPitch = this.tpitch = unangle(p.pitch ?? 0);
      this.rotationYawHead = this.prevRotationYawHead = unangle(p.head ?? 0);
      this.renderYawOffset = this.prevRenderYawOffset = 0; this.bodyTicks = 0; this.bodyHeadYaw = 0;
      const f = Math.fround; // (float) packet / 8000.0F
      this.vx = f(f(p.vx ?? 0) / 8000); this.vy = f(f(p.vy ?? 0) / 8000); this.vz = f(f(p.vz ?? 0) / 8000);
    } else if (!this.present) return;
    else if (p.type === "move" || p.type === "moveLook" || p.type === "look") {
      // S14: serverPos moves by the delta; a look-only packet also re-aims at serverPos / 32; without a look the current angles are kept
      this.sx += p.dx ?? 0; this.sy += p.dy ?? 0; this.sz += p.dz ?? 0;
      this.tx = this.sx / 32; this.ty = this.sy / 32; this.tz = this.sz / 32; this.increments = CLIENT_INTERPOLATION;
      if (p.type !== "move") { this.tyaw = unangle(p.yaw); this.tpitch = unangle(p.pitch); } else { this.tyaw = this.rotationYaw; this.tpitch = this.rotationPitch; }
    } else if (p.type === "teleport") {
      this.sx = p.x; this.sy = p.y; this.sz = p.z;
      this.tx = this.sx / 32; this.ty = this.sy / 32 + 0.015625; this.tz = this.sz / 32; this.increments = CLIENT_INTERPOLATION;
      this.tyaw = unangle(p.yaw); this.tpitch = unangle(p.pitch);
    } else if (p.type === "head") this.rotationYawHead = unangle(p.head);
    else if (p.type === "meta") { // S1C: the watched objects that changed
      if (p.batHanging !== undefined) this.batHanging = !!p.batHanging;
      if (p.health !== undefined) this.health = p.health;
      if (p.air !== undefined) this.air = p.air;
      if (p.horseFlags !== undefined) this.horseFlags = p.horseFlags;
      applyCopyMeta(this, p);
    }
    else if (p.type === "velocity") { this.vx = p.vx / 8000; this.vy = p.vy / 8000; this.vz = p.vz / 8000; }
    else if (p.type === "attach") {
      // NetHandlerPlayClient.handleEntityAttach (bytecode-read): the vehicle or holder is looked up now, and a missing one clears the link
      if (p.mode === 0) mountEntity(this, p.vehicle ? ctx?.clientOf(p.vehicle) ?? null : null, (c) => c.height);
      else this.leash = (p.holder && ctx?.holderOf(p.holder)) || null;
    } else if (p.type === "destroy") this.present = false;
  }
  // Entity.onUpdate (previous position and angles), then EntityLivingBase.onLivingUpdate. `move(client)` is moveEntityWithHeading(0, 0) on the
  // client's world (null for mobs whose client class moves by its own code, which are interpolated only); `turn(client)` is the body turn
  // that EntityLivingBase.onUpdate runs after it; `pre(client)` is Entity.onEntityUpdate's water and lava check, before the motion.
  step(move = null, turn = null, pre = null, living = null) {
    if (!this.present) return;
    this.px = this.x; this.py = this.y; this.pz = this.z;
    this.prevRotationYaw = this.rotationYaw; this.prevRotationPitch = this.rotationPitch;
    this.prevRenderYawOffset = this.renderYawOffset; this.prevRotationYawHead = this.rotationYawHead;
    if (this.type === "ender_dragon" && this.dragon) { this.dragonUpdate(); turn?.(this); return; }
    if (this.type === "ender_crystal") { this.innerRotation++; this.age++; this.crystalFire?.(this); } // EntityEnderCrystal.onUpdate (++innerRotation) after the world's ++ticksExisted; wz.h also sets fire on the client world: `crystalFire` is the optional client block layer hook (ender-crystal-mobs.js clientCrystalFire), unset until a layer is wired
    if (move && pre) pre(this);
    this.gone = this.deathDone; // copy-talk.js: a removed copy runs no onLivingUpdate draws
    copyDeathUpdate(this); // onEntityUpdate's onDeathUpdate (sv.aF), before onLivingUpdate's interpolation
    if (move) living?.(this); // batch 61: then the potion swirl and the living roll (entities.js clientLiving)
    if (this.increments > 0) {
      const n = this.increments, f = Math.fround;
      this.x += (this.tx - this.x) / n;
      this.y += (this.ty - this.y) / n;
      this.z += (this.tz - this.z) / n;
      // setRotation: yaw + wrapAngleTo180(target - yaw) / n and pitch + (target - pitch) / n as floats, then % 360
      this.rotationYaw = f(f(this.rotationYaw + wrap180(this.tyaw - this.rotationYaw) / n) % 360);
      this.rotationPitch = f(f(this.rotationPitch + (this.tpitch - this.rotationPitch) / n) % 360);
      this.increments--;
    } else if (move) { this.vx *= 0.98; this.vy *= 0.98; this.vz *= 0.98; } // !isClientWorld(): the remote entity's drag
    if (!move) return;
    if (Math.abs(this.vx) < 0.005) this.vx = 0;
    if (Math.abs(this.vy) < 0.005) this.vy = 0;
    if (Math.abs(this.vz) < 0.005) this.vz = 0;
    move(this);
    if (this.type === "chicken" && !this.onGround && this.vy < 0) this.vy *= 0.6; // EntityChicken.onLivingUpdate's slow fall runs on both sides
    turn?.(this);
  }
  // The client copy's onUpdate for the dragon (xa, executed: tools/probes/TrackerMountsProbe.java flyDragon and dragonDeath). Order: EntityLivingBase.
  // onEntityUpdate's onDeathUpdate (health <= 0), EntityLiving.onEntityUpdate's living sound roll (alive), then EntityDragon.onLivingUpdate's client
  // branch: the wing flap sound, prevAnimTime, the death puff (health <= 0: three draws, then it returns), the crystal search roll, the wing clock, the
  // ring buffer of the previous 64 yaw / y samples (written before the move), the interpolation toward the packet's position and angles with the dragon's
  // own arithmetic (the yaw and pitch steps are doubles cast to float, no % 360 on the way, setPosition for the box), the body yaw, and the seven
  // parts (sizes, then placement; the wing sweep, the head attack and the block breaking are the server's). There is no moveEntity at all.
  // The health is the client's data watcher value (spawn packet and S1C). The crystal search is the client copy's own (crystalUpdate, executed b49dc);
  // the living sound is silent (RenderGlobal.playSound is empty in 1.7.10) but its roll and pitch draws are made.
  dragonUpdate() {
    const d = this.dragon, fr = Math.fround, rand = this.rand;
    d.age++; // World.updateEntityWithOptionalForce: ++ticksExisted before onUpdate
    if (this.health <= 0) this.dragonDeathUpdate();
    else {
      const time = d.talk; d.talk = time + 1;
      if (rand.nextInt(1000) < time) { // playLivingSound: getSoundPitch is (rand - rand) * 0.2 + 1 (not a child)
        d.talk = -80;
        this.fx.push({ sound: "mob.enderdragon.growl", volume: 5, pitch: fr(fr(fr(rand.nextFloat() - rand.nextFloat()) * 0.2) + 1), silent: true, x: this.x, y: this.y, z: this.z });
      }
    }
    const flap = wingFlapPitch(d.prevAnim, d.anim, rand);
    if (flap !== null) this.fx.push({ sound: "mob.enderdragon.wings", volume: 5, pitch: flap, x: this.x, y: this.y, z: this.z });
    d.prevAnim = d.anim;
    if (this.health <= 0) {
      const a = fr(fr(rand.nextFloat() - 0.5) * 8), b = fr(fr(rand.nextFloat() - 0.5) * 4), c = fr(fr(rand.nextFloat() - 0.5) * 8);
      this.fx.push({ particle: "largeexplode", x: this.x + a, y: this.y + 2 + b, z: this.z + c });
      return;
    }
    this.crystalUpdate();
    const g = fr(fr(0.2) / fr(fr(fr(Math.sqrt(this.vx * this.vx + this.vz * this.vz)) * 10) + 1));
    d.anim = fr(d.anim + fr(g * fr(Math.pow(2, this.vy))));
    this.rotationYaw = wrapFloat(this.rotationYaw);
    if (d.ri < 0) for (let i = 0; i < 64; i++) { d.ring[i * 3] = this.rotationYaw; d.ring[i * 3 + 1] = this.y; }
    if (++d.ri === 64) d.ri = 0;
    d.ring[d.ri * 3] = this.rotationYaw; d.ring[d.ri * 3 + 1] = this.y; d.ring[d.ri * 3 + 2] = 0;
    if (this.increments > 0) {
      const n = this.increments;
      const x = this.x + (this.tx - this.x) / n, y = this.y + (this.ty - this.y) / n, z = this.z + (this.tz - this.z) / n;
      const yaw = fr(this.rotationYaw + wrapDouble(this.tyaw - this.rotationYaw) / n), pitch = fr(this.rotationPitch + (this.tpitch - this.rotationPitch) / n);
      this.increments--;
      setDragonPosition(this, x, y, z);
      this.rotationYaw = fr(yaw % 360); this.rotationPitch = fr(pitch % 360); // setRotation
    }
    this.renderYawOffset = this.rotationYaw;
    updateParts(this, null);
  }
  // EntityDragon.updateDragonEnderCrystal (xa.bP, executed b49dc: it runs on both sides, only the dead crystal's head attack is under !isRemote). A target whose copy is gone
  // (the destroy packet made it dead) is dropped; a live one heals the client's own health by 1 on every 10th ticksExisted (setHealth, the data watcher). Then the roll
  // `rand.nextInt(10) == 0` picks the nearest crystal copy whose 2 x 2 box meets the dragon's box grown by 32 on every side (strictly nearer wins, so the first of a tie in
  // getEntitiesWithinAABB's chunk order stays).
  crystalUpdate() {
    const d = this.dragon;
    if (d.healer) {
      if (!d.healer.present) d.healer = null;
      else if (d.age % 10 === 0 && this.health < DRAGON_MAX_HEALTH) this.health = Math.max(0, Math.min(DRAGON_MAX_HEALTH, this.health + 1));
    }
    if (this.rand.nextInt(10) !== 0) return;
    const b = d.bb, r = DRAGON_CRYSTAL_RANGE;
    let best = null, bestD = Number.MAX_VALUE;
    for (const c of this.crystals?.() ?? []) {
      if (!(c.x + 1 > b[0] - r && c.x - 1 < b[3] + r && c.y + 1 > b[1] - r && c.y - 1 < b[4] + r && c.z + 1 > b[2] - r && c.z - 1 < b[5] + r)) continue;
      const dx = this.x - c.x, dy = this.y - c.y, dz = this.z - c.z, dist = dx * dx + dy * dy + dz * dz;
      if (dist < bestD) { bestD = dist; best = c; }
    }
    d.healer = best;
  }
  // EntityDragon.onDeathUpdate (xa.aF) on the client: the counter, the hugeexplosion puff at 180..200 (three draws), moveEntity(0, 0.1, 0) with no
  // clip, and the spin of 20 degrees a tick (renderYawOffset follows). The xp orbs, the end sound and setDead are the server's (!isRemote).
  dragonDeathUpdate() {
    const d = this.dragon, fr = Math.fround, rand = this.rand;
    d.deathTicks++;
    if (d.deathTicks >= 180 && d.deathTicks <= 200) {
      const a = fr(fr(rand.nextFloat() - 0.5) * 8), b = fr(fr(rand.nextFloat() - 0.5) * 4), c = fr(fr(rand.nextFloat() - 0.5) * 8);
      this.fx.push({ particle: "hugeexplosion", x: this.x + a, y: this.y + 2 + b, z: this.z + c });
    }
    moveNoClip(this, 0, 0.10000000149011612, 0);
    this.rotationYaw = fr(this.rotationYaw + 20);
    this.renderYawOffset = this.rotationYaw;
  }
  // EntityWaterMob.onEntityUpdate on the client squid (wu.C, bytecode-read; executed in flySquid / swimSquid): the air read before the base update drops
  // by one out of the water and is set to 0 at -20 (the drowning attackEntityFrom returns false on a client world); in the water, or dead, it is 300.
  // The S1C the server sends every tick out of the water sets it again before this runs.
  clientAir(wet) {
    if (!this.dead && !wet) { this.air--; if (this.air === -20) this.air = 0; } else this.air = 300;
  }
  // No longer used for riders (batch 54: ridden horse and pig copies are both packet-driven, horse-copy.js); kept as the old live-follow stand-in.
  followLive(e) {
    this.x = e.x; this.y = e.y; this.z = e.z; this.vx = e.vx ?? 0; this.vy = e.vy ?? 0; this.vz = e.vz ?? 0; this.onGround = !!e.onGround;
    this.tx = this.x; this.ty = this.y; this.tz = this.z; this.increments = 0;
    this.rotationYaw = this.tyaw = e.rotationYaw ?? this.rotationYaw; this.rotationPitch = this.tpitch = e.rotationPitch ?? this.rotationPitch;
    this.renderYawOffset = e.renderYawOffset ?? this.renderYawOffset; this.rotationYawHead = e.rotationYawHead ?? this.rotationYawHead;
  }
  // Entity.updateRidden (sa.ab) for the rider, called after its mount's update: the mount's own death frees it, the motion is zeroed, the
  // rider updates, then the mount's updateRiderPosition seats it. The executed record shows no turn of the rider with its mount's yaw (the
  // server-side copy in mob-riding.js endRidden does turn), so there is none here.
  stepRider(move, turn, pre) {
    const mount = this.ridingEntity;
    if (!mount?.present) { if (mount) mount.riddenBy = null; this.ridingEntity = null; return; }
    this.vx = this.vy = this.vz = 0;
    this.step(move, turn, pre);
    if (this.ridingEntity !== mount) return;
    const seat = seatPosition(mount, this, mount.height);
    this.x = seat.x; this.y = seat.y; this.z = seat.z;
    if (seat.renderYaw !== undefined) this.renderYawOffset = seat.renderYaw; // EntityChicken.updateRiderPosition
    // EntitySkeleton.updateRidden (yl.ab, executed): after the seat, a skeleton on an EntityCreature takes its renderYawOffset
    if ((this.type === "skeleton" || this.type === "wither_skeleton") && !NOT_CREATURES.has(mount.type)) this.renderYawOffset = mount.renderYawOffset;
  }
}

// PlayerManager's watched chunk square for the player: centred on the chunk of the managed position ((int) x >> 4), which moves
// when the player is 8 blocks from it and in another chunk (updateMountedMovingPlayer, mq.d).
export class PlayerWatch {
  constructor(radius = 10) { this.radius = radius; this.managed = null; this.cx = 0; this.cz = 0; }
  update(p) {
    if (!this.managed) { this.managed = { x: p.x, z: p.z }; this.cx = Math.trunc(p.x) >> 4; this.cz = Math.trunc(p.z) >> 4; return; }
    const dx = this.managed.x - p.x, dz = this.managed.z - p.z;
    if (dx * dx + dz * dz < 64) return;
    const i = Math.trunc(p.x) >> 4, j = Math.trunc(p.z) >> 4;
    if (i - (Math.trunc(this.managed.x) >> 4) === 0 && j - (Math.trunc(this.managed.z) >> 4) === 0) return;
    this.managed = { x: p.x, z: p.z }; this.cx = i; this.cz = j;
  }
  watches(cx, cz) { return Math.abs(cx - this.cx) <= this.radius && Math.abs(cz - this.cz) <= this.radius && (!this.gate || this.gate(cx, cz)); } // b72 mpstream72: `gate` = the chunk was sent to the player (dedicated server)
}

// The tracker of an EntityWorld: one entry and one client entity per mob. update() is EntityTracker.updateTrackedEntities followed by
// the client tick (packets in order, then the interpolation step); a mob's client position before the tick's packets are applied is
// what its status sounds use (clientPosition).
// b61: the tick count a trip of `ticks` is run as (same phase, see idleCatchUp)
export const reduceIdleTicks = (ticks) => (ticks > 482400 ? 1200 + ((ticks - 1200) % 481200) : ticks);
export class MobTracker {
  // `order`: the HashSet of tracked entries. Natively one EntityTracker holds every entity (mobs and objects alike) in one HashSet, so the mob tracker and the object tracker of
  // a world can be given the same JavaHashSetOrder (`shareOrder`); each walks only its own entries, in the relative order of the one set.
  constructor(viewChunks = 10, order = new JavaHashSetOrder()) {
    this.watch = new PlayerWatch(viewChunks); this.limit = TRACKER_LIMIT; // b69 serverprops: the dedicated server sets trackerLimit(view-distance) (the watch radius alone does not change it, see the chunkGate probe)
    this.view = { player: null, watches: (cx, cz) => this.watch.watches(cx, cz), log: null };
    this.ctx = { clientOf: (live) => this.clientIfTracked(live), holderOf: (d) => this.holderClient(d) };
    this.entries = new Map();
    this.crystalFire = null; // (copy) => void, EntityWorld.crystalFire forwarder
    this.pendingJoin = true; // the first update is the player's join (`joinPlayer`)
    this.order = order; // EntityTracker.trackedEntities: a HashSet whose iteration order is the walk order (java-hashset-order.js)
    // Batch 50: the client world's entity list (World.loadedEntityList of the client): a copy joins it when its spawn packet is applied and leaves with its destroy
    // packet, so the client steps its entities in spawn-packet arrival order, not in the order the entries were created. `dying`: entries whose entity left the world
    // while their destroy packet still waits in the player's queue (EntityPlayerMP.destroyedItemsNetCache): the client copy lives until it is flushed.
    this.clientList = new Set(); this.dying = [];
    this.surrogateId = 0;
    this.born = []; // b64 (tracker-transient.js): entities spawned since the last tracker pass, to find the ones that died before it
    this.player = { initialised: false, x: 0, y: 0, z: 0 };
    this.tick = 0;
  }
  // a player the tracker has not seen tick yet (a client sound drained before the first update)
  attach(player) { if (!this.view.player) { this.view.player = player; this.watch.update(player); } }
  set viewChunks(n) { this.watch.radius = n; }
  // What an S1B(1) holder descriptor is on the client: the player, a tracked mob's client entity, or a knot's block (null when unknown)
  holderClient(d) {
    if (d.kind === "player") return { player: true };
    if (d.kind === "knot") return { knot: true, x: d.x, y: d.y, z: d.z };
    for (const [e, en] of this.entries) if (e.uuid === d.uuid) return en.client.present ? en.client : null;
    return null;
  }
  // EntityTrackerEntry.hashCode(): the entity id. The port's mobs name theirs "mob-<n>" (a counter in spawn order), the object tracker's entries carry numeric ids; a stand-in
  // without either takes the next number of its own counter (spawn order again).
  hashId(en) {
    const id = en.entry.e.id;
    if (Number.isInteger(id)) return id;
    const m = /(\d+)$/.exec(typeof id === "string" ? id : "");
    return m ? Number(m[1]) | 0 : ++this.surrogateId;
  }
  // The entries in the order updateTrackedEntities walks them: HashSet bucket order of their ids
  walk() {
    const o = this.order, mode = fast86.mode;
    if (mode === "off" || o.keys !== JavaHashSetOrder.prototype.keys) return this.walkReference();
    // b86 mpperf86: one pass over the table (no keys() array, no filter array, no iterators)
    const tb = o.table, only = o.shared || this.playerKey, entries = this.entries, out = [];
    for (let j = 0; j < tb.length; j++) { const bin = tb[j]; for (let k = 0; k < bin.length; k++) { const key = bin[k].key; if (!only || entries.has(key)) out.push(key); } }
    if (mode === "verify") { const r = this.walkReference(); if (r.length !== out.length || r.some((e, k) => e !== out[k])) fail86("walk"); }
    return out;
  }
  walkReference() { const keys = this.order.keys(); return this.order.shared || this.playerKey ? keys.filter((e) => this.entries.has(e)) : keys; }
  // Batch 53: the player's own EntityTrackerEntry is one of the keys of the set (executed: tracker-joint-reference.json, its id takes a slot and so counts toward the table's
  // resize). It enters the set at the player's join (the first update: the entities loaded with the world are in the set before it, and are sent to it in the set's order; the entities
  // spawned later are sent at their spawn) and at a respawn (a new EntityPlayerMP with a new id, appended at the end of the list). `id` is the player's entity id.
  joinPlayer(id) {
    if (this.playerKey) this.order.remove(this.playerKey);
    this.playerId = id;
    this.chunkGate?.restart(); // b94 spcopy94: a new EntityPlayerMP: PlayerManager queues its columns again
    if (!this.pendingJoin) { this.addPlayerKey(); this.resendPending = true; } // a later join: the entry goes in at once, and the new client is sent every entry at the next update
  }
  // Batch 54 (bytecode-read): a respawn is a new EntityPlayerMP in a client world that has no entities (Minecraft.setDimensionAndSpawnPlayer clears it). EntityTracker.addEntityToTracker for the
  // new player walks trackedEntities in HashSet order and every entry in range sends it its spawn (tryStartWachingThis), the entries having lost the old player at removePlayerFromTrackers.
  // The client copies are the port's own objects (renderers key on them), so they are reset in place and spawn again; `others` are the trackers whose entries share this set.
  resendWorld(others = []) {
    this.resendPending = false;
    const ts = [this, ...others];
    for (const t of ts) t.dropClients();
    for (const e of this.order.keys()) {
      const t = ts.find((x) => x.entries.has(e));
      if (!t) continue;
      const en = t.entries.get(e);
      en.entry.updatePlayerList(); t.flush(en);
    }
  }
  // Batch 55 (bytecode-read call, executed set behaviour: cases dimension, dimensionLast): a dimension change takes the player out of this world. ServerConfigurationManager.transferPlayerToDimension ->
  // World.removePlayerEntityDangerously -> EntityTracker.untrackEntity(player): every entry forgets the player (removePlayerFromTracker) and the player's own entry leaves the set; the client's
  // world is replaced, so every copy goes. The player keeps its entity id; the new world's tracker (a new MobTracker, EntityTracker.addEntityToTracker for the player in `jointUpdate`) sends
  // its own entries in its own set order at its first update. `others`: the trackers that share this set.
  leaveWorld(others = []) {
    for (const t of [this, ...others]) t.dropClients();
    if (this.playerKey) this.order.remove(this.playerKey);
    this.playerKey = null; this.pendingJoin = true; this.resendPending = false;
    this.chunkGate?.restart(); // b94 spcopy94: the player left this world; its columns here are queued again at the next arrival
  }
  // b94 spcopy94: the single-player sent-column gate (sp-chunk-gate.js). Opt-in: without it every column of the square counts as sent. `others` as in jointUpdate share it.
  setChunkGate(gate) {
    this.chunkGate = gate; this.watch.gate = gate ? (cx, cz) => gate.sees(cx, cz) : undefined;
    this.freshHook = gate ? () => gate.takeFresh('mobs') : null;
  }
  shareChunkGate(o) {
    const g = this.chunkGate ?? null;
    if ((o.chunkGate ?? null) === g && (o.sharedGate === g)) return;
    o.sharedGate = g; o.watch.gate = g ? (cx, cz) => g.sees(cx, cz) : undefined; o.freshHook = g ? () => g.takeFresh('objects') : null;
  }
  // The client world is new: no copies, nothing queued, no attachments; the entries forget the old player (removePlayerFromTracker without a packet)
  dropClients() {
    for (const en of this.queued()) { en.entry.tracked = false; en.entry.packets = []; en.client.present = false; en.client.ridingEntity = null; en.client.riddenBy = null; if ("leash" in en.client) en.client.leash = null; }
    this.clientList.clear(); this.dying = [];
  }
  addPlayerKey() { this.playerKey ??= { player: true }; this.order.add(this.playerKey, this.playerId); }
  forget(e) { this.order.remove(e); }
  // Puts this tracker's entries into the HashSet of another tracker (the object tracker joins the mob tracker's), moving the entries it has already.
  shareOrder(other) {
    if (!other || this.order === other.order) return this;
    const mine = this.walk();
    for (const e of mine) this.order.remove(e);
    this.order = other.order; this.order.shared = other.order.shared = true;
    for (const e of mine) this.order.add(e, this.hashId(this.entries.get(e)));
    return this;
  }
  entryOf(e, size, height, hold = false) {
    let en = this.entries.get(e);
    if (!en) {
      en = this.create(e, size);
      en.live = e;
      if (height !== undefined) en.client.height = height;
      if (typeof size === "number") en.client.width = size;
      this.entries.set(e, en);
      this.order.add(e, this.hashId(en));
      if (this.view.player && !hold) { en.entry.updatePlayerList(); this.flush(en); } // EntityTracker.addEntityToTracker -> updatePlayerList at once (`hold`: the player is not in the world yet)
    }
    return en;
  }
  // A crystal copy gets the client block layer hook (`crystalFire`, set by EntityWorld from main.js) as it spawns
  newClient(type) { const c = new ClientEntity(type); if (type === "ender_crystal" && this.crystalFire) c.crystalFire = this.crystalFire; return c; }
  // The entry and the client entity of a new tracked entity (object-tracker.js overrides this for items, orbs and projectiles)
  create(e, size) {
    // EntityTracker.trackEntity: an ender crystal is tracked at 256 (clamped), every Integer.MAX_VALUE ticks, with no velocity (bytecode-read, mn.a(sa))
    const crystal = e.type === "ender_crystal";
    return { entry: new TrackerEntry(e, { range: trackingRange(e.type), limit: this.limit, size: sizeClass(size), velocity: e.type !== "bat" && e.type !== "wither" && !crystal, ...(crystal ? { frequency: 2147483647 } : {}) }, this.view), client: this.newClient(e.type), health: e.health, air: e.air ?? 300, hang: !!e.batHanging, horse: e.type === "horse" ? horseFlagsOf(e) : 0, wasGround: !!e.onGround };
  }
  // What sendLocation is told about the entity this tick (isAirBorne, the data watcher), and the bookkeeping after it
  observe(e, en) { return { airBorne: this.airBorneOf(e, en), changed: this.changedOf(e, en) }; }
  airBorneOf(e, en) { return e.airBorne === true || (en.wasGround && !e.onGround && (e.vy ?? e.motionY ?? 0) > 0); }
  changedOf(e, en) { return e.health !== en.health || (e.type === "bat" && !!e.batHanging !== en.hang) || (e.type === "squid" && (e.air ?? 300) !== en.air) || (e.type === "horse" && horseFlagsOf(e) !== en.horse) || copyMetaDirty(en.entry.lastMeta, e); }
  settle(e, en) { en.health = e.health; en.air = e.air ?? 300; en.hang = !!e.batHanging; if (e.type === "horse") en.horse = horseFlagsOf(e); en.wasGround = !!e.onGround; if (e.airBorne) e.airBorne = false; }
  // Batch 52: `beforePlayer(entity)` (EntityWorld) says an entity that left the world sits before the player in loadedEntityList: World.updateEntities removes it at its own place,
  // so the player's update that follows in the same pass flushes the destroy at once. The default is the player-first order: one tick later.
  // The client takes the queue in order; a destroy (EntityPlayerMP.func_152339_d) is flushed by the player's next update, one tick later (bytecode-read, batch 50:
  // MinecraftServer.v runs WorldServer.tick, then updateEntities, then EntityTracker.updateTrackedEntities; an untrack or a range loss queues the S13 in
  // destroyedItemsNetCache, and the player's onUpdate (mw.h) sends it at the start of its next update).
  flush(en) { this.applyQueue([en]); }
  // Applies the queued packets of `list` in the order they were sent (across entries), stopping an entry's queue at a destroy that is not due yet. A spawn puts the copy
  // at the end of the client list and a destroy takes it out.
  applyQueue(list) { this.applyParts([[this, list]]); }
  // `parts`: [[tracker, entries]...]. The queued packets of all of them are applied in the order they were sent, across the entries and the trackers (one EntityTracker, one
  // connection); each copy joins its own tracker's client list, stamped with its place in the one client world's list (`joinSeq`).
  applyParts(parts) {
    const queue = [];
    let n = 0;
    for (const [t, list] of parts) for (const en of list) for (const p of en.entry.packets) { queue.push([packetSeq(p), t, en, p]); n++; }
    if (parts.length > 1 || parts[0][1].length > 1) queue.sort((a, b) => a[0] - b[0]);
    const blocked = new Set(), done = new Set();
    for (const [, t, en, p] of queue) {
      if (!blocked.has(en) && p.type === "destroy") { p.after ??= t.tick + (t.dying.includes(en) && t.beforePlayer?.(en.live) ? 0 : 1); if (p.after > t.tick) blocked.add(en); }
      if (blocked.has(en)) continue;
      done.add(p);
      en.client.apply(p, t.ctx);
      if (en.client.present) { if (!t.clientList.has(en)) en.joinSeq = ++joinCounter; t.clientList.add(en); } else t.clientList.delete(en);
    }
    if (done.size) for (const [, list] of parts) for (const en of list) en.entry.packets = en.entry.packets.filter((p) => !done.has(p));
  }
  // Every entry with something queued: the live ones and those whose entity left the world
  queued() { return this.dying.length ? [...this.entries.values(), ...this.dying] : [...this.entries.values()]; }
  // A removed entity's entry waits for its destroy packet; one that has nothing left to wait for lets its copy go
  pruneDying() {
    this.dying = this.dying.filter((en) => {
      if (en.client.present && en.entry.packets.length) return true;
      en.client.present = false; this.clientList.delete(en);
      return false;
    });
  }
  // mobs: the live list; size(e) -> [width, height]; player { x, y, z }
  update(mobs, player, size, physics = null, joint = null) {
    if (joint) return this.jointUpdate(mobs, player, size, physics, joint);
    this.serverTick(mobs, player, size);
    this.clientTick(physics);
  }
  // Batch 51: EntityTracker.updateTrackedEntities is one loop over trackedEntities, mobs and objects alike, so their packets are queued in the one HashSet order and the client
  // applies them as one stream. `joint`: { tracker: the ObjectTracker, lists, world } (lists: kind -> live entities, as ObjectTracker.update takes them). The object tracker
  // joins this one's HashSet (`shareOrder`); both trackers take their removals and new entries first, then each entry sends its location at its place in the one order, then
  // the second loop (a flagged player), then the client applies every queued packet in sending order and steps both kinds of copy in the one client list's order.
  jointUpdate(mobs, player, size, physics, joint) {
    const o = joint.tracker;
    o.shareOrder(this); o.beforePlayer = this.beforePlayer; this.shareChunkGate(o);
    o.ctx.world = joint.world; o.ctx.player = player;
    const all = o.allOf(o.withExtra(joint.lists)), none = () => [0];
    this.beginTick(mobs, player, size, false);
    o.beginTick(all, player, none, false);
    if (this.resendPending) this.resendWorld([o]); // a respawn: the new client gets every entry again, in HashSet order, before this tick's new entities
    // The player's own update (EntityPlayerMP.onUpdate, the S13 flush) runs inside the world's entity loop, before the entities that spawn at its end are tracked: the destroys that are due
    // reach the client before this tick's spawn packets (executed order: tracker-joint-reference.json, a destroy and a spawn in one tick).
    // Batch 55 (executed: cases earlySpawn, earlySpawnLast): a spawn made inside the loop by an entity BEFORE the player's slot (`spawnEarly(entity)`, EntityWorld.joined) sends its packets at
    // the spawn (World.spawnEntityInWorld -> addEntityToTracker -> updatePlayerList), so it precedes the flush; the entities that spawn at or after the player's slot follow it.
    // the new entities enter in the order they were created, which is the order of their entity ids (EntityTracker.addEntityToTracker at spawn); an object that has no id yet takes
    // the next one at its first sight, after every id that exists
    const idOf = (t, e) => { const id = t === this ? e.id : e.entityId ?? e.id; const n = typeof id === "string" ? Number((/(\d+)$/.exec(id) ?? [])[1]) : id; return Number.isInteger(n) ? n : Infinity; };
    const fresh = [...mobs.filter((e) => !this.entries.has(e)).map((e) => [this, e]), ...all.filter((e) => !o.entries.has(e)).map((e) => [o, e])].sort((a, b) => { const x = idOf(...a), y = idOf(...b); return x < y ? -1 : x > y ? 1 : 0; });
    // Batch 53: at the player's join the entities the world already held (before the player in loadedEntityList) are in the set first, then the player's entry goes in and sends the lot
    // in the set's order (EntityTracker.addEntityToTracker for an EntityPlayerMP walks trackedEntities); the entities after the player enter one by one with their spawn packets.
    const joining = this.pendingJoin && this.playerId !== undefined && !!this.beforePlayer;
    if (!joining && this.spawnEarly) for (const [t, e] of fresh) if (this.spawnEarly(e)) { const [width, height] = (t === this ? size : none)(e); t.entryOf(e, width, height); }
    if (this.dying.length || o.dying.length) this.applyParts([[this, this.dying], [o, o.dying]]);
    const early = joining ? fresh.filter(([, e]) => this.beforePlayer(e)) : [], held = new Set(early.map(([, e]) => e));
    if (joining) for (const t of [this, o]) for (const e of t.entries.keys()) held.add(e); // entries kept since before the join (`idleUpdate`): the join sends them all in set order
    for (const [t, e] of early) { const [width, height] = (t === this ? size : none)(e); t.entryOf(e, width, height, true); }
    if (this.pendingJoin && this.playerId !== undefined) { this.pendingJoin = false; this.addPlayerKey(); }
    if (held.size) for (const e of this.order.keys()) if (held.has(e)) { const t = this.entries.has(e) ? this : o, en = t.entries.get(e); en.entry.updatePlayerList(); t.flush(en); }
    // b64 (tracker-transient.js): an entity spawned and dead inside one tick was added to the native HashSet at its spawn and removed at its death; the table may have doubled between
    const rest = fresh.filter(([, e]) => !held.has(e)), gone = transientIds(this.born.splice(0), [this, o], [mobs, all]);
    if (gone.length) { for (const id of gone) rest.push([null, { id }]); rest.sort((a, b) => { const x = idOf(a[0] ?? o, a[1]), y = idOf(b[0] ?? o, b[1]); return x < y ? -1 : x > y ? 1 : 0; }); }
    for (const [t, e] of rest) { if (!t) { this.order.add(e, e.id); this.order.remove(e); continue; } const [width, height] = (t === this ? size : none)(e); t.entryOf(e, width, height); }
    const keys = this.order.keys(), owner = (e) => this.entries.has(e) ? this : o.entries.has(e) ? o : null;
    for (const e of keys) owner(e)?.stepEntry(e);
    this.flagPlayer(player); o.flagPlayer(player);
    if (this.lastFlagged || o.lastFlagged) for (const e of this.order.keys()) { const t = owner(e); if (t?.lastFlagged) t.entries.get(e).entry.tryStart(); }
    this.endTick(); o.endTick();
    for (const en of o.queued()) en.client.world = o.ctx.world;
    this.applyParts([[this, this.queued()], [o, o.queued()]]);
    const mobStep = this.clientStepper(physics), objStep = o.clientStepper();
    const copies = [...this.clientList].map((en) => [en, mobStep]).concat([...o.clientList].map((en) => [en, objStep]));
    copies.sort((a, b) => (a[0].joinSeq ?? 0) - (b[0].joinSeq ?? 0));
    for (const [en, step] of copies) step(en);
    this.pruneDying(); o.pruneDying();
  }
  // Batch 58 (executed: tracker-joint-reference.json dimAge cases, tag b58tp): a world nobody is in still ticks its EntityTracker (MinecraftServer.updateTimeLightAndEntities runs every WorldServer),
  // so an entry's counters, last sent position and motion advance from its making. `idleUpdate` is that tick with no player: the entries are made and walked in set order, nothing is sent and no
  // client copy exists. When the player later joins (`jointUpdate`), every entry already in the set is sent to it in the set's order, at the phase it has reached. `joint` as in jointUpdate.
  idleUpdate(mobs, size, joint = null, ghosts = null, transient = null) {
    const o = joint?.tracker, none = () => [0];
    this.born.length = 0; // the away run's spawns are the trace's business (ghosts)
    if (o) { o.shareOrder(this); o.beforePlayer = this.beforePlayer; o.ctx.world = joint.world; }
    for (const t of o ? [this, o] : [this]) t.tick++;
    const lists = [[this, mobs, size]];
    if (o) lists.push([o, o.allOf(o.withExtra(joint.lists)), none]);
    for (const [t, list, sz] of lists) {
      t.sizeOf = sz;
      const alive = new Set(list);
      for (const e of [...t.entries.keys()]) if (!alive.has(e)) { t.entries.delete(e); t.forget(e); } // nobody is watching: no destroy to flush
    }
    // b62: entries of entities that died during the trip: only their place in the HashSet matters (they are removed the tick after their last one); see AwayTrace.finish
    const gk = (this.ghostKeys ??= new Map()), gone = ghosts ?? [];
    for (const [id, k] of [...gk]) if (!gone.includes(id)) { this.order.remove(k); gk.delete(id); }
    const ghostT = { idOf: (g) => g.id };
    const fresh = lists.flatMap(([t, list, sz]) => list.filter((e) => !t.entries.has(e)).map((e) => [t, e, sz]));
    for (const id of gone) if (!gk.has(id)) { const g = { ghost: true, id }; gk.set(id, g); fresh.push([ghostT, g, null]); }
    for (const id of transient ?? []) fresh.push([ghostT, { ghost: true, id, once: true }, null]); // b65 (tracker-transient.js): added and removed inside this tick, among the tick's new entries
    fresh.sort((a, b) => { const x = a[0].idOf(a[1]), y = b[0].idOf(b[1]); return x < y ? -1 : x > y ? 1 : 0; });
    for (const [t, e, sz] of fresh) { if (t === ghostT) { this.order.add(e, e.id); if (e.once) this.order.remove(e); continue; } const [width, height] = sz(e); t.entryOf(e, width, height, true); }
    for (const e of this.order.keys()) { const t = this.entries.has(e) ? this : o?.entries.has(e) ? o : null; t?.stepEntry(e); }
    for (const t of o ? [this, o] : [this]) for (const en of t.entries.values()) { en.entry.packets.length = 0; }
  }
  // Batch 59: `ticks` idle ticks in a row for entities that were loaded the whole time (the Overworld's spawn area while the player was in the Nether or End, dimension-live.js `awayIdle`).
  // Entities freeze after 1200 ticks (mt.h); the tracker periods are 3, 4, 5, 10, 20 and the forced teleport every 401st update (a counter that resets after passing 400), with the tracker's own tick counter (mod 1200) all dividing 481200, so a trip past 6.7 hours runs 1200 + (ticks - 1200) % 481200 ticks, the same phase.
  idleCatchUp(mobs, size, ticks, joint = null, per = null) { // batch 60: `joint` as in idleUpdate: the object entries run the same ticks (away-track.js)
    const n = reduceIdleTicks(ticks);
    for (let i = 0; i < n; i++) { const t = per?.(i); if (t) this.idleUpdate(t.mobs, size, t.joint ?? joint, t.ghosts, t.transient); else this.idleUpdate(mobs, size, joint); } // b61: `per(i)` -> { mobs, joint } puts the entities in the state they had on tick i (away-trace.js)
  }
  dropGhosts() { for (const k of this.ghostKeys?.values() ?? []) this.order.remove(k); this.ghostKeys?.clear(); } // b62: the trace's last tick is over
  idOf(e) { const id = e.id; const n = typeof id === "string" ? Number((/(\d+)$/.exec(id) ?? [])[1]) : id; return Number.isInteger(n) ? n : Infinity; }
  serverTick(mobs, player, size) {
    this.beginTick(mobs, player, size);
    if (this.pendingJoin && this.playerId !== undefined) { this.pendingJoin = false; this.addPlayerKey(); }
    const order = this.walk();
    for (const e of order) this.stepEntry(e);
    this.flagPlayer(player);
    if (this.lastFlagged) { // the second loop of updateTrackedEntities, in set order (b86 mpperf86: the first loop's list; stepEntry adds or removes no entry)
      const list = fast86.mode === "off" ? this.walk() : order;
      if (fast86.mode === "verify") { const r = this.walk(); if (r.length !== list.length || r.some((e, k) => e !== list[k])) fail86("second walk"); }
      for (const e of list) this.entries.get(e).entry.tryStart();
    }
    this.endTick();
  }
  // The part of updateTrackedEntities before the walk: the removals and the entries of new entities. Batch 51 split serverTick into beginTick, stepEntry (one entry of the
  // walk), flagPlayer and endTick so that `jointUpdate` can walk the mob and the object entries as the one loop of the native EntityTracker.
  beginTick(mobs, player, size, add = true) {
    this.tick++;
    this.view.player = player;
    this.watch.update(player);
    if (this.chunkGate) this.chunkGate.step(player.x, player.z, this.watch.radius); // b94 spcopy94: the columns sent this tick (five per tick), before the entries are tried
    this.sizeOf = size;
    const alive = new Set(mobs);
    // removeEntityFromAllTrackingPlayers: the destroy is queued now and the client copy lives until it is flushed, one tick later (it stays a crystal for the dragon's search)
    for (const [e, en] of this.entries) if (!alive.has(e)) { en.entry.remove(); this.entries.delete(e); this.forget(e); this.dying.push(en); }
    if (add && this.resendPending) this.resendWorld(); // a respawn (serverTick path): the new client gets every entry again, in HashSet order
    // Batch 54: at the player's join the mobs the world already held are sent to it in the HashSet's order, as in `jointUpdate` (the later spawns enter one by one, in creation order)
    if (add && this.pendingJoin && this.playerId !== undefined && this.beforePlayer) {
      const early = mobs.filter((e) => !this.entries.has(e) && this.beforePlayer(e));
      for (const e of early) { const [width, height] = size(e); this.entryOf(e, width, height, true); }
      this.pendingJoin = false; this.addPlayerKey();
      const held = new Set(early);
      if (held.size) for (const e of this.order.keys()) if (held.has(e)) { const en = this.entries.get(e); en.entry.updatePlayerList(); this.flush(en); }
    }
    // 1. every entry sends its location
    // a mob the tracker has not seen enters it first (EntityTracker.addEntityToTracker at spawn: updatePlayerList at once), all of them before
    // any entry sends its location, so a rider's attach can reach the client before its mount exists (riderFirst)
    if (add) for (const e of mobs) { const [width, height] = size(e); this.entryOf(e, width, height); }
    if (add) for (const id of transientIds(this.born.splice(0), [this], [mobs])) { const k = { id }; this.order.add(k, id); this.order.remove(k); } // b64 (tracker-transient.js)
  }
  // Batch 49: native EntityTracker.updateTrackedEntities walks a HashSet<EntityTrackerEntry> (hashCode = entity id, bytecode-read; executed order in
  // tracker-order-reference.json), so the entries send their location in bucket order of their ids, not in the live list's order (tracker-order-b49.test.js).
  stepEntry(e) {
    const en = this.entries.get(e), sz = this.sizeOf, mode = fast85.mode;
    if (mode === "off" || this.observe !== MobTracker.prototype.observe) { // (object-tracker.js overrides observe: it keeps the record)
      [en.client.width, en.client.height] = sz(e);
      const { airBorne, changed } = this.observe(e, en);
      en.entry.sendLocation(airBorne, changed);
    } else { // b85 mpperf85: no size array, no observe() record
      if (sz.into) { sz.into(e, SIZE_SCRATCH); en.client.width = SIZE_SCRATCH[0]; en.client.height = SIZE_SCRATCH[1]; } else [en.client.width, en.client.height] = sz(e);
      if (mode === "verify") {
        const r = sz(e); if (!Object.is(r[0], en.client.width) || !Object.is(r[1], en.client.height)) fail85("stepEntry size");
        const o = this.observe(e, en), a = this.airBorneOf(e, en), c = this.changedOf(e, en);
        if (o.airBorne !== a || o.changed !== c) fail85("stepEntry observe");
      }
      en.entry.sendLocation(this.airBorneOf(e, en), this.changedOf(e, en));
    }
    this.settle(e, en);
  }
  // 2. the player's own entry (range 512, every 2 ticks) flags itself when it moved more than 4 blocks (3. a flagged player re-evaluates every entry, in the second loop)
  flagPlayer(player) {
    const p = this.player;
    let flagged = false;
    const dx = player.x - p.x, dy = (player.y ?? 0) - p.y, dz = player.z - p.z;
    if (!p.initialised || dx * dx + dy * dy + dz * dz > 16) { p.x = player.x; p.y = player.y ?? 0; p.z = player.z; p.initialised = true; flagged = true; }
    if (this.freshHook?.()) flagged = true; // b94 spcopy94: columns were sent this tick: the entries in them are tried (func_85172_a)
    this.lastFlagged = flagged;
  }
  endTick() {}
  // the client tick: packets in order, then the interpolation step
  // `physics(client, mob)` moves a client entity like moveEntityWithHeading(0, 0) on the client's world (entities.js supplies it)
  // `physics` may carry `.turn(client, mob)` (the body turn) and `.pre(client, mob)` (the water check) next to the move itself.
  // World.updateEntities on the client: every entity in list order except a rider whose mount carries it, which is updated right after
  // its mount (a rider whose mount is gone or no longer carries it is let go and updates on its own).
  clientTick(physics = null) {
    this.applyQueue(this.queued());
    const step = this.clientStepper(physics);
    // the client world's loadedEntityList: spawn-packet order
    for (const en of [...this.clientList]) step(en);
    this.pruneDying();
  }
  // The step of one client copy (`en`), built once per client tick: `physics` as in clientTick. A copy that is no longer present leaves the list.
  clientStepper(physics = null) {
    // the crystal copies a client dragon searches: World.getEntitiesWithinAABB walks the chunks x, then z, then the y slice
    let crystals = null;
    const crystalCopies = () => crystals ??= [...this.clientList].filter((en) => en.live.type === "ender_crystal" && en.client.present).map((en) => en.client)
      .sort((a, b) => (floor(a.x / 16) - floor(b.x / 16)) || (floor(a.z / 16) - floor(b.z / 16)) || (floor(a.y / 16) - floor(b.y / 16)));
    const hooks = (e) => e.type === "ender_crystal" ? [null, null, null, null] : physics && !CLIENT_PHYSICS_OFF.has(e.type)
      ? [(c) => physics(c, e), physics.turn && ((c) => physics.turn(c, e)), physics.pre && ((c) => physics.pre(c, e)), physics.living && ((c) => physics.living(c, e))]
      : [null, physics?.turn && ((c) => physics.turn(c, e)), null, null];
    return (en) => {
      const e = en.live, c = en.client;
      if (!c.present) { this.clientList.delete(en); return; }
      const mount = c.ridingEntity;
      if (mount) {
        if (mount.present && mount.riddenBy === c) return;
        if (mount.riddenBy === c) mount.riddenBy = null;
        c.ridingEntity = null;
      }
      c.dead = e.health <= 0;
      if (c.dragon) c.crystals = crystalCopies;
      c.steered = e.type === "horse" && !!e.rider && (c.horseFlags & 4) !== 0; // copySteered with the saddle bit the client holds // the saddled horse the player rides: moveClient turns it to the rider's look instead of moving it
      c.fire = 0; // Entity.onEntityUpdate: `if (worldObj.isRemote) fire = 0`
      c.step(...hooks(e));
      // Batch 54: a ridden horse's copy is packet-driven too (wi.e(FF)'s rider branch only turns it to the rider's look, horse-copy.js); main.js seats the player on the copy (seatOnCartCopy)
      const rider = c.riddenBy;
      if (rider?.present) {
        if (rider.ridingEntity !== c) c.riddenBy = null;
        else { const rl = this.liveOf(rider); rider.dead = rl.health <= 0; rider.stepRider(...hooks(rl)); }
      }
    };
  }
  // What the client copies did this tick that needs the world's effects: [{ entity (live), sound | particle, ... }], oldest first
  takeFx() {
    const out = [];
    for (const en of this.queued()) if (en.client.fx.length) { for (const x of en.client.fx) out.push({ entity: en.live, ...x }); en.client.fx.length = 0; }
    return out;
  }
  liveOf(client) { for (const en of this.queued()) if (en.client === client) return en.live; return null; }
  // the client entity of a mob that is already tracked, without creating an entry (rendering)
  // (an entity that already left the world still has its copy until the destroy packet is flushed, one tick later: `dying`)
  clientIfTracked(e) { const en = this.entries.get(e) ?? (this.dying.length ? this.dying.find((d) => d.live === e) : undefined); return en?.client.present ? en.client : null; }
  // the client's entity for a mob, if the player has one
  clientOf(e, size) { const en = this.entryOf(e, size); return en.client.present ? en.client : null; }
  tracking(e, size) { return this.entryOf(e, size).entry.tracked; }
}
