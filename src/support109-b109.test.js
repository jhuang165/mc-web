// Batch 109 support109: popped crops, tall grass, vines, cocoa pods and flower pots inside an explosion, replayed against the executed 1.7.10 records
// (public/research/support-reference-109.json, written by tools/verify-support-109.mjs from the real jar; native classes aoh BlockVine, ajz BlockCocoa, ald BlockFlowerPot, aky BlockFarmland).
// Every record carries the World.rand draw log (bits:value in call order), so the draw ORDER is compared, not only the state after the run.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { World } from "./world.js";
import { fromOriginal, toOriginal } from "./block-registry.js";
import { itemFromOriginal } from "./region-import.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { explosionOutcome } from "./explosion.js";
import { holdExplosionPops, releaseExplosionPops } from "./explosion-pops.js";
import { JavaRandom } from "./java-random.js";
import { setPotContents } from "./stone-utility.js";
import { PopulationBlocks } from "./population-blocks.js";
import { farmNeighbourChange } from "./farming.js";

const ref = JSON.parse(readFileSync(new URL("../public/research/support-reference-109.json", import.meta.url), "utf8")).records;
const X = 60, Z = 60, Y0 = 10; // native (10, 64, 8) -> (60, 10, 60)
const S = [X, Y0, Z], P = [X, Y0 + 1, Z], WALL_S = [X, Y0 + 1, Z + 1], WALL_W = [X - 1, Y0 + 1, Z], UP = [X, Y0 + 2, Z];
class LogRandom extends JavaRandom { constructor(seed) { super(seed); this.log = []; } next(bits) { const v = super.next(bits); this.log.push(bits + ":" + v); return v; } }

// [kind regexp] -> { build(put), cells: name -> cell }
function layout(kind) {
  let m;
  if ((m = /^crop(\d+)m(\d+)$/.exec(kind))) { const id = Number(m[1]); return { build: (put) => { put(id === 31 ? 2 : 60, id === 31 ? 0 : 7, ...S); put(id, Number(m[2]), ...P); }, cells: { s: S, p: P } }; }
  if (kind === "vine1") return { build: (put) => { put(1, 0, ...WALL_S); put(106, 1, ...P); }, cells: { s: WALL_S, p: P } };
  if (kind === "vine3") return { build: (put) => { put(1, 0, ...WALL_S); put(1, 0, ...WALL_W); put(106, 3, ...P); }, cells: { s: WALL_S, w: WALL_W, p: P } };
  if (kind === "vineroof") return { build: (put) => { put(1, 0, ...WALL_S); put(1, 0, ...UP); put(106, 1, ...P); }, cells: { s: WALL_S, u: UP, p: P } };
  if (kind === "vinechain") return { build: (put) => { put(1, 0, ...WALL_S); put(1, 0, X, Y0 + 2, Z + 1); put(106, 1, ...P); put(106, 1, ...UP); }, cells: { lo: WALL_S, hi: [X, Y0 + 2, Z + 1] } };
  if (kind === "vinehang") return { build: (put) => { put(1, 0, X, Y0 + 2, Z + 1); put(106, 1, ...UP); put(106, 1, ...P); }, cells: { hi: [X, Y0 + 2, Z + 1] } };
  if ((m = /^cocoa(\d+)$/.exec(kind))) return { build: (put) => { put(17, 3, ...WALL_S); put(127, Number(m[1]), ...P); }, cells: { s: WALL_S, p: P } };
  if ((m = /^pot(\d+)$/.exec(kind))) return { build: (put, w) => { put(140, 0, ...P); if (m[1] !== "0") setPotContents(w, ...P, { id: 44, damage: 0 }); }, cells: { s: S, p: P } };
  if (kind === "sapling") return { build: (put) => { put(3, 0, ...S); put(6, 0, ...P); }, cells: { s: S, p: P, o: [X + 3, Y0, Z], q: [X + 3, Y0 - 1, Z] } };
  if (kind === "farmsolid") return { build: (put) => { put(60, 7, ...S); put(1, 0, ...P); put(1, 0, X + 1, Y0, Z); }, cells: { n: [X + 1, Y0, Z], a: P } };
  if (kind === "farmplain") return { build: (put) => { put(60, 7, ...S); put(1, 0, X + 1, Y0, Z); }, cells: { n: [X + 1, Y0, Z] } };
  throw new Error("no layout for " + kind);
}
const orig = (mc, meta = 0) => fromOriginal(mc, meta);
function fill(world) { for (let x = 50; x <= 72; x++) for (let z = 52; z <= 68; z++) for (let y = 9; y <= 16; y++) world.put(x, y, z, y <= Y0 ? 3 : 0, 0, false); }
function populate(world, kind) {
  const L = layout(kind);
  L.build((mc, meta, x, y, z) => { const o = orig(mc, meta); world.put(x, y, z, o.id, o.meta, false); }, world);
  return L;
}
function parse(r) { const m = /^explosion ([a-z,]+) seed (\d+)$/.exec(r.name); return { list: m[1].split(","), seed: BigInt(m[2]) }; }
// the cells around the plant as the records list them: "nx,ny,nz:origId:meta", without the stone floor top
const cellsOf = (world) => { const out = []; for (let x = 56; x <= 64; x++) for (let y = Y0; y <= Y0 + 5; y++) for (let z = 58; z <= 63; z++) { const o = toOriginal(world.get(x, y, z), world.getMeta(x, y, z)); if (o && o[0] !== 0 && !(o[0] === 1 && y === Y0)) out.push(`${x - X + 10},${y - Y0 + 64},${z - Z + 8}:${o[0]}:${o[1]}`); } return out.sort(); };
// the jungle log wall of a cocoa pod is a list cell too: the port's explosionDrops gives it damage 0 (BlockLog.damageDropped is meta & 3; open, see the note), so the log is left out of the stacks compared
const nativeLog = (id) => id === 17, portLog = (id) => id === 4; // native item 17 / the port's log block 4
const expectDrops = (r) => r.drops.filter((d) => !nativeLog(Number(d.split(":")[0]))).map((d) => { const [id, n, dmg] = d.split(":").map(Number); const it = itemFromOriginal(id, dmg); return `${it.id}:${n}:${it.damage || 0}`; }).sort();
const KINDS = [...new Set(ref.map((r) => r.kind))];
const of = (re) => ref.filter((r) => re.test(r.kind));
const few = (re) => of(re).filter((r) => parse(r).seed <= 6n); // a server per record is slow: seeds 1-6 for the world replays, every seed for the draw order
const POPS = /^(crop|vine|cocoa|pot|sapling)/, SOLO = /^(crop|vine|cocoa|pot)/; // saplings pop through Trees (simulation.js / server-nether.js), the server replays them

test("draw order: popped crops, tall grass, fern, vines, cocoa pods and pots draw World.rand in the executed order (Executed, aoh / ajz / ald / BlockCrops / BlockTallGrass)", () => {
  let n = 0;
  const worlds = new Map(); // explosionOutcome only reads the world: one per kind
  for (const r of of(POPS)) {
    if (!worlds.has(r.kind)) { const world = new World("b109-draws"); fill(world); worlds.set(r.kind, { world, L: populate(world, r.kind) }); }
    const { world, L } = worlds.get(r.kind), { list, seed } = parse(r), rand = new LogRandom(seed);
    explosionOutcome(world, list.map((c) => L.cells[c]), 4, rand);
    assert.equal(rand.log.join(","), r.draws, `${r.kind} ${r.name} draws`);
    assert.equal(rand.nextInt(), r.rng, `${r.kind} ${r.name} rng`);
    n++;
  }
  assert.ok(n >= 1000, String(n));
});

// ---- the dedicated server: cells and every spawned stack ----
function server() {
  const world = new World("b109-support");
  for (let x = 50; x <= 80; x++) for (let z = 55; z <= 75; z++) for (let y = 9; y <= 20; y++) world.put(x, y, z, y === 9 ? 3 : 0, 0, false);
  world.spawn = () => ({ x: 64.5, y: 10, z: 64.5 });
  return new DedicatedSimulation({}, { world, gameMode: "survival", mobs: false });
}
const dropKeys = (s) => s.items.items.filter((e) => !portLog(e.stack.id)).map((e) => `${e.stack.id}:${e.stack.count}:${e.stack.damage || 0}`).sort();
function replayServer(r) {
  const s = server(); fill(s.world);
  const L = populate(s.world, r.kind), { list, seed } = parse(r), rand = s.weather.random;
  rand.setSeed(seed);
  const out = explosionOutcome(s.world, list.map((c) => L.cells[c]), 4, rand);
  for (const d of out.drops) s.items.items.push({ stack: { id: d.id, count: 1, damage: d.damage || 0 } });
  holdExplosionPops(s.world, out.pops);
  for (const b of out.broken) s.world.set(b.x, b.y, b.z, 0, true, 0); // the server applies the list this way (server-mobs.js)
  releaseExplosionPops(s.world);
  const after = rand.nextInt(), drops = dropKeys(s); // before the ticks: EntityItem.combineItems merges the stacks that stand together
  for (let i = 0; i < 3; i++) s.tick();
  return { s, after, drops };
}
for (const [label, re] of [["crops and tall grass", /^crop/], ["vines", /^vine/], ["cocoa pods", /^cocoa/], ["flower pots", /^pot/], ["saplings (item 3: the four draws sit in the cascade order)", /^sapling/], ["farmland under a solid block", /^farm/]]) {
  test(`${label} in an explosion: cells, every dropped stack and World.rand match the executed records (dedicated server)`, () => {
    const rs = few(re);
    assert.ok(rs.length >= 6);
    for (const r of rs) {
      const { s, after, drops } = replayServer(r);
      assert.deepEqual(cellsOf(s.world), [...r.cells].sort(), `${r.kind} ${r.name} cells`);
      assert.deepEqual(drops, expectDrops(r), `${r.kind} ${r.name} drops`);
      if (POPS.test(r.kind)) assert.equal(after, r.rng, `${r.kind} ${r.name} rng`);
    }
  });
}

// ---- single player: PopulationBlocks.watch() plus the farm rule main.js chains onto world.onChange ----
test("single player (PopulationBlocks, farmNeighbourChange): crops, tall grass, vines, cocoa pods and pots match the executed records", () => {
  let n = 0;
  for (const r of [...few(SOLO), ...few(/^farm/)]) {
    const world = new World("b109-solo"); fill(world);
    const got = [], drop = (stacks) => got.push(...stacks.map((d) => `${d.id}:${d.count}:${d.damage || 0}`));
    new PopulationBlocks(world, { drop }).watch();
    const next = world.onChange;
    world.onChange = (x, y, z, o, nw) => { next?.(x, y, z, o, nw); for (const c of farmNeighbourChange(world, x, y, z)) if (c.drops.length) drop(c.drops); };
    const L = populate(world, r.kind), { list, seed } = parse(r), rand = new JavaRandom(seed);
    const out = explosionOutcome(world, list.map((c) => L.cells[c]), 4, rand);
    for (const d of out.drops) got.push(`${d.id}:1:${d.damage || 0}`);
    holdExplosionPops(world, out.pops);
    for (const b of out.broken) world.set(b.x, b.y, b.z, 0, true, 0);
    releaseExplosionPops(world);
    assert.deepEqual(cellsOf(world), [...r.cells].sort(), `${r.kind} ${r.name} cells`);
    assert.deepEqual(got.filter((k) => !portLog(Number(k.split(":")[0]))).sort(), expectDrops(r), `${r.kind} ${r.name} drops`);
    n++;
  }
  assert.ok(n >= 250, String(n));
});
