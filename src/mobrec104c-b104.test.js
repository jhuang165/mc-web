// Batch 104 mobrec104: a ghast (EntityGhast yd / EntityFlying sr), executed records from the real classes (tools/verify-endermanwolf.mjs EW_SET=b97mr EW_B104=1 ->
// public/research/enderman-wolf-b104mr-ghast-reference.json). Fixed: EntityFlying picks its friction before the move (previous onGround, slipperiness * 0.91), the held target
// survives a creative switch or a death (only sa.K drops it), a ghast corpse floats on with the same move, and the ground-skimming ghast plays step sounds.
// Unreplayable: Explosion.explosionRNG is an unseeded new Random(), so the fire a fireball sets (and the burning of a player standing in it) is the record's alone: the replay
// ignores the native fire cells at y=0, and the two records where the player stood in fire are compared up to the first burn damage.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { replayEndermanWolf, firstDivergence } from "./enderman-wolf-replay.js";

const ref = JSON.parse(readFileSync(new URL("../public/research/enderman-wolf-b104mr-ghast-reference.json", import.meta.url)));
const rec = (re) => ref.records.find((r) => re.test(r.name));
const burn = (r, d) => d && d[1] === "player damage" && d[2] === 1 && d[3] === 0 && r.rows[d[0]][10][1][0] === r.rows[d[0] - 1][10][1][0] - 1; // native: one health lost to burning

test("mobrec104 ghast: six executed records", () => assert.equal(ref.records.length, 6));
for (const r of ref.records) {
  test(`mobrec104 ghast: ${r.name} replays with no divergence (a fire burn of the player aside)`, () => {
    const d = firstDivergence(r, replayEndermanWolf(r));
    if (d && /near|far|leave/.test(r.name)) assert.ok(burn(r, d), JSON.stringify(d));
    else assert.equal(JSON.stringify(d), "null", r.name);
  });
}
test("mobrec104 ghast: a player who turns creative is still aimed at by the held target (Executed -creative-10404, bytecode-read yd.bq: only sa.K drops bq)", () => {
  const r = rec(/creative/);
  const yaws = (rows) => rows.slice(60, 80).map((row) => row[0][0][8][3]);
  const got = replayEndermanWolf(r);
  assert.deepEqual(got.states.slice(60, 80).map((row) => row[0][0][8][3]), yaws(r.rows));
});
test("mobrec104 ghast: a ghast at 0 health floats on with friction 0.91 and no gravity (Executed -dead-10405 tick 70: vy 0.1386 -> 0.1262)", () => {
  const r = rec(/dead/), got = replayEndermanWolf(r);
  assert.equal(got.states[70][0][0][8][1], r.rows[70][0][0][8][1]);
  assert.ok(Math.abs(r.rows[70][0][0][8][1] - 0.1261551674441012) < 1e-12);
});
test("mobrec104 ghast: a ghast skimming the ground plays step sounds (Executed -near-10401 tick 112)", () => {
  const r = rec(/near/), got = replayEndermanWolf(r);
  assert.equal(JSON.stringify(got.states[112][1]).includes("step.stone"), true);
  assert.equal(r.rows[112][1][0].startsWith("step.stone"), true);
});
