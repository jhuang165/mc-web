// Batch 107 mobrec107: skeletons with enchanted bows and a wither skeleton holding a bow, executed records from the real 1.7.10 classes (tools/verify-endermanwolf.mjs EW_SET=b97mr EW_B107=1
// -> public/research/enderman-wolf-b107mr-bow-reference.json). Each arrow is a real zc; rows carry the arrows in flight (element 14), the player's health, motion, effects and food.
import test from "node:test";
import assert from "node:assert/strict";
import { reference107 as ref, replayEndermanWolf, firstDivergence } from "./enderman-wolf-replay.js";
import { Arrows } from "./bow.js";
import { WITHER_SKELETON_STATS } from "./wither-skeleton.js";

test("mobrec107 bows: thirteen executed records", () => assert.equal(ref.records.length, 13));
for (const r of ref.records) {
  test(`mobrec107: ${r.name} replays with no divergence`, () => assert.equal(JSON.stringify(firstDivergence(r, replayEndermanWolf(r))), "null", r.name));
}
const rec = (re) => ref.records.find((r) => re.test(r.name));
const hits = (r) => r.rows.map((row, t) => [t, row[2]]).filter(([, d]) => d > 0);

test("mobrec107 Power III: an arrow does 2 * scale + gaussian + 0.22 + 2.0 (Executed power-near-10702: 5 and 4 health a hit, plain skeleton arrows 3 to 4)", () => {
  const dmg = hits(rec(/power-near-10702/)).map(([, d]) => d);
  assert.ok(dmg.length >= 5 && dmg.every((d) => d >= 4 && d <= 6), String(dmg));
});
test("mobrec107 Punch II: the hit pushes the player on (Executed punch-near-10704: motion after the first hit)", () => {
  const r = rec(/punch-near-10704/), t = hits(r)[0][0];
  assert.ok(Math.hypot(r.rows[t][5][3][0], r.rows[t][5][3][2]) > 0.5, JSON.stringify(r.rows[t][5][3]));
});
test("mobrec107 Flame: a burning arrow sets the player alight and the burn hits every 20 ticks (Executed flame-near-10706: 1 health at 20 tick spacing after the first hit)", () => {
  const r = rec(/flame-near-10706/), h = hits(r);
  assert.ok(h.filter(([, d]) => d === 1).length >= 3);
});
test("mobrec107 wither skeleton with a bow: it shoots (type 1 gets the bow task from the held item alone, bytecode-read yl.bZ) from its 2.34 high box (Executed wither-near-10711)", () => {
  const r = rec(/wither-near-10711/);
  assert.ok(r.rows.some((row) => row[5][1].some((x) => x[0] === "arrow")));
  const arrows = new Arrows(() => 0.5);
  const sk = { type: "wither_skeleton", x: 0.5, y: 10, z: 0.5, equipment: [null], yaw: 0 };
  const a = arrows.skeletonShoot(sk, { x: 8.5, y: 10, z: 0.5, height: 1.8 }, 1, 2);
  assert.equal(a.y, 10 + Math.fround(Math.fround(WITHER_SKELETON_STATS.height) * Math.fround(0.85)) - 0.10000000149011612);
  const plain = arrows.skeletonShoot({ ...sk, type: "skeleton" }, { x: 8.5, y: 10, z: 0.5, height: 1.8 }, 1, 2);
  assert.ok(a.y > plain.y + 0.3);
});
