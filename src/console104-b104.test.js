// Batch 104 console104: S1F only on a real experienceTotal change, /xp through the server's own Experience, the old view's S21 unloads of a respawn.
import test from "node:test";
import assert from "node:assert/strict";
import { writePackets, xpMark, xpSyncRecords } from "./multiplayer/net-packet-ids.js";
import { oldViewUnloads } from "./multiplayer/server-respawn-chunks.js";
import { ChunkWatch } from "./multiplayer/server-chunk-view.js";
import { Experience } from "./experience.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { ServerSocial } from "./server-broadcast.js";
import { World } from "./world.js";

const ids = (r) => r.map(([i]) => i);
const key = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;

test("playerOp other than setGameMode counts no packet (not an S1F)", () => {
  for (const op of ["give", "clear", "kill", "addEffect", "removeEffect", "clearEffects", "enchant", "look", "addExperience", "addLevels"]) {
    assert.deepEqual(writePackets({ type: "playerOp", op, args: [1] }, {}), [], op);
  }
  assert.deepEqual(ids(writePackets({ type: "playerOp", op: "setGameMode", args: ["creative"] }, {})), [43]);
});

test("S1F follows experienceTotal against lastExperience: the int cap changes nothing", () => {
  const x = {}, xp = new Experience();
  assert.deepEqual(xpSyncRecords(x, xp.total), []); // before the join
  xpMark(x, { type: "welcome" });
  assert.deepEqual(ids(xpSyncRecords(x, xp.total)), [31]);
  assert.deepEqual(xpSyncRecords(x, xp.total), []);
  xp.add(3); xp.add(5);
  assert.deepEqual(ids(xpSyncRecords(x, xp.total)), [31]); // two gains in a tick: one S1F
  xp.add(2147483647); xpSyncRecords(x, xp.total);
  assert.equal(xp.total, 2147483647);
  xp.add(10); // at the cap: the total does not change
  assert.deepEqual(xpSyncRecords(x, xp.total), []);
  xpMark(x, { type: "playerOp", op: "give", args: [] });
  assert.deepEqual(xpSyncRecords(x, xp.total), []);
  xpMark(x, { type: "playerOp", op: "addLevels", args: [-1] }); // lastExperience = -1
  assert.equal(xpSyncRecords(x, xp.total).length, 1);
  xpMark(x, { type: "dimRespawn" }); assert.equal(xpSyncRecords(x, xp.total).length, 1);
  xpMark(x, { type: "abilities", respawn: {} }); assert.equal(xpSyncRecords(x, xp.total).length, 1);
});

test("/xp changes the server's own Experience (points and levels)", () => {
  const world = new World("console104");
  for (let X = 40; X <= 90; X++) for (let Z = 40; Z <= 90; Z++) for (let y = 9; y <= 20; y++) world.put(X, y, Z, y === 9 ? 3 : 0, 0, false);
  world.spawn = () => ({ x: 64.5, y: 10, z: 64.5 });
  const sim = new DedicatedSimulation({}, { world, gameMode: "survival" }), got = [];
  sim.addPlayer("a", "Alice", key(1));
  const social = new ServerSocial({ simulation: sim, ops: ["alice"], deliver: (id, m) => got.push(m) });
  const p = sim.players.get("a");
  const before = p.experience.total;
  social.command("a", "/xp 7 Alice");
  assert.equal(p.experience.total, before + 7);
  social.command("a", "/xp 2L Alice");
  assert.equal(p.experience.level >= 2, true);
  assert.equal(got.some((m) => m.type === "playerOp" && m.op === "addExperience"), true);
});

test("a respawn's old view sends one S21 per chunk of the square around the managed position", () => {
  const exists = (x, z) => x >= 0 && z >= 0;
  const watch = new ChunkWatch(2, 8, 8, exists); // chunk (0, 0): the square is clipped at the world edge
  const sim = { rules: {}, chunkViews: { watches: new Map([["a", { watch }]]) } };
  const cols = oldViewUnloads(sim, "a");
  assert.equal(cols.length, 9);
  assert.equal(writePackets({ type: "chunkUnload", columns: cols }, {}).filter(([i]) => i === 33).length, 9);
  assert.deepEqual(oldViewUnloads({ rules: { chunkView: false }, chunkViews: sim.chunkViews }, "a"), []);
  assert.deepEqual(oldViewUnloads({ rules: {}, chunkViews: { watches: new Map() } }, "a"), []);
});
