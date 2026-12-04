// b107 mpobjects107: (1) a respawned mob with a reused id is a new entry appended at the end, (2) a mob the loop skips sends no S04 that tick, (3) a rider on a boat or cart takes the mount's place.
import test from "node:test";
import assert from "node:assert/strict";
import { World } from "./world.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { IDLE_INPUT } from "./multiplayer/protocol.js";
import { SharedMobTracker } from "./multiplayer/server-mob-entries.js";

const key = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
function fixture() {
  const world = new World("b107-objs");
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
  return { s, p, a, b, c, input, mk };
}

test("a mob removed and a new one added with the same id in one tick: the new entry is appended after every other", () => {
  const f = fixture(), t = f.s.mobs.tracker, mobs = f.s.mobs.mobs;
  const oldSeq = t.entries.get(f.b).seq, last = t.entries.get(f.c).seq;
  mobs.entities.splice(mobs.entities.indexOf(f.b), 1);
  const again = mobs.create("zombie", 14.5, 10, 64.5); again.id = f.b.id; mobs.entities.push(again);
  f.s.tick();
  assert.equal(t.entries.has(f.b), false);
  assert.ok(t.entries.get(again).seq > last && t.entries.get(again).seq !== oldSeq);
});

test("a mob outside the ticking window sends no S04 that tick; its change goes out at its next update", () => {
  const f = fixture(), m = f.s.mobs.mobs;
  f.p.mobPackets = null;
  f.b.equipment = [{ id: 276, count: 1, damage: 0 }, null, null, null, null];
  const was = m.isActive; m.isActive = (e) => e !== f.b && was.call(m, e);
  f.s.tick();
  assert.equal((f.p.mobPackets ?? []).some((x) => x.type === "equipment"), false);
  m.isActive = was; f.p.mobPackets = null; f.input();
  f.s.tick();
  assert.equal((f.p.mobPackets ?? []).filter((x) => x.type === "equipment").length, 1);
});

test("slotOf: a rider on a mount outside the tracker takes the mount's place in the world list", () => {
  const t = new SharedMobTracker();
  const places = new Map(), boat = { id: "boat" };
  t.placeOf = (x) => places.get(x);
  const m1 = { id: "mob-1" }, m2 = { id: "mob-2" }, rider = { id: "mob-3", ridingEntity: boat }, loose = { id: "mob-4", ridingEntity: { id: "cart" } };
  const mk = (e, seq, place) => { places.set(e, place); t.entries.set(e, { seq, entry: { e } }); };
  mk(m1, 3, 10); mk(rider, 1, 30); mk(m2, 7, 50); mk(loose, 2, 20);
  places.set(boat, 40); // listed between m1/rider and m2
  assert.ok(t.slotOf(t.entries.get(rider)) > 3 && t.slotOf(t.entries.get(rider)) < 7, "between m1 and m2");
  assert.equal(t.slotOf(t.entries.get(loose)), 2, "a mount with no place leaves its own");
});
