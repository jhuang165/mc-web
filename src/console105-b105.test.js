// Batch 105 console105: a dead player's experience, S1E per removed effect, the respawner's tracker spawn counts.
import test from "node:test";
import assert from "node:assert/strict";
import { World } from "./world.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { xpMark, xpSyncRecords } from "./multiplayer/net-packet-ids.js";
import { Experience } from "./experience.js";
import { IDLE_INPUT } from "./multiplayer/protocol.js";

const key = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const ids = (r) => r.map(([i]) => i);
function joined() {
  const world = new World("console105");
  for (let x = 20; x <= 110; x++) for (let z = 58; z <= 70; z++) for (let y = 9; y <= 40; y++) world.put(x, y, z, y === 9 ? 3 : 0, 0, false);
  world.spawn = () => ({ x: 64.5, y: 10, z: 64.5 });
  const s = new DedicatedSimulation({}, { world, gameMode: "survival" }), a = s.addPlayer("a", "Alice", key(1));
  a.position.copy({ x: 64.5, y: 10, z: 64.5 });
  s.serverItems.adopt(a, { type: "input", controls: { ...IDLE_INPUT }, yaw: 0, pitch: 0, current: 0, hotbar: Array(9).fill(null) }, true);
  for (let i = 0; i < 3; i++) s.tick();
  a.survival.protection = 0;
  return { s, a };
}
const run = (s, n) => { for (let i = 0; i < n; i++) s.tick(); };
const orbSum = (s) => s.serverItems.xp.orbs.reduce((n, o) => n + o.value, 0);

test("a dead player keeps experience; no S1F at death; orbs read the level of tick 20; the respawn sends the S1F", () => {
  const { s, a } = joined(), x = {};
  a.experience.add(500); xpMark(x, { type: "welcome" }); xpSyncRecords(x, a.experience.total);
  s.damagePlayer(a, 100, undefined); run(s, 2);
  assert.ok(a.dead);
  assert.equal(a.experience.total, 500);
  assert.deepEqual(xpSyncRecords(x, a.experience.total), [], "nothing changed at death: no S1F");
  a.experience.add(500); // /xp on the dead player changes the total: S1F, and the orbs follow the new level
  assert.deepEqual(ids(xpSyncRecords(x, a.experience.total)), [31]);
  const level = a.experience.level;
  run(s, 20);
  assert.equal(orbSum(s), Math.min(level * 7, 100));
  assert.equal(a.experience.total, 1000);
  s.serverSurvival.respawn(a);
  assert.equal(a.experience.total, 0);
  xpMark(x, { type: "abilities", respawn: {} });
  assert.deepEqual(ids(xpSyncRecords(x, a.experience.total)), [31]);
});

test("keepInventory is read at the orb tick, and a keepInventory respawn keeps the experience", () => {
  const { s, a } = joined();
  a.experience.add(500);
  s.damagePlayer(a, 100, undefined); run(s, 2);
  s.gameRules.keepInventory = "true"; // turned on while dead: yz.e returns 0 at deathTime 20
  run(s, 25);
  assert.equal(s.serverItems.xp.orbs.length, 0);
  s.serverSurvival.respawn(a);
  assert.equal(a.experience.total, 500);
});

test("Experience.deathPoints does not clear", () => {
  const e = new Experience(); e.add(500);
  assert.equal(e.deathPoints(), Math.min(e.level * 7, 100));
  assert.equal(e.total, 500);
});
