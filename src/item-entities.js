import { isFrozen } from "./saved-order.js"; // b62: an unloaded chunk's entities are in no chunk list (getEntitiesWithinAABB misses them)
import { ringEntityActive } from './streaming-ticks.js';
// EntityItem (xk) from the 1.7.10 JAR: 0.25 x 0.25 boxes with gravity 0.04,
// 0.98 drag (block slipperiness x 0.98 on the ground), Entity.moveEntity
// collision, func_145771_j push-out, merging with neighbours within 0.5
// blocks, a 6,000-tick lifetime and EntityPlayer's pickup box. `y` is the
// bottom of the box; EntityItem's posY sits half the height (0.125) above it.
import { explosionImpact } from "./explosion.js";
import { collisionBoxList, slipperiness } from "./world.js";
import { movingBoxes } from "./moving-boxes.js";
import { copyStack, sameStackItem } from "./inventory.js";
import { waterAcceleration, inLava } from "./fluids.js";
import { LAVA } from "./world.js";

import { webMove } from './webs.js';
import { blockCollisions } from "./block-collisions.js";
import { entityWet } from "./entity-wet.js"; // b83 rain83
import { entityPushOut } from "./entities.js";
import { freshEntityRandom, gaussianFrom } from "./java-random.js";
import { orderTargets } from "./candidate-order.js"; // b73
import { fast83, pickupHits, sameTargets, fail83 } from "./mpperf83-fast.js"; // b83 mpperf83
import { mhSin, mhCos } from "./lighting.js";
import { World, WATER } from "./world.js";
import { BoxPool, constCellTable, lavaIn } from "./mpperf81-fast.js";
import { fast86, fail86 } from "./mpperf86-fast.js"; // b86 mpperf86
import { fast103, lavaAround103 } from "./mpperf103-fast.js"; // b103 mpperf103
import { fast87, fail87, sameBxz } from "./mpperf87-fast.js"; // b87 mpperf87
import { keptBaseSave, keptBaseRestore } from "./entity-base-nbt.js"; // b88 entnbt88
import { fast105 } from "./mpperf105-fast.js"; // b105 mpperf105

const W = 0.125, H = 0.25, LIFETIME = 6000;
// b87 mpperf87: pushOut's box in a scratch array (the same six numbers as box()).
const PUSH_BOX87 = [0, 0, 0, 0, 0, 0];
const itemBoxInto = (out, e) => { out[0] = e.x - W; out[1] = e.y; out[2] = e.z - W; out[3] = e.x + W; out[4] = e.y + H; out[5] = e.z + W; return out; };
const f = Math.fround, PI_F = Math.fround(Math.PI);

// b86 mpperf86: item move's scratch (one non-nested call at a time), the block cells' constant boxes and the reused collision hooks.
const NO_BOXES = Object.freeze([]);
const itemCell = (w, x, y, z) => (w.solid(x, y, z) ? collisionBoxList(w, x, y, z) : NO_BOXES);
const itemCells = constCellTable(itemCell);
// The collision hooks of move's tail (the reference builds one literal with two closures and a getter per call).
class ItemHooks86 {
  constructor() { this.owner = null; this.e = null; this.wetIn = false; this.rain = null; }
  hurt(source, amount) { return this.owner.hurt(this.e, amount); }
  get wet() { const e = this.e; return entityWet(this.wetIn, this.rain, e.x, e.y + W, e.z, H); }
  fizz() {
    const e = this.e, it = this.owner, r = it.rng(e);
    it.sounds.push({ name: "random.fizz", volume: 0.7, pitch: f(1.6 + f(f(r() - r()) * 0.4)), x: e.x, y: e.y, z: e.z });
  }
}
const MOVE86 = { busy: false, pool: new BoxPool(), list: [], box: [0, 0, 0, 0, 0, 0], hit: [0, 0, 0, 0, 0, 0], hooks: new ItemHooks86() };
// ItemEntities.boxes into `list` (the moving-block boxes, then each solid cell's boxes as pooled arrays, valid until the next call).
function itemBoxesInto(world, x0, y0, z0, x1, y1, z1, list, pool) {
  list.length = 0; pool.reset();
  const mv = movingBoxes([x0, y0, z0, x1, y1, z1], world);
  for (let k = 0; k < mv.length; k++) list.push(mv[k]);
  const xa = Math.floor(x1 + 1), ya = Math.floor(y1 + 1), za = Math.floor(z1 + 1);
  for (let bx = Math.floor(x0); bx < xa; bx++)
    for (let by = Math.floor(y0) - 1; by < ya; by++)
      for (let bz = Math.floor(z0); bz < za; bz++) {
        const id = world.get(bx, by, bz);
        if (id === 0) continue; // air is never solid
        const local = itemCells(id) ?? itemCell(world, bx, by, bz);
        for (let k = 0; k < local.length; k++) {
          const l = local[k], a = l[0], b = l[1], c = l[2], d = l[3], e = l[4], g = l[5];
          if (bx + d > x0 && bx + a < x1 && by + e > y0 && by + b < y1 && bz + g > z0 && bz + c < z1) list.push(pool.box(bx + a, by + b, bz + c, bx + d, by + e, bz + g));
        }
      }
  return list;
}
// tickOne's World.handleMaterialAcceleration pre-test on the item's own box (unshrunk): no water cell in the scanned range means { wet: false, push: [0, 0, 0] }.
function dryItem(world, e) {
  const ax = Math.floor(e.x - W), bx = Math.floor(e.x + W + 1), ay = Math.floor(e.y), by = Math.floor(e.y + H + 1), az = Math.floor(e.z - W), bz = Math.floor(e.z + W + 1);
  for (let x = ax; x < bx; x++) for (let y = ay; y < by; y++) for (let z = az; z < bz; z++) if (world.get(x, y, z) === WATER) return false;
  return true;
}

export class ItemEntities {
  constructor(random = Math.random) {
    this.random = random;
    // Entity.rand (push-out speed, lava and fire fizz): each native item owns one. The live game (the default Math.random) gives each item its own; a host that injects a fixed or seeded
    // `random` (replays, away runs) keeps one shared stream. The spawn motion draws are the constructor's Math.random and stay on `random`.
    this.entityRandom = random === Math.random ? freshEntityRandom : null;
    this.rands = new WeakMap();
    this.items = [];
    // A client world's items (object-tracker.js): EntityItem.onUpdate without the !isRemote parts, the merge search and the lifetime.
    this.remote = false;
    // b83 rain83: `rain(x, y, z)`, the world's canLightningStrikeAt, for the rain half of Entity.isWet in moveEntity's fire tail (entity-wet.js); null: no rain.
    this.rain = null;
    // Sounds items made this tick ({ name, volume, pitch, x, y, z }); the caller drains them.
    this.sounds = [];
  }
  // EntityItem(world, x, posY, z, stack): random hover phase, motion
  // (rand * 0.2 - 0.1, 0.2, rand * 0.2 - 0.1); the pickup delay field starts at 0.
  // `empty` keeps a Count 0 stack, as EntityItem.readEntityFromNBT does (a read one lives and ticks; attributes2-reference.json itemRead).
  spawn(stack, x, posY, z, { delay = 0, motion = null, death = false, empty = false } = {}) {
    if (!(stack?.count > 0 || (empty && stack?.count <= 0))) return null; // Count -1 is kept too; its pickup puts a -1 stack in the inventory (neg-stacks2-reference.json pickup)
    const r = this.random,
      item = {
        stack: copyStack(stack),
        x, y: posY - W, z,
        mx: motion ? motion[0] : f(r() * 0.2 - 0.1),
        my: motion ? motion[1] : 0.2,
        mz: motion ? motion[2] : f(r() * 0.2 - 0.1),
        hover: f(r() * Math.PI * 2),
        age: 0, ticks: 0, delay, onGround: false, death, health: 5, fire: 0,
        px: x, py: posY - W, pz: z,
      };
    this.items.push(item);
    this.joined?.(item); // entity-simulation.js (entityWalkers): the entity's place in World.loadedEntityList
    return item;
  }
  rng(e) {
    if (!this.entityRandom) return this.random;
    let r = this.rands.get(e);
    if (!r) this.rands.set(e, r = this.entityRandom());
    return r;
  }
  // Block.dropBlockAsItem (func_149642_a): 0.7-wide random spread inside the
  // block; Block.dropBlockAsItemWithChance makes each dropped item its own
  // entity of one.
  dropBlock(stacks, bx, by, bz) {
    const r = this.random, spread = () => f(f(r() * 0.7) + f(0.15));
    for (const s of stacks)
      for (let n = 0; n < s.count; n++) this.spawn({ ...s, count: 1 }, bx + spread(), by + spread(), bz + spread(), { delay: 10 });
  }
  // EntityLiving.dropFewItems -> Entity.entityDropItem(stack, offsetY): one entity
  // per item at the mob's position, `offsetY` above it. `shear` ({offsetY, kick})
  // is EntitySheep's: wool leaves 1.0 up with the kick [mx, my, mz] added to the
  // usual random motion.
  dropMob(id, count, at, damage = 0, shear = null) {
    // b82 pots82: `blockSpread` events are a block's dropBlockAsItem at the block corner `at`, spread like dropBlock.
    if (shear?.blockSpread) return this.dropBlock([{ id, count, damage: damage || 0, ...(Number.isInteger(shear.rawDamage) && shear.rawDamage > 0 ? { rawDamage: shear.rawDamage } : {}) }], at.x, at.y, at.z);
    // b106 tiles106: a mob's dropEquipment / pickup replacement drops its one stack whole (`stackCount`: Count 100, -1), not `count` pieces.
    for (let n = 0; n < count; n++) {
      const r = this.random, kick = shear?.kick,
        motion = kick ? [f(f(r() * 0.2 - 0.1) + kick[0]), f(0.2 + kick[1]), f(f(r() * 0.2 - 0.1) + kick[2])] : null;
      this.spawn({ id, count: Number.isInteger(shear?.stackCount) ? shear.stackCount : 1, damage: damage || 0, ...(Number.isInteger(shear?.rawDamage) && shear.rawDamage > 0 ? { rawDamage: shear.rawDamage } : {}), ...(shear?.enchantments ? { enchantments: shear.enchantments.map((e) => ({ id: e.id, lvl: e.lvl })) } : {}) }, at.x, at.y + (shear?.offsetY || 0), at.z, { delay: 10, motion, empty: Number.isInteger(shear?.stackCount) }); // Entity.entityDropItem spawns Count -1 (only a size 0 stack is refused, upstream)
    }
  }
  // BlockFurnace/BlockChest.breakBlock: each stack leaves from a random point
  // 0.1-0.9 inside the block in pieces of 10-30, with gaussian motion x 0.05
  // (+0.2 up) and no pickup delay.
  spill(stacks, bx, by, bz) {
    const r = this.random, // Block.rand.nextGaussian: the polar method with StrictMath.log (java-random.js), the cached second value kept per host
      gauss = (this.spillGauss ??= gaussianFrom(r));
    for (const s of stacks) {
      if (!s?.count) continue;
      const ox = f(f(r() * 0.8) + 0.1), oy = f(f(r() * 0.8) + 0.1), oz = f(f(r() * 0.8) + 0.1);
      let left = s.count;
      while (left > 0) {
        const n = Math.min(left, Math.floor(r() * 21) + 10);
        left -= n;
        this.spawn({ ...s, count: n }, bx + ox, by + oy, bz + oz, { motion: [f(gauss() * 0.05), f(gauss() * 0.05 + 0.2), f(gauss() * 0.05)] });
      }
    }
  }
  // EntityPlayer.func_146097_a: from 1.32 above the feet (posY - 0.3 + eye
  // height on the server) with a 40-tick delay. Thrown items leave along the
  // view at 0.3 plus a small random kick; death drops scatter up to 0.5.
  dropPlayer(stack, feet, yaw, pitch, scatter = false, death = false) {
    const r = this.random;
    let motion;
    if (scatter) {
      // qh.a / qh.b are MathHelper's float sine table, in float arithmetic (executed: EntityFlightProbe scatter records).
      const speed = f(r() * f(0.5)), angle = f(f(r() * PI_F) * 2);
      motion = [f(-mhSin(angle) * speed), 0.20000000298023224, f(mhCos(angle) * speed)];
    } else {
      // This build's yaw/pitch are radians, looking along (-sin yaw, sin pitch, -cos yaw); the native degrees are 180 - yaw and -pitch. The direction runs through the sine
      // table (qh.a/qh.b), the random kick through Math.sin/cos, as func_146097_a does.
      const mcYaw = f(180 - (yaw * 180) / Math.PI), mcPitch = f((-pitch * 180) / Math.PI),
        k = f(f(mcYaw / 180) * PI_F), p = f(f(mcPitch / 180) * PI_F), s = f(0.3), cp = mhCos(p);
      const x = f(f(-mhSin(k) * cp) * s), z = f(f(mhCos(k) * cp) * s), my = f(f(-mhSin(p) * s) + f(0.1));
      const angle = f(f(r() * PI_F) * 2), kick = f(f(0.02) * f(r()));
      motion = [x + Math.cos(angle) * kick, my + f(f(r() - r()) * f(0.1)), z + Math.sin(angle) * kick];
    }
    // EntityPlayer.func_146097_a drops any stack but an exact size 0, a negative one included (neg-stacks2-reference.json drop).
    if (!stack || stack.count === 0) return null;
    return this.spawn(stack, feet.x, feet.y - 0.30000001192092896 + 1.6200000047683716, feet.z, { delay: 40, motion, death, empty: true });
  }
  box(e) {
    return [e.x - W, e.y, e.z - W, e.x + W, e.y + H, e.z + W];
  }
  // Solid block boxes overlapping [x0..x1] (World.getCollidingBoundingBoxes), with the moving piston blocks' boxes.
  boxes(world, x0, y0, z0, x1, y1, z1) {
    const out = movingBoxes([x0, y0, z0, x1, y1, z1], world);
    for (let bx = Math.floor(x0); bx < Math.floor(x1 + 1); bx++)
      for (let by = Math.floor(y0) - 1; by < Math.floor(y1 + 1); by++)
        for (let bz = Math.floor(z0); bz < Math.floor(z1 + 1); bz++)
          if (world.solid(bx, by, bz))
            for (const [a, b, c, d, e, g] of collisionBoxList(world, bx, by, bz))
              if (bx + d > x0 && bx + a < x1 && by + e > y0 && by + b < y1 && bz + g > z0 && bz + c < z1) out.push([bx + a, by + b, bz + c, bx + d, by + e, bz + g]);
    return out;
  }
  // Entity.func_145771_j at the item's centre (entities.js entityPushOut).
  pushOut(world, e) {
    const p = entityPushOut(world, e.x, e.y + W, e.z, fast87.mode !== "off" && this.box === ItemEntities.prototype.box ? itemBoxInto(PUSH_BOX87, e) : this.box(e), this.rng(e)); // b87 mpperf87: a scratch box (entityPushOut only reads it)
    if (!p) return false;
    e[["mx", "my", "mz"][p[0]]] = p[1];
    return true;
  }
  // Entity.moveEntity without stepping: y, then x, then z against block boxes. The tail
  // (block-collisions.js): cactus and fire take 1 of the item's 5 health, webs, the fire
  // counter (fireResistance 1) and the wet fizz. A noClip move returns before it. `delta` is an outside move's [dx, dy, dz] (a
  // piston push, push() below) instead of the item's motion; blocked axes still zero the motion.
  move(world, e, noClip, wet = false, delta = null) {
    if (fast86.mode !== "off" && !MOVE86.busy && this.box === ItemEntities.prototype.box && this.boxes === ItemEntities.prototype.boxes && typeof world.get === "function" && world.solid === World.prototype.solid) { this.moveFast86(world, e, noClip, wet, delta); return; }
    let dx = e.mx, dy = e.my, dz = e.mz;
    if (delta) [dx, dy, dz] = delta;
    if (noClip) {
      e.x += dx;
      e.y += dy;
      e.z += dz;
      return; // Entity.moveEntity's noClip branch only offsets the box (onGround stays, javap sa.d)
    }
    if (!delta) [dx, dy, dz] = webMove(e, e, ['mx', 'my', 'mz']);
    else if (e.inWeb) {
      // Entity.moveEntity's web slowdown on the given delta, which also zeroes the motion.
      e.inWeb = false;
      dx *= 0.25; dy *= 0.05000000074505806; dz *= 0.25;
      e.mx = e.my = e.mz = 0;
    }
    // Entity.moveEntity offsets the persistent box and then reads posX = (minX + maxX) / 2 (and posZ): the box is kept (`bxz`: minX, maxX, minZ, maxZ) while it still belongs to the position,
    // so a sideways drift rounds as natively (batch 48, the death-drop records: one unit in the last place).
    let [a, b, c, d, g, h] = this.box(e);
    if (e.bxz && (e.bxz[0] + e.bxz[1]) / 2 === e.x && (e.bxz[2] + e.bxz[3]) / 2 === e.z) [a, d, c, h] = e.bxz;
    const list = this.boxes(world, Math.min(a, a + dx), Math.min(b, b + dy), Math.min(c, c + dz), Math.max(d, d + dx), Math.max(g, g + dy), Math.max(h, h + dz)),
      box = [a, b, c, d, g, h];
    const ody = dy, odx = dx, odz = dz;
    for (let oi = 0, n = list.length; oi < n; oi++) // b84 mpperf84: indexed, no iterator
      { const o = list[oi];
      if (o[3] > box[0] && o[0] < box[3] && o[5] > box[2] && o[2] < box[5]) {
        if (dy > 0 && o[1] >= box[4]) dy = Math.min(dy, o[1] - box[4]);
        else if (dy < 0 && o[4] <= box[1]) dy = Math.max(dy, o[4] - box[1]);
      } }
    box[1] += dy;
    box[4] += dy;
    for (let oi = 0, n = list.length; oi < n; oi++) // b84 mpperf84: indexed, no iterator
      { const o = list[oi];
      if (o[4] > box[1] && o[1] < box[4] && o[5] > box[2] && o[2] < box[5]) {
        if (dx > 0 && o[0] >= box[3]) dx = Math.min(dx, o[0] - box[3]);
        else if (dx < 0 && o[3] <= box[0]) dx = Math.max(dx, o[3] - box[0]);
      } }
    box[0] += dx;
    box[3] += dx;
    for (let oi = 0, n = list.length; oi < n; oi++) // b84 mpperf84: indexed, no iterator
      { const o = list[oi];
      if (o[4] > box[1] && o[1] < box[4] && o[3] > box[0] && o[0] < box[3]) {
        if (dz > 0 && o[2] >= box[5]) dz = Math.min(dz, o[2] - box[5]);
        else if (dz < 0 && o[5] <= box[2]) dz = Math.max(dz, o[5] - box[2]);
      } }
    e.bxz = [box[0], box[3], c + dz, h + dz];
    e.x = (box[0] + box[3]) / 2;
    e.y += dy;
    e.z = (e.bxz[2] + e.bxz[3]) / 2;
    e.onGround = ody !== dy && ody < 0;
    e.collidedH = odx !== dx || odz !== dz; // isCollidedHorizontally
    if (odx !== dx) e.mx = 0;
    if (odz !== dz) e.mz = 0;
    if (ody !== dy) e.my = 0;
    const rain = this.rain;
    blockCollisions(world, this.box(e), e, {
      hurt: (source, amount) => this.hurt(e, amount),
      get wet() { return entityWet(wet, rain, e.x, e.y + W, e.z, H); }, // b83 rain83: isWet after the move (posY = y + yOffset, height 0.25)
      fizz: () => {
        const r = this.rng(e);
        this.sounds.push({ name: "random.fizz", volume: 0.7, pitch: f(1.6 + f(f(r() - r()) * 0.4)), x: e.x, y: e.y, z: e.z }); // b84 rain84: playSoundAtEntity plays at posY - yOffset, the feet
      },
    });
  }
  // b86 mpperf86: `move` without its temporary arrays: the web move's axis list and result (read in place when the item is not in a web), the box (locals), the box
  // list (pooled boxes, constant cells from a per-id table), the working box, and the collision hooks (one reused object). Same arithmetic in the same order.
  moveFast86(world, e, noClip, wet, delta) {
    let dx = e.mx, dy = e.my, dz = e.mz;
    if (delta) { dx = delta[0]; dy = delta[1]; dz = delta[2]; }
    if (noClip) {
      e.x += dx;
      e.y += dy;
      e.z += dz;
      return;
    }
    if (!delta) { if (e.inWeb) [dx, dy, dz] = webMove(e, e, ["mx", "my", "mz"]); }
    else if (e.inWeb) {
      e.inWeb = false;
      dx *= 0.25; dy *= 0.05000000074505806; dz *= 0.25;
      e.mx = e.my = e.mz = 0;
    }
    let a = e.x - W, b = e.y, c = e.z - W, d = e.x + W, g = e.y + H, h = e.z + W;
    const bxz = e.bxz;
    if (bxz && (bxz[0] + bxz[1]) / 2 === e.x && (bxz[2] + bxz[3]) / 2 === e.z) { a = bxz[0]; d = bxz[1]; c = bxz[2]; h = bxz[3]; }
    const S = MOVE86;
    S.busy = true;
    try {
      const x0 = Math.min(a, a + dx), y0 = Math.min(b, b + dy), z0 = Math.min(c, c + dz), x1 = Math.max(d, d + dx), y1 = Math.max(g, g + dy), z1 = Math.max(h, h + dz);
      const list = itemBoxesInto(world, x0, y0, z0, x1, y1, z1, S.list, S.pool), box = S.box;
      if (fast86.mode === "verify") {
        const ref = this.boxes(world, x0, y0, z0, x1, y1, z1);
        if (ref.length !== list.length || ref.some((r, k) => r.length !== list[k].length || r.some((v, j) => !Object.is(v, list[k][j])))) fail86("item boxes");
      }
      box[0] = a; box[1] = b; box[2] = c; box[3] = d; box[4] = g; box[5] = h;
      const ody = dy, odx = dx, odz = dz, n = list.length;
      for (let oi = 0; oi < n; oi++) {
        const o = list[oi];
        if (o[3] > box[0] && o[0] < box[3] && o[5] > box[2] && o[2] < box[5]) {
          if (dy > 0 && o[1] >= box[4]) dy = Math.min(dy, o[1] - box[4]);
          else if (dy < 0 && o[4] <= box[1]) dy = Math.max(dy, o[4] - box[1]);
        }
      }
      box[1] += dy;
      box[4] += dy;
      for (let oi = 0; oi < n; oi++) {
        const o = list[oi];
        if (o[4] > box[1] && o[1] < box[4] && o[5] > box[2] && o[2] < box[5]) {
          if (dx > 0 && o[0] >= box[3]) dx = Math.min(dx, o[0] - box[3]);
          else if (dx < 0 && o[3] <= box[0]) dx = Math.max(dx, o[3] - box[0]);
        }
      }
      box[0] += dx;
      box[3] += dx;
      for (let oi = 0; oi < n; oi++) {
        const o = list[oi];
        if (o[4] > box[1] && o[1] < box[4] && o[3] > box[0] && o[0] < box[3]) {
          if (dz > 0 && o[2] >= box[5]) dz = Math.min(dz, o[2] - box[5]);
          else if (dz < 0 && o[5] <= box[2]) dz = Math.max(dz, o[5] - box[2]);
        }
      }
      list.length = 0;
      if (fast87.mode === "off" || !sameBxz(e.bxz, box[0], box[3], c + dz, h + dz)) e.bxz = [box[0], box[3], c + dz, h + dz]; // b87 mpperf87: a resting item's box numbers are unchanged, so its array stays (bxz arrays are never written)
      e.x = (box[0] + box[3]) / 2;
      e.y += dy;
      e.z = (e.bxz[2] + e.bxz[3]) / 2;
      e.onGround = ody !== dy && ody < 0;
      e.collidedH = odx !== dx || odz !== dz;
      if (odx !== dx) e.mx = 0;
      if (odz !== dz) e.mz = 0;
      if (ody !== dy) e.my = 0;
      const hit = S.hit, hooks = S.hooks;
      hit[0] = e.x - W; hit[1] = e.y; hit[2] = e.z - W; hit[3] = e.x + W; hit[4] = e.y + H; hit[5] = e.z + W;
      hooks.owner = this; hooks.e = e; hooks.wetIn = wet; hooks.rain = this.rain;
      blockCollisions(world, hit, e, hooks);
    } finally {
      S.busy = false; S.hooks.owner = S.hooks.e = S.hooks.rain = null;
    }
  }
  // TileEntityPiston pushing the item: Entity.moveEntity by the push delta with the item's own fields, the noClip its last tick's
  // pushOutOfBlocks set (EntityItem.onUpdate: noClip = func_145771_j) and inWater from its last handleWaterMovement.
  push(world, e, dx, dy, dz) {
    if (!e.dead) this.move(world, e, !!e.noClip, !!e.inWater, [dx, dy, dz]);
  }
  // EntityItem.combineItems: the smaller stack joins the larger one.
  combine(e, other, maxStack) {
    if (e === other || e.dead || other.dead) return false;
    const a = e.stack, b = other.stack;
    if (!sameStackItem(a, b)) return false;
    if (b.count < a.count) return this.combine(other, e, maxStack);
    if (a.count + b.count > maxStack(b)) return false;
    b.count += a.count;
    other.delay = Math.max(other.delay, e.delay);
    other.age = Math.min(other.age, e.age);
    e.dead = true;
    return true;
  }
  // EntityItem.attackEntityFrom (xk.a): health 5, the item dies at 0.
  hurt(e, amount) {
    if (e.invulnerable) return; // b85 fire85: xk.a tests isEntityInvulnerable before setBeenAttacked (bytecode-read)
    e.velocityChanged = true; // Entity.setBeenAttacked: EntityItem.attackEntityFrom sets it before the health, so the tracker sends S12
    e.health = Math.trunc(e.health - amount);
    if (e.health <= 0) e.dead = true;
  }
  // Explosion.doExplosionA: posY is the box centre, with inherited eye height 0.
  explode(world, x, y, z, size, exploder = null) {
    for (const e of this.items) if (e !== exploder) this.explodeOne(world, e, x, y, z, size);
  }
  // b83 blastorder83: one item's turn in doExplosionA's single list (explosion-simulation.js runs every kind in the native list order).
  explodeOne(world, e, x, y, z, size) {
    if (e.dead || isFrozen(e)) return;
    const posY = e.y + W, hit = explosionImpact(world, x, y, z, size, e.x, posY, e.z, posY, this.box(e));
    if (!hit) return;
    this.hurt(e, hit.damage);
    e.mx += hit.push[0]; e.my += hit.push[1]; e.mz += hit.push[2];
  }
  // The fire and lava part of Entity.onEntityUpdate (sa.C), after the water
  // check: burning deals 1 (onFire) every 20 ticks of the counter; touching lava
  // deals 4 (lava) and sets fire for 15 s (setFire keeps the larger counter).
  // Fire blocks and cactus act in move's tail.
  burn(world, e) {
    if (e.fire > 0) {
      if (e.fire % 20 === 0) this.hurt(e, 1);
      e.fire--;
    }
    if (this.lavaAt86(world, e)) {
      this.hurt(e, 4);
      e.fire = Math.max(e.fire, 300);
    }
  }
  // b86 mpperf86: Entity.handleLavaMovement on six numbers (mpperf81 lavaIn) instead of the box and the shrunk box.
  lavaAt86(world, e) {
    const mode = fast86.mode;
    if (mode === "off" || this.box !== ItemEntities.prototype.box || typeof world.get !== "function") return inLava(world, this.box(e));
    const v = fast103.mode !== "off" ? lavaAround103(world, e.x, e.y, e.z, W, H) : lavaIn(world, e.x - W, e.y, e.z - W, e.x + W, e.y + H, e.z + W); // b103 mpperf103: the six doubles are made inside, not boxed as arguments
    if (mode === "verify" && v !== inLava(world, this.box(e))) fail86("item lava");
    return v;
  }
  // EntityItem.onUpdate for every item.
  tick(world, maxStack = () => 64) {
    if (fast105.mode === "off") for (const e of this.items) this.tickOne(world, e, maxStack);
    else { const items = this.items; for (let k = 0; k < items.length; k++) this.tickOne(world, items[k], maxStack); } // b105 mpperf105: the same live array, no iterator
    this.reap();
  }
  reap() { this.items = this.items.filter((e) => !e.dead); }
  // One item's update: a walk that holds every kind in one list (entity-simulation.js (entityWalkers)) calls this where the item stands in it.
  tickOne(world, e, maxStack = () => 64) {
    if (e.dead || !ringEntityActive(world,e)) return;
    let wasWet = false;
    // Entity.onUpdate runs handleWaterMovement first; EntityItem (xk.N) passes
    // its own box to World.handleMaterialAcceleration, unshrunk.
    const quick86 = fast86.mode !== "off" && this.box === ItemEntities.prototype.box && typeof world.get === "function";
    if (world.getMeta && quick86 && dryItem(world, e)) { // b86 mpperf86: no water cell, so no box, no result object
      if (fast86.mode === "verify") { const r = waterAcceleration(world, this.box(e)); if (r.wet !== false || r.push.some((v) => !Object.is(v, 0))) fail86("item water"); }
      e.mx += 0; e.my += 0; e.mz += 0; // the reference adds the zero push (a -0 motion becomes 0)
    } else if (world.getMeta) {
      const { wet, push } = waterAcceleration(world, this.box(e));
      e.mx += push[0];
      e.my += push[1];
      e.mz += push[2];
      if (wet) e.fire = 0;
      wasWet = wet;
    }
    this.burn(world, e);
    e.ticks++;
    if (e.delay > 0) e.delay--;
    e.px = e.x;
    e.py = e.y;
    e.pz = e.z;
    e.my -= 0.03999999910593033;
    const noClip = this.pushOut(world, e);
    e.noClip = noClip; // kept for a piston push between ticks (push()); not saved
    e.inWater = wasWet;
    this.move(world, e, noClip, wasWet);
    const moved = Math.trunc(e.px) !== Math.trunc(e.x) || Math.trunc(e.py + W) !== Math.trunc(e.y + W) || Math.trunc(e.pz) !== Math.trunc(e.z);
    if (moved || e.ticks % 25 === 0) {
      // EntityItem.onUpdate: an item whose cell is lava is thrown up and
      // sideways with a fizz (volume 0.4, pitch 2 + 0.4 * random).
      if (world.get(Math.floor(e.x), Math.floor(e.y + W), Math.floor(e.z)) === LAVA) {
        const r = this.rng(e);
        e.my = 0.20000000298023224;
        e.mx = f(f(r() - r()) * 0.2);
        e.mz = f(f(r() - r()) * 0.2);
        this.sounds.push({ name: "random.fizz", volume: 0.4, pitch: f(2 + f(f(r()) * 0.4)), x: e.x, y: e.y, z: e.z }); // b84 rain84: playSoundAtEntity plays at posY - yOffset, the feet
      }
      // b87 mpperf87: with the class's own box, the boxes are read in place (no array per item and candidate); the list is walked by index (as its iterator does)
      const q87 = fast87.mode !== "off" && this.box === ItemEntities.prototype.box;
      let a, b, c, d, g, h;
      if (q87) { a = e.x - W; b = e.y; c = e.z - W; d = e.x + W; g = e.y + H; h = e.z + W; } else [a, b, c, d, g, h] = this.box(e);
      const list = this.remote ? [] : this.items;
      for (let k = 0; k < list.length; k++) {
        const o = list[k];
        if (o === e || o.dead || isFrozen(o)) continue;
        // Cheap reject, result-neutral: the grown boxes meet only within 0.75 sideways and 0.25 up (ring items made the scan longer).
        if (Math.abs(o.x - e.x) >= 1 || Math.abs(o.z - e.z) >= 1 || Math.abs(o.y - e.y) >= 1) continue;
        let meet;
        if (q87) {
          const oa = o.x - W, ob = o.y, oc = o.z - W, od = o.x + W, og = o.y + H, oh = o.z + W;
          meet = od > a - 0.5 && oa < d + 0.5 && og > b && ob < g && oh > c - 0.5 && oc < h + 0.5;
          if (fast87.mode === "verify") { const [ra, rb, rc, rd, rg, rh] = this.box(e), [oa2, ob2, oc2, od2, og2, oh2] = this.box(o); if (meet !== (od2 > ra - 0.5 && oa2 < rd + 0.5 && og2 > rb && ob2 < rg && oh2 > rc - 0.5 && oc2 < rh + 0.5)) fail87("item merge box"); }
        } else {
          const [oa, ob, oc, od, og, oh] = this.box(o);
          meet = od > a - 0.5 && oa < d + 0.5 && og > b && ob < g && oh > c - 0.5 && oc < h + 0.5;
        }
        if (meet) this.combine(e, o, maxStack);
        if (e.dead) break;
      }
    }
    // EntityItem.onUpdate: the block below the item's minY sets the ground drag (0.98 on ice).
    const drag = e.onGround ? f(slipperiness(world.get(Math.floor(e.x), Math.floor(e.y) - 1, Math.floor(e.z))) * f(0.98)) : f(0.98);
    e.mx *= drag;
    e.my *= 0.9800000190734863;
    e.mz *= drag;
    if (e.onGround) e.my *= -0.5;
    e.age++;
    if ((!this.remote && e.age >= LIFETIME) || e.y + W < -64) e.dead = true;
  }
  // EntityPlayer.onLivingUpdate collides the player's box grown by (1, 0.5, 1)
  // with items; EntityItem.onCollideWithPlayer stores what fits once the
  // pickup delay is over. Returns the items that gave anything.
  collect(feet, width, height, add) {
    const picked = [];
    for (const c of orderTargets(this.pickupCandidates(feet, width, height))) { const got = this.takeOne(c.ref, add); if (got) picked.push(got); } // b73: the world's list order (candidate-order.js)
    this.items = this.items.filter((e) => !e.dead);
    return picked;
  }
  // The items EntityPlayer.onLivingUpdate's grown box (1, 0.5, 1) meets (pickup delay over, not frozen), as order-sortable targets. `width` is the player's width (the box uses its float).
  pickupCandidates(feet, width, height) {
    // b83 mpperf83: the same test with the bounds in place, an entry only for a hit (pickupHits); a subclass with its own box keeps the loop below
    if (fast83.mode !== "off" && this.box === ItemEntities.prototype.box) {
      const got = pickupHits(this.items, feet, width, height, W, H, (e) => e.dead || e.delay > 0 || isFrozen(e), W);
      if (fast83.mode === "verify" && !sameTargets(got, this.pickupCandidatesReference(feet, width, height))) fail83("pickupCandidates");
      return got;
    }
    return this.pickupCandidatesReference(feet, width, height);
  }
  pickupCandidatesReference(feet, width, height) {
    const r = f(width) / 2 + 1, out = [];
    for (const e of this.items) {
      if (e.dead || e.delay > 0 || isFrozen(e)) continue;
      const [a, b, c, d, g, h] = this.box(e);
      if (!(d > feet.x - r && a < feet.x + r && g > feet.y - 0.5 && b < feet.y + f(height) + 0.5 && h > feet.z - r && c < feet.z + r)) continue;
      out.push({ key: e, ref: e, box: [a, b, c, d, g, h], posY: e.y + W });
    }
    return out;
  }
  // EntityItem.onCollideWithPlayer for one item: what fits goes into the inventory through `add`; returns { item, count } when it gave anything.
  takeOne(e, add) {
    if (e.dead) return null;
    const before = e.stack.count;
    // InventoryPlayer.addItemStackToInventory refuses exactly stackSize 0, so a Count 0 item stays (probed, itemRead EntityItem count 0). A negative
    // stack is added anyway (a new -n slot, or it lowers a matching stack) and the stack size goes to 0, but the call reports false: no pickup event,
    // and the entity lives on with Count 0 (neg-stacks2-reference.json pickup).
    if (before === 0) return null;
    if (!add(e.stack) || before < 0) return null;
    if (e.stack.count <= 0) e.dead = true;
    return { item: e, count: before - e.stack.count };
  }
  clear() {
    this.items = [];
  }
  serialize() {
    return this.items.map((e) => this.serializeOne(e));
  }
  serializeOne(e) {
    return { ...keptBaseSave(e), stack: copyStack(e.stack), x: e.x, y: e.y, z: e.z, mx: e.mx, my: e.my, mz: e.mz, age: e.age, delay: e.delay, hover: e.hover, death: e.death || undefined, owner: e.owner || undefined, thrower: e.thrower || undefined, portalCooldown: e.portalCooldown || undefined, invulnerable: e.invulnerable || undefined, health: e.health !== 5 && Number.isInteger(e.health) ? e.health : undefined, onGround: e.onGround || undefined, fire: e.ticks === 0 && Number.isInteger(e.loadedFire) ? e.loadedFire : this.tickedFire(e) };
  }
  // b80 fluids80: Entity.writeToNBT writes the counter (Fire short) of any item, ticked or not (fluids80-reference.json fire80, executed). Left out when it is the value
  // the export assumes (-1, fireResistance, once an aged item has moved; 0 before), so a quiet item's save stays as it was.
  tickedFire(e) {
    if (!Number.isInteger(e.fire)) return undefined;
    return e.fire === ((e.age ?? 0) > 0 ? -1 : 0) ? undefined : e.fire;
  }
  // Reads saved items, and the stack piles written before 0.10 (one item per
  // stack at the pile's position, aged by the time the pile had left).
  // reload: a real world load (EntityItem is built by `new xk(world)` then NBT: pickup delay 0 and a random hover; neither is saved). In-session rebuilds keep both.
  load(records, read, time = 0, { reload = false } = {}) {
    this.items = [];
    const ok = (...v) => v.every(Number.isFinite);
    for (const d of Array.isArray(records) ? records.slice(0, 512) : []) {
      if (d?.stack && ok(d.x, d.y, d.z)) {
        const stack = read(d.stack);
        if (!stack) continue;
        const e = this.spawn(stack, d.x, d.y + W, d.z, { delay: !reload && ok(d.delay) ? Math.max(0, Math.min(40, d.delay)) : 0, motion: [ok(d.mx) ? d.mx : 0, ok(d.my) ? d.my : 0, ok(d.mz) ? d.mz : 0], death: !!d.death, empty: true });
        if (!e) continue;
        e.age = ok(d.age) ? Math.max(-32768, Math.min(32767, Math.trunc(d.age))) : 0; // b87 summon87: EntityItem.readEntityFromNBT keeps any short Age, a negative one too (summon87-reference.json); 6000 or more dies on the next update
        if (!reload && ok(d.hover)) e.hover = d.hover;
        if (typeof d.owner === "string" && d.owner) e.owner = d.owner.slice(0, 64); // EntityItem Owner (func_145797_a)
        if (typeof d.thrower === "string" && d.thrower) e.thrower = d.thrower.slice(0, 64); // EntityItem Thrower (func_145799_b), set by a Q drop
        if (Number.isInteger(d.fire)) e.fire = e.loadedFire = d.fire; // b79 falling79: the saved Fire of an item that has not ticked since (serializeOne writes it back); b80 fluids80: Entity.readFromNBT also sets the counter, which burns on (fire80 load, executed)
        Object.assign(e, keptBaseRestore(d)); // b88 entnbt88: Air, UUID, Dimension and the raw PortalCooldown (sa.f keeps any int: entnbt88-reference.json ticks; was clamped to 1..300)
        // b86 summon86: Entity.writeToNBT (sa.e) writes Invulnerable and OnGround for every entity and EntityItem.writeEntityToNBT Health ((short)(byte)health; read back & 255),
        // so a summoned flag, a summoned Health (0 when the tag had none) and a hit item's health survive the save (bytecode-read sa.e, xk.b/xk.a).
        if (d.invulnerable === true) e.invulnerable = true;
        if (Number.isInteger(d.health)) e.health = d.health & 255;
        if (d.onGround === true) e.onGround = true;
      } else if (Array.isArray(d?.stacks) && d.position && ok(d.position.x, d.position.y, d.position.z)) {
        const age = ok(d.expires) ? Math.max(0, Math.min(LIFETIME - 1, LIFETIME - (d.expires - time))) : 0;
        for (const s of d.stacks) {
          const stack = read(s);
          if (!stack) continue;
          const e = this.spawn(stack, d.position.x, d.position.y + W, d.position.z, { delay: 0, motion: [0, 0, 0], death: !!d.death });
          e.age = age;
        }
      }
    }
  }
}
