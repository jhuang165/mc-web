// b84 drops84: the support-loss rules single player runs from main.js watchFlowers / carpetNeighbourChange, for the dedicated server's worlds (Overworld, Nether, End).
// Before this the server had none of them: a sign, ladder, flower, stem, cake, crop or carpet whose support was removed stayed floating (the client predicted the pop,
// client-prediction.js, and the server's tick then resent the cell). Each rule is the block's onNeighborBlockChange (bytecode-read in the earlier batches that ported them):
//   sign (signShouldPop), stem / cake (popDrops: seeds or nothing), flower (flowerCanStay), crop and farmland (farmNeighbourChange), ladder (ladderSupported),
//   snow layer (snowFalls: no drop) and carpet (carpetNeighbourChange). The block is removed with world.set, which notifies its own neighbours in turn, as in single player.
// `drop(stacks, x, y, z)` is the dimension's block drop (ServerItems.stacksDrop, native spread); the dimension's own signs / skull tiles go through `dropTiles` on the cell change.
import { LADDER, SNOW_LAYER, YELLOW_FLOWER, RED_FLOWER, DOUBLE_PLANT, TALL_GRASS, DEAD_BUSH, DEAD_SHRUB, FERN, LILY_PAD, BROWN_MUSHROOM, RED_MUSHROOM, VINE, COCOA, isFlower } from '../world.js';
import { isSign, signShouldPop, signDrops } from '../signs.js';
import { isStemCake, popDrops } from '../stems-cake.js';
import { flowerCanStay } from '../flowers.js';
import { plantDropDamage } from '../plant-damage.js';
import { farmNeighbourChange, cropDrops } from '../farming.js';
import { ladderSupported } from '../ladders.js';
import { snowFalls } from '../snow.js';
import { carpetNeighbourChange } from '../colored-blocks.js';
import { populationPlantCanStay, vineMeta } from '../population-blocks.js'; // b107 support107
import { FLOWER_POT, potContents, potDropEntry } from '../stone-utility.js'; // b109 support109
import { takeExplosionPop } from '../explosion-pops.js'; // b109 support109
import { populationDrops } from '../population-content.js'; // b107 support107
import { fast105, LADDER_SIDES105 } from '../mpperf105-fast.js'; // b105 mpperf105
import { fast109 } from '../mpperf109-fast.js'; // b109 mpperf109

const SIX = [[0, 1, 0], [0, -1, 0], [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1]];
const FLOWERS = { yellow: YELLOW_FLOWER, red: RED_FLOWER };

// b107 support107: BlockDoublePlant.onNeighborBlockChange / onBlockAdded (ako.e, bytecode-read; executed records in double-plant-reference.json, DoublePlantProbe.java). A half whose
// partner or soil is gone is removed: the lower half drops by its own rule (its type's item, nothing for double grass and large fern, whatever the cause and the game mode),
// the upper half drops nothing, and a lower half takes the upper one with it. Explosions, pistons, water, /setblock and a removed soil block all arrive here through world.set.
function doublePlantLoss(world, drop, x, y, z) {
  if (populationPlantCanStay(world, x, y, z, DOUBLE_PLANT)) return;
  const meta = world.getMeta(x, y, z);
  world.set(x, y, z, 0);
  const stacks = populationDrops(DOUBLE_PLANT, meta);
  if (stacks?.length) drop(stacks, x, y, z);
  if (!(meta & 8) && world.get(x, y + 1, z) === DOUBLE_PLANT) world.set(x, y + 1, z, 0);
}

/** b107 support107: Fluids write with world.put (no onChange), so water entering a double plant's lower half or its soil is told to the plant here, as setBlock's neighbour notification is. */
export function watchFluidSupport(world, fluids, drop) {
  fluids.writers.push((x, y, z) => { for (const [dx, dy, dz] of [[0, 0, 0], ...SIX]) if (world.get(x + dx, y + dy, z + dz) === DOUBLE_PLANT) doublePlantLoss(world, drop, x + dx, y + dy, z + dz); });
}

// b108 support108: BlockBush.func_149855_e (BlockTallGrass, BlockDeadBush, BlockMushroom, BlockLilyPad all extend BlockBush; ajr, javap-checked): drop, then setBlockToAir, as PopulationBlocks does
// for single player (population-blocks.js neighbours). The server had no rule for them, so tall grass, a dead bush, a mushroom or a lily pad stayed floating when its soil went (the
// explosion cascade in explosion.js popped them in its own draws only).
const BUSH_LIKE = new Set([TALL_GRASS, DEAD_BUSH, DEAD_SHRUB, FERN, LILY_PAD, BROWN_MUSHROOM, RED_MUSHROOM]);
function bushLoss(world, drop, x, y, z, b) {
  if (populationPlantCanStay(world, x, y, z, b)) return;
  const meta = world.getMeta(x, y, z), stacks = takeExplosionPop(world, x, y, z) ?? (b === TALL_GRASS ? cropDrops(TALL_GRASS) : populationDrops(b, meta) ?? [{ id: b, count: 1 }]); // b109 support109: the stacks an explosion's cascade drew
  world.set(x, y, z, 0);
  if (stacks?.length) drop(stacks, x, y, z);
}

// b109 support109: the vine, the cocoa pod and the flower pot (aoh, ajz, ald each declare onNeighborBlockChange a(ahb, int, int, int, aji); javap-checked; executed in support-reference-109.json).
// Single player runs them in PopulationBlocks.neighbours; the server had none, so a vine, pod or pot whose support an explosion, piston or player removed stayed floating.
// Vine: pops without a drop (quantityDropped 0), or sheds the faces that lost their wall (setBlockMetadataWithNotify flag 2: nobody is told). Cocoa: the beans, then setBlock(air, flag 2).
// Pot: the pot, then the tile's item (breakBlock) on setBlockToAir.
function vinePodPotLoss(world, drop, x, y, z, b) {
  if (b === VINE && populationPlantCanStay(world, x, y, z, b)) { const nm = vineMeta(world, x, y, z); if (nm !== world.getMeta(x, y, z)) world.put(x, y, z, VINE, nm, true); return; } // put: no onChange, as flag 2 sends no neighbour update
  if (b !== VINE && populationPlantCanStay(world, x, y, z, b)) return;
  const meta = world.getMeta(x, y, z);
  const stacks = b === VINE ? [] : takeExplosionPop(world, x, y, z) ?? populationDrops(b, meta) ?? [{ id: b, count: 1 }];
  if (b === FLOWER_POT) { const held = potDropEntry(potContents(world, x, y, z)); if (held) stacks.push(held); }
  if (b === COCOA) world.put(x, y, z, 0, 0, true); else world.set(x, y, z, 0); // BlockCocoa's setBlock(air, 0, 2) tells nobody
  if (stacks?.length) drop(stacks, x, y, z);
}

export function watchSupportLoss(world, drop, farming = null) {
  const next = world.onChange;
  world.onChange = (x, y, z, old, now) => {
    next?.(x, y, z, old, now);
    // b107 lead: no onBlockAdded rule for the cell itself (javap: neither ako nor ajr declares b(ahb, int, int, int)), so the server's bone meal, which sets the lower half before the upper, keeps the pair.
    for (let si = 0; si < SIX.length; si++) {
      let dx, dy, dz; // b109 mpperf109: indexed reads (the pattern made an array iterator and result per side of every block change)
      if (fast109.mode === 'off') [dx, dy, dz] = SIX[si]; else { const r = SIX[si]; dx = r[0]; dy = r[1]; dz = r[2]; }
      const fx = x + dx, fy = y + dy, fz = z + dz, b = world.get(fx, fy, fz);
      if (b === DOUBLE_PLANT) { doublePlantLoss(world, drop, fx, fy, fz); continue; }
      if (BUSH_LIKE.has(b)) { bushLoss(world, drop, fx, fy, fz, b); continue; } // b108 support108
      if (b === VINE || b === COCOA || b === FLOWER_POT) { vinePodPotLoss(world, drop, fx, fy, fz, b); continue; } // b109 support109
      if (isSign(b) && signShouldPop(world, fx, fy, fz)) { world.set(fx, fy, fz, 0); drop(signDrops(), fx, fy, fz); continue; }
      if (isStemCake(b)) { const pop = popDrops(world, fx, fy, fz); if (pop) { world.set(fx, fy, fz, 0); drop(pop, fx, fy, fz); } continue; }
      if (!isFlower(b) || flowerCanStay(world, FLOWERS, fx, fy, fz)) continue;
      const meta = world.getMeta(fx, fy, fz), pd = plantDropDamage(b, meta);
      world.set(fx, fy, fz, 0);
      drop([{ id: b, count: 1, damage: pd?.damage ?? 0, rawDamage: pd?.tags?.rawDamage }], fx, fy, fz);
    }
    for (const c of farmNeighbourChange(world, x, y, z)) { if (c.drops.length) drop(c.drops, c.x, c.y, c.z); farming?.observe(c.x, c.y, c.z); }
    const sides = fast105.mode === 'off' ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : LADDER_SIDES105; // b105 mpperf105: the literal built once
    for (let si = 0; si < sides.length; si++) {
      let dx, dz; // b109 mpperf109: indexed reads
      if (fast109.mode === 'off') [dx, dz] = sides[si]; else { const r = sides[si]; dx = r[0]; dz = r[1]; }
      const lx = x + dx, lz = z + dz;
      if (world.get(lx, y, lz) !== LADDER || ladderSupported(world, lx, y, lz)) continue;
      world.set(lx, y, lz, 0);
      drop([{ id: LADDER, count: 1 }], lx, y, lz);
    }
    for (let si = 0; si < SIX.length; si++) {
      let dx, dy, dz; // b109 mpperf109: indexed reads (the pattern made an array iterator and result per side of every block change)
      if (fast109.mode === 'off') [dx, dy, dz] = SIX[si]; else { const r = SIX[si]; dx = r[0]; dy = r[1]; dz = r[2]; }
      const fx = x + dx, fy = y + dy, fz = z + dz;
      if (world.get(fx, fy, fz) === SNOW_LAYER && snowFalls(world, fx, fy, fz)) world.set(fx, fy, fz, 0); // no drop
    }
    for (const dy of [1, 0]) { const d = carpetNeighbourChange(world, x, y + dy, z); if (d) drop([d], x, y + dy, z); }
  };
  return world;
}
