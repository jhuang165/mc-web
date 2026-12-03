// Batch 105 entnbt105. Item 1: the slime render scale follows the signed watcher byte (RenderSlime bot.a(ym, float), bytecode-read), not the int box scale.
import test from "node:test";
import assert from "node:assert/strict";
import { slimeScale, slimeRawFields, mobScale } from "./slime.js";

const f = Math.fround;

test("item 1: slimeScale is glScalef(f5 * s, s / f5, f5 * s) with s the signed byte and f4 = squish / (s * 0.5 + 1)", () => {
  assert.deepEqual(slimeScale(4, 0, 0, 0.5), [4, 4, 4]);
  // a negative byte mirrors and inverts the model on every axis
  assert.deepEqual(slimeScale(-2, 0.5, 0.5, 0.5), [-0, -Infinity, -0]); // s * 0.5 + 1 == 0: f4 = 0.5 / 0 = infinity, f5 = 0, s / f5 = -infinity (the same IEEE float maths as Java)
  assert.ok(Number.isNaN(slimeScale(-2, 0, 0, 0.5)[0])); // 0 / 0
  assert.deepEqual(slimeScale(-4, 0, 0, 0.5), [-4, -4, -4]);
  const [x, y, z] = slimeScale(-3, 0.25, 0.25, 0.5);
  const f4 = f(0.25 / f(f(-3 * 0.5) + 1)), f5 = f(1 / f(f4 + 1));
  assert.deepEqual([x, y, z], [f(f5 * -3), f(-3 / f5), f(f5 * -3)]);
  assert.ok(x < 0 && y < 0 && z < 0);
});

test("item 1: a raw size above 127 renders by the signed byte but keeps the int box", () => {
  const raw = slimeRawFields(255); // Size 255 -> s 256, byte 0
  const e = { type: "slime", ...raw };
  assert.equal(e.size, 0);
  assert.equal(mobScale(e), 256); // box and push radius: the int
  assert.deepEqual(slimeScale(e.size, 0, 0, 0.5), [0, 0, 0]); // the model: the byte
  const neg = { type: "magma_cube", ...slimeRawFields(127) }; // s 128, byte -128
  assert.equal(neg.size, -128);
  assert.equal(mobScale(neg), 128);
  assert.deepEqual(slimeScale(neg.size, 0, 0, 0.5), [-128, -128, -128]);
});
