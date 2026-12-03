// b105 spcopy105: a primed TNT the player lit and left in a dimension he went away from keeps its placer. Natively `oi.a(mw, int)` (transferPlayerToDimension) has no `new mw`: the
// EntityPlayerMP is the same object, and xw (EntityTNTPrimed) keeps its placer field while the world stays loaded; only a disk save (Fuse only) forgets it. The stash is a saved
// record, so the placer (and the old body of a respawned player) travels in it and the away run blasts as that placer.
import { test } from "node:test";
import assert from "node:assert/strict";
import { populationBlockMapperReady } from "./population-world.js";
import { runAway, stateColumns, awayPlan } from "./away-world.js";
import { saveTntPlacer, loadTntPlacer } from "./projectiles.js";

await populationBlockMapperReady;
const STONE = 3;
const floorChunks = (cols) => cols.map(([x, z]) => {
  const blocks = new Uint8Array(65536), meta = new Uint8Array(65536);
  for (let lx = 0; lx < 16; lx++) for (let lz = 0; lz < 16; lz++) for (let y = 0; y <= 10; y++) blocks[(lx * 16 + lz) * 256 + y] = STONE;
  return { x, z, blocks, meta };
});
const base = { seed: "away", biome: "javaStreamed", worldType: "flat", worldSpawn: [0, 64, 0] };
const pig = (id, x) => ({ id, type: "pig", x, y: 11, z: 7.5, vx: 0, vy: 0, vz: 0, yaw: 0, health: 4, onGround: true });
const tnt = (extra = {}) => ({ x: 5.5, y: 11, z: 5.5, vx: 0, vy: 0, vz: 0, fuse: 20, ...extra });
const deadBody = { position: { x: 5.5, y: 11, z: 20.5 }, survival: { creative: false, held: null, health: 0 } };
const run = (root, ticks, trace) => {
  const cols = stateColumns(root);
  return runAway({ ...awayPlan(root, cols, ticks), chunks: floorChunks(cols), records: [], ...(trace ? { trace } : {}) });
};

test("spcopy105: the stash record keeps `placer` and the old body; a real load drops them", () => {
  const t = { placer: "player", placerBody: { corpseOf: "player", dead: true, position: { x: 1, y: 2, z: 3 }, survival: { creative: true, held: { id: 276, count: 1, damage: 0 }, health: 0 } } };
  const rec = saveTntPlacer(t);
  assert.equal(rec.placer, "player");
  assert.deepEqual(rec.placerBody.position, { x: 1, y: 2, z: 3 });
  const back = loadTntPlacer(JSON.parse(JSON.stringify(rec)));
  assert.equal(back.placer, "player");
  assert.equal(back.placerBody.dead, true);
  assert.equal(back.placerBody.survival.creative, true);
  assert.deepEqual(loadTntPlacer(rec, false), {}, "EntityTNTPrimed writes only Fuse: a disk load has no placer");
  assert.deepEqual(saveTntPlacer({ placer: null }), {});
  assert.deepEqual(saveTntPlacer({ placer: { type: "skeleton" } }), {}, "a mob placer is not a saved reference");
  assert.equal(saveTntPlacer({ placer: "player" }).placerBody, undefined, "a living placer has no body");
});

test("spcopy105: a stashed TNT with the old body as placer credits the player (XP orb from the pig) and a placer-less one does not", async () => {
  const withBody = await run({ ...base, entities: [pig("mob-1", 5.5)], tnt: [tnt({ placer: "player", placerBody: deadBody })] }, 60);
  const without = await run({ ...base, entities: [pig("mob-1", 5.5)], tnt: [tnt()] }, 60);
  assert.equal(withBody.entities.mobs.length, 0, "the pig died in the blast");
  assert.ok(withBody.entities.xpOrbs.length > 0, "recentlyHit: the placer got the kill, so the pig gave experience");
  assert.equal(without.entities.xpOrbs.length, 0, "no placer: no player kill, no experience");
});

test("spcopy105: a living placer (trace of the player in the other dimension) credits the kill too; no trace stays placer-less", async () => {
  const trace = { samples: [[0, -1, 100, 70, 100]], states: [] };
  const live = await run({ ...base, entities: [pig("mob-1", 5.5)], tnt: [tnt({ placer: "player" })] }, 60, trace);
  assert.ok(live.entities.xpOrbs.length > 0, "the shadow player is the attacker");
  const untraced = await run({ ...base, entities: [pig("mob-1", 5.5)], tnt: [tnt({ placer: "player" })] }, 60);
  assert.equal(untraced.entities.xpOrbs.length, 0, "no position to blast from: as before");
});

test("spcopy105: a TNT still burning at the end of the run keeps placer and body in its returned record", async () => {
  const r = await run({ ...base, tnt: [tnt({ fuse: 3000, placer: "player", placerBody: deadBody }), tnt({ fuse: 3000, x: 9.5, placer: "player" })] }, 100);
  assert.equal(r.entities.tnt.length, 2);
  const [a, b] = [r.entities.tnt.find((t) => t.placerBody), r.entities.tnt.find((t) => !t.placerBody)];
  assert.equal(a.placer, "player");
  assert.equal(a.placerBody.position.z, 20.5);
  assert.equal(b.placer, "player");
});
