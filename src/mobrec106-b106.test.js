// Batch 106 mobrec106: a ghast fireball's direct hit on a dedicated-server player. Reference: mobrec105's executed record b97mr-ghast105-direct-10532 (public/research/
// enderman-wolf-b105mr-snowgolem-reference.json, row 35): 6 damage, EntityPlayerMP motion (-0.2129, 0.2752, -0.0485) after the knock and the same tick's step.
// Bytecode-read: EntityTrackerEntry.updatePlayerList ends with the S12 of the entity's own motion at the tracker pass (my.a(List), my.b(ft) also reaches the player himself).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { World } from "./world.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { ackPosLook } from "./multiplayer/server-pos-look.js";
import { velocityPacket } from "./multiplayer/server-velocity.js";

const ref = JSON.parse(readFileSync(new URL("../public/research/enderman-wolf-b105mr-snowgolem-reference.json", import.meta.url), "utf8"));
const rec = ref.records.find((r) => r.name === "b97mr-ghast105-direct-10532");

function hit() {
  const world = new World("b106-ghast");
  for (let x = 40; x <= 100; x++) for (let z = 40; z <= 100; z++) for (let y = 0; y <= 40; y++) world.put(x, y, z, 0, 0, false);
  world.put(64, 11, 64, 1, 0, false); // the probe's pillar
  world.spawn = () => ({ x: 64.5, y: 12, z: 64.5 });
  const sim = new DedicatedSimulation({}, { world, mobs: true, gameMode: "survival" });
  const m = sim.mobs.mobs; m.entities.length = 0;
  const p = sim.addPlayer("p0", "Victim", "00000000-0000-0000-0000-000000000001");
  p.position.copy({ x: 64.5, y: 12, z: 64.5 }); p.previous.copy(p.position);
  for (let i = 0; i < 5; i++) { ackPosLook(p); sim.tick(); }
  p.s08 = null; p.survival.protection = 0; p.survival.health = 20;
  const ghast = m.create("ghast", 76.22377920887651, 16.49795185205522, 67.17032501070804); m.entities.push(ghast);
  // the record's ball one tick before the hit (row 34 element 10): position and motion
  const b = m.fireballs.launch({ large: true, owner: ghast, x: 65.93032526361507, y: 14.208180965856316, z: 64.32883927712032, exact: [1, 0, 0] });
  Object.assign(b, { vx: -1.0440731247317492, vy: -0.1920590699434573, vz: -0.0678846277507408, ticks: 30 });
  ackPosLook(p); sim.tick();
  return { sim, p, ghast, b };
}

test("mobrec106 ghast: the direct hit does 6 damage and the S12 the player gets carries the knocked-back server motion, not his stale client velocity (Executed ghast105-direct-10532 tick 35)", () => {
  const { sim, p, ghast, b } = hit();
  assert.equal(b.dead, true);
  assert.equal(p.survival.health, 20 - rec.rows[35][2]);
  const dx = ghast.x - 64.5, dz = ghast.z - 64.5, len = Math.fround(Math.sqrt(dx * dx + dz * dz)), k = Math.fround(0.4);
  const want = velocityPacket({ x: -(dx / len) * k, y: Math.min(-0.0784000015258789 / 2 + k, 0.4000000059604645), z: -(dz / len) * k });
  const [row] = sim.presence(0);
  assert.deepEqual(row.vel, want);
  assert.ok(row.vel.x < -0.3 && row.vel.y > 0.36, JSON.stringify(row.vel));
});

test("mobrec106 ghast: the server copy's own step after the hit is the record's motion, y exactly (Executed row 35: 0.2751840104494096 after the 0.546 ground drag and gravity)", () => {
  const { sim, p, ghast } = hit();
  const dx = ghast.x - 64.5, dz = ghast.z - 64.5, len = Math.fround(Math.sqrt(dx * dx + dz * dz)); // the shooter at the hit (it moves in the next tick)
  ackPosLook(p); sim.tick();
  assert.equal(p.serverCopy.motion.y, rec.rows[35][5][3][1]);
  assert.ok(Math.abs(p.serverCopy.motion.x - (-(dx / len) * Math.fround(0.4) * 0.546)) < 1e-5);
  assert.ok(Math.abs(p.serverCopy.motion.z - (-(dz / len) * Math.fround(0.4) * 0.546)) < 1e-5);
});

// Item 2: the bow skeleton, executed records from the real classes (EW_SET=b97mr EW_B106=1 node tools/verify-endermanwolf.mjs ->
// public/research/enderman-wolf-b106mr-skeleton-reference.json). Each arrow's Entity.rand seed is the record's input; everything else (walk, line of sight, shot timing, heading,
// flight, hit, damage, sounds, daylight burning, fleeing, creative and dead targets) is the port's.
import { reference106 as skel, replayEndermanWolf, firstDivergence } from "./enderman-wolf-replay.js";

test("mobrec106 skeleton: fourteen executed records, each with arrows in flight", () => {
  assert.equal(skel.records.length, 14);
  for (const r of skel.records) assert.ok(r.rows.some((row) => row[14].length), r.name);
});
for (const r of skel.records) {
  test(`mobrec106: ${r.name} replays with no divergence`, () => assert.equal(JSON.stringify(firstDivergence(r, replayEndermanWolf(r))), "null"));
}
test("mobrec106 skeleton: a creative player is not shot at after the switch (Executed creative-10608)", () => {
  const r = skel.records.find((x) => /creative/.test(x.name)), shots = r.rows.map((row, t) => [t, row[5][1].length]).filter(([, n]) => n);
  assert.ok(shots.every(([t]) => t < 60 || t >= 150), JSON.stringify(shots));
});
