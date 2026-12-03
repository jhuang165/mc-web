// b106 mpobjects106: (1) the S13 of a hanging entity is flushed in the tick it is removed when it stands before the player in loadedEntityList, a tick later otherwise.
import test from "node:test";
import assert from "node:assert/strict";
import { World } from "./world.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { FRAME_ITEM } from "./hanging.js";

const key = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
function world() {
  const w = new World("b106-hang");
  for (let x = 40; x <= 90; x++) for (let z = 40; z <= 90; z++) for (let y = 9; y <= 30; y++) w.put(x, y, z, y === 9 ? 3 : 0, 0, false);
  for (let x = 60; x <= 66; x++) for (let y = 10; y <= 14; y++) w.put(x, y, 60, 1, 0, false);
  w.spawn = () => ({ x: 64.5, y: 10, z: 64.5 });
  return w;
}
function join(sim, id, name, n) {
  const p = sim.addPlayer(id, name, key(n)); p.position.copy({ x: 64.5, y: 10, z: 64.5 }); p.previous.copy(p.position);
  return p;
}
const sendAll = (sim, ps) => { for (const p of ps) p.vehPackets = null; sim.vehicles.tick(); return ps.map((p) => p.vehPackets); };

test("hanging S13: a frame placed before a player joined flushes in the removal tick for him, a tick later for the one it was placed after", () => {
  const sim = new DedicatedSimulation({}, { world: world(), mobs: true, gameMode: "creative" });
  sim.mobs.mobs.entities.length = 0;
  const a = join(sim, "a", "Alex", 1);
  a.survival.inventory.main.fill(null); a.survival.add(FRAME_ITEM, 1);
  assert.ok(sim.vehicles.hanging.useHeld(a, { block: [61, 11, 60], adjacent: [61, 11, 61] }));
  const b = join(sim, "b", "Bob", 2); // appended after the frame
  const e = sim.vehicles.hanging.h.entities[0], k = "h" + e.id;
  sim.chunkViews.tick(); sim.chunkViews.tick();
  assert.equal(sendAll(sim, [a, b]).every((m) => m?.hset?.length === 1), true);
  sim.vehicles.hanging.h.attack(e, { player: true, creative: true });
  const [ma, mb] = sendAll(sim, [a, b]);
  assert.equal(ma?.hdel, undefined, "Alex is listed before the frame: flushed by his next update");
  assert.deepEqual(mb.hdel, [k], "Bob is listed after the frame: flushed at his slot in the removal tick");
  const [na, nb] = sendAll(sim, [a, b]);
  assert.deepEqual(na.hdel, [k]);
  assert.equal(nb?.hdel, undefined);
});

test("hanging S13: a frame the world held before any player (stamped at the join) is flushed in the removal tick", () => {
  const w = world(), sim = new DedicatedSimulation({}, { world: w, mobs: true, gameMode: "creative" });
  sim.mobs.mobs.entities.length = 0;
  assert.ok(sim.vehicles.hanging.h.use("frame", w, 61, 11, 60, 3).used);
  const a = join(sim, "a", "Alex", 1);
  const e = sim.vehicles.hanging.h.entities[0], k = "h" + e.id;
  sim.chunkViews.tick(); sim.chunkViews.tick();
  assert.equal(sendAll(sim, [a])[0]?.hset?.length, 1);
  sim.vehicles.hanging.h.attack(e, { player: true, creative: true });
  assert.deepEqual(sendAll(sim, [a])[0].hdel, [k]);
});

// (2) a mob's S04 with no status of its own stands at that mob's place among the other mobs' loop statuses.
import { IDLE_INPUT } from "./multiplayer/protocol.js";
function mobFixture() {
  const world = new World("b106-s04");
  for (let x = 0; x <= 200; x++) for (let z = 40; z <= 90; z++) for (let y = 9; y <= 24; y++) world.put(x, y, z, y === 9 ? 1 : 0, 0, false);
  world.spawn = () => ({ x: 10.5, y: 10, z: 64.5 });
  const s = new DedicatedSimulation({}, { world, gameMode: "creative", mobs: true });
  s.mobs.spawning = false; s.mobs.mobs.entities.length = 0;
  const p = s.addPlayer("a", "ax", key(1)); p.position.copy({ x: 10.5, y: 10, z: 64.5 }); p.previous.copy(p.position);
  const input = () => s.input("a", { type: "input", controls: { ...IDLE_INPUT }, yaw: 0, pitch: 0, current: 0, hotbar: Array(9).fill(null) });
  input();
  const mk = (z) => { const m = s.mobs.mobs.create("zombie", 14.5, 10, z); s.mobs.mobs.entities.push(m); return m; };
  const [a, b, c] = [mk(60.5), mk(64.5), mk(68.5)];
  for (let i = 0; i < 4; i++) { s.tick(); input(); }
  return { s, p, a, b, c };
}
const kinds = (p, ids) => (p.mobPackets ?? []).map((x) => x.type + (x.status !== undefined ? ":" + x.status : "") + ":" + ids.indexOf(x.i));

test("S04 of a mob without a status falls between the loop statuses of the mobs before and after it", () => {
  const f = mobFixture(), m = f.s.mobs.mobs, ids = [f.a, f.b, f.c].map((e) => Number(String(e.id).replace(/^mob-/, "")));
  assert.ok(f.s.mobs.tracker.entries.get(f.b).entry.set.size, "tracking");
  f.p.mobPackets = null;
  f.b.equipment = [{ id: 276, count: 1, damage: 0 }, null, null, null, null];
  const orig = m.beforeMob;
  m.beforeMob = (e) => { orig(e); if (e === f.a) m.mobStatus(f.a, 18); if (e === f.c) m.mobStatus(f.c, 18); };
  f.s.tick();
  const k = kinds(f.p, ids).filter((x) => /^(mobStatus|equipment)/.test(x));
  assert.deepEqual(k, ["mobStatus:18:0", "equipment:1", "mobStatus:18:2"], k.join());
});

test("a status a mob receives earlier in the loop (before its own update) precedes its S04", () => {
  const f = mobFixture(), m = f.s.mobs.mobs, ids = [f.a, f.b, f.c].map((e) => Number(String(e.id).replace(/^mob-/, "")));
  f.p.mobPackets = null;
  f.b.equipment = [{ id: 276, count: 1, damage: 0 }, null, null, null, null];
  const orig = m.beforeMob;
  m.beforeMob = (e) => { orig(e); if (e === f.a) m.mobStatus(f.b, 18); }; // A's update makes a status on B, which has not updated yet
  f.s.tick();
  const k = kinds(f.p, ids).filter((x) => /^(mobStatus|equipment)/.test(x));
  assert.deepEqual(k, ["mobStatus:18:1", "equipment:1"], k.join());
});

// (3) the `looked` watcher's entity order: a rider updates in its mount's turn (ahb.h skips it in the list walk), so its place is its mount's.
import { SharedMobTracker } from "./multiplayer/server-mob-entries.js";
import { ServerMobs } from "./multiplayer/server-mobs.js";
test("slotOf: a rider takes its mount's place; a mount outside the tracker leaves its own", () => {
  const t = new SharedMobTracker();
  const mount = { id: "mob-1" }, rider = { id: "mob-2", ridingEntity: mount }, other = { id: "mob-3", ridingEntity: { id: "boat" } };
  const mk = (e, seq) => ({ seq, entry: { e } });
  t.entries.set(mount, mk(mount, 9)); t.entries.set(rider, mk(rider, 2)); t.entries.set(other, mk(other, 4));
  assert.equal(t.slotOf(t.entries.get(rider)), 9);
  assert.equal(t.slotOf(t.entries.get(mount)), 9);
  assert.equal(t.slotOf(t.entries.get(other)), 4);
});

test("a looked watcher keeps the loop status of a rider listed before it whose mount updates after it", () => {
  const w = { seq: 5, looked: 9 };
  const t = new SharedMobTracker(); t.tick = 9;
  const mount = { id: "mob-1" }, rider = { id: "mob-2", ridingEntity: mount }, plain = { id: "mob-3" };
  const mk = (e, seq) => ({ seq, entry: { e, set: new Set([w]) } });
  t.entries.set(mount, mk(mount, 8)); t.entries.set(rider, mk(rider, 2)); t.entries.set(plain, mk(plain, 3));
  const self = { loopFrom: 0, tracker: t, statuses: [{ e: rider, status: 4, seq: 1, pre: new Set() }, { e: plain, status: 4, seq: 2, pre: new Set() }] };
  const out = [];
  ServerMobs.prototype.putStatuses.call(self, { watcher: w, player: {} }, out, 0);
  assert.deepEqual(out.map((r) => r.i), [2], "only the rider's status: its mount updates after the watcher");
});
