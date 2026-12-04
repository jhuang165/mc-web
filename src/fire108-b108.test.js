// Batch 108 fire108: BlockFire's humid branch (World.isBlockHighHumidity, ahb.z -> BiomeGenBase.isHighHumidity, ahu.f) read from the
// world's biome map, and the difficulty every fire adapter reads (World.difficultySetting, ahb.r).
// Reference: public/research/fire-humidity-reference.json (tools/probes/Fire108Probe.java, the unchanged 1.7.10 classes).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JavaRandom } from "./lighting.js";
import { Weather } from "./weather.js";
import { World, FIRE } from "./world.js";
import { Fire, isBlockHighHumidity, updateTick, tryCatchFire } from "./fire.js";
import { getBiome } from "./java-biomes.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";

const ref = JSON.parse(await readFile(new URL("../public/research/fire-humidity-reference.json", import.meta.url)));
const NATIVE = { 5: 7, 18: 5, 35: 19 }; // planks, leaves, wool: 1.7.10 id -> this build

// A real Fire adapter over a World whose biome map answers `biomeAt` with the given slot; edits are logged in the probe's format.
function rig(biome, seed, { humid } = {}) {
  const world = new World("fire108", "meadow");
  for (let x = 0; x < 10; x++) for (let z = 0; z < 10; z++) for (let y = 0; y < 13; y++) world.set(x, y, z, 0, false);
  if (biome !== null) world.biomeAt = () => getBiome(biome);
  const weather = new Weather({ random: new JavaRandom(seed), lcg: 1 });
  const fire = new Fire(world, { weather: () => weather });
  const ops = [];
  const L = Object.create(fire.L, {
    setBlock: { value: (x, y, z, b, m = 0) => { ops.push(`s,${x},${y},${z},${b === FIRE ? 51 : b},${m}`); world.set(x, y, z, b, true, m); } },
    setAir: { value: (x, y, z) => { ops.push(`a,${x},${y},${z}`); world.set(x, y, z, 0); } },
    setMeta: { value: (x, y, z, m) => { ops.push(`m,${x},${y},${z},${m}`); world.put(x, y, z, world.get(x, y, z), m); } },
    schedule: { value: (x, y, z, d) => { ops.push(`t,${x},${y},${z},${d}`); } },
    ...(humid ? { humid: { value: humid } } : {}),
  });
  return { world, weather, fire, L, ops };
}
const cells = [[4, 3, 4, 5], [5, 3, 4, 5], [3, 3, 4, 5], [4, 3, 5, 5], [4, 3, 3, 5], [5, 4, 4, 5], [3, 4, 4, 18], [4, 4, 5, 35], [4, 4, 3, 5], [4, 5, 4, 5], [5, 5, 4, 18], [3, 5, 4, 5], [4, 5, 5, 35], [4, 5, 3, 5]];
function replay(t, humid) {
  const { world, weather, L, ops } = rig(t.biome, t.seed * 31 + t.age, { humid });
  for (const [x, y, z, id] of cells) world.set(x, y, z, NATIVE[id], false);
  world.set(4, 4, 4, FIRE, false, t.age);
  updateTick(L, 4, 4, 4);
  return { ops, next: weather.random.nextInt(1000000) };
}

test("the probe's humid biomes are the slots with rainfall above 0.85, and the port's biome table agrees", () => {
  const humid = ref.biomes.filter((b) => b.humid).map((b) => b.id);
  assert.deepEqual(humid, [6, 14, 15, 21, 22, 134, 149]); // Executed: ahu.f over every slot; also ahb.z (worldHumid)
  for (const b of ref.biomes) {
    assert.equal(b.worldHumid, b.humid);
    const port = getBiome(b.id);
    assert.ok(port, `slot ${b.id}`);
    assert.equal(port.rainfall, Math.fround(b.rainfall), `rainfall of ${b.id}`);
    assert.equal(isBlockHighHumidity({ biomeAt: () => port }, 0, 0), b.humid, `humid ${b.id}`);
  }
});

test("a finite preset world has no biome map and no humid column; the adapter reads the column's biome", () => {
  assert.equal(isBlockHighHumidity({}, 3, 3), false);
  const { fire } = rig(21, 1), dry = rig(1, 1).fire, none = rig(null, 1).fire;
  assert.equal(fire.L.humid(4, 4, 4), true);
  assert.equal(dry.L.humid(4, 4, 4), false);
  assert.equal(none.L.humid(4, 4, 4), false);
  const w = new World("fire108b", "meadow");
  w.biomeAt = (x, z) => getBiome(x < 0 ? 21 : 1); // per column, as World.getBiomeGenForCoords(x, z)
  const f = new Fire(w, { weather: () => new Weather() });
  assert.equal(f.L.humid(-1, 64, 0), true);
  assert.equal(f.L.humid(1, 64, 0), false);
});

test("BlockFire.updateTick replays the executed records for every biome slot through the real adapter", () => {
  assert.equal(ref.ticks.length, 732);
  let humidOps = 0;
  for (const t of ref.ticks) {
    const got = replay(t);
    assert.deepEqual(got.ops, t.ops, `biome ${t.biome} age ${t.age} seed ${t.seed}`);
    assert.equal(got.next, t.next, `random after biome ${t.biome} age ${t.age} seed ${t.seed}`);
    if (ref.biomes.find((b) => b.id === t.biome).humid) humidOps++;
  }
  assert.equal(humidOps, 7 * 12);
});

test("the humid and dry records differ (the fixtures reach the -50 and the halving)", () => {
  const key = (t) => `${t.age},${t.seed}`, by = (id) => new Map(ref.ticks.filter((t) => t.biome === id).map((t) => [key(t), JSON.stringify([t.ops, t.next])]));
  const jungle = by(21), plains = by(1);
  const differing = [...jungle].filter(([k, v]) => plains.get(k) !== v).length;
  assert.ok(differing >= 6, `${differing}`);
  assert.deepEqual([...by(22)], [...jungle], "jungle hills are as humid as the jungle");
});

test("tryCatchFire's chance is 300 dry and 250 humid: the executed burn counts", () => {
  for (const row of ref.catch) {
    const { world, weather, L, ops } = rig(1, 77);
    weather.random = new JavaRandom(77);
    let burnt = 0, fires = 0;
    for (let i = 0; i < row.rolls; i++) {
      world.set(5, 4, 4, 7, false);
      ops.length = 0;
      tryCatchFire(L, 5, 4, 4, row.chance, row.age);
      if (ops.length) { burnt++; if (ops[0].startsWith("s,")) fires++; }
    }
    assert.deepEqual([burnt, fires], [row.burnt, row.fires], `chance ${row.chance} age ${row.age}`);
  }
  const by = (c, a) => ref.catch.find((r) => r.chance === c && r.age === a).burnt;
  assert.ok(by(250, 0) > by(300, 0) && by(250, 8) > by(300, 8), "the humid chance burns more often (lower bound of the roll)");
});

test("a humid biome halves the spread chance and takes 50 off the neighbour chance in the adapter", () => {
  // Port-read of BlockFire.updateTick: h = humid ? -50 : 0 on the six tryCatchFire chances; the 3x3x6 spread chance is halved.
  const a = replay({ biome: 1, age: 0, seed: 3 }), b = replay({ biome: 1, age: 0, seed: 3 }, () => true);
  assert.notDeepEqual(a.ops, b.ops);
});

test("the Nether dimension's fire reads the server's difficulty, not a fixed Normal (World.difficultySetting)", { timeout: 120000 }, () => {
  const s = new DedicatedSimulation({}, { world: new World("fire108-mp"), gameMode: "creative", mobs: false });
  const n = s.dimensions.nether ?? s.dimensions.ensureNether?.();
  assert.ok(n?.fire, "the Nether runtime has its Fire");
  s.difficulty = 3;
  assert.equal(n.fire.L.difficulty, 3);
  s.difficulty = 0;
  assert.equal(n.fire.L.difficulty, 0);
  assert.equal(s.fire.L.difficulty, 0, "the Overworld fire already followed it");
});
