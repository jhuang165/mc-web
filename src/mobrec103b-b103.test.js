// Batch 103 mobrec103: a wild ocelot hunting chickens: executed records (a separate file: enderman-wolf-replay.js installs module-level state the dedicated-server tests of
// mobrec103-b103.test.js must not share). EntityAIOcelotAttack (uv) keeps its own target field; EntityAILeapAtTarget (um) keeps the target it chose in shouldExecute.
import test from "node:test";
import assert from "node:assert/strict";

// ---- Ocelot and chickens: executed records (tools/verify-endermanwolf.mjs EW_SET=b97mr EW_B103=1 -> public/research/enderman-wolf-b103mr-ocelot-reference.json) ----
import { readFileSync } from "node:fs";
import { replayEndermanWolf, firstDivergence } from "./enderman-wolf-replay.js";

const ocelot = JSON.parse(readFileSync(new URL("../public/research/enderman-wolf-b103mr-ocelot-reference.json", import.meta.url)));
const rec = (name) => ocelot.records.find((r) => r.name === name);
const killTick = (r) => r.rows.findIndex((row) => row[0].slice(1).some((m) => m[3] <= 0));
const targetOf = (r, t) => r.rows[t][0][0][4];

test("mobrec103 ocelot: 14 executed records (a wild ocelot hunting chickens and chicks, a tamed and a calm control)", () => {
  assert.equal(ocelot.records.length, 14);
  assert.equal(ocelot.records.filter((r) => killTick(r) >= 0).length, 11);
  assert.equal(ocelot.records.filter((r) => /tamed|no-hunt/.test(r.name) && killTick(r) < 0).length, 2);
});
for (const r of ocelot.records) {
  test(`mobrec103 ocelot: ${r.name} replays with no divergence`, () => {
    assert.equal(JSON.stringify(firstDivergence(r, replayEndermanWolf(r))), "null", r.name);
  });
}
test("mobrec103 ocelot: the attack target is still the dead chicken in the tick of the kill and is dropped by the target task in the next (Executed b97mr-ocelot103-kill-a-10440; the port cleared it at the kill)", () => {
  const r = rec("b97mr-ocelot103-kill-a-10440"), k = killTick(r);
  assert.equal(k, 45);
  assert.equal(targetOf(r, k), 1);
  assert.equal(targetOf(r, k + 1), -1);
  const got = replayEndermanWolf(r);
  assert.equal(got.states[k][0][0][4], 1);
  assert.equal(got.states[k + 1][0][0][4], -1);
});
test("mobrec103 ocelot: a pounce does not drop the target (EntityAIOcelotAttack.resetTask clears its own field uv.c, not the ocelot's target; Executed b97mr-ocelot103-leap-10498 tick 675)", () => {
  const r = rec("b97mr-ocelot103-leap-10498");
  assert.equal(r.rows[675][0][0][4], 1);
  assert.equal(r.rows[675][0][0][1] > 0, true, "the ocelot is in the air (EntityAILeapAtTarget lift 0.3)");
  assert.equal(replayEndermanWolf(r).states[675][0][0][4], 1);
});
