// Batch 108 console108: the respawner's thrown entities, falling blocks and TNT are counted on the tick of their chunk's S26; a removed hanging entity's S13 is counted.
import test from "node:test";
import assert from "node:assert/strict";
import { ThrownTracks } from "./multiplayer/thrown-tracks.js";
import { writePackets, drainDestroyed } from "./multiplayer/net-packet-ids.js";
import { markHang } from "./multiplayer/server-hanging.js";
import { World } from "./world.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { startRespawnStream, stepRespawnStream, respawnGate } from "./multiplayer/server-respawn-chunks.js";

const ids = (m, ctx = {}) => writePackets(m, ctx).map(([i]) => i);
let nextId = 5000;
const arrow = (x, z) => ({ x, y: 5, z, yaw: 10, pitch: -5, entityId: nextId++, shooterId: 7, mx: 0.03, my: 0.01, mz: 0.3 });
const key = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;

test("thrown rows of a respawner: S0E and whole S1C (S12 for kinds that send velocity) per tracked entity, only for the chunks the S26 sent", () => {
  const near = arrow(0.5, 0.5), far = arrow(40.5, 0.5);
  const tracks = new ThrownTracks({ idOf: (e) => e.entityId });
  const players = new Map([[1, { position: { x: 0, y: 0, z: 0 } }]]);
  tracks.update([{ e: near, kind: "arrow" }, { e: far, kind: "arrow" }], players);
  const all = tracks.respawnRows(1, players.get(1).position);
  assert.equal(all.length, 2);
  assert.deepEqual(ids({ type: "dispEnts", trk: all }), [14, 28, 14, 28], "S0E and the whole S1C per arrow (an arrow sends no velocity updates: 64 / 20 / false)");
  const first = tracks.respawnRows(1, players.get(1).position, new Set(["0,0"]));
  assert.equal(first.length, 1);
  assert.equal(first[0].i, near.entityId);
  assert.equal(tracks.respawnRows(1, players.get(1).position, new Set(["2,0"])).length, 1, "the far arrow's chunk");
  assert.equal(tracks.respawnRows(1, { x: 5000, y: 0, z: 0 }).length, 0, "out of range");
  assert.equal(tracks.respawnRows(9, players.get(1).position).length, 0, "not a tracked player");
  // nothing was queued or changed: the next pass sends no second spawn
  const out = tracks.update([{ e: near, kind: "arrow" }, { e: far, kind: "arrow" }], players).get(1) ?? [];
  assert.ok(!out.some((r) => r.p.some((p) => p.type === "spawn")), "the dry run left the entries alone");
});

test("a primed TNT row waits for its chunk while the respawn stream runs", () => {
  const rows = [{ k: "t", i: 1, x: 5, y: 5, z: 5, fuse: 40 }, { k: "t", i: 2, x: 200, y: 5, z: 5, fuse: 40 }];
  const mem = new Map();
  assert.deepEqual(ids({ type: "dispEnts", ents: rows }, { objs: mem, gate: (x) => x < 100 }), [14, 28], "only the near TNT");
  assert.equal(mem.size, 1);
  assert.deepEqual(ids({ type: "dispEnts", ents: rows }, { objs: mem, gate: (x) => x < 100 }).filter((i) => i === 14), [], "not again");
  assert.deepEqual(ids({ type: "dispEnts", ents: rows }, { objs: mem }).filter((i) => i === 14), [14], "the far one once the gate is gone");
  assert.deepEqual(ids({ type: "dispEnts", ents: rows }, { objs: new Map() }).filter((i) => i === 14), [14, 14], "no gate (a normal join): both at once");
});

test("respawnGate opens a column when the coming S26 takes it", () => {
  const w = new World("b108-gate");
  for (let x = 0; x <= 200; x++) for (let z = 0; z <= 200; z++) w.put(x, 9, z, 1, 0, false);
  w.spawn = () => ({ x: 10.5, y: 10, z: 64.5 });
  const s = new DedicatedSimulation({}, { world: w, gameMode: "creative", mobs: true });
  const p = s.addPlayer("a", "ax", key(1)); p.position.copy({ x: 10.5, y: 10, z: 64.5 });
  const stream = startRespawnStream(s, p);
  let gate = respawnGate(stream);
  assert.ok(gate(10, 64), "own chunk opens at the first step");
  assert.ok(!gate(16 * 5 + 10, 64 + 32), "a column five chunks away stays shut");
  let opened = -1;
  for (let n = 0; n < 200; n++) { gate = respawnGate(stream); if (!gate) break; if (gate(16 * 5 + 10, 64 + 32) && opened < 0) opened = n; stepRespawnStream(stream); }
  assert.ok(opened > 0, "opened on a later tick");
  assert.equal(respawnGate(stream), null, "no gate once the queue is empty");
});

test("a removed hanging entity is an S13 id in the player's destroy queue", () => {
  const q = { n: 0, next: 0 };
  assert.deepEqual(ids({ type: "vehicles", hdel: ["h1", "k2"] }, { destroyed: q }), []);
  assert.deepEqual(drainDestroyed(q), [[19, 2 + 4 * 2]], "one S13 of two ids (a count byte and four bytes each: s13 in net-packet-ids.js)");
  assert.deepEqual(ids({ type: "vehicles", hdel: ["h1"] }, {}), [19], "without a queue it counts at once");
});

test("after a respawn only the keys the new tracker spawned are deleted with an S13", () => {
  const hang = new Set(), q = { n: 0, next: 0 };
  const hset = [markHang({ k: "h1", id: 1, p: "S10", title: "Kebab", x: 1, y: 1, z: 1, dir: 0 }, undefined)];
  assert.deepEqual(ids({ type: "vehicles", hset }, { hang, destroyed: q }), [16]);
  assert.ok(hang.has("h1"));
  ids({ type: "vehicles", hdel: ["h1", "h9"] }, { hang, destroyed: q });
  assert.equal(q.n, 1, "h9 was never spawned for this connection");
  assert.equal(hang.size, 0);
});

import { rowGate } from "./multiplayer/server-respawn-chunks.js";

test("after a dimension change's view reset a TNT row and a thrown entity wait for the player's column (sees)", () => {
  const w = new World("b108-dim");
  for (let x = 0; x <= 200; x++) for (let z = 0; z <= 200; z++) w.put(x, 9, z, 1, 0, false);
  w.spawn = () => ({ x: 10.5, y: 10, z: 64.5 });
  const s = new DedicatedSimulation({}, { world: w, gameMode: "creative", mobs: true });
  const p = s.addPlayer("a", "ax", key(1)); p.position.copy({ x: 10.5, y: 10, z: 64.5 });
  s.chunkViews.columnsFor(p.id, s.world); // dimRespawn's snapshot: an empty view, the square streams later
  const gate = rowGate(s, p.id), tracks = new ThrownTracks({ idOf: (e) => e.entityId, watches: (pid, cx, cz) => s.chunkViews.sees(pid, cx, cz), fresh: () => true /* the view's own 'thrown' fresh flag is spent by the simulation's tracker */ }), at = { x: 12.5, y: 10, z: 66.5 };
  assert.ok(!s.chunkViews.sees(p.id, 0, 4) && gate && !gate(at.x, at.z), "no column held yet");
  const players = new Map([[p.id, p]]), list = [{ e: { ...arrow(at.x, at.z), y: 10 }, kind: "arrow" }];
  const spawned = (out) => (out.get(p.id) ?? []).some((r) => r.p.some((q) => q.type === "spawn"));
  assert.ok(!spawned(tracks.update(list, players)), "the arrow is not spawned for a player without its column");
  assert.deepEqual(ids({ type: "dispEnts", ents: [{ k: "t", i: 1, x: at.x, y: 10, z: at.z, fuse: 40 }] }, { objs: new Map(), gate }), [], "the TNT is not counted either");
  let opened = -1;
  for (let n = 1; n < 200 && opened < 0; n++) { s.tick(); if (s.chunkViews.sees(p.id, 0, 4)) opened = n; }
  assert.ok(opened > 0, "the column streams in later");
  const mem = new Map();
  assert.deepEqual(ids({ type: "dispEnts", ents: [{ k: "t", i: 1, x: at.x, y: 10, z: at.z, fuse: 40 }] }, { objs: mem, gate: rowGate(s, p.id) }), [14, 28], "counted once the column is held");
  assert.ok(spawned(tracks.update(list, players)), "the arrow spawns on the tick the column is held");
});
