// Batch 108 support108: doors (64, 71) and beds (26) that lose a half to a cause other than a player break, and blocks that need support inside an explosion, replayed against the
// executed 1.7.10 records (public/research/support-reference-108.json, written by tools/verify-support-108.mjs from the real jar; native classes akn BlockDoor, ajh BlockBed).
import { holdExplosionPops, releaseExplosionPops } from "./explosion-pops.js";
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { World, REDSTONE_BLOCK } from "./world.js";
import { PISTON, STICKY_PISTON, PISTON_HEAD } from "./dispenser-piston.js";
import { fromOriginal, toOriginal } from "./block-registry.js";
import { itemFromOriginal } from "./region-import.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { explosionOutcome } from "./explosion.js";
import { JavaRandom } from "./java-random.js";

const ref = JSON.parse(readFileSync(new URL("../public/research/support-reference-108.json", import.meta.url), "utf8")).records;
const X = 60, Z = 60, Y0 = 10; // native (10, 64, 8) -> (60, 10, 60)
const orig = (mc, meta = 0) => fromOriginal(mc, meta);
function server() {
  const world = new World("b108-support");
  for (let x = 50; x <= 80; x++) for (let z = 55; z <= 75; z++) for (let y = 9; y <= 20; y++) world.put(x, y, z, y === 9 ? 3 : 0, 0, false);
  world.spawn = () => ({ x: 64.5, y: 10, z: 64.5 });
  return new DedicatedSimulation({}, { world, gameMode: "survival", mobs: false });
}
function floor(s) {
  const w = s.world;
  for (let x = 50; x <= 72; x++) for (let z = 52; z <= 68; z++) { w.put(x, Y0 - 1, z, 3, 0, false); w.put(x, Y0, z, 3, 0, false); }
}
function place(s, mc, meta, x, y, z) { const o = orig(mc, meta); s.world.put(x, y, z, o.id, o.meta, false); }
const dropKeys = (s) => s.items.items.map((e) => `${e.stack.id}:${e.stack.count}:${e.stack.damage || 0}`).sort();
const expectDrops = (r) => r.drops.map((d) => { const [id, n, dmg] = d.split(":").map(Number); const it = itemFromOriginal(id, dmg); return `${it.id}:${n}:${it.damage || 0}`; }).sort();
// the cells of the record's own block kind(s), as "dx,dy,dz:origId:meta" relative to the native pair cell
const cellsOf = (kinds, get, getMeta) => { const out = []; for (let x = 56; x <= 64; x++) for (let y = 10; y <= 14; y++) for (let z = 58; z <= 63; z++) { const o = toOriginal(get(x, y, z), getMeta(x, y, z)); if (o && kinds.includes(o[0])) out.push(`${x - X + 10},${y - Y0 + 64},${z - Z + 8}:${o[0]}:${o[1]}`); } return out.sort(); };
const refCells = (r, kinds) => r.cells.filter((c) => kinds.includes(Number(c.split(":")[1]))).sort();
function check(r, s, kinds, what) {
  assert.deepEqual(cellsOf(kinds, (x, y, z) => s.world.get(x, y, z), (x, y, z) => s.world.getMeta(x, y, z)), refCells(r, kinds), `${what}: ${r.name} ${r.kind} cells`);
  assert.deepEqual(dropKeys(s), expectDrops(r), `${what}: ${r.name} ${r.kind} drops`);
}
const named = (kind, re) => ref.filter((r) => r.kind === kind && re.test(r.name));
const SPOTS = { door: { a: [X, Y0 + 2, Z], b: [X, Y0 + 1, Z], under: [X, Y0, Z] }, bed: { a: [X, Y0 + 1, Z], b: [X, Y0 + 1, Z + 1], under: [X, Y0, Z] } };
const KINDS = { door64: [64], door71: [71], bed: [26] };
function build(r) {
  const s = server(); floor(s);
  if (r.kind === "bed") { place(s, 26, 0, X, Y0 + 1, Z); place(s, 26, 8, X, Y0 + 1, Z + 1); }
  else { const id = r.kind === "door64" ? 64 : 71; place(s, id, 0, X, Y0 + 1, Z); place(s, id, 8, X, Y0 + 2, Z); }
  return s;
}
function apply(s, r) {
  const w = s.world, sp = SPOTS[r.kind === "bed" ? "bed" : "door"];
  let m;
  if ((m = /^setBlock air (a|b)$/.exec(r.name))) w.set(...sp[m[1]], 0, true, 0);
  else if (r.name === "under air") w.set(...sp.under, 0, true, 0);
  else if ((m = /^explosion ([ab,]+|under) seed (\d)$/.exec(r.name))) {
    const rand = new JavaRandom(BigInt(m[2])), cells = m[1] === "under" ? [sp.under] : m[1].split(",").map((n) => sp[n]);
    const out = explosionOutcome(w, cells, 4, rand);
    for (const d of out.drops) s.items.items.push({ stack: { id: d.id, count: 1, damage: d.damage || 0 } });
    for (const b of out.broken) w.set(b.x, b.y, b.z, 0, true, 0);
    return rand.nextInt();
  } else if ((m = /^(piston push|sticky retract) y(\d+) dz(\d)$/.exec(r.name))) {
    const py = Number(m[2]) - 54, pz = Z + Number(m[3]);
    if (m[1] === "piston push") { w.put(X - 1, py, pz, PISTON, 5, false); w.put(X - 1, py, pz - 1, REDSTONE_BLOCK, 0, false); s.redstone.placed?.(X - 1, py, pz - 1); s.redstone.notifyBlocksOfNeighborChange?.(X - 1, py, pz - 1, 0); }
    else { w.put(X - 2, py, pz, STICKY_PISTON, 13, false); w.put(X - 1, py, pz, PISTON_HEAD, 13, false); s.redstone.placed?.(X - 2, py, pz); s.redstone.notifyBlocksOfNeighborChange?.(X - 2, py, pz, 0); }
  } else if (r.name === "piston push under") {
    w.put(X - 1, Y0, Z, PISTON, 5, false); w.put(X + 1, Y0, Z, 0, 0, false); w.put(X - 1, Y0, Z - 1, REDSTONE_BLOCK, 0, false); s.redstone.placed?.(X - 1, Y0, Z - 1); s.redstone.notifyBlocksOfNeighborChange?.(X - 1, Y0, Z - 1, 0);
  } else if ((m = /^water at (\d),(\d+),(\d)$/.exec(r.name))) w.set(X + Number(m[1]), Number(m[2]) - 54, Z + Number(m[3]), orig(8, 0).id, true, 0);
  else throw new Error("unhandled " + r.name);
  return null;
}
for (const [label, kind] of [["wooden door", "door64"], ["iron door", "door71"], ["bed", "bed"]]) {
  test(`${label} losing a half: cells, drops and World.rand match the executed records (dedicated server)`, () => {
    const rs = named(kind, /./);
    assert.ok(rs.length >= 40);
    for (const r of rs) {
      const s = build(r), rng = apply(s, r);
      for (let i = 0; i < 40; i++) s.tick();
      check(r, s, KINDS[kind], "server");
      if (rng !== null) assert.equal(rng, r.rng, `${r.name} ${kind} World.rand draws`);
    }
  });
}

// ---- blocks that need support inside an explosion (item 2) ----
// [record kind, original id, original meta, support]: "floor" is the stone under the block, "west" the stone beside a button, farmland / sand are the block under a crop / sugar cane.
const PLANTS = [
  ["flower", 38, 0, "floor"], ["dandelion", 37, 0, "floor"], ["tallgrass", 31, 1, "floor", true], ["deadbush", 32, 0, "floor"], ["sapling", 6, 0, "floor"], ["torch", 50, 5, "floor"],
  ["wire", 55, 0, "floor"], ["wheat7", 59, 7, "farm", true], ["wheat0", 59, 0, "farm", true], ["carrot7", 141, 7, "farm", true], ["potato7", 142, 7, "farm", true], ["snow", 78, 0, "floor"],
  ["cactus", 81, 0, "floor"], ["reeds", 83, 0, "sand"], ["lever", 69, 5, "floor"], ["button", 77, 1, "west"], ["carpet", 171, 0, "floor"], ["plate", 70, 0, "floor"],
  ["mushroom", 39, 0, "floor"], ["lilypad", 111, 0, "floor"],
];
function buildPlant([, mc, meta, support]) {
  const s = server(); floor(s);
  if (support === "farm") place(s, 60, 7, X, Y0, Z);
  if (support === "sand") { place(s, 12, 0, X, Y0, Z); place(s, 8, 0, X + 1, Y0, Z); }
  if (support === "west") place(s, 1, 0, X - 1, Y0 + 1, Z);
  place(s, mc, meta, X, Y0 + 1, Z);
  return s;
}
test("supported blocks in an explosion: the neighbour pop before the block's own turn, drops and World.rand match the executed records (dedicated server)", () => {
  let n = 0;
  for (const p of PLANTS) {
    const [kind, mc, , support, loose] = p, supportCell = support === "west" ? [X - 1, Y0 + 1, Z] : [X, Y0, Z], plantCell = [X, Y0 + 1, Z];
    for (const r of ref.filter((q) => q.kind === kind && q.name.startsWith("explosion"))) {
      const [, list, , seed] = r.name.split(" "), s = buildPlant(p), rand = s.weather.random; // the server's World.rand: Trees.dropSapling draws its four floats from it too
      rand.setSeed(BigInt(seed));
      const cells = list.split(",").map((c) => (c === "s" ? supportCell : plantCell));
      const out = explosionOutcome(s.world, cells, 4, rand);
      for (const d of out.drops) s.items.items.push({ stack: { id: d.id, count: 1, damage: d.damage || 0 } });
      holdExplosionPops(s.world, out.pops); // b109: the cascade drew the sapling's four floats; the callers (server-mobs.js, explosion-simulation.js) hold the pops around the apply loop
      for (const b of out.broken) s.world.set(b.x, b.y, b.z, 0, true, 0);
      releaseExplosionPops(s.world);
      const what = `${r.name} ${kind}`, after = rand.nextInt(); // before any tick: the tick's own random-tick draws share the Random
      assert.equal(after, r.rng, `${what} World.rand draws`);
      for (let i = 0; i < 3; i++) s.tick();
      assert.deepEqual(cellsOf([mc], (x, y, z) => s.world.get(x, y, z), (x, y, z) => s.world.getMeta(x, y, z)), refCells(r, [mc]), `${what} cells`);
      if (!loose) assert.deepEqual(dropKeys(s), expectDrops(r), `${what} drops`);
      n++;
    }
  }
  assert.equal(n, PLANTS.length * 32);
});

// Single player wires the same Doors and Beds watchers (main.js) around explosionOutcome's broken cells.
import { Doors } from "./doors-panes.js";
import { Beds } from "./bed.js";
test("single player (Doors, Beds watchers): explosion lists on doors and beds match the executed records", () => {
  let n = 0;
  for (const kind of ["door64", "door71", "bed"]) for (const r of named(kind, /^explosion/)) {
    const world = new World("b108-solo"), got = [];
    for (let x = 50; x <= 70; x++) for (let z = 55; z <= 70; z++) for (let y = 9; y <= 14; y++) world.put(x, y, z, y <= Y0 ? 3 : 0, 0, false);
    const drop = (stacks) => got.push(...stacks.map((d) => `${d.id}:${d.count}:${d.damage || 0}`));
    new Doors(world, { drop }).watch(); new Beds(world, { drop }).watch();
    const s = { world };
    if (kind === "bed") { place(s, 26, 0, X, Y0 + 1, Z); place(s, 26, 8, X, Y0 + 1, Z + 1); }
    else { const id = kind === "door64" ? 64 : 71; place(s, id, 0, X, Y0 + 1, Z); place(s, id, 8, X, Y0 + 2, Z); }
    const m = /^explosion ([ab,]+|under) seed (\d)$/.exec(r.name), sp = SPOTS[kind === "bed" ? "bed" : "door"], rand = new JavaRandom(BigInt(m[2]));
    const out = explosionOutcome(world, (m[1] === "under" ? ["under"] : m[1].split(",")).map((c) => sp[c]), 4, rand);
    for (const d of out.drops) got.push(`${d.id}:1:${d.damage || 0}`);
    for (const b of out.broken) world.set(b.x, b.y, b.z, 0, true, 0);
    assert.deepEqual(cellsOf(KINDS[kind], (x, y, z) => world.get(x, y, z), (x, y, z) => world.getMeta(x, y, z)), refCells(r, KINDS[kind]), `${r.name} ${kind} cells`);
    assert.deepEqual(got.sort(), expectDrops(r), `${r.name} ${kind} drops`);
    assert.equal(rand.nextInt(), r.rng, `${r.name} ${kind} World.rand draws`);
    n++;
  }
  assert.ok(n >= 100);
});
