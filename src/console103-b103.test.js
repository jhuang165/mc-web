// Batch 103 console103: S1F on the native lastExperience test, two swings in a tick, the dimension transfer's records, a respawn's S26 stream.
import test from "node:test";
import assert from "node:assert/strict";
import { writePackets, xpMark, xpSyncRecords } from "./multiplayer/net-packet-ids.js";
import { gateSwing, swingsField } from "./multiplayer/server-swing.js";
import { startRespawnStream, stepRespawnStream, realStreamBusy, dimNet } from "./multiplayer/server-respawn-chunks.js";

const ids = (r) => r.map(([i]) => i);

test("S1F follows the lastExperience test: one per update after a gain, a level change, a respawn, a transfer or a join", () => {
  const x = { due: false };
  assert.deepEqual(xpSyncRecords(x), []);
  assert.deepEqual(ids(writePackets({ type: "playerOp", op: "addExperience", args: [3] }, {})), []); // wire only
  xpMark(x, { type: "playerOp", op: "addExperience", args: [3] }); xpMark(x, { type: "playerOp", op: "addExperience", args: [5] });
  assert.deepEqual(ids(xpSyncRecords(x)), [31]); // two gains in a tick: one S1F
  assert.deepEqual(xpSyncRecords(x), []);
  xpMark(x, { type: "playerOp", op: "addExperience", args: [0] }); assert.deepEqual(xpSyncRecords(x), []); // total unchanged
  xpMark(x, { type: "playerOp", op: "addLevels", args: [-2] }); assert.equal(xpSyncRecords(x).length, 1); // mw.a(int): lastExperience = -1
  for (const m of [{ type: "welcome" }, { type: "dimRespawn" }, { type: "abilities", respawn: {} }]) { xpMark(x, m); assert.equal(xpSyncRecords(x).length, 1, m.type); }
  xpMark(x, { type: "abilities" }); xpMark(x, { type: "playerOp", op: "give", args: [] }); assert.deepEqual(xpSyncRecords(x), []);
});

test("two C0A in one tick are two S0B", () => {
  const p = gateSwing({ swing: 0, survival: {} });
  p.swingTick(); p.swing = 6; assert.deepEqual(swingsField(p), {});
  p.swing = 6; assert.deepEqual(swingsField(p), { swings: 2 });
  const row = { id: 1, name: "a", pk: [], swing: 6, ...swingsField(p) };
  assert.equal(writePackets({ type: "tick", tick: 1, players: [row] }, { peers: new Set([1]) }).filter(([i]) => i === 11).length, 2);
  assert.equal(writePackets({ type: "tick", tick: 1, players: [{ ...row, swings: undefined }] }, { peers: new Set([1]) }).filter(([i]) => i === 11).length, 1);
  p.swingTick(); assert.deepEqual(swingsField(p), {});
});

test("a dimension transfer counts S07, S08, S03, S30, S2F, S09 and an S1D per effect, in native order", () => {
  const dim = { rain: false, slots: new Array(45).fill(null), effects: 2 };
  assert.deepEqual(ids(writePackets({ type: "dimRespawn", world: {} }, { dim })), [7, 8, 3, 48, 47, 9, 29, 29]);
  assert.deepEqual(ids(writePackets({ type: "dimRespawn", world: {} }, { dim: { ...dim, rain: true, effects: 0 } })), [7, 8, 3, 43, 43, 43, 48, 47, 9]);
  const sim = { weather: { isRaining: () => true }, players: new Map([[1, { survival: { inventory: { armor: [null, null, null, null], main: new Array(36).fill(null) }, effects: { ordered: () => [1] } } }]]) };
  const n = dimNet(sim, 1, { dimension: 0 });
  assert.equal(n.rain, true); assert.equal(n.slots.length, 45); assert.equal(n.effects, 1);
  assert.equal(dimNet(sim, 1, { dimension: -1 }).rain, false);
});

test("a respawn's new view square is counted as S26 bulks of five columns", () => {
  const chunks = new Map(); for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) chunks.set(`${x},${z}`, { x, z, blocks: [1, 1], meta: [0, 0] });
  const world = { chunks, originX: 0, originZ: 0 };
  const views = { radius: 1, worldOf: () => world, nativePos: () => [0, 0], existsIn: () => (x, z) => chunks.has(`${x},${z}`), local: (w, c) => c, watches: new Map() };
  const stream = startRespawnStream({ chunkViews: views, rules: {} }, { dimension: 0 });
  assert.ok(stream);
  assert.equal(startRespawnStream({ chunkViews: views, rules: { chunkView: false } }, {}), null);
  assert.equal(startRespawnStream({ chunkViews: views, rules: {} }, undefined), null);
  assert.equal(stream.watch.queue.length, 9);
  const first = stepRespawnStream(stream); assert.equal(first.length, 5); assert.deepEqual(first[0], { x: 0, z: 0, runs: [1, 2] });
  assert.equal(stepRespawnStream(stream).length, 4); assert.deepEqual(stepRespawnStream(stream), []); assert.equal(stepRespawnStream(null), null);
  assert.equal(realStreamBusy(stream, 1), false);
  views.watches.set(1, { watch: { queue: [[0, 0]] } }); assert.equal(realStreamBusy(stream, 1), true);
});
