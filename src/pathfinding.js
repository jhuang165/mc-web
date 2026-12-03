// Minecraft Java 1.7.10 path finding, ported from the decoded classes PathPoint
// (aye), Path (ayd, the binary heap), PathEntity (ayf), PathFinder (ayg) and
// PathNavigate (vv). See public/research/pathfinding.md for the obfuscated names,
// what is ported and the deliberate deviations (a node cap and a search budget).
import { isPlant, WEB, LADDER, REEDS, FENCE, SNOW_LAYER, IRON_DOOR } from "./world.js";
import { FENCE_GATE, TRAPDOOR, COBBLE_WALL } from "./shaped-blocks.js";
import { NETHER_FENCE } from "./nether-blocks.js";
import { isDoor, doorPassable } from "./doors-panes.js";
import { toOriginal } from "./block-registry.js";
import { pathCell, safeTries, setPathKinds, beginPathSearch, endPathSearch, KIND_CONTINUE, KIND_WATER, KIND_LAVA, KIND_FENCE, KIND_SOLID, KIND_OTHER } from "./mpperf80-fast.js";
import { fast92, fail92 } from "./mpperf92-fast.js"; // b92 mpperf92: a shared PathFinder and a pooled memo page table
const f = Math.fround;
const WATER = 10, LAVA = 42;
const floor = Math.floor;
// MathHelper.floor_float (qh.d) / ceiling_float (qh.f).
const floorFloat = (v) => { const i = Math.trunc(v); return v < i ? i - 1 : i; };
const ceilFloat = (v) => { const i = Math.trunc(v); return v > i ? i + 1 : i; };

// PathPoint.makeHash (aye.a(III)I).
export function makeHash(x, y, z) {
  return (((y & 255) | ((x & 32767) << 8) | ((z & 32767) << 24) | (x < 0 ? 0x80000000 : 0) | (z < 0 ? 0x8000 : 0)) | 0);
}
// PathPoint (aye): `cost` is e (distance from the start), `heuristic` f, `total` g,
// `index` d (heap slot, -1 when not queued), `previous` h, `visited` i.
export class PathPoint {
  constructor(x, y, z) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.hash = makeHash(x, y, z);
    this.index = -1;
    this.cost = 0;
    this.heuristic = 0;
    this.total = 0;
    this.previous = null;
    this.visited = false;
    this.slot = -1;
  }
  // aye.a(aye): the float euclidean distance.
  distanceTo(o) {
    const a = f(o.x - this.x), b = f(o.y - this.y), c = f(o.z - this.z);
    return f(Math.sqrt(f(f(f(a * a) + f(b * b)) + f(c * c))));
  }
  // aye.b(aye): the float squared distance. PathFinder's cost and heuristic use this one.
  distanceToSquared(o) {
    const a = f(o.x - this.x), b = f(o.y - this.y), c = f(o.z - this.z);
    return f(f(f(a * a) + f(b * b)) + f(c * c));
  }
  equals(o) {
    return o instanceof PathPoint && this.hash === o.hash && this.x === o.x && this.y === o.y && this.z === o.z;
  }
  isAssigned() {
    return this.index >= 0;
  }
  toString() {
    return this.x + ", " + this.y + ", " + this.z;
  }
}
// Path (ayd): a zero-based binary min-heap on PathPoint.total, growing by doubling
// from 1024 slots; adding a point that is already queued throws "OW KNOWS!".
export class Path {
  constructor() {
    this.points = new Array(1024).fill(null);
    this.count = 0;
  }
  addPoint(p) {
    if (p.index >= 0) throw new Error("OW KNOWS!");
    if (this.count === this.points.length) {
      const bigger = new Array(this.count << 1).fill(null);
      for (let i = 0; i < this.count; i++) bigger[i] = this.points[i];
      this.points = bigger;
    }
    this.points[this.count] = p;
    p.index = this.count;
    this.sortBack(this.count++);
    return p;
  }
  clearPath() {
    this.count = 0;
  }
  dequeue() {
    const top = this.points[0];
    this.points[0] = this.points[--this.count];
    this.points[this.count] = null;
    if (this.count > 0) this.sortForward(0);
    top.index = -1;
    return top;
  }
  changeDistance(p, total) {
    const old = p.total;
    p.total = total;
    if (total < old) this.sortBack(p.index);
    else this.sortForward(p.index);
  }
  sortBack(i) {
    const p = this.points[i], t = p.total;
    while (i > 0) {
      const parent = (i - 1) >> 1, q = this.points[parent];
      if (!(t < q.total)) break;
      this.points[i] = q;
      q.index = i;
      i = parent;
    }
    this.points[i] = p;
    p.index = i;
  }
  sortForward(i) {
    const p = this.points[i], t = p.total;
    for (;;) {
      const l = 1 + (i << 1), r = l + 1;
      if (l >= this.count) break;
      const lp = this.points[l], lt = lp.total;
      let rp = null, rt = Infinity;
      if (r < this.count) {
        rp = this.points[r];
        rt = rp.total;
      }
      if (lt < rt) {
        if (!(lt < t)) break;
        this.points[i] = lp;
        lp.index = i;
        i = l;
      } else {
        if (!(rt < t)) break;
        this.points[i] = rp;
        rp.index = i;
        i = r;
      }
    }
    this.points[i] = p;
    p.index = i;
  }
  isPathEmpty() {
    return this.count === 0;
  }
}
// PathEntity (ayf). `width` is the float width of the entity the path was found for
// at use time (getVectorFromIndex reads the entity).
export class PathEntity {
  constructor(points) {
    this.points = points;
    this.index = 0;
    this.length = points.length;
  }
  incrementPathIndex() {
    this.index++;
  }
  isFinished() {
    return this.index >= this.length;
  }
  getFinalPathPoint() {
    return this.length > 0 ? this.points[this.length - 1] : null;
  }
  getPathPointFromIndex(i) {
    return this.points[i];
  }
  // ayf.a(sa, int): the point's block corner moved by half the (int)(width + 1) footprint.
  getVectorFromIndex(entity, i) {
    const p = this.points[i], half = Math.trunc(f(entity.width + 1)) * 0.5;
    return { x: p.x + half, y: p.y, z: p.z + half };
  }
  getPosition(entity) {
    return this.getVectorFromIndex(entity, this.index);
  }
  isSamePath(other) {
    if (!other || other.points.length !== this.points.length) return false;
    for (let i = 0; i < this.points.length; i++) {
      const a = this.points[i], b = other.points[i];
      if (a.x !== b.x || a.y !== b.y || a.z !== b.z) return false;
    }
    return true;
  }
  isDestinationSame(v) {
    const p = this.getFinalPathPoint();
    return p ? p.x === floor(v.x) && p.z === floor(v.z) : false;
  }
}
// Block descriptions for the PathFinder: the Material and the Block properties it
// reads. `passable` is Block.getBlocksMovement (aji.b(Lahl;III)Z); BlockLiquid
// overrides it to `material != lava`. The game has no doors, fences, trapdoors or
// rails yet; the flags exist so those branches are ported and testable.
// b106 path106: the original block ids whose getBlocksMovement (b(ahl,III)Z) is true in every metadata and that are not liquids, doors, trapdoors, gates or rails
// (executed: public/research/path106-reference.json, the sweep of ayg's cell test over every registered id and metadata). Two ways to get there: Block's default
// !material.blocksMovement (plants, torches, snow layer, carpet, portals, fire, vines, ladders, redstone wire, repeaters, comparators, levers, buttons, skulls,
// flower pots, lily pad, cocoa, tripwire, hooks, stems, cobweb, sugar cane, double plants), and the explicit `true` overrides: BlockBasePressurePlate (ajd: stone,
// wood, light and heavy weighted plates) and BlockSign (ank: standing and wall sign).
const PASSABLE_ORIGINAL = new Set([6, 30, 31, 32, 37, 38, 39, 40, 50, 51, 55, 59, 63, 65, 68, 69, 70, 72, 75, 76, 77, 78, 83, 90, 93, 94, 104, 105, 106, 111, 115, 119, 127, 131, 132, 140, 141, 142, 143, 144, 147, 148, 149, 150, 171, 175]);
// BlockRail (amy), powered rail (amt), detector rail (aki) and activator rail (157): getBlocksMovement is true but renderType 9 is tested first in ayg.a, so a mob that is not on a rail
// (its own cell or the cell under it) gets -3 for every rail cell it would enter.
const RAIL_ORIGINAL = new Set([27, 28, 66, 157]);
const RAIL_LIKE = { passable: true, renderType: 9 };
export function defaultClassify(id) {
  if (id === 0) return { air: true, passable: true };
  if (id === WATER) return { water: true, passable: true };
  if (id === LAVA) return { lava: true, passable: false };
  const original = toOriginal(id, 0)?.[0];
  if (RAIL_ORIGINAL.has(original)) return RAIL_LIKE;
  if (PASSABLE_ORIGINAL.has(original)) return { passable: true };
  // Material.circuits (torch, ladder) and webs do not block movement.
  // b105 mobrec105: BlockSnow (ann) does not override Block.getBlocksMovement (bytecode-read: only Block.b(ahl,III), !material.blocksMovement), and Material.snow (a MaterialLogic) does not block, so a snow layer of any height is clear (executed: a snow golem walks on through its own trail).
  if (id === 20 || id === WEB || id === LADDER || id === REEDS || id === SNOW_LAYER || isPlant(id)) return { passable: true };
  return { passable: false };
}
const classifyCache = new Map();
// BlockDoor.getBlocksMovement reads the metadata (an open door lets mobs through), so doors are classified per cell.
// Batch 33: the other blocks whose PathFinder answer is not the default solid one (all bytecode-read, then confirmed by the b33 village fight records):
// BlockTrapDoor.getBlocksMovement (aoe.b) is "not open" (metadata bit 2), so a closed trapdoor is clear with a trapdoor in the way and an open one is -4;
// BlockFenceGate.getBlocksMovement (ala.b) is the open bit; fences (renderType 11, also the nether fence) and cobblestone walls (renderType 32) and a closed
// gate answer -3, which also forbids the jump over them in getSafePoint.
const FENCE_LIKE = { passable: false, renderType: 11 }, WALL_LIKE = { passable: false, renderType: 32 };
const cachedClassify = (id, world, x, y, z) => {
  // ayg.a names only ajn.ao (the wooden door) for the openDoors and breakDoors flags; an iron door answers its open bit alone.
  if (isDoor(id)) return id === IRON_DOOR ? { ironDoor: true, passable: !!world && doorPassable(world, x, y, z) } : { door: true, passable: !!world && doorPassable(world, x, y, z) };
  if (id === TRAPDOOR) return { trapdoor: true, passable: !((world?.getMeta?.(x, y, z) ?? 0) & 4) };
  if (id === FENCE_GATE) return { fenceGate: true, passable: ((world?.getMeta?.(x, y, z) ?? 0) & 4) !== 0 };
  if (id === FENCE || id === NETHER_FENCE) return FENCE_LIKE;
  if (id === COBBLE_WALL) return WALL_LIKE;
  let c = classifyCache.get(id);
  if (!c) classifyCache.set(id, (c = defaultClassify(id)));
  return c;
};
// b80 mpperf80: what getVerticalOffset's loop does with a cell of this id under cachedClassify, for ids whose answer needs no metadata (mpperf80-fast.js pathCell).
// Rails (renderType 9, b106 path106) are KIND_OTHER: the answer needs the entity position.
setPathKinds((id) => {
  if (isDoor(id) || id === TRAPDOOR || id === FENCE_GATE) return KIND_OTHER;
  const b = cachedClassify(id, null, 0, 0, 0);
  if (b.door || b.trapdoor || b.fenceGate || (b.renderType | 0) === 9) return KIND_OTHER;
  if (b.air) return KIND_CONTINUE;
  if (b.water) return b.passable ? KIND_WATER : KIND_OTHER;
  if (b.passable) return KIND_CONTINUE;
  if ((b.renderType | 0) === 11 || (b.renderType | 0) === 32) return KIND_FENCE;
  if (b.lava) return KIND_LAVA;
  return KIND_SOLID;
});
// PathFinder.func_82565_a (ayg.a static, 8 arguments): how an entity of `size` (a
// PathPoint of the (int)(width+1) footprint) fares standing at the corner x, y, z.
// 1 clear, 2 clear with water or a trapdoor in the way, 0 blocked, -1 water to avoid,
// -2 lava, -3 fence/wall/rail, -4 trapdoor.
export function getVerticalOffset(entity, x, y, z, size, avoidWater, breakDoors, openDoors, world, classify = cachedClassify) {
  let flag = false;
  for (let i = x; i < x + size.x; i++)
    for (let j = y; j < y + size.y; j++)
      for (let k = z; k < z + size.z; k++) {
        const id = world.get(i, j, k), b = classify(id, world, i, j, k);
        if (b.air) continue;
        if (b.trapdoor) flag = true;
        else if (b.water) {
          if (avoidWater) return -1;
          flag = true;
        } else if (!openDoors && b.door) return 0;
        const renderType = b.renderType | 0;
        if (renderType === 9) {
          const here = classify(world.get(floor(entity.x), floor(entity.y), floor(entity.z))).renderType;
          if (here === 9) continue;
          if (classify(world.get(floor(entity.x), floor(entity.y) - 1, floor(entity.z))).renderType === 9) continue;
          return -3;
        }
        if (b.passable) continue;
        if (breakDoors && b.door) continue;
        if (renderType === 11 || b.fenceGate || renderType === 32) return -3;
        if (b.trapdoor) return -4;
        if (b.lava) {
          if (entity.inLava) continue;
          return -2;
        }
        return 0;
      }
  return flag ? 2 : 1;
}
// PathFinder (ayg). The constructor takes (world, openDoors e, breakDoors f,
// avoidsWater g, canSwim h) like the original; `entity` supplies x/y/z (minX, minY and
// minZ are x - width/2, y and z - width/2), width, height, inWater, inLava and
// maxSafePointTries() (sw.ax).
// Deviations from the original: `maxNodes` stops a search that has expanded that many
// points (the original has no cap and a wall-less 40 block range expands about 70000).
// The original floors the entity's stored bounding box minimum; the port rebuilds it as position - width / 2, which for an entity pressed against a block
// face (the box edge is exactly an integer) can land an ulp below it and floor into the block next door. An edge within 1e-9 of an integer is that integer.
const floorEdge = (v) => { const r = Math.round(v); return Math.abs(v - r) < 1e-9 ? r : floor(v); };
// ChunkCache (ahr), bytecode-read and then pinned by the b34 records: World.getEntityPathToXYZ / getPathEntityToEntity give the PathFinder a ChunkCache of radius
// (int)(range + 8) / (int)(range + 16) around the entity, but the only reads the PathFinder makes through it are the swimming start loop (water above the start). Every
// open/blocked test (ayg.a static, func_82565_a) reads entity.worldObj directly (invokevirtual ahb.a), so the search is NOT bounded by the cache region: walls beyond it still
// count. The only bound is the follow-range sphere around the target. The probe still builds the real cache (b34 records, field `chunkCache`) and the port needs nothing.
const copyPoint = (p) => {
  const c = new PathPoint(p.x, p.y, p.z);
  c.cost = p.cost;
  c.heuristic = p.heuristic;
  c.total = p.total;
  return c;
};
const store = { pts: [], n: 0, table: new Array(1 << 12).fill(null), mask: (1 << 12) - 1, shift: 20 };
function growTable(st) {
  const size = st.table.length << 1, bits = 31 - Math.clz32(size);
  st.table = new Array(size).fill(null);
  st.mask = size - 1;
  st.shift = 32 - bits;
  for (let i = 0; i < st.n; i++) {
    const p = st.pts[i];
    let slot = Math.imul(p.hash, 0x9e3779b1) >>> st.shift;
    while (st.table[slot] !== null) slot = (slot + 1) & st.mask;
    st.table[slot] = p;
    p.slot = slot;
  }
}
const pagePool = [], memoPool = new Map();
const takePage = () => pagePool.pop() || new Int8Array(4096).fill(127);
let sharedFinder = null;
export class PathFinder {
  constructor(world, openDoors, breakDoors, avoidsWater, canSwim, options = {}) {
    this.world = world;
    this.openDoors = openDoors;
    this.breakDoors = breakDoors;
    this.avoidsWater = avoidsWater;
    this.canSwim = canSwim;
    this.classify = options.classify || cachedClassify;
    this.maxNodes = options.maxNodes ?? Infinity;
    this.path = new Path();
    this.pointCount = 0;
    this.pathOptions = new Array(32).fill(null);
    this.expanded = 0;
    this.memo = null;
  }
  // ahb.getEntityPathToXYZ / getPathEntityToEntity are the world-level entry points.
  createEntityPathToEntity(entity, target, range) {
    return this.createEntityPathTo(entity, target.x, target.minY ?? target.y, target.z, range);
  }
  createEntityPathToBlock(entity, x, y, z, range) {
    return this.createEntityPathTo(entity, f(f(x) + f(0.5)), f(f(y) + f(0.5)), f(f(z) + f(0.5)), range);
  }
  createEntityPathTo(entity, tx, ty, tz, range) {
    this.path.clearPath();
    this.resetPoints();
    let avoids = this.avoidsWater, y;
    const feet = entity.y, half = f(entity.width / 2);
    if (this.canSwim && entity.inWater) {
      y = Math.trunc(feet);
      for (let id = this.world.get(floor(entity.x), y, floor(entity.z)); id === WATER; id = this.world.get(floor(entity.x), y, floor(entity.z))) y++;
      avoids = this.avoidsWater;
      this.avoidsWater = false;
    } else y = floor(feet + 0.5);
    const start = this.openPoint(floorEdge(entity.x - half), y, floorEdge(entity.z - half));
    const end = this.openPoint(floor(tx - half), floor(ty), floor(tz - half));
    const size = new PathPoint(floorFloat(f(entity.width + 1)), floorFloat(f(entity.height + 1)), floorFloat(f(entity.width + 1)));
    const t0 = searchObserver ? performance.now() : 0;
    this.beginMemo(end, range);
    let result;
    try { result = this.addToPath(entity, start, end, size, range); } finally { this.endMemo(); }
    this.avoidsWater = avoids;
    if (searchObserver) searchObserver({ finder: this, entity, range, end: [end.x, end.y, end.z], points: this.pointCount, expanded: this.expanded, found: result !== null, ms: performance.now() - t0 });
    return result;
  }
  addToPath(entity, start, end, size, range) {
    start.cost = 0;
    start.heuristic = start.distanceToSquared(end);
    start.total = start.heuristic;
    this.path.clearPath();
    this.path.addPoint(start);
    let closest = start;
    this.expanded = 0;
    while (!this.path.isPathEmpty()) {
      const cur = this.path.dequeue();
      if (cur.equals(end)) return this.createEntityPath(start, end);
      if (cur.distanceToSquared(end) < closest.distanceToSquared(end)) closest = cur;
      cur.visited = true;
      if (++this.expanded > this.maxNodes) break;
      const n = this.findPathOptions(entity, cur, size, end, range);
      for (let i = 0; i < n; i++) {
        const next = this.pathOptions[i], g = f(cur.cost + cur.distanceToSquared(next));
        if (!next.isAssigned() || g < next.cost) {
          next.previous = cur;
          next.cost = g;
          next.heuristic = next.distanceToSquared(end);
          if (next.isAssigned()) this.path.changeDistance(next, f(next.cost + next.heuristic));
          else {
            next.total = f(next.cost + next.heuristic);
            this.path.addPoint(next);
          }
        }
      }
    }
    return closest === start ? null : this.createEntityPath(start, closest);
  }
  // ayg.b: the four horizontal neighbours (+z, -x, +x, -z), a one block jump allowed
  // only when the cell above can be entered; kept when unvisited and within range.
  findPathOptions(entity, cur, size, end, range) {
    let jump = 0;
    if (this.verticalOffset(entity, cur.x, cur.y + 1, cur.z, size) === 1) jump = 1;
    const a = this.safePoint(entity, cur.x, cur.y, cur.z + 1, size, jump),
      b = this.safePoint(entity, cur.x - 1, cur.y, cur.z, size, jump),
      c = this.safePoint(entity, cur.x + 1, cur.y, cur.z, size, jump),
      d = this.safePoint(entity, cur.x, cur.y, cur.z - 1, size, jump);
    const opts = this.pathOptions;
    let n = 0;
    if (a !== null && !a.visited && a.distanceTo(end) < range) opts[n++] = a;
    if (b !== null && !b.visited && b.distanceTo(end) < range) opts[n++] = b;
    if (c !== null && !c.visited && c.distanceTo(end) < range) opts[n++] = c;
    if (d !== null && !d.visited && d.distanceTo(end) < range) opts[n++] = d;
    return n;
  }
  // ayg.a(sa, III aye, int): getSafePoint.
  safePoint(entity, x, y, z, size, jump) {
    let point = null;
    const v = this.verticalOffset(entity, x, y, z, size);
    if (v === 2) return this.openPoint(x, y, z);
    if (v === 1) point = this.openPoint(x, y, z);
    if (point === null && jump > 0 && v !== -3 && v !== -4 && this.verticalOffset(entity, x, y + jump, z, size) === 1) {
      point = this.openPoint(x, y + jump, z);
      y += jump;
    }
    if (point !== null) {
      let fall = 0, below = 0;
      while (y > 0) {
        below = this.verticalOffset(entity, x, y - 1, z, size);
        if (this.avoidsWater && below === -1) return null;
        if (below !== 1) break;
        if (fall++ >= safeTries(this, entity)) return null;
        y--;
        if (y > 0) point = this.openPoint(x, y, z);
      }
      if (below === -2) return null;
    }
    return point;
  }
  verticalOffset(entity, x, y, z, size) {
    const m = this.memo;
    if (m !== null) {
      const px = ((x - m.ox) >> 4) >>> 0, py = ((y - m.oy) >> 4) >>> 0, pz = ((z - m.oz) >> 4) >>> 0;
      if (px < m.nx && py < m.ny && pz < m.nz) {
        const slot = (px * m.ny + py) * m.nz + pz;
        let page = m.pages[slot];
        if (page === null) {
          page = m.pages[slot] = takePage();
          m.used.push(page);
          if (m.slots !== null) m.slots.push(slot);
        }
        const i = ((x - m.ox) & 15) | (((z - m.oz) & 15) << 4) | (((y - m.oy) & 15) << 8);
        let v = page[i];
        if (v === 127) v = page[i] = pathCell(entity, x, y, z, size, this.avoidsWater, this.breakDoors, this.openDoors, this.world, this.classify, cachedClassify, getVerticalOffset);
        return v;
      }
    }
    return pathCell(entity, x, y, z, size, this.avoidsWater, this.breakDoors, this.openDoors, this.world, this.classify, cachedClassify, getVerticalOffset);
  }
  // Per-search cache of the cell test over a page table centred on the target (the search never leaves the follow-range sphere by more than a step or a fall).
  // Nothing the test reads changes during one search, so a cached answer equals a fresh one.
  beginMemo(end, range) {
    const r = Math.min(Math.ceil(range) + 24, 400);
    const ox = end.x - r, oy = end.y - r, oz = end.z - r;
    const n = ((2 * r) >> 4) + 2;
    if (fast92.mode === "off") this.memo = { ox, oy, oz, nx: n, ny: n, nz: n, pages: new Array(n * n * n).fill(null), used: [], slots: null };
    else { // b92 mpperf92: the page table of an earlier search of this size (endMemo nulled the slots it used)
      let m = memoPool.get(n);
      if (m === undefined || m.busy) { // none of this size yet, or one is open (a search inside a search): a new table; the first of a size is kept
        const made = { ox, oy, oz, nx: n, ny: n, nz: n, pages: new Array(n * n * n).fill(null), used: [], slots: [], busy: true };
        if (m === undefined) memoPool.set(n, made);
        m = made;
      } else { m.ox = ox; m.oy = oy; m.oz = oz; m.busy = true; }
      if (fast92.mode === "verify" && (m.used.length !== 0 || m.slots.length !== 0 || m.pages.length !== n * n * n || m.pages.some((x) => x !== null))) fail92("memo table");
      this.memo = m;
    }
    this.tries = undefined; // b80 mpperf80: safeTries asks the entity once per search (only while a memo is open)
    beginPathSearch(this.world);
  }
  endMemo() {
    const m = this.memo;
    this.memo = null;
    endPathSearch();
    if (m) {
      for (const page of m.used) { page.fill(127); pagePool.push(page); }
      if (m.slots !== null) { for (const k of m.slots) m.pages[k] = null; m.slots.length = 0; m.used.length = 0; m.busy = false; }
    }
  }
  // ayg.a(III): the point of the (x, y, z) hash (the original's IntHashMap, keyed by the hash alone), created on first use. The points live in a module level pool
  // and an open addressing table (the same lookups as a Map keyed by the hash, with no per-search allocation); a returned PathEntity holds copies.
  openPoint(x, y, z) {
    const hash = makeHash(x, y, z), st = store;
    let slot = Math.imul(hash, 0x9e3779b1) >>> st.shift;
    for (;;) {
      const p = st.table[slot];
      if (p === null) break;
      if (p.hash === hash) return p;
      slot = (slot + 1) & st.mask;
    }
    let p;
    if (st.n < st.pts.length) {
      p = st.pts[st.n];
      p.x = x;
      p.y = y;
      p.z = z;
      p.hash = hash;
      p.index = -1;
      p.cost = 0;
      p.heuristic = 0;
      p.total = 0;
      p.previous = null;
      p.visited = false;
    } else st.pts.push((p = new PathPoint(x, y, z)));
    st.n++;
    this.pointCount = st.n;
    st.table[slot] = p;
    p.slot = slot;
    if (st.n * 2 > st.table.length) growTable(st);
    return p;
  }
  resetPoints() {
    const st = store;
    for (let i = 0; i < st.n; i++) st.table[st.pts[i].slot] = null;
    st.n = 0;
    this.pointCount = 0;
  }
  // ayg.a(aye, aye): the previous links from `end` back to `start` as a PathEntity.
  createEntityPath(start, end) {
    let n = 1;
    for (let p = end; p.previous; p = p.previous) n++;
    const points = new Array(n);
    let p = end, q = copyPoint(p);
    points[--n] = q;
    while (p.previous) {
      p = p.previous;
      const r = copyPoint(p);
      q.previous = r;
      points[--n] = q = r;
    }
    return new PathEntity(points);
  }
}

// The live port caps a search at LIVE_NODE_CAP expanded points (the original has no cap); a native replay lifts the cap for the navigators it builds.
// Benchmarks (Node on the dev laptop, node scripts in the batch 33/34 notes). The only native bound is the follow-range sphere around the target (the ChunkCache does not bound it, see the
// ChunkCache comment above), so a sealed target expands the walkable area inside that sphere: an open flat arena 769 points at range 16 (1.2 ms), 1220 at 20, 4988 at the zombie's 40
// (1.6 ms); terraced hills 731 / 1170 / 4969 (4.3 ms at range 40). Range 40 is the vanilla maximum (a zombie's random spawn bonus reaches about 45: 6400 points), so the old 6000 cap cut
// those searches short (a capped search returns the closest partial path, which differs from the original). the old 30000 was about 0.7-0.9 ms per 1000 points on stepped terrain (batch 33: 29894 points took 21 ms on terraced hills),
// far beyond any single-floor search and only reachable in multi-storey caves. The search cannot be split over ticks with identical results: the original runs it to completion inside one
// call, and a mob's next goal check depends on the path it returns.
// Batch 35 correction (native point counts, village-fight-b35-reference.json): a Hard zombie's range is NOT capped near 45. EntityZombie.onSpawnWithEgg adds a "Random zombie-spawn bonus" (operation 2, kept when
// d0 = nextDouble * 1.5 * local difficulty > 1) so followRange is (40 + bonus) * (1 + d0), about 80 to 130. A sealed target then floods a sphere of that radius: native 31191 points at range 100 on flat ground, 24461 in a
// four-storey structure at range 40, 33088 in a seven-storey tower. The old 30000 cap (batch 35, raised in batch 36) counted EXPANDED points (a tower search created 33088 points but expanded 28096), and is passed by range-100+ flat searches.
// Timing: about 1 ms per 1000 expanded points on typed-array terrain (a memoised verticalOffset was tried and was slower).
// Tests and benchmarks read every search's size (points created, as the native IntHashMap count), outcome and time through this hook.
let searchObserver = null;
export const setPathSearchObserver = (fn) => { const was = searchObserver; searchObserver = fn; return was; };
// Batch 36: the live cap is a backstop of 250000 expanded points, above every native search the game can roll: the largest follow range is about 156 (40 * 1.2 spawn bonus * 3.25 zombie bonus at local
// difficulty 1.5), whose flat sealed flood is about 55000 expanded points (60000 on hills); the b35 records reach 30686 (flat range 100) and 28167 (tower). A search that big
// costs about 15-25 ms in Node (see public/research/pathfinding.md). Only a flood far beyond any measured terrain is cut short, where the answer is the closest point of the truncated flood.
export const LIVE_NODE_CAP = 250000;
let nodeCap = LIVE_NODE_CAP;
export const setPathNodeCap = (n) => { const was = nodeCap; nodeCap = n; return was; };
export const getPathNodeCap = () => nodeCap;
// --- PathNavigate (vv) ---
// The navigator reads its entity through a small interface (all in Java units):
// x, y (feet, minY), z, width, height, inWater, inLava, onGround, moveHelper,
// followRange, world, isRidingChicken, maxSafePointTries().
// Per-tick search budget: the original runs an unbounded A* whenever a task asks; a
// shared counter lets EntityWorld spread the worst case over several ticks.
export class PathNavigate {
  constructor(entity, world, options = {}) {
    this.entity = entity;
    this.world = world;
    this.currentPath = null;
    this.speed = 0;
    this.totalTicks = 0;
    this.ticksAtLastPos = 0;
    this.lastPos = { x: 0, y: 0, z: 0 };
    this.noSunPath = false;
    this.canPassOpenDoors = true;
    this.canPassClosedDoors = false;
    this.avoidsWater = false;
    this.canSwim = false;
    this.followRange = options.followRange ?? 16;
    this.classify = options.classify || cachedClassify;
    this.maxNodes = options.maxNodes ?? nodeCap;
    this.budget = options.budget || null;
    this.searches = 0;
  }
  setAvoidsWater(v) {
    this.avoidsWater = v;
  }
  getAvoidsWater() {
    return this.avoidsWater;
  }
  setBreakDoors(v) {
    this.canPassClosedDoors = v;
  }
  setEnterDoors(v) {
    this.canPassOpenDoors = v;
  }
  setCanSwim(v) {
    this.canSwim = v;
  }
  getCanSwim() {
    return this.canSwim;
  }
  setAvoidSun(v) {
    this.noSunPath = v;
  }
  // vv.d: the follow-range attribute as a float.
  getPathSearchRange() {
    return f(this.followRange);
  }
  noPath() {
    return !this.currentPath || this.currentPath.isFinished();
  }
  getPath() {
    return this.currentPath;
  }
  clearPathEntity() {
    this.currentPath = null;
  }
  // vv.l: only entities on the ground, swimmers in liquid, or a zombie riding a chicken.
  canNavigate() {
    const e = this.entity;
    return e.onGround || (this.canSwim && (e.inWater || e.inLava)) || !!e.isRidingChicken;
  }
  finder() {
    if (fast92.mode !== "off") { // b92 mpperf92: the one shared finder, reset to what a new one holds, unless a search is open on it
      let pf = sharedFinder;
      const make = () => new PathFinder(this.world, this.canPassOpenDoors, this.canPassClosedDoors, this.avoidsWater, this.canSwim, { classify: this.classify, maxNodes: this.maxNodes });
      if (pf === null) pf = sharedFinder = make();
      else if (pf.memo !== null) return make();
      else {
        pf.world = this.world; pf.openDoors = this.canPassOpenDoors; pf.breakDoors = this.canPassClosedDoors; pf.avoidsWater = this.avoidsWater; pf.canSwim = this.canSwim;
        pf.classify = this.classify || cachedClassify; pf.maxNodes = this.maxNodes ?? Infinity; pf.path.count = 0; pf.pointCount = 0; pf.pathOptions.fill(null); pf.expanded = 0; pf.tries = undefined;
      }
      if (fast92.mode === "verify") {
        const ref = new PathFinder(this.world, this.canPassOpenDoors, this.canPassClosedDoors, this.avoidsWater, this.canSwim, { classify: this.classify, maxNodes: this.maxNodes });
        for (const k of ["world", "openDoors", "breakDoors", "avoidsWater", "canSwim", "classify", "maxNodes", "pointCount", "expanded", "memo"]) if (!Object.is(pf[k], ref[k])) fail92(`finder ${k}`);
        if (pf.path.count !== 0 || pf.pathOptions.length !== 32 || pf.pathOptions.some((x) => x !== null) || pf.tries !== undefined) fail92("finder state");
      }
      return pf;
    }
    return new PathFinder(this.world, this.canPassOpenDoors, this.canPassClosedDoors, this.avoidsWater, this.canSwim, { classify: this.classify, maxNodes: this.maxNodes });
  }
  // Spends one unit of the shared search budget; false when exhausted this tick.
  spend() {
    if (!this.budget) return true;
    if (this.budget.left <= 0) {
      this.budget.denied = (this.budget.denied || 0) + 1;
      return false;
    }
    this.budget.left--;
    return true;
  }
  getPathToXYZ(x, y, z) {
    if (!this.canNavigate() || !this.spend()) return null;
    this.searches++;
    return this.finder().createEntityPathToBlock(this.entity, floor(x), Math.trunc(y), floor(z), this.getPathSearchRange());
  }
  tryMoveToXYZ(x, y, z, speed) {
    return this.setPath(this.getPathToXYZ(floor(x), Math.trunc(y), floor(z)), speed);
  }
  // `unbudgeted`: the search is exempt from the port's per-tick budget (the original has none), for callers whose answer is a
  // verdict rather than movement (the golem's nearbyOnly canEasilyReach, where a denied search would read as unreachable).
  getPathToEntityLiving(target, unbudgeted = false) {
    if (!this.canNavigate() || (!unbudgeted && !this.spend())) return null;
    this.searches++;
    return this.finder().createEntityPathToEntity(this.entity, target, this.getPathSearchRange());
  }
  tryMoveToEntityLiving(target, speed) {
    const path = this.getPathToEntityLiving(target);
    return path ? this.setPath(path, speed) : false;
  }
  // vv.a(ayf, D): a path equal to the current one keeps the current object (and its progress).
  setPath(path, speed) {
    if (!path) {
      this.currentPath = null;
      return false;
    }
    if (!path.isSamePath(this.currentPath)) this.currentPath = path;
    if (this.noSunPath) this.removeSunnyPath();
    if (this.currentPath.length === 0) return false;
    this.speed = speed;
    const e = this.entity, v = { x: e.x, y: this.getPathableYPos(), z: e.z };
    this.ticksAtLastPos = this.totalTicks;
    this.lastPos = v;
    return true;
  }
  onUpdateNavigation() {
    this.totalTicks++;
    if (this.noPath()) return;
    if (this.canNavigate()) this.pathFollow();
    if (this.noPath()) return;
    const v = this.currentPath.getPosition(this.entity);
    this.entity.moveHelper.setMoveTo(v.x, v.y, v.z, this.speed);
  }
  // vv.j / k (getEntityPosition / getPathableYPos): the entity's y for path purposes; a swimmer rides up through water blocks. The dry case is
  // `(int)(boundingBox.minY + 0.5)`, a d2i cast that truncates towards zero (bytecode-read): below y 0 it differs from createEntityPathTo's floor.
  getPathableYPos() {
    const e = this.entity;
    if (!(e.inWater && this.canSwim)) return Math.trunc(e.y + 0.5);
    let y = Math.trunc(e.y), id = this.world.get(floor(e.x), y, floor(e.z)), n = 0;
    while (id === WATER) {
      y++;
      id = this.world.get(floor(e.x), y, floor(e.z));
      if (++n > 16) return Math.trunc(e.y);
    }
    return y;
  }
  pathFollow() {
    const e = this.entity, path = this.currentPath, here = { x: e.x, y: this.getPathableYPos(), z: e.z };
    let n = path.length;
    for (let i = path.index; i < path.length; i++)
      if (path.points[i].y !== Math.trunc(here.y)) {
        n = i;
        break;
      }
    const w = f(e.width * e.width);
    for (let i = path.index; i < n; i++) {
      const v = path.getVectorFromIndex(e, i), dx = here.x - v.x, dy = here.y - v.y, dz = here.z - v.z;
      if (dx * dx + dy * dy + dz * dz < w) path.index = i + 1;
    }
    const sx = ceilFloat(e.width), sy = Math.trunc(e.height) + 1, sz = sx;
    for (let i = n - 1; i >= path.index; i--)
      if (this.isDirectPathBetweenPoints(here, path.getVectorFromIndex(e, i), sx, sy, sz)) {
        path.index = i;
        break;
      }
    if (this.totalTicks - this.ticksAtLastPos > 100) {
      const dx = here.x - this.lastPos.x, dy = here.y - this.lastPos.y, dz = here.z - this.lastPos.z;
      if (dx * dx + dy * dy + dz * dz < 2.25) this.clearPathEntity();
      this.ticksAtLastPos = this.totalTicks;
      this.lastPos = here;
    }
  }
  // vv.a(azw, azw, III): a grid walk from `from` to `to` along the footprint; every
  // cell crossed must be clear and have footing.
  isDirectPathBetweenPoints(from, to, sx, sy, sz) {
    let i = floor(from.x), j = floor(from.z);
    let dx = to.x - from.x, dz = to.z - from.z;
    const sq = dx * dx + dz * dz;
    if (sq < 1e-8) return false;
    const inv = 1 / Math.sqrt(sq);
    dx *= inv;
    dz *= inv;
    sx += 2;
    sz += 2;
    const y = Math.trunc(from.y);
    if (!this.isSafeToStandAt(i, y, j, sx, sy, sz, from, dx, dz)) return false;
    sx -= 2;
    sz -= 2;
    const d1 = 1 / Math.abs(dx), d2 = 1 / Math.abs(dz);
    let d3 = i - from.x, d4 = j - from.z;
    if (dx >= 0) d3 += 1;
    if (dz >= 0) d4 += 1;
    d3 /= dx;
    d4 /= dz;
    const stepX = dx < 0 ? -1 : 1, stepZ = dz < 0 ? -1 : 1, endX = floor(to.x), endZ = floor(to.z);
    let k = endX - i, l = endZ - j;
    while (k * stepX > 0 || l * stepZ > 0) {
      if (d3 < d4) {
        d3 += d1;
        i += stepX;
        k = endX - i;
      } else {
        d4 += d2;
        j += stepZ;
        l = endZ - j;
      }
      if (!this.isSafeToStandAt(i, y, j, sx, sy, sz, from, dx, dz)) return false;
    }
    return true;
  }
  // vv.a(IIIIIILazw;DD): the footprint (x - sx/2, z - sz/2) is clear and the cells below
  // it ahead of `from` are not air, not water (unless already swimming) and not lava.
  isSafeToStandAt(x, y, z, sx, sy, sz, from, dx, dz) {
    const x0 = x - Math.trunc(sx / 2), z0 = z - Math.trunc(sz / 2);
    if (!this.isPositionClear(x0, y, z0, sx, sy, sz, from, dx, dz)) return false;
    for (let xx = x0; xx < x0 + sx; xx++)
      for (let zz = z0; zz < z0 + sz; zz++) {
        const px = xx + 0.5 - from.x, pz = zz + 0.5 - from.z;
        if (px * dx + pz * dz < 0) continue;
        const b = this.classify(this.world.get(xx, y - 1, zz));
        if (b.air) return false;
        if (b.water && !this.entity.inWater) return false;
        if (b.lava) return false;
      }
    return true;
  }
  isPositionClear(x, y, z, sx, sy, sz, from, dx, dz) {
    for (let xx = x; xx < x + sx; xx++)
      for (let yy = y; yy < y + sy; yy++)
        for (let zz = z; zz < z + sz; zz++) {
          const px = xx + 0.5 - from.x, pz = zz + 0.5 - from.z;
          if (px * dx + pz * dz < 0) continue;
          if (!this.classify(this.world.get(xx, yy, zz), this.world, xx, yy, zz).passable) return false;
        }
    return true;
  }
  // vv.n: with noSunPath, trim the path at the first point under open sky.
  removeSunnyPath() {
    const path = this.currentPath, e = this.entity;
    if (!path) return;
    const sees = this.world.canSeeSky || ((x, y, z) => {
      for (let yy = y + 1; yy < 64; yy++) if (this.world.solid?.(x, yy, z)) return false;
      return true;
    });
    if (sees(floor(e.x), Math.trunc(e.y + 0.5), floor(e.z))) return;
    for (let i = 0; i < path.length; i++) {
      const p = path.points[i];
      if (sees(p.x, p.y, p.z)) {
        path.length = i - 1;
        return;
      }
    }
  }
}
