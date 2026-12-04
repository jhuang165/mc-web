// b109 inhabit109: the server's chunk InhabitedTime is kept by the PlayerManager port, saved with the world and read back.
import test from "node:test";
import assert from "node:assert/strict";
import { ServerInhabited, serverLocalDifficulty } from "./multiplayer/server-inhabited.js";
import { World } from "./world.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { IDLE_INPUT } from "./multiplayer/protocol.js";
import { localDifficulty } from "./difficulty.js";

const at = (id, cx, cz) => ({ id, x: cx * 16 + 8, z: cz * 16 + 8 });

test("saved InhabitedTime rows come back and the pending time is not written (Bytecode-read AnvilChunkLoader, mr)", () => {
  const h = new ServerInhabited();
  h.tick(1000, [at(1, 0, 0)], 3);
  h.tick(9100, [at(1, 0, 0)], 3);
  assert.equal(h.value(8, 8), 8100);
  h.tick(9200, [at(1, 0, 0)], 3); // 100 ticks pending
  const rows = h.save();
  assert.equal(rows.length, 49);
  assert.deepEqual(rows.find(r => r[0] === 0 && r[1] === 0), [0, 0, 8100]);
  const g = new ServerInhabited({ saved: JSON.parse(JSON.stringify(rows)) });
  assert.equal(g.value(8, 8), 8100);
  assert.equal(g.value(-8, -8), 8100);
  assert.equal(g.value(200, 200), 0);
  assert.deepEqual(new ServerInhabited({ saved: [[0, 0, -4], [1.5, 0, 3], "x", [2, 2, NaN], [3, 3, 9]] }).save(), [[3, 3, 9]]);
});

test("a chunk keeps its time over a restart and the spawn roll reads it", () => {
  const h = new ServerInhabited({ saved: [[4, 4, 3600000]] });
  assert.equal(h.value(64, 64), 3600000);
  assert.equal(serverLocalDifficulty(2, 18000, h, 128, 64, 10, 64), localDifficulty(2, 18000, 3600000, true));
  assert.equal(serverLocalDifficulty(2, 18000, h, 128, 64, 10, 64) > serverLocalDifficulty(2, 18000, new ServerInhabited(), 128, 64, 10, 64), true);
});

test("the block exists up to y 255 whatever the window's height (Bytecode-read ahb.d(III))", () => {
  const h = new ServerInhabited();
  assert.equal(serverLocalDifficulty(2, 18000, h, 128, 8, 200, 8), localDifficulty(2, 18000, 0, true));
  assert.equal(serverLocalDifficulty(2, 18000, h, 128, 8, 256, 8), 0);
  assert.equal(serverLocalDifficulty(2, 18000, h, 128, 8, -1, 8), 0);
});

test("the walk is the PlayerManager's: a 2 x 3 chunk shift needs 8 blocks, the view radius is clamped, a leaving player flushes (Port-read, executed player-chunks)", () => {
  const h = new ServerInhabited();
  h.tick(10, [{ id: 1, x: 8, z: 8 }], 1); // radius 1 is clamped to 3: chunk 3 is watched
  h.tick(8011, [{ id: 1, x: 8, z: 8 }], 1);
  assert.equal(h.value(3 * 16, 0), 8001);
  assert.equal(h.value(4 * 16, 0), 0);
  // 7 blocks into the next chunk: managedPos has not moved 8 blocks, no shift
  h.tick(8020, [{ id: 1, x: 16 + 0.5, z: 8 }], 1); // distance 8.5 from x = 8 -> shifts
  assert.equal(h.value(4 * 16, 0), 0, "the new column is watched, not flushed yet");
  h.leave(1, 8100);
  assert.equal(h.value(4 * 16, 0), 80, "the last watcher leaving adds now - arrival (arrived at 8020)");
});

test("a dimension nobody was in keeps the walk clock: the first walk is at the anchor, then every 8001 ticks", () => {
  const h = new ServerInhabited({ anchor: 20000 });
  h.tick(20000, [], 10);
  h.tick(40000, [at(1, 0, 0)], 3); // 20000 + 8001 * 2 = 36002 was the last pass: the next is at 44003
  h.tick(44002, [at(1, 0, 0)], 3);
  assert.equal(h.value(8, 8), 0);
  h.tick(44003, [at(1, 0, 0)], 3);
  assert.equal(h.value(8, 8), 4003);
});

test("the origin makes chunks native: an End window at -128 keeps the native chunk key", () => {
  const h = new ServerInhabited({ origin: () => [-128, -128] });
  h.tick(0, [{ id: 1, x: 128, z: 128 }], 3); // native chunk 0
  h.tick(8001, [{ id: 1, x: 128, z: 128 }], 3);
  assert.equal(h.value(128, 128), 8001);
  assert.deepEqual(h.save().find(r => r[0] === 0 && r[1] === 0), [0, 0, 8001]);
});

test("the dedicated simulation saves and restores InhabitedTime", () => {
  const build = (saved) => {
    const world = new World("inhabit109-b109");
    for (let x = 20; x <= 110; x++) for (let z = 20; z <= 110; z++) for (let y = 9; y <= 24; y++) world.put(x, y, z, y === 9 ? 1 : 0, 0, false);
    world.spawn = () => ({ x: 64.5, y: 10, z: 64.5 });
    const s = new DedicatedSimulation(saved ?? {}, { world, gameMode: "creative", mobs: true });
    s.gameRules.doMobSpawning = "false";
    return s;
  };
  const s = build();
  const p = s.addPlayer("a", "ax", "00000000-0000-0000-0000-000000000001");
  p.position.copy({ x: 64.5, y: 10, z: 64.5 }); p.previous.copy(p.position);
  s.input("a", { type: "input", controls: { ...IDLE_INPUT }, yaw: 0, pitch: 0, current: 0, hotbar: Array(9).fill(null) });
  s.ticks = 1000; s.mobs.tick();
  s.ticks = 9100; s.mobs.tick();
  const saved = JSON.parse(JSON.stringify(s.save()));
  assert.equal(Array.isArray(saved.inhabited), true);
  assert.equal(saved.inhabited.find(r => r[0] === 4 && r[1] === 4)[2], 8100);
  const t = build(saved);
  assert.equal(t.mobs.inhabited.value(64, 64), 8100);
  assert.equal(t.mobs.mobs.localDifficulty(64, 10, 64) > localDifficulty(2, t.time, 0, true), true);
});

// ---- single-player region import: Chunk.InhabitedTime (the long of AnvilChunkLoader) becomes the save's inhabited time ----
import { Chunk } from "./chunk-store.js";
import { chunkToNbt } from "./chunk-nbt.js";
import { encodeRegionChunk, writeRegion, regionAddress } from "./region-file.js";
import { importJavaRegionArea } from "./region-import.js";
import { importedRuntime } from "./world-import.js";

async function regionOf(chunks) {
  const files = new Map();
  for (const chunk of chunks) {
    const { regionX, regionZ, x, z } = regionAddress(chunk.x, chunk.z), name = `r.${regionX}.${regionZ}.mca`;
    if (!files.has(name)) files.set(name, []);
    files.get(name).push(await encodeRegionChunk(chunkToNbt(chunk), { x, z }));
  }
  return [...files].map(([filename, entries]) => ({ filename, bytes: writeRegion(entries) }));
}

test("an imported area carries its chunks' InhabitedTime (mean of the converted chunks) into the record", async () => {
  const a = new Chunk(0, 0), b = new Chunk(1, 0), c = new Chunk(0, 1);
  a.inhabitedTime = 3600000; b.inhabitedTime = 1200000; c.inhabitedTime = 0;
  const files = await regionOf([a, b, c]);
  const { record } = await importJavaRegionArea(files, { area: { chunkX: 0, chunkZ: 0, width: 2, depth: 2 }, missing: "air" });
  assert.equal(record.inhabited, Math.floor(4800000 / 3));
  assert.equal(importedRuntime(JSON.parse(JSON.stringify(record))).inhabited, record.inhabited);
  const none = await importJavaRegionArea(await regionOf([new Chunk(0, 0)]), { area: { chunkX: 0, chunkZ: 0, width: 1, depth: 1 } });
  assert.equal(none.record.inhabited, undefined);
});
