// b105 abilities105: the multiplayer client applies the game type at S01 and S07 (bytecode-read bjb.a(hd), bjb.a(hs), bje.a(ahk), ahk.a(yw)).
import test from "node:test";
import assert from "node:assert/strict";
import { setAbilityFlags, abilityFlags, applyGameType, joinGameType, respawnGameType, allowsEdit, isCreativeMode, allowsFlight } from "./ability-flags.js";
import { abilityRecordFields } from "./multiplayer/abilities.js";

const S39 = (o) => ({ invulnerable: false, flying: false, allowFlying: false, creative: false, ...o });
const reset = () => setAbilityFlags();

test("S01: setGameType first, then S39 overrides the four flags but never allowEdit", () => {
  try {
    abilityRecordFields(undefined, "adventure");
    assert.deepEqual(abilityFlags(), { disableDamage: false, flying: false, allowFlying: false, creative: false });
    assert.equal(allowsEdit(true), false); // the stored flag wins over the mode argument
    abilityRecordFields(S39({ creative: true, allowFlying: true }), "adventure");
    assert.equal(isCreativeMode(false), true);
    assert.equal(allowsEdit(true), false); // S39 does not carry allowEdit
    setAbilityFlags(S39({ flying: false })); // a later S39 keeps allowEdit
    assert.equal(allowsEdit(true), false);
    abilityRecordFields(undefined, "creative");
    assert.deepEqual([allowsFlight(false), isCreativeMode(false), allowsEdit(false)], [true, true, true]);
  } finally { reset(); }
});

test("S07: the new player's capabilities are the game type's rewrite; the S39 before it is gone", () => {
  try {
    abilityRecordFields(S39({ creative: true, allowFlying: true, flying: true }), "survival", true);
    assert.deepEqual(abilityFlags(), { disableDamage: false, flying: false, allowFlying: false, creative: false });
    respawnGameType("creative");
    assert.equal(abilityFlags().flying, false);
    assert.equal(abilityFlags().allowFlying, true);
    respawnGameType("adventure");
    assert.equal(allowsEdit(true), false);
  } finally { reset(); }
});

test("S2B reason 3 rewrites allowEdit too; no connection stays on the mode rule", () => {
  try {
    applyGameType("adventure"); assert.equal(abilityFlags(), null); assert.equal(allowsEdit(false), false); assert.equal(allowsEdit(true), true);
    joinGameType("survival");
    applyGameType("adventure"); assert.equal(allowsEdit(true), false);
    applyGameType("survival"); assert.equal(allowsEdit(false), true);
  } finally { reset(); }
});

test("the one-argument abilityRecordFields keeps the old S39-only rule", () => {
  try { abilityRecordFields(S39({ creative: true, allowFlying: true })); assert.equal(isCreativeMode(false), true); assert.equal(allowsEdit(false), false); } finally { reset(); }
});

test("void fog (blt.a(int, float): capabilities.isCreativeMode) follows the S39 flag, not the mode", async () => {
  const { voidFogFar } = await import("./void-fog.js");
  const { readFileSync } = await import("node:fs");
  const fog = (modeCreative) => voidFogFar({ far: 160, skyLight: 0, y: 5, creative: isCreativeMode(modeCreative), hasVoid: true });
  try {
    setAbilityFlags(S39({ creative: true, allowFlying: true }));
    assert.equal(fog(false), 160); // survival mode, flag creative: no void fog
    setAbilityFlags(S39({}));
    assert.ok(fog(true) < 160); // creative mode, flag clear: void fog
    setAbilityFlags();
    assert.equal(fog(true), 160); // single player: the mode
  } finally { reset(); }
  assert.match(readFileSync(new URL("./main.js", import.meta.url), "utf8"), /creative: isCreativeMode\(survival\.mode === "creative"\)/); // code-read hunk
});
