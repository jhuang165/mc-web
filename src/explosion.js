// Explosion (agw), EntityTNTPrimed (xw) and the explosion side of BlockTNT (aob)
// from Minecraft Java 1.7.10. Rules come from the original bytecode; the replays
// in explosion.test.js compare them with public/research/creeper-reference.json
// (tools/verify-creepers.mjs). Notes: public/research/creepers.md.
import { JavaRandom } from "./lighting.js";
import { rayTraceBlocks } from "./projectiles.js";
import { moveEntity } from "./entities.js";
import { rainedOn, wetFizz } from "./entity-wet.js";
import { STAIRS, stairExplosionResistance } from "./stairs.js";
import { DISPENSER, STICKY_PISTON, PISTON, PISTON_HEAD, DISPENSER_ITEM, STICKY_PISTON_ITEM, PISTON_ITEM } from "./dispenser-piston.js";
import { STONE_BRICKS, DOUBLE_STONE_SLAB, STONE_SLAB, END_PORTAL_FRAME, CAULDRON, FLOWER_POT, ITEM_STONE_BRICKS, ITEM_CAULDRON, ITEM_FLOWER_POT, slabItem, potBreakDrop } from "./stone-utility.js";
import { plantDropDamage } from "./plant-damage.js";
import { TNT, MONSTER_EGG, WOOL, RED_FLOWER, SAPLING, SNOW_LAYER, ICE, FIRE, CARROTS, POTATOES, WEB, LADDER, YELLOW_FLOWER, ENCHANTING_TABLE, WOODEN_DOOR, IRON_DOOR, IRON_BARS, GLASS_PANE } from "./world.js";
import { leafDrops, saplingCanStay } from "./trees.js";
import { SHAPED_RESISTANCE } from "./shaped-blocks.js";
import { CHEST_RESISTANCE } from "./chest-blocks.js";
import { BLAST_RESISTANCE2, itemOfBlock2, ITEM_GLOWSTONE_DUST, GLOWSTONE } from "./redstone-blocks-2.js";
import { BED, TORCH, CARPET, REEDS, CACTUS, DOUBLE_PLANT, TALL_GRASS, DEAD_BUSH, DEAD_SHRUB, FERN, LILY_PAD, VINE, COCOA, isCrop } from "./world.js"; // b108 support108: the supported blocks of the cascade below
import { isDoor, doorNeighbourChange } from "./doors-panes.js";
import { bedNeighbourChange, isBedHead, ITEM_BED } from "./bed.js";
import { torchSupported } from "./torches.js";
import { isRedstoneBlock, redstoneSupported } from "./redstone-blocks.js";
import { reedCanStay, cactusCanStay } from "./plants.js";
import { flowerCanStay } from "./flowers.js";
import { populationPlantCanStay, vineMeta } from "./population-blocks.js";
import { carpetCanStay } from "./colored-blocks.js";
import { snowCanStay } from "./snow.js";
import { isMushroom } from "./plant-light.js";
import { coloredDrops } from "./colored-blocks.js";
import { redstoneDrops } from "./redstone-blocks.js";
import { REEDS_ITEM } from "./plants.js";

const f = Math.fround;

// Block.getExplosionResistance(null) = blockResistance / 5 (setHardness sets the resistance
// to hardness * 5 unless setResistance gives resistance * 3), per internal block id, read
// from the probe's block records. Air is skipped by the ray (material air).
const RESIST = {
  1: 0.6, 2: 0.5, 3: 6, 4: 2, 5: 0.2, 6: 0.5, 7: 3, 8: 6, 9: 0.3, 10: 100, 11: 3600000, 12: 6, 13: 2.5, 14: 3.5,
  15: 3, 16: 3, 17: 3, 18: 3, 19: 0.8, 20: 0, 21: 1.5, 22: 1200, 23: 0.2, 24: 0.6, 25: 0.6, 26: 6, 27: 6, 28: 6,
  29: 0.6, 30: 0.6, 39: 0, 40: 4.2, 41: 2.5, 42: 100, 43: 0, 44: 0, 45: 0, 46: 0.1, 47: 0.5, 48: 0, 49: 0, 50: 0,
  51: 4, 52: 0.4, [TNT]: 0, [ENCHANTING_TABLE]: 1200, // BlockEnchantmentTable: setResistance(2000), see enchanting-table-reference.json
};
for (let id = 31; id <= 38; id++) RESIST[id] = 0;
// BlockDoor, BlockPane getExplosionResistance (doors-panes-reference.json facts): wooden door 3, iron door 5, iron bars 6, glass pane 0.3.
RESIST[WOODEN_DOOR] = 3; RESIST[IRON_DOOR] = 5; RESIST[IRON_BARS] = 6; RESIST[GLASS_PANE] = 0.3;
RESIST[139] = 3600000; // BlockCommandBlock: setResistance(6000000), aji.p registration
RESIST[171] = 45 / 5; // BlockDragonEgg: setHardness(3) setResistance(15) -> 45 / 5 (end-reference.json facts)
// b16 block audit (block-audit-reference.json explosionResistance, internal ids): original 25 note block, 84 jukebox, 87 netherrack, 88 soul sand, 112 nether brick, 113 nether fence, 121 end stone, 153 quartz ore, 155 quartz block, 144 skull.
Object.assign(RESIST, { 177: 0.8, 178: 6, 150: 0.4, 151: 0.5, 153: 6, 154: 6, 152: 9, 156: 3, 157: 0.8, 172: 1 });
RESIST[173] = 3; // BlockBeacon setResistance(15) / 5 (pyramid.js)
RESIST[149] = 3600000; // BlockEndPortal setResistance(6000000) / 5 (eye-of-ender.js)
for (const [id, r] of Object.entries(CHEST_RESISTANCE)) RESIST[id] = r; // chest-blocks.js (trapped chest, ender chest)
for (const [id, r] of Object.entries(SHAPED_RESISTANCE)) RESIST[id] = r; // shaped-blocks.js (wood slabs, gate and trapdoor, cobblestone wall)
RESIST[138] = 0.2; // BlockBed (bed-reference.json facts)
RESIST[159] = RESIST[160] = 0; RESIST[161] = 0.5; // BlockStem, BlockCake (hardness 0.5; stems-cake.js)
// Colored blocks (colored-blocks-reference.json explosionResistance): stained glass 0.3, pane 0.3, carpet 0.1, hay 0.5, coal 6, lapis 3, emerald 6, sponge 0.6, jack o'lantern 1.
Object.assign(RESIST, { 140: 0.3, 141: 0.3, 142: 0.1, 143: 0.5, 144: 6, 145: 3, 146: 6, 147: 0.6, 148: 1 });
// BlockStairs.getExplosionResistance: the model block's resistance / 5 (stairs-reference.json).
for (const id of Object.keys(STAIRS)) RESIST[id] = stairExplosionResistance(Number(id));
// Stone bricks, both slab blocks (resistance field 30 / 5), the end portal frame (setResistance(6000000) -> 3600000), the cauldron (2) and the pot (0): stone-utility-reference.json.
for (let id = 107; id <= 114; id++) RESIST[id] = id >= 108 && id <= 111 ? 0.5 : 0; // redstone components: native resistance 2.5 for lever, plates and button, else 0
RESIST[STONE_BRICKS] = RESIST[DOUBLE_STONE_SLAB] = RESIST[STONE_SLAB] = 6; RESIST[82] = 6; RESIST[END_PORTAL_FRAME] = 3600000; RESIST[CAULDRON] = 2; RESIST[FLOWER_POT] = 0;
// BlockDispenser (hardness 3.5), BlockPistonBase and BlockPistonExtension (hardness 0.5): dispenser-piston-reference.json.
for (const [id, r] of Object.entries(BLAST_RESISTANCE2)) RESIST[id] = r; // redstone torches, lamps, block, button, plates, comparators, sensor, moving piston, glowstone (redstone-blocks-2-reference.json)
RESIST[133] = 4.8; // BlockHopper: setResistance(8) (field 24) / 5 (hopper-reference.json)
RESIST[DISPENSER] = RESIST[132] = 3.5; RESIST[STICKY_PISTON] = RESIST[PISTON] = RESIST[PISTON_HEAD] = 0.5;
export const explosionResistance = (id) => f(RESIST[id] ?? 0);

// java.util.HashSet<ChunkPosition> (a Java 8 HashMap): ChunkPosition.hashCode is
// x * 8976890 + y * 981131 + z, HashMap.hash spreads it with h ^ (h >>> 16), buckets
// keep insertion order, tables start at 16 and double past a 0.75 load factor (split
// bins keep their relative order). Explosion.affectedBlockPositions is
// ArrayList.addAll(set), so its order is this iteration order. A bin that would
// reach 9 entries in a table of 64 or more becomes a TreeNode bin in Java, whose
// order is not modelled; `treeified` reports it (never seen in the probe cases).
import { fast95, FlatPositionSet95, fail95 } from "./mpperf95-fast.js";
import { fast109, fail109 } from "./mpperf109-fast.js"; // b109 mpperf109
export class PositionSet {
  constructor() {
    this.table = null;
    this.size = 0;
    this.threshold = 0;
    this.treeified = false;
  }
  static hash(x, y, z) {
    const h = (Math.imul(x, 8976890) + Math.imul(y, 981131) + z) | 0;
    return h ^ (h >>> 16);
  }
  resize() {
    const old = this.table, oldCap = old ? old.length : 0, cap = oldCap ? oldCap * 2 : 16;
    this.threshold = oldCap ? this.threshold * 2 : 12;
    const table = new Array(cap).fill(null);
    if (old)
      for (let j = 0; j < oldCap; j++) {
        const bin = old[j];
        if (!bin) continue;
        const lo = [], hi = [];
        for (const e of bin) (e.h & oldCap ? hi : lo).push(e);
        if (lo.length) table[j] = lo;
        if (hi.length) table[j + oldCap] = hi;
      }
    this.table = table;
  }
  add(x, y, z) {
    if (!this.table) this.resize();
    const h = PositionSet.hash(x, y, z), i = h & (this.table.length - 1), bin = this.table[i];
    if (!bin) this.table[i] = [{ h, x, y, z }];
    else {
      for (const e of bin) if (e.h === h && e.x === x && e.y === y && e.z === z) return false;
      bin.push({ h, x, y, z });
      // putVal: binCount >= TREEIFY_THRESHOLD - 1 -> treeifyBin, which only resizes below 64.
      if (bin.length >= 9) {
        if (this.table.length < 64) this.resize();
        else this.treeified = true;
      }
    }
    if (++this.size > this.threshold) this.resize();
    return true;
  }
  list() {
    const out = [];
    if (this.table) for (const bin of this.table) if (bin) for (const e of bin) out.push([e.x, e.y, e.z]);
    return out;
  }
}

const RAY_STEP = f(0.3), RAY_DECAY = f(f(0.3) * f(0.75)), RAY_STEP_D = RAY_STEP;
// Explosion.doExplosionA, block half: 16^3 grid of rays from the surface of the cube,
// each starting with strength size * (0.7 + world.rand.nextFloat() * 0.6) and losing
// (resistance + 0.3) * 0.3 per non-air cell and 0.225 per 0.3 step; every cell (air
// included) visited while the strength is positive joins the set. Returns the affected
// positions in ArrayList order. `world.get(x, y, z)` gives internal block ids.
export function explosionBlocks(world, x, y, z, size, rand, resistance = explosionResistance) {
  if (fast95.mode === "off") return explosionBlocksWith(new PositionSet(), world, x, y, z, size, rand, resistance);
  const flat = FlatPositionSet95.acquire();
  if (!flat) return explosionBlocksWith(new PositionSet(), world, x, y, z, size, rand, resistance); // nested (not seen): the reference set
  try {
    fast95.flat++;
    if (fast95.mode !== "verify") return explosionBlocksWith(flat, world, x, y, z, size, rand, resistance);
    // verify: the same rays (the rand is replayed from a copy of its state) through both sets
    const calls = [];
    const rec = { nextFloat: () => { const v = rand.nextFloat(); calls.push(v); return v; } };
    const a = explosionBlocksWith(flat, world, x, y, z, size, rec, resistance);
    let i = 0;
    const b = explosionBlocksWith(new PositionSet(), world, x, y, z, size, { nextFloat: () => calls[i++] }, resistance);
    if (a.length !== b.length || a.treeified !== b.treeified) fail95("explosion list length");
    for (let j = 0; j < a.length; j++) if (a[j][0] !== b[j][0] || a[j][1] !== b[j][1] || a[j][2] !== b[j][2]) fail95("explosion list order");
    return a;
  } finally { flat.release(); }
}
function explosionBlocksWith(set, world, x, y, z, size, rand, resistance) {
  const n = 16, last = f(n - 1), mode109 = fast109.mode;
  for (let i = 0; i < n; i++)
    for (let j = 0; j < n; j++)
      for (let k = 0; k < n; k++) {
        if (i !== 0 && i !== n - 1 && j !== 0 && j !== n - 1 && k !== 0 && k !== n - 1) continue;
        let dx = f(f(f(i / last) * 2) - 1), dy = f(f(f(j / last) * 2) - 1), dz = f(f(f(k / last) * 2) - 1);
        const len = Math.sqrt(dx * dx + dy * dy + dz * dz);
        dx /= len; dy /= len; dz /= len;
        let strength = f(size * f(f(0.7) + f(rand.nextFloat() * f(0.6))));
        let px = x, py = y, pz = z;
        const sx = dx * RAY_STEP_D, sy = dy * RAY_STEP_D, sz = dz * RAY_STEP_D; // b109 mpperf109: the same three products every step, made once per ray (each is a number object in the interpreter's first blasts)
        while (strength > 0) {
          const bx = Math.floor(px), by = Math.floor(py), bz = Math.floor(pz), id = world.get(bx, by, bz);
          if (id !== 0) strength = f(strength - f(f(resistance(id) + RAY_STEP) * RAY_STEP));
          if (strength > 0) set.add(bx, by, bz);
          if (mode109 === "off") { px += dx * RAY_STEP_D; py += dy * RAY_STEP_D; pz += dz * RAY_STEP_D; }
          else {
            if (mode109 === "verify" && (sx !== dx * RAY_STEP_D || sy !== dy * RAY_STEP_D || sz !== dz * RAY_STEP_D)) fail109("ray step");
            px += sx; py += sy; pz += sz;
          }
          strength = f(strength - RAY_DECAY);
        }
      }
  const list = set.list();
  list.treeified = set.treeified;
  return list;
}

// World.getBlockDensity (ahb.a(Vec3, AxisAlignedBB)): the share of sample points of
// `box` ([x0, y0, z0, x1, y1, z1]) with a clear World.rayTraceBlocks line to `vec`.
// The loop counters are floats advanced by the double step 1 / (extent * 2 + 1).
export function blockDensity(world, vec, box) {
  const sx = 1 / ((box[3] - box[0]) * 2 + 1), sy = 1 / ((box[4] - box[1]) * 2 + 1), sz = 1 / ((box[5] - box[2]) * 2 + 1);
  if (!(sx >= 0 && sy >= 0 && sz >= 0)) return 0;
  let clear = 0, total = 0;
  for (let a = 0; a <= 1; a = f(a + sx))
    for (let b = 0; b <= 1; b = f(b + sy))
      for (let c = 0; c <= 1; c = f(c + sz)) {
        const p = [box[0] + (box[3] - box[0]) * a, box[1] + (box[4] - box[1]) * b, box[2] + (box[5] - box[2]) * c];
        if (!rayTraceBlocks(world, p, vec)) clear++;
        total++;
      }
  return f(f(clear) / f(total));
}

// Explosion.doExplosionA, entity half, for one entity: within 2 * size of the centre
// (Entity.getDistance, a float, / (size * 2) <= 1) it takes
// (int)((impact^2 + impact) / 2 * 8 * (size * 2) + 1) damage, impact = (1 - distance) * density,
// and gains impact times the unit vector from the centre to its eyes
// (posY + getEyeHeight). EnchantmentProtection.func_92092_a (Blast Protection) is
// not modelled, so the push uses impact unchanged. `box` is the entity's
// bounding box, `eye` its posY + eye height. Returns null when out of range.
export function explosionImpact(world, cx, cy, cz, size, posX, posY, posZ, eye, box) {
  const radius = f(size * 2);
  // Entity.getDistance returns MathHelper.sqrt_double, a float.
  const dist = f(Math.sqrt((posX - cx) ** 2 + (posY - cy) ** 2 + (posZ - cz) ** 2)) / radius;
  if (!(dist <= 1)) return null;
  let dx = posX - cx, dy = eye - cy, dz = posZ - cz;
  const len = f(Math.sqrt(dx * dx + dy * dy + dz * dz));
  if (len === 0) return null;
  dx /= len; dy /= len; dz /= len;
  const density = blockDensity(world, [cx, cy, cz], box), impact = (1 - dist) * density;
  const damage = Math.trunc(((impact * impact + impact) / 2) * 8 * radius + 1);
  return { damage, density, impact, push: [dx * impact, dy * impact, dz * impact] };
}

// Block.dropBlockAsItem_do (func_149642_a) position: three world.rand floats,
// (double)(rand * 0.7F) + (double)(1 - 0.7F) * 0.5 inside the block.
const SPREAD = f(0.7), INSET = f(1 - SPREAD) * 0.5;
const at = (rand, x, y, z) => [x + f(rand.nextFloat() * SPREAD) + INSET, y + f(rand.nextFloat() * SPREAD) + INSET, z + f(rand.nextFloat() * SPREAD) + INSET];
// EntityXPOrb.getXPSplit
const XP_SPLITS = [2477, 1237, 617, 307, 149, 73, 37, 17, 7, 3, 1];
export const xpSplit = (n) => XP_SPLITS.find((v) => n >= v) ?? 1;

const APPLE = 200, SEEDS = 309, WHEAT = 305, FLINT = 313, BOOK = 314, CLAY_BALL = 307, SNOWBALL = 312, STRING = 321,
  COAL = 301, DIAMOND = 303, CARROT = 322, POTATO = 323, POISONOUS_POTATO = 325;
const isWheat = (id) => id >= 31 && id <= 38;
// getItemDropped (and damageDropped) per internal id, after the nextFloat chance:
// [item, damage] or null. Consumes world.rand where the original does.
function itemDropped(id, meta, rand) {
  if (id === 39 || id === 83 || id === 84) return rand.nextInt(8) === 0 ? [SEEDS, 0] : null; // BlockTallGrass (b83 plants83: the shrub 83 and fern 84 are tallgrass:0/2)
  if (id === 25) return rand.nextInt(10) === 0 ? [FLINT, 0] : [25, 0]; // BlockGravel
  if (isWheat(id)) return id === 38 ? [WHEAT, 0] : [SEEDS, 0];
  if (id === CARROTS) return [CARROT, 0];
  if (id === POTATOES) return [POTATO, 0];
  switch (id) {
    case 1: case 29: case 30: return [2, 0]; // grass, farmland -> dirt
    case 3: return [12, 0]; // stone -> cobblestone
    case 15: return [COAL, 0];
    case 17: return [DIAMOND, 0];
    case 21: return [BOOK, 0];
    case 24: return [CLAY_BALL, 0];
    case 23: return [SNOWBALL, 0];
    case WEB: return [STRING, 0];
    case WOOL: return [id, meta];
    // b82 pots82: BlockFlower.damageDropped is the meta, BlockSapling's clamp(meta & 7, 0, 5) (bytecode-read); a rose past its variants keeps rawDamage (plant-damage.js).
    case RED_FLOWER: case SAPLING: { const pd = plantDropDamage(id, meta); return [id, pd.damage, pd.tags]; }
    // b83 plants83: the dandelion likewise; BlockDoublePlant.getItemDropped is null for the top half and the grass/fern types 2/3, else its type (ako, bytecode-read).
    case YELLOW_FLOWER: case 69: { if (id === 69 && (meta & 8 || (meta & 7) === 2 || (meta & 7) === 3)) return null; const pd = plantDropDamage(id, meta); return [id, pd.damage, pd.tags]; }
    // BlockDoor.getItemDropped: the lower half's door item (original 324 and 330), nothing for the upper half; BlockPane (glass) drops nothing.
    case DEAD_BUSH: return null; // BlockDeadBush.getItemDropped is null without shears (executed: Support108Probe deadbush rows draw no position floats)
    case REEDS: return [REEDS_ITEM, 0]; // BlockReed.getItemDropped: the reeds item (327), not the block
    case CARPET: { const c = coloredDrops(id, meta)?.[0]; return c ? [c.id, c.damage ?? 0] : null; } // BlockCarpet drops itself with its colour (colored-blocks.js)
    case BED: return [ITEM_BED, 0]; // b108 support108: BlockBed.getItemDropped is the bed item (355 / ITEM_BED), not the block
    case WOODEN_DOOR: return meta & 8 ? null : [470, 0];
    case IRON_DOOR: return meta & 8 ? null : [471, 0];
    case GLASS_PANE: return null;
    // BlockStoneBrick drops its metadata, BlockSlab its type (the sandstone slab keeps item 82), the frame nothing; the cauldron and pot their items.
    case STONE_BRICKS: return [ITEM_STONE_BRICKS, meta];
    case DOUBLE_STONE_SLAB: case STONE_SLAB: { const s = slabItem(meta & 7); return [s.id, s.damage]; }
    case END_PORTAL_FRAME: return null;
    case CAULDRON: return [ITEM_CAULDRON, 0];
    case FLOWER_POT: return [ITEM_FLOWER_POT, 0];
    // The dispenser and both bases drop their own items; the head (getItemDropped null) nothing.
    case 133: return [1133, 0]; // the hopper item (the contents spill from the tile)
    case DISPENSER: return [DISPENSER_ITEM, 0];
    case 132: return [1132, 0]; // the dropper item (the contents spill from the tile)
    case STICKY_PISTON: return [STICKY_PISTON_ITEM, 0];
    case PISTON: return [PISTON_ITEM, 0];
    case PISTON_HEAD: return null;
    // Redstone blocks 119-131: the block items sit at 1000 + id (the unlit torch drops the lit one, the lit lamp the unlit lamp, the comparators item 381); glowstone dust; the moving piston nothing.
    case 119: case 120: case 121: case 122: case 123: case 124: case 125: case 126: case 127: case 128: case 129: return [itemOfBlock2(id), 0];
    case GLOWSTONE: return [ITEM_GLOWSTONE_DUST, 0];
    // Shaped blocks (shaped-blocks.js): slabs by wood type (the double slab twice), gate and trapdoor themselves, the wall by damage.
    case 165: case 166: return [1165, meta & 7];
    case 167: case 168: return [1000 + id, 0];
    case 169: return [1169, meta & 15];
    case 130: return null;
    default: if (isRedstoneBlock(id)) { const r = redstoneDrops(id)?.[0]; return r ? [r.id, r.damage ?? 0] : null; } // b108 support108: wire, lever, plates, button, repeater, hook: the item, not the block id
      return [id, 0];
  }
}
// Block.quantityDropped(Random) / quantityDroppedWithBonus(0, Random).
function quantity(id, rand) {
  if (id === 39 || id === DEAD_SHRUB || id === FERN) return 1 + rand.nextInt(1); // BlockTallGrass.quantityDroppedWithBonus(0): 1 + nextInt(1) for all three types (b109 support109, executed: the dead shrub 83 and fern 84 drew it too)
  if (id === VINE) return 0; // BlockVine.quantityDropped(Random) (aoh.a(Random)) is 0 (b109 support109, bytecode-read; executed: a vine in the list draws no chance roll)
  if (id === 9 || id === ICE || id === FIRE || id === SNOW_LAYER || id === 10 || id === 42) return 0;
  if (id === 21) return 3;
  if (id === 24 || id === 23) return 4;
  if (id === DOUBLE_STONE_SLAB || id === 166) return 2; // BlockSlab.quantityDropped
  if (id === GLOWSTONE) return Math.min(4, 2 + rand.nextInt(3) + rand.nextInt(1)); // BlockGlowstone.quantityDroppedWithBonus(0): quantityDropped 2 + nextInt(3), then the Fortune roll
  return 1;
}
// Block.dropBlockAsItemWithChance(world, x, y, z, meta, chance, 0) as each block of this
// build overrides it, with every stack an EntityItem of one at a dropBlockAsItem position:
// BlockLeaves ignores the chance (sapling 1/20, oak apple 1/200), BlockCrops adds three
// nextInt(15) <= age seed rolls when fully grown (carrots/potatoes their crop, potatoes a
// 1/50 poisonous potato), BlockOre drops XP (coal 0-2, diamond 3-7) whatever the roll.
// Returns { items: [{ id, damage, x, y, z }], xp: [orb values] } using `rand` (world.rand).
export function explosionDrops(id, meta, x, y, z, chance, rand) {
  const items = [], xp = [];
  const drop = (item, damage, tags) => {
    const [px, py, pz] = at(rand, x, y, z);
    items.push({ id: item, damage, x: px, y: py, z: pz, ...(tags ? { tags } : {}) });
  };
  if (id === 5) {
    // trees.leafDrops already consumes the three position floats; re-derive them here
    // by replaying with a recording random.
    const rec = { nextInt: (n) => rand.nextInt(n), nextFloat: () => rand.nextFloat() }, out = [];
    const positions = [];
    rec.nextFloat = () => { const v = rand.nextFloat(); positions.push(v); return v; };
    for (const d of leafDrops(rec, meta)) out.push(d);
    out.forEach((d, i) => {
      const [a, b, c] = positions.slice(i * 3, i * 3 + 3);
      items.push({ id: d.id, damage: d.damage, x: x + f(a * SPREAD) + INSET, y: y + f(b * SPREAD) + INSET, z: z + f(c * SPREAD) + INSET });
    });
    return { items, xp };
  }
  if (id === COCOA) { // b109 support109: BlockCocoa.dropBlockAsItemWithChance (ajz.a(ahb,III,int,float,int), bytecode-read): 1 bean, 3 from age 2, each dropBlockAsItem_do (three position floats), whatever the chance, no roll
    for (let i = (meta & 12) >> 2 >= 2 ? 3 : 1; i > 0; i--) drop(351, 3);
    return { items, xp };
  }
  const n = id === BED && isBedHead(meta) ? 0 : quantity(id, rand); // b108 support108: BlockBed.dropBlockAsItemWithChance (ajh.a) calls super only for the foot half: the head draws nothing
  for (let i = 0; i < n; i++) {
    if (rand.nextFloat() <= chance) {
      const item = itemDropped(id, meta, rand);
      if (item) drop(item[0], item[1], item[2]);
    }
  }
  const age = isWheat(id) ? id - 31 : id === CARROTS || id === POTATOES ? meta : -1;
  if (age >= 7) {
    const seed = isWheat(id) ? SEEDS : id === CARROTS ? CARROT : POTATO;
    for (let i = 0; i < 3; i++) if (rand.nextInt(15) <= age) drop(seed, 0);
    if (id === POTATOES && rand.nextInt(50) === 0) drop(POISONOUS_POTATO, 0);
  }
  if (id === 15 || id === 17) {
    // MathHelper.getRandomIntegerInRange(rand, 0, 2) / (rand, 3, 7), then dropXpOnBlockBreak.
    let total = id === 15 ? rand.nextInt(3) : rand.nextInt(5) + 3;
    while (total > 0) {
      const v = xpSplit(total);
      total -= v;
      xp.push(v);
    }
  }
  return { items, xp };
}

// b108 support108 (executed, Support108Probe + DoublePlantProbe explosion rows): Explosion.doExplosionB removes the cells of the list one at a time (setBlock air, flags 3), and each
// removal notifies the six neighbours (World.notifyBlocksOfNeighborChange: x-1, x+1, y-1, y+1, z-1, z+1) at once, so a block that needs the removed one (a door half, a bed half, a
// double plant half, a flower, torch, crop, cactus, cane, carpet, snow layer, redstone part...) runs its own onNeighborBlockChange before its own turn comes. One that pops drops
// itself through dropBlockAsItem (chance 1: quantityDropped floats, then three position floats; a door or bed head half none) and is air when the list reaches it, so it is skipped with
// no roll; one whose turn came first rolled at 1/size and left nothing to pop. The item of a popped block is spawned by the world's own support rule at the removal (Doors, Beds,
// Torches, RedstoneBlocks, Plants, server-support-loss.js, PopulationBlocks), so only the World.rand draws are made here, in the native order (door and bed: setBlockToAir, then
// the drop; torch, plant, crop, redstone part, cane, cactus, carpet: the drop, then setBlockToAir), and the cells are marked removed so the list's later turns and the apply loop see air.
// The port's own predicates run on an overlay of the world (cells removed so far read as air); a port rule that needs sky light reads the unchanged world.
const NEIGHBOUR_ORDER = [[-1, 0, 0], [1, 0, 0], [0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1]];
// b109 support109 (executed, Support109Probe, 1134 records in support-reference-109.json): the cascade also covers the vine (BlockVine.onNeighborBlockChange aoh.a(ahb,III,aji): a vine with no
// wall face and no solid block above pops with no draws, else it sheds the faces that lost their wall by setBlockMetadataWithNotify flag 2, no notification), the cocoa pod (ajz.a(ahb,III,aji): dropBlockAsItem,
// then setBlock(air, 0, flag 2): no notification) and the flower pot (ald.a(ahb,III,aji): dropBlockAsItem, then setBlockToAir, whose breakBlock ald.a(ahb,III,aji,int) draws the tile item). Each class declares
// the method itself (javap). Popped crops, tall grass and cocoa pods record the stacks they drew in `pops` (key "x,y,z"), which the world's own support rule then spawns instead of rolling Math.random.
function supportCascade(world, removed, rand, pops) {
  const key = (x, y, z) => x + "," + y + "," + z;
  const ov = Object.create(world);
  ov.get = (x, y, z) => (removed.has(key(x, y, z)) ? 0 : world.get(x, y, z));
  const metas = new Map(); // a vine's shed faces (flag 2 metadata writes), read by the cells that follow
  ov.getMeta = (x, y, z) => { const k = key(x, y, z); return removed.has(k) ? 0 : metas.get(k) ?? world.getMeta(x, y, z); };
  const draw = (id, meta, x, y, z) => explosionDrops(id, meta, x, y, z, 1, rand);
  const record = (id, d, x, y, z) => { if (isCrop(id) || id === TALL_GRASS || id === DEAD_SHRUB || id === FERN || id === COCOA || id === SAPLING) pops.set(key(x, y, z), d.items.map((i) => ({ id: i.id, count: 1, damage: i.damage || 0 }))); };
  // Block.dropBlockAsItem then setBlockToAir (BlockBush.func_149855_e and the other onNeighborBlockChange rules that pop first)
  const popDrop = (id, meta, x, y, z, drops = true) => { if (drops) record(id, draw(id, meta, x, y, z), x, y, z); ov.set(x, y, z, 0); };
  ov.set = (x, y, z, id = 0) => {
    if (id !== 0 || removed.has(key(x, y, z)) || !world.get(x, y, z)) return false;
    const old = world.get(x, y, z);
    removed.add(key(x, y, z));
    notify(x, y, z, old);
    return true;
  };
  function react(x, y, z, old) {
    const b = ov.get(x, y, z);
    if (!b) return;
    const meta = ov.getMeta(x, y, z);
    if (b === DOUBLE_PLANT) { // BlockDoublePlant.onNeighborBlockChange (ako.e): the lower half drops itself (one unconditional drop) and takes the upper one with it, which drops nothing
      if (populationPlantCanStay(ov, x, y, z, DOUBLE_PLANT)) return;
      popDrop(DOUBLE_PLANT, meta, x, y, z, !(meta & 8));
      if (!(meta & 8) && ov.get(x, y + 1, z) === DOUBLE_PLANT) ov.set(x, y + 1, z, 0);
    } else if (isDoor(b)) { // BlockDoor.onNeighborBlockChange (akn.a): setBlockToAir, then dropBlockAsItem for a lower half
      const low = meta & 8 ? y - 1 : y, lowMeta = ov.getMeta(x, low, z);
      for (const d of doorNeighbourChange(ov, x, y, z, old)) draw(b, lowMeta, d.x, d.y, d.z);
    } else if (b === BED) { // BlockBed.onNeighborBlockChange (ajh.a): setBlockToAir, then dropBlockAsItem for a foot half
      for (const d of bedNeighbourChange(ov, x, y, z)) draw(BED, meta, d.x, d.y, d.z);
    } else if (b === YELLOW_FLOWER || b === RED_FLOWER || b === SAPLING) { // BlockBush.func_149855_e: flowers and saplings
      if (b === SAPLING ? !saplingCanStay(ov, x, y, z) : !flowerCanStay(ov, null, x, y, z)) popDrop(b, meta, x, y, z); // b109 support109: a sapling draws its four floats here, in the native order (BlockBush.func_149855_e: dropBlockAsItem, then setBlockToAir); Trees.dropSapling skips its own draws for the cell (takeExplosionPop)
    } else if (b === TALL_GRASS || b === DEAD_BUSH || b === DEAD_SHRUB || b === FERN || b === LILY_PAD || isMushroom(b)) {
      if (!populationPlantCanStay(ov, x, y, z, b)) popDrop(b, meta, x, y, z);
    } else if (b === TORCH) { if (!torchSupported(ov, x, y, z)) popDrop(b, meta, x, y, z); }
    else if (b === CARPET) { if (!carpetCanStay(ov, x, y, z)) popDrop(b, meta, x, y, z); }
    else if (b === REEDS) { if (!reedCanStay(ov, x, y, z)) popDrop(b, meta, x, y, z); }
    else if (b === CACTUS) { if (!cactusCanStay(ov, x, y, z)) popDrop(b, meta, x, y, z); }
    else if (b === SNOW_LAYER) { if (!snowCanStay(ov, x, y, z)) popDrop(b, meta, x, y, z); }
    else if (isCrop(b)) { if (![29, 30].includes(ov.get(x, y - 1, z))) popDrop(b, meta, x, y, z); }
    else if (b === VINE) { // BlockVine.onNeighborBlockChange (aoh.a): func_150093_a (aoh.e) pops it (no draws: quantityDropped 0) or sheds the faces without a wall, flag 2
      if (!populationPlantCanStay(ov, x, y, z, VINE)) popDrop(b, meta, x, y, z, false);
      else { const nm = vineMeta(ov, x, y, z); if (nm !== meta) metas.set(key(x, y, z), nm); }
    } else if (b === COCOA) { // BlockCocoa.onNeighborBlockChange (ajz.a): dropBlockAsItem, then setBlock(air, 0, 2): the neighbours are not told
      if (!populationPlantCanStay(ov, x, y, z, COCOA)) { record(b, draw(b, meta, x, y, z), x, y, z); removed.add(key(x, y, z)); }
    } else if (b === FLOWER_POT) { // BlockFlowerPot.onNeighborBlockChange (ald.a): dropBlockAsItem, then setBlockToAir (breakBlock draws the tile's item)
      if (!populationPlantCanStay(ov, x, y, z, FLOWER_POT)) { draw(b, meta, x, y, z); potBreakDrop(world, x, y, z, rand); ov.set(x, y, z, 0); }
    }
    else if (isRedstoneBlock(b)) { if (!redstoneSupported(ov, b, x, y, z, meta)) popDrop(b, meta, x, y, z); }
  }
  function notify(x, y, z, old) { for (const [dx, dy, dz] of NEIGHBOUR_ORDER) react(x + dx, y + dy, z + dz, old); }
  return notify;
}
// BlockTNT.onBlockDestroyedByExplosion (aob.a(World, x, y, z, Explosion)): a primed TNT
// at the block centre with fuse world.rand.nextInt(80 / 4) + 80 / 8.
export const chainFuse = (rand) => rand.nextInt(20) + 10;

// Explosion.doExplosionB(false) sound: random.explode, volume 4,
// pitch (1 + (rand - rand) * 0.2) * 0.7 from world.rand.
export const explodePitch = (rand) => f(f(1 + f(f(rand.nextFloat() - rand.nextFloat()) * f(0.2))) * f(0.7));

// One whole Explosion on a block world: doExplosionA's rays (entities are the
// caller's), then doExplosionB(false): the sound pitch, then for each listed position
// whose block is not air: drops at chance 1 / size unless it is TNT
// (canDropFromExplosion false), removal, and TNT priming. `flaming` (Ghast fireballs;
// creepers and TNT never set it) then puts fire on a third of the air cells above an
// opaque cube, from the explosion's own Random. Returns
// { list, pitch, broken: [{x, y, z, id, meta}], drops, xp, primed: [{x, y, z, fuse}], fires, released: [[x, y, z]] (monster eggs) }.
// The caller performs the block edits; `world.get/getMeta` are read only.
export function explodeBlocks(world, x, y, z, size, rand, { resistance = explosionResistance, ...options } = {}) {
  return explosionOutcome(world, explosionBlocks(world, x, y, z, size, rand, resistance), size, rand, options);
}
/**
 * b81 blast81: Explosion.doExplosionB's half of explodeBlocks (bytecode-read agw.a(Z)): the sound pitch, then, for each cell of the ray list `list`, the block it holds NOW
 * (air is skipped), its drop draws on World.rand, a TNT block's chained fuse, and the fire roll on Explosion's own Random. World.newExplosion runs it after doExplosionA has hurt
 * the entities, and an ender crystal that the entity part sets off explodes inside it (EntityEnderCrystal.attackEntityFrom -> World.createExplosion, bytecode-read wz.a), so a
 * cell the nested blast already cleared is air here and drops nothing. Nothing is changed in the world; the caller applies `broken`, `fires`, `drops`, `primed`, `released`.
 */
export function explosionOutcome(world, list, size, rand, { smoking = true, flaming = false, own = null, opaque = () => false, neighbours = true } = {}) { // b108 support108: neighbours false replays a harness whose setBlock notifies nobody (CreeperProbe's fixture world)
  const pitch = explodePitch(rand), broken = [], drops = [], xp = [], primed = [], fires = [], released = [];
  const removed = new Set(), get = (bx, by, bz) => (removed.has(bx + "," + by + "," + bz) ? 0 : world.get(bx, by, bz));
  const pops = new Map(); // b109 support109: the stacks the cascade's popped crops, tall grass and cocoa pods drew
  const cascade = neighbours ? supportCascade(world, removed, rand, pops) : () => {}; // b108 support108
  const chance = f(1 / size);
  if (smoking)
    for (let li = 0; li < list.length; li++) {
      let bx, by, bz; // b109 mpperf109: indexed reads (the [x, y, z] pattern made an array iterator and result per position)
      if (fast109.mode === "off") [bx, by, bz] = list[li];
      else { const row = list[li]; bx = row[0]; by = row[1]; bz = row[2]; if (fast109.mode === "verify") { const [a, b, c] = row; if (a !== bx || b !== by || c !== bz) fail109("explosion row"); } }
      const id = get(bx, by, bz);
      if (id === 0) continue;
      const meta = world.getMeta ? world.getMeta(bx, by, bz) : 0;
      if (id !== TNT) {
        const d = explosionDrops(id, meta, bx, by, bz, chance, rand);
        drops.push(...d.items);
        for (const v of d.xp) xp.push({ value: v, x: bx + 0.5, y: by + 0.5, z: bz + 0.5 });
      }
      // b82 pots82: doExplosionB's setBlock(air) runs BlockFlowerPot.breakBlock (bytecode-read agw.a(Z): dropBlockAsItemWithChance, setBlock, onBlockDestroyedByExplosion),
      // so the tile's ItemStack(Item, 1, Data) drops after the pot's own roll, on three more World.rand floats, whatever the chance (stone-utility.js potBreakDrop).
      if (id === FLOWER_POT) { const held = potBreakDrop(world, bx, by, bz, rand); if (held?.id) drops.push({ id: held.id, damage: held.damage, x: held.x, y: held.y, z: held.z, ...(held.tags ? { tags: held.tags } : {}) }); }
      // BlockSilverfish.dropBlockAsItemWithChance (amb.a, bytecode-read): Explosion.doExplosionB calls it for every block that canDropFromExplosion (aji.a(agw) is true,
      // amb does not override it), and it spawns a silverfish at (x + 0.5, y, z + 0.5) whatever the chance. The callers spawn them after the blocks are gone.
      if (id === MONSTER_EGG) released.push([bx, by, bz]);
      removed.add(bx + "," + by + "," + bz);
      broken.push({ x: bx, y: by, z: bz, id, meta });
      cascade(bx, by, bz, id); // b107 support107, b108 support108: the neighbours' own onNeighborBlockChange, with the draws they make
      if (id === TNT) primed.push({ x: f(bx + 0.5), y: f(by + 0.5), z: f(bz + 0.5), fuse: chainFuse(rand) });
    }
  // b82 spblast82: Explosion.explosionRNG is an unseeded new Random() (agw.<init>, bytecode-read); without one from the caller it is drawn from Math.random, only for a flaming
  // blast (it used to default to the clock, which seeded runs cannot repeat).
  if (flaming && !own) own = new JavaRandom(Math.floor(Math.random() * 2 ** 48));
  if (flaming)
    for (let li = 0; li < list.length; li++) {
      let bx, by, bz;
      if (fast109.mode === "off") [bx, by, bz] = list[li];
      else { const row = list[li]; bx = row[0]; by = row[1]; bz = row[2]; }
      if (get(bx, by, bz) === 0 && opaque(get(bx, by - 1, bz)) && own.nextInt(3) === 0) fires.push([bx, by, bz]);
    }
  return { list, pitch, broken, drops, xp, primed, fires, released, pops };
}

// --- EntityTNTPrimed (xw) ---
export const TNT_SIZE = f(0.98), TNT_Y_OFFSET = f(TNT_SIZE / 2), TNT_FUSE = 80, TNT_POWER = 4;
// EntityTNTPrimed(world, x, y, z, placer): posY is the box centre (yOffset = height / 2); the
// stored y is the box bottom. Motion: a Math.random heading at 0.02 and 0.2 up.
export function primeTnt(x, posY, z, { fuse = TNT_FUSE, placer = null, random = Math.random } = {}) {
  const a = f(random() * Math.PI * 2);
  const y = posY - TNT_Y_OFFSET, half = TNT_SIZE / 2;
  return {
    x, y, z, px: x, py: y, pz: z,
    bb: [x - half, y, z - half, x + half, y + TNT_SIZE, z + half],
    vx: f(-f(Math.sin(a)) * f(0.02)), vy: 0.20000000298023224, vz: f(-f(Math.cos(a)) * f(0.02)),
    fuse, placer, onGround: false, collidedH: false, fallDistance: 0, fire: 0,
  };
}
// Explosion.doExplosionA applies knockback to other primed TNT even though damage is ignored.
// posY includes yOffset; EntityTNTPrimed inherits Entity.getEyeHeight = 0.
export function explodeTnt(world, e, x, y, z, size) {
  const posY = e.y + TNT_Y_OFFSET, half = TNT_SIZE / 2;
  const hit = explosionImpact(world, x, y, z, size, e.x, posY, e.z, posY,
    [e.x - half, e.y, e.z - half, e.x + half, e.y + TNT_SIZE, e.z + half]);
  if (hit) { e.velocityChanged = true; /* Entity.attackEntityFrom: setBeenAttacked */ e.vx += hit.push[0]; e.vy += hit.push[1]; e.vz += hit.push[2]; }
}
// EntityTNTPrimed.onUpdate (xw.h): gravity 0.04, Entity.moveEntity (stepHeight 0),
// drag 0.98, ground friction 0.7 and a -0.5 bounce; `if (fuse-- <= 0)` explodes at
// posY (the box centre) with strength 4. Returns the explosion centre or null.
// b82 fireext82 (bytecode-read, xw.h): EntityTNTPrimed.onUpdate never calls super.onUpdate, so the fire counter is not counted down, flag 0 is never set and isInWater stays false;
// moveEntity's fire tail still runs on both sides (a client copy too: `remote`). Outside fire the counter rests at -1; a fire block or lava cell in the box (shrunk 0.001) runs
// dealFireDamage(1) (Entity.attackEntityFrom: setBeenAttacked only, `velocityChanged`) and ++fire, with setFire(8) (160) when that reaches 0; nothing takes it back down, so
// a block that once burnt keeps a counter above 0 (isBurning: RenderTNTPrimed's fire overlay) for the rest of the fuse. isWet is then only rain.
// With `remote` the cauldron (World-changing, !isRemote) is skipped.
// b83 rain83: `rain(x, y, z)` is the world's canLightningStrikeAt (entity-wet.js, at floor posY and floor(posY + 0.98)). Rained-on TNT in fire does not count up, and TNT
// still burning fizzes and rests at -1, so the flames go out: `fizz(sound)` gets random.fizz with two draws on `random` (Entity.rand; Math.random when the entity has none).
// A client copy (RenderGlobal.playSound is empty) still makes the draws.
export function tickTnt(world, e, smoke = null, { remote = false, rain = null, fizz = null, random = null } = {}) {
  e.px = e.x; e.py = e.y; e.pz = e.z;
  e.vy -= 0.03999999910593033;
  moveEntity(world, e, TNT_SIZE, TNT_SIZE, e.vx, e.vy, e.vz, 0, { hurt: () => { e.velocityChanged = true; }, remote,
    get wet() { return rainedOn(rain, e.x, e.y + TNT_Y_OFFSET, e.z, TNT_SIZE); }, fizz: () => { const s = wetFizz(random ?? Math.random); fizz?.(s, e.x, e.y, e.z); } });
  e.vx *= 0.9800000190734863;
  e.vy *= 0.9800000190734863;
  e.vz *= 0.9800000190734863;
  if (e.onGround) {
    e.vx *= 0.699999988079071;
    e.vz *= 0.699999988079071;
    e.vy *= -0.5;
  }
  if (e.fuse-- <= 0) return { x: e.x, y: e.y + TNT_Y_OFFSET, z: e.z };
  smoke?.(e.x, e.y + TNT_Y_OFFSET + 0.5, e.z);
  return null;
}
// RenderTNTPrimed (boy.a(xw, ...)): in the last 10 ticks the block swells by up to 30%
// (f = 1 - (fuse - partial + 1) / 10 clamped, f^4 * 0.3), and every other 5-tick period
// a white copy is drawn over it with alpha (1 - (fuse - partial + 1) / 100) * 0.8.
export function tntRender(fuse, partial) {
  const left = fuse - partial + 1;
  let scale = 1;
  if (left < 10) {
    let k = Math.min(1, Math.max(0, 1 - left / 10));
    k *= k;
    k *= k;
    scale = 1 + k * 0.3;
  }
  const flash = Math.floor(fuse / 5) % 2 === 0 ? (1 - left / 100) * 0.8 : 0;
  return { scale, flash };
}
