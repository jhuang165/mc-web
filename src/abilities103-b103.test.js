// b103 abilities103: which source each creative-dependent client rule reads (S39 capabilities vs the game mode), see ability-flags.js.
import test from "node:test";
import assert from "node:assert/strict";
import { setAbilityFlags, abilityFlags, applyGameType, isCreativeMode, disablesDamage, allowsFlight } from "./ability-flags.js";
import { heldPlan } from "./client-prediction.js";
import { clientUseItem } from "./client-item-use.js";
import { canDraw } from "./bow.js";
import { predictUse } from "./multiplayer/client-use-predict.js";
import { applyPlayerOp } from "./player-op.js";
import { World } from "./world.js";

const S39 = (o) => ({ invulnerable: false, flying: false, allowFlying: false, creative: false, ...o });
const stack = (id, count = 4) => ({ id, count, damage: 0 });
const SNOWBALL = 312, BREAD = 201;
const withFlags = (m, fn) => { setAbilityFlags(m); try { return fn(); } finally { setAbilityFlags(); } };

test("heldPlan: a block click follows the game mode, a bucket or throw the item's isCreativeMode", () => {
  assert.deepEqual(heldPlan({ kind: "place", stack: stack(1), creative: false, itemCreative: true, placed: true }), { dCount: -1 }); // survival mode, flag creative: ItemBlock still shrinks
  assert.equal(heldPlan({ kind: "place", stack: stack(1), creative: true, itemCreative: false, placed: true }), null); // creative mode restores the stack
  assert.equal(heldPlan({ kind: "throw", stack: stack(SNOWBALL), creative: false, itemCreative: true }), null);
  assert.deepEqual(heldPlan({ kind: "throw", stack: stack(SNOWBALL), creative: true, itemCreative: false }), { dCount: -1 }); // sendUseItem has no restore
  assert.equal(heldPlan({ kind: "bucket", stack: stack(325, 1), creative: false, itemCreative: true, placed: true, took: 8 }), null);
});

test("clientUseItem: a snowball and a lily pad read the S39 creative flag, not the mode", () => {
  const ray = { eye: { x: 0.5, y: 12, z: 0.5 }, dir: { x: 0, y: 0, z: 1 } }, world = new World("abilities103");
  const run = (modeCreative, flag) => withFlags(S39({ creative: flag, allowFlying: flag }), () => clientUseItem({ world, survival: { creative: modeCreative }, held: stack(SNOWBALL), ...ray }).plan);
  assert.deepEqual(run(false, false), { dCount: -1 });
  assert.equal(run(false, true), null); // survival mode, isCreativeMode true
  assert.deepEqual(run(true, false), { dCount: -1 }); // creative mode, isCreativeMode false
  assert.equal(run(true, true), null);
});

test("bow draw and eating: isCreativeMode and disableDamage from S39", () => {
  const sv = (creative) => ({ creative, count: () => 0, food: 10, usable: () => true });
  assert.equal(canDraw(sv(false)), false);
  withFlags(S39({ creative: true }), () => assert.equal(canDraw(sv(false)), true));
  withFlags(S39({ creative: false }), () => assert.equal(canDraw(sv(true)), false));
  assert.ok(predictUse(stack(BREAD, 1), sv(false)));
  withFlags(S39({ invulnerable: true }), () => assert.equal(predictUse(stack(BREAD, 1), sv(false)), null)); // canEat: !disableDamage
  withFlags(S39({ invulnerable: false }), () => assert.ok(predictUse(stack(BREAD, 1), sv(true)))); // creative mode but vulnerable can eat
});

test("S2B reason 3 re-derives the flags from the mode (ahk.a(yw)); without a connection nothing changes", () => {
  const host = { setGameMode() {}, print() {} };
  applyGameType("survival"); assert.equal(abilityFlags(), null);
  setAbilityFlags(S39({ creative: true, allowFlying: true, invulnerable: true, flying: true }));
  applyPlayerOp({ op: "setGameMode", args: ["survival"] }, { commandHost: host });
  assert.deepEqual(abilityFlags(), { disableDamage: false, flying: false, allowFlying: false, creative: false });
  setAbilityFlags(S39({ flying: true }));
  applyPlayerOp({ op: "setGameMode", args: ["creative"] }, { commandHost: host });
  assert.deepEqual(abilityFlags(), { disableDamage: true, flying: true, allowFlying: true, creative: true });
  applyPlayerOp({ op: "setGameMode", args: ["adventure"] }, { commandHost: host });
  assert.equal(isCreativeMode(true), false); assert.equal(disablesDamage(true), false); assert.equal(allowsFlight(true), false);
  setAbilityFlags();
});
