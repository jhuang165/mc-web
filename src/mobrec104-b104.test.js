// Batch 104 mobrec104: on the dedicated server every player counts his hurt window down at his own place in loadedEntityList (EntityPlayerMP.onUpdate, mw.h), not all at the lead's turn.
// A mob standing between two players' places sees the earlier player already counted down and the later one not yet.
import test from "node:test";
import assert from "node:assert/strict";
import { World } from "./world.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { langReady } from "./chat-component.js";

await langReady;
const key = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;

// Players join one by one; `between[i]` zombies spawn after player i joined and before player i+1 (list order: p0, zombies, p1, zombies, p2 ...).
function server(count, between = [], pre = 0) {
  const world = new World("b104-mobrec");
  for (let x = 30; x <= 100; x++) for (let z = 30; z <= 100; z++) for (let y = 9; y <= 30; y++) world.put(x, y, z, y === 9 ? 3 : 0, 0, false);
  world.spawn = () => ({ x: 64.5, y: 10, z: 64.5 });
  const sim = new DedicatedSimulation({}, { world, mobs: true, gameMode: "survival" });
  sim.mobs.mobs.entities.length = 0;
  sim.mobs.spawning = false;
  const ew = sim.mobs.mobs, ps = [], zs = [];
  for (let k = 0; k < pre; k++) { const z = Object.assign(ew.create("zombie", 90.5 + k, 10, 90.5), { growingAge: 0 }); ew.entities.push(z); zs.push(z); }
  for (let i = 0; i < count; i++) {
    const p = sim.addPlayer("p" + i, "P" + i, key(i + 1)); p.position.copy({ x: 64.5 + i * 2, y: 10, z: 64.5 }); p.previous.copy(p.position); ps.push(p);
    for (let k = 0; k < (between[i] ?? 0); k++) { const z = Object.assign(ew.create("zombie", 90.5 + k, 10, 90.5), { growingAge: 0 }); ew.entities.push(z); zs.push(z); }
    if (between[i]) ew.orderStamp(); // the zombies stand in the list before the next player joins
  }
  return { sim, ps, zs, ew };
}
const clear = (ps) => { for (const p of ps) { p.survival.protection = 0; p.survival.hurtTicks = 0; p.survival.hurtTime = 0; } };
// What each zombie of the walk sees of every player's hurtTicks when its turn starts.
function watch(ew, ps, zs) {
  const rows = [], before = ew.beforeMob;
  ew.beforeMob = (e) => { const i = zs.indexOf(e); if (i >= 0) rows[i] = ps.map((p) => p.survival.hurtTicks); return before?.(e); };
  return rows;
}

test("mobrec104: two players, a zombie between their places sees the first counted down and the second not yet", () => {
  const { sim, ps, zs, ew } = server(2, [1, 0]);
  sim.tick(); sim.tick(); clear(ps);
  for (const p of ps) p.survival.hurtTicks = 20;
  const seen = watch(ew, ps, zs);
  sim.tick();
  assert.deepEqual(seen[0], [19, 20]);
  assert.deepEqual(ps.map((p) => p.survival.hurtTicks), [19, 19]);
});

test("mobrec104: a zombie after both players sees both counted down; one before both sees neither", () => {
  let r = server(2, [0, 1]);
  r.sim.tick(); r.sim.tick(); clear(r.ps);
  for (const p of r.ps) p.survival.hurtTicks = 20;
  let seen = watch(r.ew, r.ps, r.zs);
  r.sim.tick();
  assert.deepEqual(seen[0], [19, 19]);
  r = server(2, [0, 0], 1);
  r.sim.tick(); r.sim.tick(); clear(r.ps);
  for (const p of r.ps) p.survival.hurtTicks = 20;
  seen = watch(r.ew, r.ps, r.zs);
  r.sim.tick();
  assert.deepEqual(seen[0], [20, 20]);
  assert.deepEqual(r.ps.map((p) => p.survival.hurtTicks), [19, 19]);
});

test("mobrec104: three players with zombies between each pair count down one place at a time", () => {
  const { sim, ps, zs, ew } = server(3, [1, 1, 0]);
  sim.tick(); sim.tick(); clear(ps);
  for (const p of ps) p.survival.hurtTicks = 20;
  const seen = watch(ew, ps, zs);
  sim.tick();
  assert.deepEqual(seen[0], [19, 20, 20]);
  assert.deepEqual(seen[1], [19, 19, 20]);
  assert.deepEqual(ps.map((p) => p.survival.hurtTicks), [19, 19, 19]);
});

test("mobrec104: a player's countdown runs once a tick whatever his place", () => {
  const { sim, ps } = server(3, [1, 1, 0]);
  sim.tick(); sim.tick(); clear(ps);
  for (const p of ps) { p.survival.hurtTicks = 20; p.survival.hurtTime = 20; p.survival.protection = 20; }
  sim.tick(); sim.tick(); sim.tick();
  assert.deepEqual(ps.map((p) => [p.survival.hurtTicks, p.survival.hurtTime, p.survival.protection]), [[17, 17, 17], [17, 17, 17], [17, 17, 17]]);
});
