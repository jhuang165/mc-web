import { fast109, fail109 } from "./mpperf109-fast.js"; // b109 mpperf109
import { isFrozen } from "./saved-order.js"; // b62: an unloaded chunk's entities are in no chunk list (getEntitiesWithinAABB misses them)
import { crystalBox } from "./ender-crystal.js"; // b88 boatray88: EntityEnderCrystal's box [y - 1, y + 1] (bytecode-read wz.<init>)
import { ringEntityActive } from './streaming-ticks.js';
import { orderTargets, stampEntity } from "./candidate-order.js"; // b72
// EntitySnowball (zj) from the 1.7.10 JAR, with EntityThrowable (zk) and
// ItemSnowball (aed); EntityEgg (zl) and EntityEnderPearl (zm) share its flight
// rules but provide their own impact adapters and item icons. Thrown entities are
// 0.25 x 0.25 boxes launched from the eye at
// 1.5 blocks/tick with gaussian inaccuracy, drag 0.99 (0.8 in water), gravity
// 0.03, a World.rayTraceBlocks (ahb.a) sweep each tick and an entity sweep
// (expand 0.3) that skips the thrower for the first five ticks. A hit deals
// 0 damage (3 for blazes), spawns eight snowballpoof
// EntityBreakingFX (bju) particles and removes the ball. `y` is the bottom of
// the box, which is also the entity's posY (yOffset 0).
import { explosionImpact } from "./explosion.js";
import { enterWater } from "./fx.js"; // b75: Projectiles.step called it without the import, so a ball entering water threw a ReferenceError
import { acceptsParticle } from "./particle-settings.js";
import { inLava } from "./fluids.js";
import { EffectRenderer } from "./effect-renderer.js";
import { JavaRandom, mhSin, mhCos } from "./lighting.js";
import { isStair, stairRayTrace } from "./stairs.js";
import { World, blockBounds, collisionBoxList, snowSelectionHeight, FENCE, RAIL, TORCH, FIRE, CARROTS, REEDS, LADDER, POTATOES, RED_FLOWER, SAPLING, SNOW_LAYER, YELLOW_FLOWER, ANVIL, ENCHANTING_TABLE, WOODEN_DOOR, IRON_DOOR, IRON_BARS, GLASS_PANE } from "./world.js";
import { ladderBounds } from "./ladders.js";
import { CAKE } from "./stems-cake.js";
import { fenceBounds, fenceMask } from "./fences.js";
import { NETHER_FENCE } from "./nether-blocks.js";
import { railBounds } from "./rails.js";
import { torchBounds } from "./torches.js";
import { REED_BOUNDS } from "./plants.js";
import { ENTITY_TYPES } from "./entities.js";
import { growthScale } from "./horse.js"; // b109 mobrec109: a foal horse's arrow box
import { boxStore, mobBoxAt } from "./mpperf84-fast.js"; // b84 mpperf84
import { fast85 } from "./mpperf85-fast.js"; // b85 mpperf85
import { fast87, mobTargetAt } from "./mpperf87-fast.js"; // b87 mpperf87
import { fast88, targetStore88 } from "./mpperf88-fast.js"; // b88 mpperf88
import { mobTargetAt92 } from "./mpperf92-fast.js"; // b92 mpperf92: a moved mob's box is rewritten in place once a mob tick has passed
import { dragonPartTargets, aimPart } from "./dragon-parts.js";
import { mobTargetList } from "./mpperf83-fast.js"; // b83 mpperf83
import { keptBaseSave, keptBaseRestore, tickPortalCooldown } from "./entity-base-nbt.js"; // b88 entnbt88
export { aimPart };

const f = Math.fround;
const PI_F = f(Math.PI), PI_D = 3.1415927410125732;
const HW = 0.125, HEIGHT = 0.25, THROWER = "player";
// EntityBreakingFX / EntityFX: 0.2 x 0.2 box whose posY is its centre (yOffset
// height / 2), 0.04 x blockParticleGravity (1.0 for snow) per tick.
const P_HW = f(0.2 / 2), P_H = f(0.2), P_YOFF = f(P_H / 2), PARTICLES = 8;

// Entity.rand is one of these: java-random.js nextGaussian (the polar method with StrictMath.log; the override here used Math.log, an ulp off for 0.6 % of the
// draws: the ender pearl portal particles of spexec78-reference.json).
export class GaussianRandom extends JavaRandom {
  // java.util.Random.nextBoolean.
  nextBoolean() {
    return this.next(1) !== 0;
  }
}

// java.util.Random.nextInt(bound): a power of two takes the high bits, otherwise
// the value is redrawn while the modulo would be biased (int overflow).
GaussianRandom.prototype.nextInt = function (bound) {
  let r = this.next(31);
  const m = bound - 1;
  if ((bound & m) === 0) return Math.floor((bound * r) / 2 ** 31);
  for (let u = r; ((u - (r = u % bound) + m) | 0) < 0; u = this.next(31));
  return r;
};

// MathHelper.sqrt_double (qh.a(D)F).
const sqrtF = (v) => f(Math.sqrt(v));

// EntityThrowable.setThrowableHeading (zk.c): normalise, add gaussian *
// 0.0075 * inaccuracy per axis (x, y, z in that order), scale by velocity,
// then derive yaw and pitch (degrees, floats) from the result.
export function heading(rand, x, y, z, velocity, inaccuracy) {
  const n = sqrtF(x * x + y * y + z * z);
  x /= n;
  y /= n;
  z /= n;
  x += rand.nextGaussian() * 0.007499999832361937 * f(inaccuracy);
  y += rand.nextGaussian() * 0.007499999832361937 * f(inaccuracy);
  z += rand.nextGaussian() * 0.007499999832361937 * f(inaccuracy);
  x *= f(velocity);
  y *= f(velocity);
  z *= f(velocity);
  const flat = sqrtF(x * x + z * z),
    yaw = f((Math.atan2(x, z) * 180) / PI_D),
    pitch = f((Math.atan2(y, flat) * 180) / PI_D);
  return { mx: x, my: y, mz: z, yaw, pitch };
}

// EntityThrowable(world, thrower) (zk): from the eye (the integrated server's
// EntityPlayerMP reports 1.62), shifted 0.16 to the right and 0.1 down, with
// motion 0.4 along the view before func_70186_c(1.5, 1.0). This build's yaw and
// pitch are radians looking along (-sin yaw cos pitch, sin pitch, -cos yaw cos
// pitch); Minecraft's are degrees with yaw' = 180 - yaw and pitch' = -pitch. `velocity` is the class's func_70182_d (snowball, egg, pearl 1.5;
// EntityPotion 0.5, EntityExpBottle 0.7) and `pitchOffset` its func_70183_g (-20 for both bottles: only the vertical motion tilts); the aim always
// draws the three gaussians of setThrowableHeading with inaccuracy 1.0 (executed: EntityListProbe throw-launch records).
export function launch(rand, feet, yaw, pitch, velocity = 1.5, pitchOffset = 0) {
  const mcYaw = f(180 - (yaw * 180) / Math.PI), mcPitch = f((-pitch * 180) / Math.PI),
    k = f(f(mcYaw / 180) * PI_F), p = f(f(mcPitch / 180) * PI_F),
    s = mhSin(k), c = mhCos(k), power = f(0.4);
  const h = heading(
    rand,
    f(f(-s * mhCos(p)) * power),
    f(-mhSin(pitchOffset ? f(f(f(mcPitch + f(pitchOffset)) / 180) * PI_F) : p) * power),
    f(f(c * mhCos(p)) * power),
    velocity,
    1,
  );
  return {
    x: feet.x - f(c * f(0.16)),
    y: feet.y + f(1.62) - 0.10000000149011612,
    z: feet.z - f(s * f(0.16)),
    ...h,
  };
}

// Vec3.getIntermediateWithX/Y/Z (azw.b/c/d): the point where the segment
// a -> b crosses a coordinate plane, or null when it is parallel or outside.
const EPS = 1.0000000116860974e-7;
function between(a, b, axis, value) {
  const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  if (d[axis] * d[axis] < EPS) return null;
  const t = (value - a[axis]) / d[axis];
  return t >= 0 && t <= 1 ? [a[0] + d[0] * t, a[1] + d[1] * t, a[2] + d[2] * t] : null;
}
const dist2 = (a, b) => (b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2 + (b[2] - a[2]) ** 2;

// AxisAlignedBB.calculateIntercept (azt.a) and, applied after translating the
// segment into block space, Block.collisionRayTrace (aji.a): the nearest
// entry among the six face planes whose hit lies inside the face. Sides are
// 0 y-, 1 y+, 2 z-, 3 z+, 4 x-, 5 x+.
export function intercept(box, a, b) {
  let x0, y0, z0, x1, y1, z1; // b109 mpperf109: indexed reads, as fluids.js waterAcceleration
  if (fast109.mode === "off") [x0, y0, z0, x1, y1, z1] = box;
  else { x0 = box[0]; y0 = box[1]; z0 = box[2]; x1 = box[3]; y1 = box[4]; z1 = box[5]; if (fast109.mode === "verify") { const [c, d, e, g, h, k] = box; if (c !== x0 || d !== y0 || e !== z0 || g !== x1 || h !== y1 || k !== z1) fail109("intercept box"); } }
  const hits = [
    between(a, b, 0, x0), between(a, b, 0, x1),
    between(a, b, 1, y0), between(a, b, 1, y1),
    between(a, b, 2, z0), between(a, b, 2, z1),
  ];
  const inYZ = (v) => v && v[1] >= y0 && v[1] <= y1 && v[2] >= z0 && v[2] <= z1,
    inXZ = (v) => v && v[0] >= x0 && v[0] <= x1 && v[2] >= z0 && v[2] <= z1,
    inXY = (v) => v && v[0] >= x0 && v[0] <= x1 && v[1] >= y0 && v[1] <= y1;
  const ok = [inYZ(hits[0]), inYZ(hits[1]), inXZ(hits[2]), inXZ(hits[3]), inXY(hits[4]), inXY(hits[5])],
    sides = [4, 5, 0, 1, 2, 3];
  let best = -1;
  for (let i = 0; i < 6; i++) if (ok[i] && (best < 0 || dist2(a, hits[i]) < dist2(a, hits[best]))) best = i;
  return best < 0 ? null : { vec: hits[best], side: sides[best] };
}

// Selection boxes (setBlockBoundsBasedOnState) of the blocks in this build:
// farmland 15/16 high, crops 1/4, tall grass inset 0.1, chests inset 1/16
// (joined towards a partner) and BlockTorch.collisionRayTrace (aoc.a), which
// sets the standing-torch box (f = 0.1) before the ordinary ray test. Every
// other block is a full cube. See also shadow-reference.json, whose default
// bounds are not the torch's ray bounds.
const T = f(0.1);
const RAY_BOUNDS = {
  20: [f(0.5 - T), 0, f(0.5 - T), f(0.5 + T), f(0.6), f(0.5 + T)],
  29: [0, 0, 0, 1, 0.9375, 1],
  30: [0, 0, 0, 1, 0.9375, 1],
  39: [0.09999999403953552, 0, 0.09999999403953552, 0.8999999761581421, 0.800000011920929, 0.8999999761581421],
};
for (let id = 31; id <= 38; id++) RAY_BOUNDS[id] = [0, 0, 0, 1, 0.25, 1];
RAY_BOUNDS[CARROTS] = RAY_BOUNDS[POTATOES] = [0, 0, 0, 1, 0.25, 1];
// BlockReed: setBlockBounds(0.125, 0, 0.125, 0.875, 1, 0.875). BlockCactus keeps the full cube.
RAY_BOUNDS[REEDS] = [...REED_BOUNDS];
// BlockBush(f = 0.2): 0.5 - f .. 0.5 + f wide and f * 3 high (shadow-reference.json).
RAY_BOUNDS[YELLOW_FLOWER] = RAY_BOUNDS[RED_FLOWER] = [f(0.5 - f(0.2)), 0, f(0.5 - f(0.2)), f(0.5 + f(0.2)), f(f(0.2) * 3), f(0.5 + f(0.2))];
// BlockSapling(f = 0.4): 0.5 - f .. 0.5 + f wide and f * 2 high (shadow-reference.json).
RAY_BOUNDS[SAPLING] = [f(0.5 - f(0.4)), 0, f(0.5 - f(0.4)), f(0.5 + f(0.4)), f(f(0.4) * 2), f(0.5 + f(0.4))];
// A snow layer's selection box is (metadata + 1) / 8 high (BlockSnow.setBlockBoundsBasedOnState);
// a ladder's is its plate (BlockLadder.setBlockBoundsBasedOnState).
RAY_BOUNDS[59] = [0, 0, 0, 1, 1/64, 1];
// Chests, fences (connection bounds), rails (0.125 or 0.625 ascending) and torches (per-metadata box)
// set their ray box from the cell, as setBlockBoundsBasedOnState / BlockTorch.collisionRayTrace do.
// Batch 33: wood slab, fence gate, trapdoor and cobblestone wall (aoe/ala/... collisionRayTrace) ray against their shaped box too, not a full cube.
// b74 mpperf74: the id list is a Set built once (it was an array literal built on every call)
const RAY_BOUND_IDS = new Set([107,108,109,110,111,112,113,114,175,176,116,117,118,119,120,121,122,123,124,125,126,127,128,129,130,41,69,72,73,75,76,79,82,83,84,103,104,106,ANVIL,ENCHANTING_TABLE,WOODEN_DOOR,IRON_DOOR,IRON_BARS,GLASS_PANE,CAKE,138,141,142,165,167,168,169,149,159,160,162,163,164,170,171,172]);
// b86 blastcover86: the end portal, stems, trapped and ender chests, portal, nether wart, dragon egg and skull ray against their blockBounds box too (collisionRayTrace after setBlockBoundsBasedOnState; executed in the BlastOrderProbe cover scenes)
export const rayBounds = (world, x, y, z, id) =>
  RAY_BOUND_IDS.has(id) ? blockBounds(world, x, y, z) : (id === FENCE || id === NETHER_FENCE) ? fenceBounds(fenceMask(world, x, y, z)) : id === RAIL ? railBounds(world.getMeta?.(x, y, z) ?? 0) : id >= 135 && id <= 137 ? railBounds(world.getMeta?.(x, y, z) ?? 0) : id === TORCH ? torchBounds(world.getMeta?.(x, y, z) ?? 0) : id === LADDER ? ladderBounds(world.getMeta?.(x, y, z) ?? 0) : id === SNOW_LAYER ? [0, 0, 0, 1, snowSelectionHeight(world.getMeta?.(x, y, z) ?? 0), 1] : RAY_BOUNDS[id] || [0, 0, 0, 1, 1, 1];

// World.rayTraceBlocks (ahb.a(Vec3, Vec3) = func_147447_a(false, false, false)):
// walk the cells along the segment (at most 201 steps, each moving the start
// vector to the cell's entry point) and return the first block that is not
// air or water with its ray bounds hit. Below y 0 the world is air. `hasBox` is
// func_147447_a's ignoreBlockWithoutBoundingBox (EntityArrow passes true): only
// blocks with a collision box count, which leaves out torches and plants.
export function rayTraceBlocksReference(world, start, end, hasBox = false) {
  if (start[0] !== start[0] || start[1] !== start[1] || start[2] !== start[2] || end[0] !== end[0] || end[1] !== end[1] || end[2] !== end[2]) return null; // b74 mpperf74: NaN tests without the closure calls (the line-of-sight walk is the server's second cost)
  const id = (x, y, z) => (y < 0 && !world.floorBelow ? 0 : world.get(x, y, z)), // floorBelow: a test world whose floor lies at y < 0 (the fight probes)
    // BlockFire.isCollidable is false, so canCollideCheck skips fire like air.
    solid = (b) => b !== 0 && b !== 10 && b !== 42 && b !== FIRE,
    test = (x, y, z, a) => {
      const b = id(x, y, z);
      if (!solid(b) || (hasBox && !world.solid(x, y, z))) return null;
      // BlockStairs.collisionRayTrace: the eight octants, the nearest hit.
      if (isStair(b)) { const h = stairRayTrace(world.getMeta(x, y, z), x, y, z, a, end); return h && { block: [x, y, z], side: h.side, vec: h.vec }; }
      const [x0, y0, z0, x1, y1, z1] = rayBounds(world, x, y, z, b),
        hit = intercept([x0, y0, z0, x1, y1, z1], [a[0] - x, a[1] - y, a[2] - z], [end[0] - x, end[1] - y, end[2] - z]);
      return hit && { block: [x, y, z], side: hit.side, vec: [hit.vec[0] + x, hit.vec[1] + y, hit.vec[2] + z] };
    };
  const a = [...start], ex = Math.floor(end[0]), ey = Math.floor(end[1]), ez = Math.floor(end[2]);
  let x = Math.floor(a[0]), y = Math.floor(a[1]), z = Math.floor(a[2]);
  const first = test(x, y, z, a);
  if (first) return first;
  for (let n = 200; n-- >= 0; ) {
    if (a[0] !== a[0] || a[1] !== a[1] || a[2] !== a[2]) return null;
    if (x === ex && y === ey && z === ez) return null;
    let mx = true, my = true, mz = true, d0 = 999, d1 = 999, d2 = 999;
    if (ex > x) d0 = x + 1;
    else if (ex < x) d0 = x;
    else mx = false;
    if (ey > y) d1 = y + 1;
    else if (ey < y) d1 = y;
    else my = false;
    if (ez > z) d2 = z + 1;
    else if (ez < z) d2 = z;
    else mz = false;
    let tx = 999, ty = 999, tz = 999;
    const dx = end[0] - a[0], dy = end[1] - a[1], dz = end[2] - a[2];
    if (mx) tx = (d0 - a[0]) / dx;
    if (my) ty = (d1 - a[1]) / dy;
    if (mz) tz = (d2 - a[2]) / dz;
    let side;
    if (tx < ty && tx < tz) {
      side = ex > x ? 4 : 5;
      a[0] = d0;
      a[1] += dy * tx;
      a[2] += dz * tx;
    } else if (ty < tz) {
      side = ey > y ? 0 : 1;
      a[0] += dx * ty;
      a[1] = d1;
      a[2] += dz * ty;
    } else {
      side = ez > z ? 2 : 3;
      a[0] += dx * tz;
      a[1] += dy * tz;
      a[2] = d2;
    }
    x = Math.floor(a[0]);
    if (side === 5) x--;
    y = Math.floor(a[1]);
    if (side === 1) y--;
    z = Math.floor(a[2]);
    if (side === 3) z--;
    const hit = test(x, y, z, a);
    if (hit) return hit;
  }
  return null;
}

// b76 mplos76: the same walk without the per-call closures and the working-vector array: the cell test is a helper taking scalars, air/water/lava/fire cells
// return before anything is built, and the vector is three locals. Same cells in the same order, same double arithmetic (the stepping expressions are copied
// operation for operation), so every hit and every null is bit-identical to rayTraceBlocksReference. Mode "verify" (env MC_RAYTRACE=verify) runs both on every call
// and throws on the first difference; "off" uses the reference.
export const rayTraceConfig = { mode: (typeof process !== "undefined" && process.env?.MC_RAYTRACE) || "on" };
// A plain World.get (not an override: DimensionWorld, test doubles) is read straight from the column's block array, the column looked up again only when the
// walk crosses into another one; anything the shortcut cannot answer (non-resident column, undefined cell) goes through world.get itself.
let rayChunkCx = 0, rayChunkCz = 0, rayChunkBlocks = null, rayDirect = false;
function rayBlock(world, x, y, z) {
  if (!rayDirect) return y < 0 && !world.floorBelow ? 0 : world.get(x, y, z);
  if (y < 0) return world.floorBelow ? world.get(x, y, z) : 0;
  if (!world.inside(x, y, z)) return 0;
  const cx = x >> 4, cz = z >> 4;
  if (rayChunkBlocks === null || cx !== rayChunkCx || cz !== rayChunkCz) {
    const c = world.chunkAt(cx, cz);
    if (!c) return world.get(x, y, z);
    rayChunkCx = cx; rayChunkCz = cz; rayChunkBlocks = c.blocks;
  }
  const v = rayChunkBlocks[((x & 15) * 16 + (z & 15)) * world.height + y];
  return v === undefined ? world.get(x, y, z) : v;
}
function rayCell(world, hasBox, end, x, y, z, ax, ay, az) { return rayCellB(world, hasBox, end, rayBlock(world, x, y, z), x, y, z, ax, ay, az); }
function rayCellB(world, hasBox, end, b, x, y, z, ax, ay, az) {
  if (b === 0 || b === 10 || b === 42 || b === FIRE || (hasBox && !world.solid(x, y, z))) return null;
  if (isStair(b)) { const h = stairRayTrace(world.getMeta(x, y, z), x, y, z, [ax, ay, az], end); return h && { block: [x, y, z], side: h.side, vec: h.vec }; }
  const bb = rayBounds(world, x, y, z, b),
    hit = intercept([bb[0], bb[1], bb[2], bb[3], bb[4], bb[5]], [ax - x, ay - y, az - z], [end[0] - x, end[1] - y, end[2] - z]);
  return hit && { block: [x, y, z], side: hit.side, vec: [hit.vec[0] + x, hit.vec[1] + y, hit.vec[2] + z] };
}
function rayTraceFast(world, start, end, hasBox) {
  let ax = start[0], ay = start[1], az = start[2];
  rayDirect = world.get === World.prototype.get && typeof world.chunkAt === "function" && world.floorBelow === undefined; rayChunkBlocks = null;
  const e0 = end[0], e1 = end[1], e2 = end[2];
  if (ax !== ax || ay !== ay || az !== az || e0 !== e0 || e1 !== e1 || e2 !== e2) return null;
  const ex = Math.floor(e0), ey = Math.floor(e1), ez = Math.floor(e2);
  let x = Math.floor(ax), y = Math.floor(ay), z = Math.floor(az);
  const first = rayCell(world, hasBox, end, x, y, z, ax, ay, az);
  if (first) return first;
  for (let n = 200; n-- >= 0; ) {
    if (ax !== ax || ay !== ay || az !== az) return null;
    if (x === ex && y === ey && z === ez) return null;
    let mx = true, my = true, mz = true, d0 = 999, d1 = 999, d2 = 999;
    if (ex > x) d0 = x + 1;
    else if (ex < x) d0 = x;
    else mx = false;
    if (ey > y) d1 = y + 1;
    else if (ey < y) d1 = y;
    else my = false;
    if (ez > z) d2 = z + 1;
    else if (ez < z) d2 = z;
    else mz = false;
    let tx = 999, ty = 999, tz = 999;
    const dx = e0 - ax, dy = e1 - ay, dz = e2 - az;
    if (mx) tx = (d0 - ax) / dx;
    if (my) ty = (d1 - ay) / dy;
    if (mz) tz = (d2 - az) / dz;
    let side;
    if (tx < ty && tx < tz) {
      side = ex > x ? 4 : 5;
      ax = d0;
      ay += dy * tx;
      az += dz * tx;
    } else if (ty < tz) {
      side = ey > y ? 0 : 1;
      ax += dx * ty;
      ay = d1;
      az += dz * ty;
    } else {
      side = ez > z ? 2 : 3;
      ax += dx * tz;
      ay += dy * tz;
      az = d2;
    }
    x = Math.floor(ax);
    if (side === 5) x--;
    y = Math.floor(ay);
    if (side === 1) y--;
    z = Math.floor(az);
    if (side === 3) z--;
    const b = rayBlock(world, x, y, z); // air is by far the commonest cell: nothing else runs for it
    if (b === 0) continue;
    const hit = rayCellB(world, hasBox, end, b, x, y, z, ax, ay, az);
    if (hit) return hit;
  }
  return null;
}
export function rayTraceBlocks(world, start, end, hasBox = false) {
  const mode = rayTraceConfig.mode;
  if (mode === "off") return rayTraceBlocksReference(world, start, end, hasBox);
  const got = rayTraceFast(world, start, end, hasBox);
  if (mode === "verify") {
    const want = rayTraceBlocksReference(world, start, end, hasBox);
    if (JSON.stringify(got) !== JSON.stringify(want) || (got && !Object.is(got.vec[0], want.vec[0]))) throw new Error(`rayTraceBlocks mismatch ${JSON.stringify([start, end, hasBox])}: ${JSON.stringify(got)} vs ${JSON.stringify(want)}`);
  }
  return got;
}

// Entity.handleWaterMovement for a 0.25 box (func_72918_a, box.expand(0,
// -0.4, 0).contract(0.001)): the shrunk box is inverted, so it reaches only
// the cell at floor(y) and only while y's fraction lies in [0.151, 0.599).
// Water here is the still block id 10 (a source block always passes the
// liquid-height test).
export function inWater(world, x, y, z) {
  const x0 = Math.floor(x - HW + 0.001), x1 = Math.floor(x + HW - 0.001 + 1),
    y0 = Math.floor(y + 0.4 + 0.001), y1 = Math.floor(y + HEIGHT - 0.4 - 0.001 + 1),
    z0 = Math.floor(z - HW + 0.001), z1 = Math.floor(z + HW - 0.001 + 1);
  for (let bx = x0; bx < x1; bx++)
    for (let by = y0; by < y1; by++) for (let bz = z0; bz < z1; bz++) if (world.get(bx, by, bz) === 10) return true;
  return false;
}

// Collision targets for the entity sweep: every mob's box (width x height from
// EntityPig/Cow/Zombie setSize, halved for calves) and the thrower's.
// Entity.canBeCollidedWith is true until the entity is dead, so dying mobs
// still count.
export function mobTargets(entities, player, width = 0.6, height = 1.8) {
  const st = boxStore(entities), s88 = st !== null && fast87.mode !== "off" && fast88.mode !== "off" ? targetStore88(st) : null; // b88 mpperf88: the remembered numbers in a Float64Array
  const out = mobTargetList(entities, (e, i) => { // b83 mpperf83: a loop, not flatMap (same list)
    // The ender dragon is not collidable; its parts are (each EntityDragonPart box), and `part` tells aimPart which one was struck.
    if (e.type === "ender_dragon") return dragonPartTargets(e).map(({ target, part, box, reach }) => ({ ref: target, part, box, reach }));
    if (e.type === "ender_crystal") return [{ ref: e, box: crystalBox(e.x, e.y, e.z) }]; // b88 boatray88: the crystal box is centred on posY (ender-crystal.js)
    let t = ENTITY_TYPES[e.type], young = e.growingAge < 0;
    if ((e.type === "slime" || e.type === "magma_cube") && e.size > 1) { // b92 mobrec92: setSize(0.6 * size) (executed: snow-slime2 / snow-magma2, a snowball strikes a size 2 slime at y 1.36); the table's box is the size 1 one
      const w = f(f(0.6) * e.size);
      t = { width: w, height: w }; young = false;
    }
    if (young && e.type === "horse") { // b109 mobrec109: EntityHorse.setScaleForAge (wi.ci() growth scale 0.5 + age ratio * 0.5, resized every tick; horse.js growthScale), not the 0.5 of the other animals: executed b97mr-baby109-F-block-10951, an arrow strikes a foal the 0.5 box misses
      const k = growthScale(e.growingAge);
      t = { width: f(f(t.width) * k), height: f(f(t.height) * k) }; young = false;
    }
    if (s88 !== null) return mobTargetAt92(s88, i, e, t, young);
    if (st !== null && fast87.mode !== "off") return mobTargetAt(st, i, e, t, young); // b87 mpperf87: the sizes worked out in place, the record kept with its box while nobody marks it
    const s = young ? 0.5 : 1, w = f(t.width * s), h = f(t.height * s), hw = f(w / 2);
    const rec = { ref: e, box: mobBoxAt(st, i, e, hw, h) };
    return fast85.mode === "off" ? [rec] : rec; // b85 mpperf85: no one-element list (mobTargetList takes a record); b84 mpperf84: the box is reused while the mob has not moved
  });
  if (player) {
    const hw = f(f(width) / 2);
    out.push({ ref: THROWER, thrower: true, box: [player.x - hw, player.y, player.z - hw, player.x + hw, player.y + f(height), player.z + hw] });
  }
  return out;
}

// EntityLivingBase.attackEntityFrom (sv.a) with the zero damage of
// DamageSource.causeThrownDamage: it still counts as a hit unless the target
// is dead or inside its hurt window, so the mob flashes, plays its hurt sound
// and is knocked away from the thrower (not along the ball's path) through
// EntityWorld.damage. EntityAnimal.attackEntityFrom sets fleeingTick 60 and
// cancels love first, even for a rejected hit. Health never changes.
// b94 credit94: a ball, potion or arrow whose thrower died keeps the old EntityPlayerMP (b92/b93 `ownerBody`). A Nether/End stash is a saved record, so the body travels in it
// (position, dimension, the frozen Creative flag and held item); the away run then hits as a dead attacker instead of an ownerless ball. Natively the dimension's world stays loaded.
export function saveOwnerBody(b) {
  const o = b?.ownerBody, p = o?.position;
  if (!o || !p || ![p.x, p.y, p.z].every(Number.isFinite)) return {};
  const held = o.survival?.held;
  return { ownerBody: { position: { x: p.x, y: p.y, z: p.z }, ...(Number.isInteger(o.dimension) ? { dimension: o.dimension } : {}), survival: { creative: !!o.survival?.creative, held: held ? JSON.parse(JSON.stringify(held)) : null, health: 0 } } };
}
export function loadOwnerBody(d) {
  const o = d?.ownerBody, p = o?.position;
  if (!o || !p || ![p.x, p.y, p.z].every(Number.isFinite)) return {};
  return { ownerBody: { corpseOf: "player", dead: true, position: { x: p.x, y: p.y, z: p.z }, ...(Number.isInteger(o.dimension) ? { dimension: o.dimension } : {}), survival: { creative: !!o.survival?.creative, held: o.survival?.held ? JSON.parse(JSON.stringify(o.survival.held)) : null, health: 0 } } };
}
// b105 spcopy105 (bytecode-read oi.a(mw, int) has no `new mw`: travelling keeps the EntityPlayerMP; xw keeps its placer field for as long as the world stays loaded): a primed TNT the player
// lit and left in a dimension he went away from keeps his placer reference across a Nether/End stash. A stash is a saved record, so `placer: "player"` (and the old body, when he died
// and respawned since) travel in it. EntityTNTPrimed.writeEntityToNBT writes only Fuse: a real world load drops both (forgetTntPlacers, as forgetOwnerBodies does).
export function saveTntPlacer(t) {
  if (t?.placer !== "player") return {};
  const body = t.placerBody ? saveOwnerBody({ ownerBody: t.placerBody }).ownerBody : null;
  return { placer: "player", ...(body ? { placerBody: body } : {}) };
}
// b106 spcopy106: the player dies and respawns while another dimension's stash holds his primed TNT. The placer field there still points at the old EntityPlayerMP (no `new mw`
// outside respawn, b105), so the stash record gets the dead body; a record that already has one keeps it. Returns how many records changed.
export function giveStashDeathBody(root, body) {
  const saved = saveOwnerBody({ ownerBody: body }).ownerBody;
  if (!saved) return 0;
  let n = 0;
  for (const blob of Object.values(root?.dimensions ?? {})) for (const t of Array.isArray(blob?.state?.tnt) ? blob.state.tnt : []) if (t?.placer === "player" && !t.placerBody) { t.placerBody = structuredClone(saved); n++; }
  return n;
}
export function loadTntPlacer(d, keep = true) {
  if (!keep || d?.placer !== "player") return {};
  const body = d.placerBody ? loadOwnerBody({ ownerBody: d.placerBody }).ownerBody : null;
  return { placer: "player", ...(body ? { placerBody: body } : {}) };
}
// b97 credit97 (bytecode-read zk.b/zk.a): EntityThrowable saves only `ownerName` and looks the thrower up by name (the live player, a dead or missing one credits no one); an
// arrow (zc) saves no owner at all. After a real world load the stashed dead body therefore goes: balls and potions credit the live player, loaded arrows credit no one.
export function forgetOwnerBodies(projectiles, potions, arrows) {
  for (const b of [...(projectiles?.balls ?? []), ...(potions?.projectiles?.balls ?? [])]) delete b.ownerBody;
  for (const a of arrows?.list ?? []) if (a.ownerBody) { delete a.ownerBody; delete a.shooter; }
}
export function thrownHit(mobs, e, from, ball = from) {
  if (!mobs.entities.includes(e)) return false;
  // b92 credit92 (bytecode-read zk.j, zj.a, zm.a, ro.a(sa, sa)): a ball in flight keeps the EntityPlayerMP that threw it (the field `g`), also after respawnPlayer removed it; the hit's
  // source entity is that old body (knockback from where it was removed, no life test in sv.a(ro, F)), and the mobs drop it as a dead target at their next update.
  const body = ball && typeof ball === "object" ? ball.ownerBody : null;
  if (body) from = body.position;
  if (e.type !== "zombie" && e.type !== "skeleton") {
    e.flee = 60;
    e.love = 0;
    e.mateTicks = 0;
  }
  // EntitySnowball.onImpact (zj.a, bytecode-read): 3 damage to an EntityBlaze, 0 to anything else; the source is causeThrownDamage(ball, thrower), so a mob thrower
  // (the snow golem: `from` is its owner, not the ball) is the source entity a blaze then targets.
  const thrower = ball !== from && from !== e && from?.type ? from : null, amount = e.type === "blaze" && ball?.kind === "snowball" ? 3 : 0;
  // b89 credit89: a dispensed ball has no thrower (BehaviorProjectileDispense builds it with no shooter), so causeThrownDamage(ball, null) is an rq whose getEntity (rq.j) is
  // null: no recentlyHit, no revenge, and attackedAtYaw from Math.random instead of knockBack (sv.a(ro,F) 208-322, bytecode-read). `from == null` is the server's ownerless ball.
  if (from == null || ball?.dispensed) return mobs.attackEntityFrom(e, amount, { name: "thrown", projectile: true });
  return mobs.damage(e, amount, from.x, from.z, !thrower, null, thrower ? { projectile: true, shooter: thrower } : { projectile: true, ...(body ? { deadAttacker: true } : {}) });
}

export class Projectiles {
  constructor(random = Math.random) {
    this.random = random;
    this.particleSetting = 0;
    this.particleRandom = new JavaRandom(Math.floor(Math.random() * 2 ** 48));
    this.particleViewer = null;
    this.balls = [];
    // A client world's projectiles (object-tracker.js): EntityThrowable.onImpact does its work under !isRemote, so the entity flies on.
    this.remote = false;
    // EntityThrowable.onUpdate runs onImpact on the client too: its spawnParticle calls (snowballpoof, portal) go to `sink(name, x, y, z, vx, vy, vz)`.
    // `clientParticles` (the integrated server's projectiles) leaves them to the client copy (object-tracker.js): the server world has no particles.
    this.sink = null;
    this.clientParticles = false;
    this.events = [];
    // The client Fx (main.js) for the bubbles and water-entry splash.
    this.spawner = null;
    this.useEffects(null);
  }
  // The EffectRenderer the snowballpoof particles go to (layer 2); a private one
  // (ticked by tick) unless main.js shares the scene's pool.
  useEffects(effects) {
    this.ownsEffects = !effects;
    this.effects = effects ?? new EffectRenderer();
    // EffectRenderer.updateEffects calls owner.step for each snowballpoof.
    this.fx ??= { step: (world, p) => this.moveParticle(world, p) };
  }
  get particles() {
    return this.effects.layers[2].filter((p) => p.owner === this.fx);
  }
  // Entity.rand is a fresh java.util.Random per entity.
  rng() {
    return new GaussianRandom(Math.floor(this.random() * 2 ** 48));
  }
  // ItemSnowball.onItemRightClick (aed.a) spawns this; the stack and sound are
  // the caller's. lastTickPos starts at the spawn point.
  throwSnowball(feet, yaw, pitch, kind = "snowball") {
    if (kind !== "snowball" && kind !== "egg") throw new TypeError(`Unsupported throwable kind: ${kind}`);
    return this.spawnThrowable(feet, yaw, pitch, kind);
  }
  spawnThrowable(feet, yaw, pitch, kind) {
    const rand = this.rng(), h = launch(rand, feet, yaw, pitch),
      ball = { ...h, kind, px: h.x, py: h.y, pz: h.z, prevYaw: h.yaw, prevPitch: h.pitch, ticks: 0, rand, random: rand, dead: false };
    this.balls.push(ball);
    this.joined?.(ball); // entity-simulation.js (entityWalkers): the ball's place in World.loadedEntityList
    return ball;
  }
  // ItemEgg.onItemRightClick (ack.a) spawns an EntityEgg (zl) the same way.
  throwEgg(feet, yaw, pitch) {
    return this.throwSnowball(feet, yaw, pitch, "egg");
  }
  // The native pearl shares EntityThrowable flight. `owner` is a small
  // serializable runtime token; the live integration resolves it to the local
  // player's actual identity/world at impact (never to a stale object ref).
  throwEnderPearl(feet, yaw, pitch, owner = "player") {
    if (owner !== "player") throw new TypeError("Ender pearl owner must be the local player token");
    const pearl = this.spawnThrowable(feet, yaw, pitch, "enderPearl");
    pearl.owner = owner;
    return pearl;
  }
  // EntityEgg.onImpact (zl.a) after the 0-damage hit: with probability 1/8 a chick
  // hatches (rand.nextInt(8) == 0), four of them with 1/32 (rand.nextInt(32) == 0),
  // each a child (age -24000) at the egg's position with its rotationYaw and pitch 0.
  // The caller turns the event into mobs; `yaw` is the egg's Java yaw in degrees.
  layEggs(b) {
    if (b.rand.nextInt(8) !== 0) return 0;
    const count = b.rand.nextInt(32) === 0 ? 4 : 1;
    this.events.push({ chicks: count, x: b.x, y: b.y, z: b.z, yaw: b.yaw });
    return count;
  }
  drain() {
    const events = this.events;
    this.events = [];
    return events;
  }
  // EntityThrowable inherits zero eye height and ignores damage; explosions still add motion.
  explode(world, x, y, z, size, exploder = null) {
    for (const b of this.balls) if (b !== exploder) this.explodeOne(world, b, x, y, z, size);
  }
  explodeOne(world, b, x, y, z, size) { // b83 blastorder83: one ball's turn in doExplosionA's single list
    if (b.dead || isFrozen(b)) return;
    const hit = explosionImpact(world, x, y, z, size, b.x, b.y, b.z, b.y,
      [b.x - HW, b.y, b.z - HW, b.x + HW, b.y + HEIGHT, b.z + HW]);
    if (hit) { b.mx += hit.push[0]; b.my += hit.push[1]; b.mz += hit.push[2]; }
  }
  // EntityThrowable.onUpdate (zk.h) for every ball, then EffectRenderer's
  // update of the particles. `onHit(ref, ball)` handles existing snowball/egg
  // hits. Ender pearls require `onPearlImpact({pearl,world,hit,target,block})`;
  // it runs synchronously and owns impact ordering and server-only death.
  tick(world, targets = [], onHit = () => {}, onPearlImpact = null) {
    for (const b of this.balls) this.tickOne(world, b, targets, onHit, onPearlImpact);
    this.reap();
    this.tickEffects(world);
  }
  reap() { this.balls = this.balls.filter((b) => !b.dead); }
  tickEffects(world) { if (this.ownsEffects) this.effects.tick(world); }
  // One ball's update, where a walk that holds every kind in one list (entity-simulation.js (entityWalkers)) reaches it.
  tickOne(world, b, targets = [], onHit = () => {}, onPearlImpact = null) { if (!b.dead && ringEntityActive(world, b)) { this.step(world, b, targets, onHit, onPearlImpact); if (!b.dead) stampEntity(b, b.x, b.y, b.z); } } // b72: the re-slice after the update
  step(world, b, targets, onHit, onPearlImpact = null) {
    b.px = b.x;
    b.py = b.y;
    b.pz = b.z;
    // Entity.onEntityUpdate: previous rotation, water, the -64 void.
    b.prevYaw = b.yaw;
    b.prevPitch = b.pitch;
    const wasWater = b.water;
    b.water = inWater(world, b.x, b.y, b.z);
    // Entity.handleWaterMovement: the first tick in water (not the first update) splashes.
    if (b.water && wasWater === false) {
      enterWater(this.spawner, { x: b.x, z: b.z, minY: b.y, width: f(0.25), mx: b.mx, my: b.my, mz: b.mz }, b.rand, (volume, pitch) => {
        if (this.soundSink) this.soundSink("game.neutral.swim.splash", b.x, b.y, b.z, volume, pitch); // a client copy
        else this.events.push({ sound: "game.neutral.swim.splash", volume, pitch, position: { x: b.x, y: b.y, z: b.z } });
      });
    }
    // b80 fluids80: the fire part of Entity.onEntityUpdate (sa.C, bytecode-read; executed: spexec79-reference.json pearl79 `fire`). handleWaterMovement zeroes the
    // counter in water; a client world zeroes it every update; a server one takes one per tick, and Entity.attackEntityFrom(onFire) on every 20th only runs
    // setBeenAttacked (velocityChanged: the tracker's S12). handleLavaMovement (the box shrunk 0.1 at the sides, 0.4 top and bottom) runs setOnFireFromLava:
    // attackEntityFrom(lava, 4) (velocityChanged again) and setFire(15), the larger of the counter and 300. No EntityThrowable overrides any of these.
    if (b.water) b.fire = 0;
    if (!this.remote) tickPortalCooldown(b); // b88 entnbt88: sa.C counts a positive PortalCooldown down on a WorldServer (bytecode-read)
    if (this.remote) b.fire = 0;
    else if (b.fire > 0) {
      if (b.fire % 20 === 0) b.velocityChanged = true;
      b.fire--;
    }
    if (inLava(world, [b.x - HW, b.y, b.z - HW, b.x + HW, b.y + HEIGHT, b.z + HW])) {
      b.velocityChanged = true;
      b.fire = Math.max(b.fire | 0, 300);
    }
    if (b.y < -64) b.dead = true;
    b.ticks++;
    const start = [b.x, b.y, b.z], far = [b.x + b.mx, b.y + b.my, b.z + b.mz],
      block = rayTraceBlocks(world, start, far),
      end = block ? block.vec : far;
    // The thrower is skipped until the ball has been in the air five ticks;
    // the nearest expand(0.3) box wins (a later one only if `d1 < d0`, or while
    // d0 is still zero).
    const box = [b.x - HW, b.y, b.z - HW, b.x + HW, b.y + HEIGHT, b.z + HW],
      area = [
        box[0] + Math.min(0, b.mx) - 1, box[1] + Math.min(0, b.my) - 1, box[2] + Math.min(0, b.mz) - 1,
        box[3] + Math.max(0, b.mx) + 1, box[4] + Math.max(0, b.my) + 1, box[5] + Math.max(0, b.mz) + 1,
      ];
    let hit = null, d0 = 0;
    const grow = f(0.3);
    const near = [];
    for (const t of targets) {
      const e = t.box;
      if (!(e[3] > area[0] && e[0] < area[3] && e[4] > area[1] && e[1] < area[4] && e[5] > area[2] && e[2] < area[5])) continue;
      if (t.reach && !t.reach(area)) continue; // a dragon part: the dragon's own box and chunk decide whether the world lists it
      near.push(t);
    }
    for (const t of orderTargets(near, targets)) { // b72: chunk list order decides equal distances (candidate-order.js)
      const e = t.box;
      if ((t.thrower || (t.playerThrower && b.owner === "player")) && b.ticks < 5 && !b.ownerBody) continue; // b92 credit92: the new body is another object than the old thrower (EntityThrowable compares `g`)
      const r = intercept([e[0] - grow, e[1] - grow, e[2] - grow, e[3] + grow, e[4] + grow, e[5] + grow], start, end);
      if (!r) continue;
      const d1 = Math.sqrt(dist2(start, r.vec));
      if (d1 < d0 || d0 === 0) {
        hit = t;
        d0 = d1;
      }
    }
    if ((hit || block) && this.remote) this.clientImpact(b); // the client's entity flies on (the destroy packet ends it)
    if ((hit || block) && !this.remote) {
      if (b.kind === "enderPearl") {
        if (typeof onPearlImpact !== "function") throw new Error("Ender pearl impact requires a synchronous adapter hook");
        aimPart(hit);
        onPearlImpact({ pearl: b, world, hit: hit?.ref ?? null, target: hit, block });
        // EntityThrowable.onUpdate goes on after onImpact (the pearl is dead now): it still moves, turns and falls once, as the other balls do (executed: pthrow-pearl-* records)
      } else if (b.kind === "potion") {
        // EntitySnowball.onImpact (zj.a): attackEntityFrom(thrown damage 0), eight snowballpoof at the ball's current position, then setDead.
        // EntityPotion.onImpact (witch-potions.js applies it): the position, the entity struck and the owner go out as an event.
        this.events.push({ potion: { x: b.x, y: b.y, z: b.z, damage: b.damage, owner: b.owner, hit: hit?.ref ?? null, ...(b.ownerBody ? { ownerBody: b.ownerBody } : {}) } }); // b93 credit93: the old EntityPlayerMP threw it
        b.dead = true;
      } else if (b.kind === "expBottle") {
        // EntityExpBottle.onImpact (spawn-eggs.js, applied by witch-potions.js): the break position goes out as an event; an entity hit does not matter.
        this.events.push({ expBottle: { x: b.x, y: b.y, z: b.z } });
        b.dead = true;
      } else {
        if (hit) { aimPart(hit); onHit(hit.ref, b); }
        if (b.kind === "egg") this.layEggs(b);
        if (!this.clientParticles) for (let i = 0; i < PARTICLES; i++) this.poof(b.x, b.y, b.z);
        b.dead = true;
      }
      // EntityThrowable.onUpdate goes on after onImpact: the dead entity still moves, turns and falls once (the record of the update).
    }
    b.x += b.mx;
    b.y += b.my;
    b.z += b.mz;
    // Rotation eases a fifth of the way to the heading (float maths).
    const flat = sqrtF(b.mx * b.mx + b.mz * b.mz);
    b.yaw = f((Math.atan2(b.mx, b.mz) * 180) / PI_D);
    b.pitch = f((Math.atan2(b.my, flat) * 180) / PI_D);
    while (f(b.pitch - b.prevPitch) < -180) b.prevPitch = f(b.prevPitch - 360);
    while (f(b.pitch - b.prevPitch) >= 180) b.prevPitch = f(b.prevPitch + 360);
    while (f(b.yaw - b.prevYaw) < -180) b.prevYaw = f(b.prevYaw - 360);
    while (f(b.yaw - b.prevYaw) >= 180) b.prevYaw = f(b.prevYaw + 360);
    b.pitch = f(b.prevPitch + f(f(b.pitch - b.prevPitch) * f(0.2)));
    b.yaw = f(b.prevYaw + f(f(b.yaw - b.prevYaw) * f(0.2)));
    // Drag 0.99 (0.8 in water, with four "bubble" a quarter tick behind) and gravity 0.03.
    if (b.water && this.spawner) for (let i = 0; i < 4; i++) this.spawner.spawn("bubble", b.x - b.mx * 0.25, b.y - b.my * 0.25, b.z - b.mz * 0.25, b.mx, b.my, b.mz);
    const drag = f(b.water ? 0.8 : 0.99);
    b.mx *= drag;
    b.my *= drag;
    b.mz *= drag;
    b.my -= f(b.kind === "potion" ? 0.05 : b.kind === "expBottle" ? 0.07 : 0.03); // EntityPotion / EntityExpBottle.getGravityVelocity
  }
  // The client half of EntityThrowable.onImpact (bytecode-read: tracker-hits-reference.json replays it): EntitySnowball and EntityEgg spawn eight
  // snowballpoof at the entity with zero velocity, EntityEnderPearl 32 portal at (posX, posY + rand.nextDouble() * 2, posZ) with gaussian x and z
  // velocity (draws in that order, from the entity's own Entity.rand); EntityPotion and EntityExpBottle do nothing on the client (the S28 does it).
  // The attack, the chicks, the teleport and the death are under !isRemote. A hit entity only matters as the reason for the impact.
  clientImpact(b) {
    if (b.kind === "snowball" || b.kind === "egg") for (let i = 0; i < PARTICLES; i++) this.emit("snowballpoof", b.x, b.y, b.z, 0, 0, 0);
    else if (b.kind === "enderPearl") {
      for (let i = 0; i < 32; i++) {
        const y = b.y + b.rand.nextDouble() * 2, vx = b.rand.nextGaussian(), vz = b.rand.nextGaussian();
        this.emit("portal", b.x, y, b.z, vx, 0, vz);
      }
    }
  }
  emit(name, x, y, z, vx, vy, vz) {
    if (this.sink) this.sink(name, x, y, z, vx, vy, vz);
    else if (name === "snowballpoof") this.poof(x, y, z);
    else this.spawner?.spawn(name, x, y, z, vx, vy, vz);
  }
  // new EntityBreakingFX(world, x, y, z, snowball) (bju) -> EntityFX (bkm).
  // Entity.rand draws the texture jitter, scale and lifetime (in that order);
  // Math.random the motion: each axis gets a +-0.4 kick, and the vector is
  // rescaled to length f * 0.4 with +0.1 upwards.
  poof(x, y, z) {
    if (!acceptsParticle("snowballpoof", this.particleSetting, this.particleRandom, x, y, z, this.particleViewer)) return null;
    const rand = this.rng(), r = this.random,
      jx = f(rand.nextFloat() * 3), jy = f(rand.nextFloat() * 3),
      scale = f(f(f(rand.nextFloat() * 0.5) + 0.5) * 2),
      max = Math.trunc(f(4 / f(f(rand.nextFloat() * 0.9) + 0.1)));
    let mx = f(f(r() * 2 - 1) * f(0.4)), my = f(f(r() * 2 - 1) * f(0.4)), mz = f(f(r() * 2 - 1) * f(0.4));
    const speed = f(f(r() + r() + 1) * f(0.15)), n = sqrtF(mx * mx + my * my + mz * mz);
    mx = (mx / n) * speed * 0.4000000059604645;
    my = (my / n) * speed * 0.4000000059604645 + 0.10000000149011612;
    mz = (mz / n) * speed * 0.4000000059604645;
    const p = { x, y, z, px: x, py: y, pz: z, mx, my, mz, jx, jy, scale: f(scale / 2), max, age: 0, dead: false, onGround: false, item: 312, layer: 2, owner: this.fx };
    return this.effects.add(p);
  }

  // Solid block boxes overlapping the volume (World.getCollidingBoundingBoxes);
  // the same walk as ItemEntities.boxes.
  boxes(world, x0, y0, z0, x1, y1, z1) {
    const out = [];
    for (let bx = Math.floor(x0); bx < Math.floor(x1 + 1); bx++)
      for (let by = Math.floor(y0) - 1; by < Math.floor(y1 + 1); by++)
        for (let bz = Math.floor(z0); bz < Math.floor(z1 + 1); bz++)
          if (world.solid(bx, by, bz))
            for (const [a, b, c, d, e, g] of collisionBoxList(world, bx, by, bz))
              if (bx + d > x0 && bx + a < x1 && by + e > y0 && by + b < y1 && bz + g > z0 && bz + c < z1) out.push([bx + a, by + b, bz + c, bx + d, by + e, bz + g]);
    return out;
  }
  // EntityFX.onUpdate (bkm.h): age, gravity 0.04, Entity.moveEntity (y, x, z
  // against block boxes), drag 0.98 and, on the ground, 0.7 horizontally.
  moveParticle(world, p) {
    p.px = p.x;
    p.py = p.y;
    p.pz = p.z;
    if (p.age++ >= p.max) p.dead = true;
    p.my -= 0.04 * f(1);
    let dx = p.mx, dy = p.my, dz = p.mz;
    const box = [p.x - P_HW, p.y - P_YOFF, p.z - P_HW, p.x + P_HW, p.y - P_YOFF + P_H, p.z + P_HW],
      list = this.boxes(world, Math.min(box[0], box[0] + dx), Math.min(box[1], box[1] + dy), Math.min(box[2], box[2] + dz), Math.max(box[3], box[3] + dx), Math.max(box[4], box[4] + dy), Math.max(box[5], box[5] + dz)),
      ody = dy, odx = dx, odz = dz;
    for (const o of list)
      if (o[3] > box[0] && o[0] < box[3] && o[5] > box[2] && o[2] < box[5]) {
        if (dy > 0 && o[1] >= box[4]) dy = Math.min(dy, o[1] - box[4]);
        else if (dy < 0 && o[4] <= box[1]) dy = Math.max(dy, o[4] - box[1]);
      }
    box[1] += dy;
    box[4] += dy;
    for (const o of list)
      if (o[4] > box[1] && o[1] < box[4] && o[5] > box[2] && o[2] < box[5]) {
        if (dx > 0 && o[0] >= box[3]) dx = Math.min(dx, o[0] - box[3]);
        else if (dx < 0 && o[3] <= box[0]) dx = Math.max(dx, o[3] - box[0]);
      }
    box[0] += dx;
    box[3] += dx;
    for (const o of list)
      if (o[4] > box[1] && o[1] < box[4] && o[3] > box[0] && o[0] < box[3]) {
        if (dz > 0 && o[2] >= box[5]) dz = Math.min(dz, o[2] - box[5]);
        else if (dz < 0 && o[5] <= box[2]) dz = Math.max(dz, o[5] - box[2]);
      }
    p.x += dx;
    p.y += dy;
    p.z += dz;
    p.onGround = ody !== dy && ody < 0;
    if (odx !== dx) p.mx = 0;
    if (odz !== dz) p.mz = 0;
    if (ody !== dy) p.my = 0;
    p.mx *= 0.9800000190734863;
    p.my *= 0.9800000190734863;
    p.mz *= 0.9800000190734863;
    if (p.onGround) {
      p.mx *= 0.699999988079071;
      p.mz *= 0.699999988079071;
    }
  }
  // Browser entity snapshots keep Pos, Motion and Rotation; ender pearls also
  // retain kind and their local owner token. Entity RNG, in-air age, particles,
  // and native in-ground/shake fields remain transient in browser saves.
  serialize() {
    return this.balls.map((b) => {
      // A pearl without a thrower (a Java save's ownerless EntityEnderPearl) is saved without an owner and just dies on impact.
      if (b.kind === "enderPearl" && b.owner != null && b.owner !== "player") throw new Error("Cannot save ender pearl without local owner token");
      return { x: b.x, y: b.y, z: b.z, mx: b.mx, my: b.my, mz: b.mz, yaw: b.yaw, pitch: b.pitch,
        ...(b.kind === "egg" ? { kind: "egg" } : b.kind === "enderPearl" ? { kind: "enderPearl", ...(b.owner === "player" ? { owner: b.owner } : {}) } : {}),
        ...(b.fire ? { fire: b.fire } : {}), ...(b.dispensed ? { dispensed: true } : {}), ...saveOwnerBody(b), ...keptBaseSave(b) }; /* b88 entnbt88: Air, UUID, PortalCooldown, Dimension */ // b84 cmdfix84: any nonzero short; b80 fluids80: Entity.writeToNBT's Fire
    });
  }
  load(list) {
    this.clear();
    const ok = (v) => Number.isFinite(v);
    for (const d of Array.isArray(list) ? list : []) {
      const kindKnown = d && (d.kind == null || d.kind === "snowball" || d.kind === "egg" || d.kind === "enderPearl");
      if (d && kindKnown && [d.x, d.y, d.z, d.mx, d.my, d.mz].every(ok) && (d.kind !== "enderPearl" || d.owner === "player" || d.owner === undefined)) {
        const yaw = ok(d.yaw) ? f(d.yaw) : 0, pitch = ok(d.pitch) ? f(d.pitch) : 0;
        const kind = d.kind === "egg" ? "egg" : d.kind === "enderPearl" ? "enderPearl" : "snowball", rand = this.rng();
        this.balls.push({ kind, ...(kind === "enderPearl" ? { ...(d.owner === "player" ? { owner: "player" } : {}), random: rand } : {}), x: d.x, y: d.y, z: d.z, px: d.x, py: d.y, pz: d.z, mx: d.mx, my: d.my, mz: d.mz, yaw, pitch, prevYaw: yaw, prevPitch: pitch, ticks: 0, rand, dead: false, ...(Number.isInteger(d.fire) && d.fire !== 0 ? { fire: Math.max(-32768, Math.min(32767, d.fire)) } : {}), ...(d.dispensed === true ? { dispensed: true } : {}), ...loadOwnerBody(d), ...keptBaseRestore(d) }); // b89 credit89: a dispensed ball stays ownerless // b88 entnbt88: kept Entity keys // b84 cmdfix84: a negative counter too
      }
    }
  }
  clear() {
    this.balls = [];
    const list = this.effects.layers[2];
    for (let i = 0; i < list.length; i++) if (list[i].owner === this.fx) list.splice(i--, 1);
    this.events = [];
  }
}
