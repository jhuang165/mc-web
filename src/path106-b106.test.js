// b106 path106: replays public/research/path106-reference.json (tools/probes/PathProbe106.java, the unchanged 1.7.10 PathFinder ayg
// on original block ids and metadata) through src/pathfinding.js: the cell test of every block and the gap, door, trapdoor, fence gate and rail scenarios.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PathFinder, PathPoint, getVerticalOffset } from "./pathfinding.js";
import { fromOriginal } from "./block-registry.js";
const reference = JSON.parse(await readFile(new URL("../public/research/path106-reference.json", import.meta.url)));
const cache = new Map();
// original id and metadata -> the port's cell, or null when the port has no block for it (or only an inexact one).
function cellFor(id, meta) {
  const key = id * 16 + meta;
  if (!cache.has(key)) {
    let r = null;
    if (id === 0) r = { id: 0, meta: 0, exact: true };
    else if (id === 1) r = fromOriginal(1, 0);
    else r = fromOriginal(id, meta);
    cache.set(key, r);
  }
  return cache.get(key);
}
// The probe's floor and wall are original stone (1), which fromOriginal maps to the port's stone.
const STONE = fromOriginal(1, 0).id;
function worldFrom(boxes) {
  const lookup = (x, y, z) => {
    let hit = null;
    for (const b of boxes) if (x >= b[0] && x <= b[3] && y >= b[1] && y <= b[4] && z >= b[2] && z <= b[5]) hit = b;
    if (!hit) return { id: 0, meta: 0 };
    if (hit[6] === 1) return { id: STONE, meta: 0 };
    const c = cellFor(hit[6], hit[7]);
    return c ? { id: c.id, meta: c.meta } : { id: STONE, meta: 0 };
  };
  return { get: (x, y, z) => lookup(x, y, z).id, getMeta: (x, y, z) => lookup(x, y, z).meta };
}
// The path finder reads the metadata of doors, trapdoors and fence gates only; for every other id an inexact conversion (a wall torch stored as a standing one) keeps the classification.
const META_DEPENDENT = new Set([64, 71, 96, 107]);
const representable = (boxes) => boxes.every((b) => b[6] <= 1 || (cellFor(b[6], b[7]) && (cellFor(b[6], b[7]).exact || !META_DEPENDENT.has(b[6]))));
const cells = reference.cases.filter((c) => c.case === "cell");
const paths = reference.cases.filter((c) => c.case === "path");
const walker = { x: 10.5, y: 33, z: 10.5, inLava: false };
const stoneFloor = [[-100, -10, -100, 100, 0, 100, 1, 0]];
test("every block and metadata gets the original's getVerticalOffset code", () => {
  const bad = [];
  let checked = 0;
  const one = new PathPoint(1, 1, 1);
  for (const c of cells) {
    const boxes = [[-100, 22, -100, 100, 32, 100, 1, 0], [0, 33, 0, 0, 33, 0, c.id, c.meta]];
    if (c.below[0] >= 0) boxes.push([0, 32, 0, 0, 32, 0, c.below[0], c.below[1]]);
    if (c.above[0] >= 0) boxes.push([0, 34, 0, 0, 34, 0, c.above[0], c.above[1]]);
    if (!representable(boxes)) continue;
    checked++;
    const w = worldFrom(boxes);
    const got = {
      code: getVerticalOffset(walker, 0, 33, 0, one, false, false, true, w),
      avoid: getVerticalOffset(walker, 0, 33, 0, one, true, false, true, w),
      noOpen: getVerticalOffset(walker, 0, 33, 0, one, false, false, false, w),
      breakDoors: getVerticalOffset(walker, 0, 33, 0, one, false, true, true, w),
      breakNoOpen: getVerticalOffset(walker, 0, 33, 0, one, false, true, false, w),
    };
    for (const k of Object.keys(got)) if (got[k] !== c[k]) bad.push(`${c.id}:${c.meta} ${k} port ${got[k]} native ${c[k]}`);
  }
  assert.ok(checked > 2600, `only ${checked} cells representable`);
  assert.deepEqual(bad, []);
});
test("the PathFinder takes the original's path through or around every probed block", () => {
  assert.ok(paths.length >= 300);
  const bad = [];
  let checked = 0;
  for (const c of paths) {
    if (!representable(c.world)) continue;
    checked++;
    const f = c.flags, w = worldFrom(c.world);
    const finder = new PathFinder(w, f.openDoors, f.breakDoors, f.avoidsWater, f.canSwim);
    const e = { ...c.entity, maxSafePointTries: () => 3 };
    const path = finder.createEntityPathToBlock(e, ...c.target.block, c.range);
    const got = path && path.points.map((p) => [p.x, p.y, p.z]);
    if (JSON.stringify(got) !== JSON.stringify(c.path)) bad.push(`${c.name} port ${got && got.length} native ${c.path && c.path.length}`);
  }
  assert.ok(checked > 330, `only ${checked} scenarios representable`);
  assert.deepEqual(bad, []);
});
test("the named native rules the records pin (executed)", () => {
  const len = (name) => paths.find((c) => c.name === name).path.length;
  const direct = len("gap-1-0") ;
  // Through the gap: snow layer, carpet, torch, pressure plate, sign, nether portal, open wooden door, open trapdoor-free closed trapdoor, open fence gate.
  for (const n of ["gap-78-0", "gap-171-0", "gap-50-0", "gap-70-0", "gap-63-0", "gap-90-0", "gap-51-0", "state-96-0", "state-107-4", "door-64-4-hinge0"]) assert.ok(len(n) < 12, n);
  // Around: slabs, stairs, fences, walls, closed gate, open trapdoor, closed doors, rails off the rail, iron bars, cake, bed.
  for (const n of ["gap-85-0", "gap-139-0", "state-107-0", "state-96-4", "door-64-0-hinge0", "door-71-0-hinge0", "gap-101-0", "gap-92-0", "gap-26-0", "rail-wall-66-off", "state-44-0", "state-44-8", "state-53-0"]) assert.ok(len(n) > 12, n);
  assert.ok(direct > 12, "the stone gap is a wall");
  // Doors: the wooden door's flags (openDoors false refuses even an open door, breakDoors passes a closed one); the iron door answers its open bit only.
  assert.ok(len("door-64-4-noopen") > 12 && len("door-64-0-break") < 12 && len("door-64-0-break-noopen") > 12);
  assert.ok(len("door-71-0-break") > 12 && len("door-71-4-noopen") < 12 && len("door-71-4-break-noopen") < 12);
  // Rails: a mob standing on the rail line walks the whole line and crosses the rail wall.
  assert.ok(len("rail-wall-66-on") < 12 && len("rail-row-66-on") < 12);
});
