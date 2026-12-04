// b108 mpobjects108: (1) hanging entities leave with a non-resident column and return as new entities.
import test from "node:test";
import assert from "node:assert/strict";
import { World } from "./world.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";

const key = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
function world() {
  const w = new World("b108-hang");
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

test("hanging: a frame in a column that is no longer resident leaves the world with an S13 and returns as a new entity", () => {
  const w = world(), sim = new DedicatedSimulation({}, { world: w, mobs: true, gameMode: "creative" });
  sim.mobs.mobs.entities.length = 0;
  let resident = true; w.tickResident = () => resident;
  const hang = sim.vehicles.hanging;
  assert.ok(hang.h.use("frame", w, 61, 11, 60, 3).used);
  const a = join(sim, "a", "Alex", 1);
  const e = hang.h.entities[0], old = "h" + e.id;
  e.ticks = 50;
  sim.chunkViews.tick(); sim.chunkViews.tick();
  assert.equal(sendAll(sim, [a])[0]?.hset?.length, 1);
  resident = false;
  const gone = sendAll(sim, [a])[0];
  assert.deepEqual(gone.hdel, [old], "the S13 goes out in the unload tick");
  assert.equal(hang.h.entities.length, 0);
  assert.equal(hang.save().length, 1, "saved with the column");
  assert.deepEqual(hang.targets(), []);
  assert.equal(sendAll(sim, [a])[0], null);
  resident = true;
  const back = sendAll(sim, [a])[0];
  const n = hang.h.entities[0];
  assert.ok(n && n !== e && n.id !== e.id, "a new entity with a new id");
  assert.ok(n.ticks <= 1 && e.ticks > 40, "tickCounter1 is not saved: the new entity counts from its first update");
  assert.equal(back?.hset?.[0]?.id, n.id);
});

// (2, 3) a rider's S04 check runs at its mount's place (ahb.g(mount) updates the rider after the mount), a boat rider included.
import { IDLE_INPUT } from "./multiplayer/protocol.js";
import { mountMobOnVehicle } from "./vehicle-riders.js";
function ridingFixture(boatFirst) {
  const world = new World("b108-rider");
  for (let x = 0; x <= 200; x++) for (let z = 40; z <= 90; z++) for (let y = 9; y <= 24; y++) world.put(x, y, z, y === 9 ? 1 : 0, 0, false);
  world.spawn = () => ({ x: 10.5, y: 10, z: 64.5 });
  const s = new DedicatedSimulation({}, { world, gameMode: "creative", mobs: true });
  s.mobs.spawning = false; s.mobs.mobs.entities.length = 0;
  const p = s.addPlayer("a", "ax", key(1)); p.position.copy({ x: 10.5, y: 10, z: 64.5 }); p.previous.copy(p.position);
  const input = () => s.input("a", { type: "input", controls: { ...IDLE_INPUT }, yaw: 0, pitch: 0, current: 0, hotbar: Array(9).fill(null) });
  input();
  const mkBoat = () => s.vehicles.boats.spawnBoat({ x: 14.5, y: 10, z: 64.5, yaw: 0 });
  let boat = boatFirst ? mkBoat() : null;
  if (boat) { s.tick(); input(); } // the boat is first seen (placed in the list) a tick before the mobs exist
  const mk = (z) => { const m = s.mobs.mobs.create("zombie", 14.5, 10, z); s.mobs.mobs.entities.push(m); return m; };
  const [a, r, c] = [mk(60.5), mk(64.5), mk(68.5)];
  boat ??= mkBoat();
  assert.ok(mountMobOnVehicle(boat, r, () => 0));
  for (let i = 0; i < 4; i++) { s.tick(); input(); }
  return { s, p, a, r, c, boat, input };
}
const rows = (p, ids) => (p.mobPackets ?? []).filter((x) => /^(mobStatus|equipment)/.test(x.type)).map((x) => x.type + (x.status !== undefined ? ":" + x.status : "") + ":" + ids.indexOf(x.i));
function ride(f, ticks) {
  const m = f.s.mobs.mobs, ids = [f.a, f.r, f.c].map((e) => Number(String(e.id).replace(/^mob-/, ""))), out = [];
  if (!f.hooked) { f.hooked = true; f.n = 0; const orig = m.beforeMob; m.beforeMob = (e, prev) => { orig(e, prev); if (e === f.a) m.mobStatus(f.a, 18); if (e === f.c) m.mobStatus(f.c, 18); }; }
  for (let i = 0; i < ticks; i++) {
    f.p.mobPackets = null;
    f.r.equipment = [{ id: f.n++ % 2 ? 276 : 267, count: 1, damage: 0 }, null, null, null, null];
    f.s.tick(); f.input();
    out.push(rows(f.p, ids).join(" "));
  }
  return out;
}
test("a boat rider's S04 follows the boat's update: after the later mobs when the boat is listed last", () => {
  const f = ridingFixture(false);
  assert.equal(f.r.ridingEntity, f.boat);
  const out = ride(f, 3);
  for (const o of out) assert.equal(o, "mobStatus:18:0 mobStatus:18:2 equipment:1", o);
  f.r.ridingEntity = null; f.boat.passenger = null; // dismount: the rider's own place again
  const [o] = ride(f, 1);
  assert.equal(o, "mobStatus:18:0 equipment:1 mobStatus:18:2", o);
});
test("a boat rider's S04 follows the boat's update: before the other mobs when the boat is listed first", () => {
  const f = ridingFixture(true);
  if (process.env.DBG) { const o = f.s.mobs.mobs.orderSeqs; console.log('seqs', o.get(f.boat), o.get(f.a), o.get(f.r), o.get(f.c)); }
  const out = ride(f, 3);
  for (const o of out) assert.equal(o, "equipment:1 mobStatus:18:0 mobStatus:18:2", o);
  f.r.ridingEntity = null; f.boat.passenger = null;
  const [o] = ride(f, 1);
  assert.equal(o, "mobStatus:18:0 equipment:1 mobStatus:18:2", o);
});
