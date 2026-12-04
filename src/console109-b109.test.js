// Batch 109 console109: a tracker entity that joins during a respawn stream is counted once (its own join or its column's step); entity id VarInt widths of the spawn packets.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ThrownTracks } from "./multiplayer/thrown-tracks.js";
import { writePackets, idExtra } from "./multiplayer/net-packet-ids.js";
import { markHang } from "./multiplayer/server-hanging.js";
import { World } from "./world.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { startRespawnStream, stepRespawnStream, respawnGate } from "./multiplayer/server-respawn-chunks.js";
import { holdMessage, stepRows, unreached } from "./multiplayer/respawn-hold.js";

const ids = (m, ctx = {}) => writePackets(m, ctx).map(([i]) => i);
const key = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const FAR = { x: 58.5, z: 64.5 }; // chunk 3,4: inside the arrow range (64) and not in the first S26 of five columns
const OWN = { x: 10.5, z: 64.5 };
let nextId = 5000;
const arrow = (x, z) => ({ x, y: 10, z, yaw: 10, pitch: -5, entityId: nextId++, shooterId: 7, mx: 0.03, my: 0.01, mz: 0.3 });
function setup() {
  const w = new World("b109-hold");
  for (let x = 0; x <= 200; x++) for (let z = 0; z <= 200; z++) w.put(x, 9, z, 1, 0, false);
  w.spawn = () => ({ x: 10.5, y: 10, z: 64.5 });
  const s = new DedicatedSimulation({}, { world: w, gameMode: "creative", mobs: true });
  const p = s.addPlayer("a", "ax", key(1)); p.position.copy({ x: 10.5, y: 10, z: 64.5 });
  return { s, p, stream: startRespawnStream(s, p), players: new Map([[p.id, p]]), tracks: new ThrownTracks({ idOf: (e) => e.entityId }) };
}
const spawns = (n, rows) => n + ids({ type: "dispEnts", trk: rows }).filter((i) => i === 14).length;
// every row's S0E in the rows a respawnRows call returns for `took` (what the stepRespawnStream step counts)
const stepCount = (stream, rows) => ids({ type: "dispEnts", trk: stepRows(stream, { mobs: [], objs: rows, veh: { set: [], hset: [] } }).objs }).filter((i) => i === 14).length;

test("an arrow thrown during the stream in a column it has not reached is counted once, at its column's step", () => {
  const { stream, players, tracks, p } = setup();
  const a = arrow(FAR.x, FAR.z), list = [{ e: a, kind: "arrow" }];
  const join = tracks.update(list, players).get(p.id) ?? [];
  assert.ok(join.some((r) => r.p.some((q) => q.type === "spawn")), "the port's own tracker spawns it at once");
  assert.ok(unreached(stream).has("3,4"));
  const held = holdMessage(stream, { type: "dispEnts", trk: join }, null);
  assert.equal(spawns(0, held.trk), 0, "nothing at the join: my.b(mw) finds the column still in loadedChunks");
  let at = -1, total = 0;
  for (let n = 0; n < 200 && at < 0; n++) {
    const cols = stream.watch.queue.slice(0, 5).map((c) => stream.views.local(stream.world, c).join(","));
    const hit = cols.includes("3,4");
    stepRespawnStream(stream);
    if (hit) { total += stepCount(stream, tracks.respawnRows(p.id, p.position, new Set(["3,4"]))); at = n; }
  }
  assert.ok(at > 0 && total === 1, "one S0E at the step that takes the column");
  assert.equal(spawns(0, join) + total, 2, "without the hold the join and the step both count");
});

test("an arrow that joins in a column already taken is counted at its join and not again by a step", () => {
  const { stream, players, tracks, p } = setup();
  stepRespawnStream(stream); // the first S26 takes the player's own column
  assert.ok(!unreached(stream).has("0,4"), "own chunk is reached");
  const a = arrow(OWN.x, OWN.z), join = tracks.update([{ e: a, kind: "arrow" }], players).get(p.id) ?? [];
  const held = holdMessage(stream, { type: "dispEnts", trk: join }, null);
  assert.equal(spawns(0, held.trk), 1, "counted at the join");
  assert.equal(stepCount(stream, tracks.respawnRows(p.id, p.position, new Set(["0,4"]))), 0, "a later step that lists it again adds nothing");
});

test("an entity that dies before its column's step is never counted, and no S13 follows", () => {
  const { stream, players, tracks, p } = setup();
  const a = arrow(FAR.x, FAR.z), join = tracks.update([{ e: a, kind: "arrow" }], players).get(p.id) ?? [];
  const q = { n: 0, next: 0 };
  const a1 = holdMessage(stream, { type: "dispEnts", trk: join }, null);
  const gone = holdMessage(stream, { type: "dispEnts", trk: [{ i: join[0].i, k: join[0].k, p: [{ type: "destroy" }] }] }, null);
  assert.equal(spawns(0, a1.trk), 0);
  assert.equal(writePackets({ type: "dispEnts", trk: gone.trk }, { destroyed: q }).length, 0);
  assert.equal(q.n + q.next, 0, "no S13 id queued for an entity the new player never saw");
});

test("a mob that joins in an unreached column is counted at the step only; a reached one at its join", () => {
  const { stream } = setup();
  const spawn = (i) => ({ type: "spawn", i, mob: "pig", x: 0, y: 0, z: 0, yaw: 0, pitch: 0, head: 0, vx: 0, vy: 0, vz: 0 });
  const at = { 1: { x: FAR.x, z: FAR.z }, 2: OWN };
  stepRespawnStream(stream);
  const out = holdMessage(stream, { type: "mobs", packets: [spawn(1), { type: "move", i: 1 }, spawn(2)] }, (i) => at[i]);
  assert.deepEqual(out.packets.map((p) => `${p.type}${p.i}`), ["spawn2"], "mob 1 is held with its later packets");
  const step = stepRows(stream, { mobs: [spawn(1)], objs: [], veh: { set: [], hset: [] } });
  assert.equal(step.mobs.length, 1, "counted by the step");
  const again = stepRows(stream, { mobs: [spawn(2)], objs: [], veh: { set: [], hset: [] } });
  assert.equal(again.mobs.length, 0, "mob 2 was counted at its join");
});

test("a primed TNT row is already counted once: at its gate, never by a step (it is not a respawn row)", () => {
  const { stream } = setup();
  const row = { k: "t", i: 7, x: FAR.x, y: 10, z: FAR.z, fuse: 40 }, mem = new Map();
  let n = 0;
  for (let t = 0; t < 200; t++) { const g = respawnGate(stream); n += ids({ type: "dispEnts", ents: [row] }, { objs: mem, gate: g ?? undefined }).filter((i) => i === 14).length; if (!g) break; stepRespawnStream(stream); }
  assert.equal(n, 1);
});

test("a hanging record counted at its join is not counted again by the step; a changed one still is", () => {
  const { stream } = setup();
  const rec = () => markHang({ k: "h3", id: 3, p: "S10", title: "Kebab", x: 1, y: 1, z: 1, dir: 0 }, undefined);
  const hang = new Set(["h3"]);
  const step = stepRows(stream, { mobs: [], objs: [], veh: { set: [], hset: [rec(), { ...rec(), k: "h4", id: 4 }] } }, hang);
  assert.deepEqual(step.veh.hset.map((r) => r.k), ["h4"]);
});

test("a hanging entity tracked before the respawn and out of its range is no S13 when it is removed", () => {
  const hang = new Set(["h1"]), q = { n: 0, next: 0 };
  ids({ type: "vehicles", hdel: ["h2"] }, { hang, destroyed: q }); // h2 was out of the respawn range: the new tracker never spawned it
  assert.equal(q.n + q.next, 0);
  ids({ type: "vehicles", hdel: ["h1"] }, { hang, destroyed: q });
  assert.equal(q.n, 1, "one that the new tracker did spawn");
});

const ref = JSON.parse(readFileSync(new URL("../public/research/console109-reference.json", import.meta.url), "utf8")).packets;
const body = (name, id) => ref.find((r) => r.packet === name).bodies[id];

test("entity id VarInt widths: the S0E / S0F / S10 / S11 byte counts grow with the id exactly as the executed native packets", () => {
  const base = { S0E: 20, S0F: 24, S10: 18, S11: 15 };
  for (const id of [0, 127, 128, 16383, 16384, 2097152]) {
    for (const name of Object.keys(base)) assert.equal(body(name, id), base[name] + idExtra(id), `${name} id ${id}`);
    // S0E of a thrown row (the frame is the body plus the 1 byte packet id)
    const spawn = [{ i: id, k: "arrow", p: [{ type: "spawn", id, data: 0 }] }];
    assert.equal(writePackets({ type: "dispEnts", trk: spawn }, {})[0][1], body("S0E", id) + 1);
    const orb = [{ i: id, k: "orb", p: [{ type: "spawn", id, orb: true }] }];
    assert.equal(writePackets({ type: "tick", itrack: orb }, { tick: 1 }).find(([i]) => i === 17)[1], body("S11", id) + 1);
    const painting = markHang({ k: "h1", id, p: "S10", title: "", x: 1, y: 1, z: 1, dir: 0 }, undefined);
    assert.equal(writePackets({ type: "vehicles", hset: [painting] }, {})[0][1], body("S10", id) + 1);
    const spawnMob = writePackets({ type: "mobs", packets: [{ type: "spawn", i: id, mob: "pig" }] }, {})[0][1];
    assert.equal(spawnMob - writePackets({ type: "mobs", packets: [{ type: "spawn", i: 0, mob: "pig" }] }, {})[0][1], idExtra(id));
  }
  for (const name of ["S12", "S1C", "S1B", "S04", "S1D"]) assert.equal(new Set(Object.values(ref.find((r) => r.packet === name).bodies)).size, 1, `${name} writes the id with writeInt: the width never changes`);
});
