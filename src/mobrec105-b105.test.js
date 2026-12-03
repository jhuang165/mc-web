// Batch 105 mobrec105: the snow golem (EntitySnowman wr), executed records from the real 1.7.10 classes (tools/verify-endermanwolf.mjs EW_SET=b97mr EW_B105=1 ->
// public/research/enderman-wolf-b105mr-snowgolem-reference.json).
import test from "node:test";
import assert from "node:assert/strict";
import { reference105 as ref, replayEndermanWolf, firstDivergence } from "./enderman-wolf-replay.js";

test("mobrec105 snow golem: fourteen executed records", () => assert.equal(ref.records.length, 14));
for (const r of ref.records) {
  test(`mobrec105 snow golem: ${r.name} replays with no divergence`, () => {
    assert.equal(JSON.stringify(firstDivergence(r, replayEndermanWolf(r))), "null", r.name);
  });
}

const rec = (re) => ref.records.find((r) => re.test(r.name));
const cellsOf = (r) => r.rows.flatMap((row) => row[5][2]);
const hpSteps = (r) => r.rows.map((row, t) => [t, row[0][0][3]]).filter(([t, h], i, a) => i === 0 || h !== a[i - 1][1]);

test("mobrec105 snow golem: its trail is a layer (original 78) on air at temperature under 0.8, none in plains (Executed ice-trail-10501 15 cells, plains-10502 none, ice-floor-10508 none on ice)", () => {
  assert.equal(cellsOf(rec(/ice-trail/)).length, 15);
  assert.ok(cellsOf(rec(/ice-trail/)).every((c) => c[3] === 78 && c[4] === 0));
  assert.equal(cellsOf(rec(/plains/)).length, 0);
  assert.equal(cellsOf(rec(/ice-floor/)).length, 0);
});
test("mobrec105 snow golem: a golem walks on through snow layers, which never block a path (Bytecode-read ann has no getBlocksMovement override; Executed zombie-ice-10511 tick 5)", () => {
  const r = rec(/zombie-ice-10511/), got = replayEndermanWolf(r);
  for (let t = 4; t < 12; t++) assert.deepEqual(got.states[t][0][0].slice(0, 3), r.rows[t][0][0].slice(0, 3));
});
test("mobrec105 snow golem: it avoids water (EntitySnowman.<init> setAvoidsWater(true)): a wander target in a pool gives no path (Executed water-shallow-10514 tick 27)", () => {
  const r = rec(/water-shallow/), got = replayEndermanWolf(r);
  for (let t = 26; t < 30; t++) assert.deepEqual(got.states[t][0][0].slice(0, 3), [84.5, 0, 64.5]);
  assert.equal(r.rows[27][0][0][0], 84.5);
});
test("mobrec105 snow golem: heat over 1.0 and wet damage hurt one health per ten ticks (Executed desert-10503, savanna-10504, rain-10505, water-10507)", () => {
  assert.deepEqual(hpSteps(rec(/desert/)), [[0, 3], [10, 2], [20, 1], [30, 0]]);
  assert.deepEqual(hpSteps(rec(/savanna/)), [[0, 3], [10, 2], [20, 1], [30, 0]]);
  assert.deepEqual(hpSteps(rec(/rain-10505/)), [[0, 4], [20, 3], [30, 2], [40, 1], [50, 0]]);
  assert.deepEqual(hpSteps(rec(/water-10507/)), [[0, 3], [10, 2], [20, 1], [30, 0]]);
  assert.equal(JSON.stringify(hpSteps(rec(/roofed/))), "[[0,4]]");
});
test("mobrec105 snow golem: above y 64 the height term of getFloatTemperature puts a layer down even in plains (Executed height-10509)", () => {
  const r = rec(/height/), c = cellsOf(r);
  assert.equal(c.length, 1);
  assert.equal(r.rows[0][0][0][1], 66);
});
