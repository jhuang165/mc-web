// b107 spcopy107: in the away run a mob hurt by the player's stashed TNT keeps the placer as its revenge target even though he is in another dimension (EntityAIHurtByTarget reads
// the target's isEntityAlive, coordinates and squared distance, never its world), so it walks to his coordinates; a dead placer gives no target. Executed reference:
// public/research/spcopy107-revenge-reference.json (VillageFightProbe b107-* records on the unchanged 1.7.10 classes).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { populationBlockMapperReady } from "./population-world.js";
import { runAway, stateColumns, awayPlan } from "./away-world.js";
import { JavaRandom } from "./java-random.js";

await populationBlockMapperReady;
const STONE = 3;
const floorChunks = (cols) => cols.map(([x, z]) => {
  const blocks = new Uint8Array(65536), meta = new Uint8Array(65536);
  for (let lx = 0; lx < 16; lx++) for (let lz = 0; lz < 16; lz++) for (let y = 0; y <= 10; y++) blocks[(lx * 16 + lz) * 256 + y] = STONE;
  return { x, z, blocks, meta };
});
const base = { seed: "away", biome: "javaStreamed", worldType: "flat", worldSpawn: [0, 64, 0], difficulty: 2 };
const zombie = { id: "mob-1", type: "zombie", x: 10.5, y: 11, z: 5.5, vx: 0, vy: 0, vz: 0, yaw: 0, health: 20, onGround: true };
const tnt = (extra = {}) => ({ x: 5.5, y: 11, z: 5.5, vx: 0, vy: 0, vz: 0, fuse: 20, placer: "player", ...extra });
// b108 lead: the zombie's Entity.rand is an unseeded Random (natively too; entities.js entityRandom seeds it from Math.random), so its wander or the blast could leave it west of
// x 11 or dead on some runs (the batch 108 full run met x 9.59). Each run draws Math.random from one fixed seed, so every run gives the same outcome.
const SEED = 107;
const run = async (root, ticks, trace) => {
  const cols = stateColumns(root), was = Math.random, rand = new JavaRandom(SEED);
  Math.random = () => rand.nextDouble();
  try { return await runAway({ ...awayPlan(root, cols, ticks), chunks: floorChunks(cols), records: [], ...(trace ? { trace } : {}) }); } finally { Math.random = was; }
};
const vit = (health) => [health, 20, 5, 0, []];
const at = (x, z) => ({ samples: [[0, -1, x, 11, z, vit(20)]], states: [] });
// The zombie stands 5 blocks from the blast (it keeps 4 health), at night, and is read after 80 ticks: a hit zombie that wanders (no target) is still within a few blocks of x 11.5.
const zombieAfter = async (trace, ticks = 80) => {
  const r = await run({ ...base, player: { time: 18000 }, entities: [zombie], tnt: [tnt()] }, ticks, trace);
  return r.entities.mobs.find((m) => m.id === "mob-1");
};

test("spcopy107: a zombie hurt by the TNT of a placer in range walks to the placer's coordinates in another dimension", async () => {
  const z = await zombieAfter(at(-12.5, 5.5));
  assert.ok(z && z.health > 0, "the zombie survives the blast");
  assert.ok(z.x < 10, "it walked west toward the placer at x -12.5 (x now " + z?.x + ")");
});

test("spcopy107: a placer beyond the follow range (40) starts no pursuit", async () => {
  const z = await zombieAfter(at(-60.5, 5.5));
  assert.ok(z && z.health > 0);
  assert.ok(z.x > 11, "no walk to the far placer (x now " + z?.x + ")");
});

test("spcopy107: no trace, or a placer who died in the trace before the blast, gives no revenge target", async () => {
  const untraced = await zombieAfter(null);
  assert.ok(untraced.x > 11, "no trace: no target (x " + untraced.x + ")");
  const dead = await zombieAfter({ samples: [[0, -1, -12.5, 11, 5.5, vit(20)], [10, -1, -12.5, 11, 5.5, vit(0)]], states: [] });
  assert.ok(dead.x > 11, "a dead placer is no target (x " + dead.x + ")");
});

// Executed (1.7.10 classes, VillageFightProbe): the facts the port above follows. Row: [x, z, health, attack target, revenge target, player health].
const ref = JSON.parse(readFileSync(new URL("../public/research/spcopy107-revenge-reference.json", import.meta.url), "utf8")).records;
const rec = (name) => ref.find((r) => r.name === name);
test("spcopy107 reference: a placer in another dimension is a revenge target for 100 ticks; his coordinates decide the pursuit", () => {
  for (const d of [8, 20, 35]) {
    const r = rec("b107-otherdim-" + d).rows;
    assert.deepEqual([r[5][3], r[5][4]], [-1, 1], "the hit sets the revenge target in tick 5; the target task takes it the next tick");
    assert.deepEqual([r[6][3], r[6][4], r[100][3], r[104][4], r[105][4]], [1, 1, 1, 1, -1], "attack target 1 from tick 6, revenge until 104, cleared at 105 (hit + 100)");
  }
  for (const d of [39, 41, 45, 60]) {
    const r = rec("b107-otherdim-" + d).rows;
    assert.equal(r[6][3], 1, "set for one check");
    assert.equal(r[7][3], -1, "EntityAITarget.continueExecuting drops it: beyond the follow range (squared distance) from the next tick");
    assert.equal(r[50][3], -1);
    assert.equal(r[50][4], 1, "the revenge target itself stays its 100 ticks");
  }
});
test("spcopy107 reference: a dead placer is no revenge target and starts no pursuit; leaving range drops the target and it is not re-taken", () => {
  for (const d of [8, 20, 35, 60]) for (const kind of ["dead-same-", "dead-otherdim-"]) {
    const rows = rec("b107-" + kind + d).rows;
    assert.ok(rows.every((x) => x[3] === -1 && x[4] === -1), kind + d);
  }
  const away = rec("b107-otherdim-walk-away").rows;
  assert.deepEqual([away[19][3], away[20][3], away[104][4], away[120][3], away[200][3]], [1, -1, 1, -1, -1], "out of range at tick 20; HurtByTarget needs a NEW revenge timer, so the walk back (tick 120) re-takes nothing");
  const back = rec("b107-otherdim-return").rows;
  assert.equal(back[104][3], 1, "back in World.playerEntities at tick 40, the zombie's own target search has him");
});
test("spcopy107 reference: a zombie reaching the placer's coordinates in another dimension attacks him (native); the port does not deliver that damage", () => {
  const r = rec("b107-otherdim-8").rows;
  assert.equal(r.findIndex((x) => x[5] < 1000), 98, "player health first drops at tick 98 although he is in another WorldServer");
});
