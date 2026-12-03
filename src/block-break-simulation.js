import {populationDrops,populationXp} from './population-content.js';
import { SKULL, SKULLS, skullDrops } from './skull.js';
import { ICE, WATER, WOOL, RED_FLOWER, SNOW_LAYER, BED, DOUBLE_PLANT } from './world.js';
import { plantDropDamage } from './plant-damage.js';
import { bedHarvested } from './bed.js';
import { snowballsFor, iceLeavesWater } from './snow.js';
import { cropDrops } from './farming.js';
import { leafDrops } from './trees.js';
import { oreExperience } from './experience.js';
import { ITEMS, MATERIALS } from './survival.js';
import { makeStack, copyStack } from './inventory.js';
import { isDoor, doorHarvested } from './doors-panes.js';
import { PISTON_HEAD, isPistonBase, pistonExtended, baseOfHead, headOfBase, headBaseId, itemForBlock } from './dispenser-piston.js';
import { FLOWER_POT, potContents, potDropEntry } from './stone-utility.js';
import { enchantedBreakDrops, javaLikeRandom, playerMiningState } from './enchantment-effects.js';
import { MONSTER_EGG, eggBreak } from './silverfish.js';
import { NETHER_WART, ITEM_NETHER_WART, wartDropCount } from './nether-wart.js';
import { getFortuneModifier } from './enchantments.js';
import { QUARTZ_BLOCK, quartzDropDamage } from './nether-blocks.js';

// The authoritative live player block-break path, with synchronous presentation
// hooks. Random sources stay separate: Math.random drives gravel/crops/ore XP, while
// the tree system's random stream drives leaf drops as it does in the browser.
// BlockSkull.breakBlock: the item of the tile's SkullType (none in Creative, whose harvest sets metadata bit 8).
// b84 drops84: the tile is consumed here (the world's skullBreak hook would otherwise drop the same skull again when the cell clears); `skulls` is the dimension's store.
const skullBreakDrops = (p, drops, skulls = SKULLS) => { const tile = skulls.tile(...p); skulls.remove(...p); return drops ? skullDrops(tile?.rawType ?? tile?.type ?? 0, tile?.profile) : []; };
export function breakPlayerBlock({ world, survival, items, xpOrbs, farming, trees, heldTool }, coords, {
  skulls = SKULLS, // b84 drops84: the dimension's skull tiles (the server passes its own; the global store is single player's)
  creative = false,
  random = Math.random,
  leafRandom = trees.random,
  dropRandom = null, // JavaRandom standing in for World.rand (block drop draws); defaults to `random`
  updateBlock = () => {},
  renderHotbar = () => {},
  playBlockSound = () => {},
  destroyParticles = () => {},
  markUnsaved = () => {},
  releaseSilverfish = () => {}, // (x, y, z): a monster egg let a silverfish out
  harvested = () => {}, // ({ block, meta, tool, harvest }): a Survival break, before the tool wears (statistics)
} = {}) {
  const p = coords, block = world.get(...p), key = p.join(','), m = MATERIALS[block] || {}, tool = heldTool;
  if (!block || (block === 11 && !creative)) return false;

  const harvest = creative || playerMiningState(survival, block, tool).harvest;
  let drop = harvest ? (m.drop ?? block) : 0,
    count = block === SNOW_LAYER ? snowballsFor(world.getMeta(...p)) : m.count || 1;
  const shearing = ITEMS[tool]?.kind === 'shears' && survival.count(tool) > 0;
  // Silk Touch / Fortune on the held tool (Block.harvestBlock); shears keep their own drops.
  const heldStack = survival.held,
    enchanted = harvest && !creative && !shearing && heldStack?.id === tool && survival.count(tool) > 0
      ? enchantedBreakDrops(block, world.getMeta(...p), heldStack, block === 5 || block === 71 ? leafRandom : (dropRandom ?? javaLikeRandom(random)))
      : null;
  if (shearing && (block === 5 || block===71 || block === 39)) { drop = block; count = 1; }
  if (!enchanted && block === 25 && random() < 0.1) { drop = 313; count = 1; }
  const crops = enchanted || (shearing && block === 39) ? null : cropDrops(block, random, world.getMeta(...p));
  const leaves = (block === 5||block===71) && harvest && !creative && !shearing && !enchanted
    ? leafDrops(leafRandom, world.getMeta(...p),block).map((d) => ({ ...d, count: 1 }))
    : null;
  // BlockNetherWart.dropBlockAsItemWithChance: 1 wart, a mature one 2 + nextInt(3) (+ nextInt(fortune + 1)); none without a harvest.
  const wart = block === NETHER_WART && harvest && !creative ? [{ id: ITEM_NETHER_WART, count: wartDropCount(world.getMeta(...p), heldStack?.id === tool ? getFortuneModifier(heldStack) : 0, dropRandom ?? javaLikeRandom(random)).count }] : null;
  const drops = wart ?? (block === SKULL ? skullBreakDrops(p, harvest && !creative, skulls) : null) ?? enchanted?.drops ?? (harvest ? populationDrops(block,world.getMeta(...p),{random,shears:shearing}) : null) ?? leaves ?? crops ?? (drop ? [{ id: drop, count }] : []);
  // BlockFlowerPot.breakBlock: the pot's plant drops alongside the pot (world.pots, read before the cell is cleared). b81: the tile's own ItemStack(Item, 1, Data)
  // (stone-utility.js potDropEntry): an undrawn item, or the plant at damage 0 with rawDamage for a Data the catalogue has no variant for.
  const potPlant = block === FLOWER_POT ? potDropEntry(potContents(world, ...p)) : null;
  if (potPlant) drops.push(potPlant);
  const furnace = survival.furnaces[key], chest = survival.chests[key], dispenser = survival.dispensers?.[key], meta = world.getMeta(...p);

  // BlockDoor.onBlockHarvested: a Creative player breaking the upper half removes the lower half first.
  const door = isDoor(block);
  if (door) doorHarvested(world, ...p, creative);
  // BlockBed.onBlockHarvested: a Creative player breaking the head removes the foot first (the head then goes with it).
  const bed = block === BED;
  if (bed) bedHarvested(world, ...p, creative);
  // b106 abilities106: BlockDoublePlant.onBlockHarvested (ako.a, bytecode-read). The top half: a Creative player removes the lower half without a drop; otherwise the lower half
  // is destroyed (a grass or fern pair drops only with shears in hand, private b(): two tall grass / fern; any other type drops itself). The lower half's break needs no code here:
  // its top half goes with it (onNeighborBlockChange, no drop), and a Creative player removes the top first.
  let lowerDrops = null;
  const lowerCell = [p[0], p[1] - 1, p[2]];
  if (block === DOUBLE_PLANT && (meta & 8) && world.get(...lowerCell) === DOUBLE_PLANT) {
    if (!creative) lowerDrops = populationDrops(DOUBLE_PLANT, world.getMeta(...lowerCell), { random, shears: shearing });
    world.set(...lowerCell, 0);
  }
  if (block === DOUBLE_PLANT && !(meta & 8) && world.get(p[0], p[1] + 1, p[2]) === DOUBLE_PLANT) world.set(p[0], p[1] + 1, p[2], 0);
  // BlockTripWire.onBlockHarvested: shears disarm the string (metadata |8, flags 4: no notify) before it breaks; breakBlock then sees the bit.
  if (block === 114 && shearing) world.put(...p, 114, meta | 8);
  if (!world.set(...p, 0) && !((door || bed) && creative && !world.get(...p))) return false;
  // BlockIce.harvestBlock leaves flowing water over a solid/liquid cell in Survival.
  // (alp.a(ahb, yz, ...) returns after setBlockToAir where provider.isHellWorld: the Nether leaves no water.)
  if (block === ICE && !creative && !enchanted?.silk && !world.isHell && iceLeavesWater(world.get(p[0], p[1] - 1, p[2])))
    world.set(...p, WATER, true, 0);
  farming.observe(...p);
  // BlockSilverfish.onBlockDestroyedByPlayer (one silverfish) and, outside Creative, dropBlockAsItemWithChance (a second
  // one) unless Silk Touch drops the stacked block instead.
  if (block === MONSTER_EGG) for (let i = eggBreak({ creative, silkTouch: !!enchanted?.silk, meta }).spawns; i > 0; i--) releaseSilverfish(...p);
  if (furnace) {
    items.spill(furnace.items.filter(Boolean), ...p);
    delete survival.furnaces[key];
  }
  if (chest) {
    const stacks = chest.items.filter(Boolean).map(copyStack);
    items.spill(stacks, ...p);
    delete survival.chests[key];
  }
  if (survival.tableNames?.[key]) delete survival.tableNames[key]; // TileEntityEnchantmentTable goes with the block (CustomName lost, b74)
  if (dispenser) {
    items.spill(dispenser.items.filter(Boolean).map(copyStack), ...p);
    delete survival.dispensers[key];
  }
  // BlockBrewingStand.breakBlock: the four slots spill like a chest's.
  if (survival.brewing?.[key]) {
    items.spill(survival.brewing[key].items.filter(Boolean).map(copyStack), ...p);
    delete survival.brewing[key];
  }
  // BlockHopper.breakBlock: the five slots spill like a chest's.
  if (survival.hoppers?.[key]) {
    items.spill(survival.hoppers[key].items.filter(Boolean).map(copyStack), ...p);
    delete survival.hoppers[key];
  }
  // BlockPistonExtension.breakBlock/onBlockHarvested: the base behind the head is removed (and drops itself in Survival);
  // an extended base's head is left without a base and vanishes.
  if (block === PISTON_HEAD) {
    const base = baseOfHead(...p, meta);
    if (isPistonBase(world.get(...base)) && pistonExtended(world.getMeta(...base))) {
      const baseBlock = world.get(...base);
      world.set(...base, 0);
      if (!creative) items.dropBlock([makeStack(itemForBlock(baseBlock), 1, 0)], ...base);
      updateBlock(base[0], base[2], base[1]);
    }
  } else if (isPistonBase(block) && pistonExtended(meta)) {
    const head = headOfBase(...p, meta);
    if (world.get(...head) === PISTON_HEAD) { world.set(...head, 0); updateBlock(head[0], head[2], head[1]); }
  }
  if (lowerDrops?.length) items.dropBlock(lowerDrops.map(d => makeStack(d.id, d.count, d.damage ?? 0, undefined, d.tags)), ...lowerCell);
  if (!creative) {
    items.dropBlock(drops.map((d) => makeStack(
      d.id,
      d.count,
      d.damage ?? (d.id === block && block === QUARTZ_BLOCK ? quartzDropDamage(meta) : d.id === block && (block === WOOL || block === RED_FLOWER || block === 6 || block === 56 || block === 58 || block === 4 || block === 48 || block===5 || block===71) ? ((block===4||block===5||block===71)?meta&3:block===48?plantDropDamage(48, meta).damage:(plantDropDamage(block, meta)?.damage ?? meta)) : 0),
      undefined, d.tags ?? (d.damage === undefined && d.id === block ? plantDropDamage(block, meta)?.tags : undefined), // b82 pots82: a rose past its variants keeps rawDamage (plant-damage.js) // BlockSkull's SkullOwner profile (skull.js)
    )), ...p);
    if (enchanted) { if (enchanted.xp) xpOrbs.spawn(enchanted.xp, { x: p[0] + 0.5, y: p[1] + 0.5, z: p[2] + 0.5 }); }
    else if (drop) xpOrbs.spawn(populationXp(block,random)||oreExperience(block, random), { x: p[0] + 0.5, y: p[1] + 0.5, z: p[2] + 0.5 });
    // BlockMobSpawner.dropBlockAsItemWithChance: experience without an item, when harvested.
    else if (harvest && m.xp) xpOrbs.spawn(m.xp(random), { x: p[0] + 0.5, y: p[1] + 0.5, z: p[2] + 0.5 });
    survival.exhaust(0.025);
    harvested({ block, meta, tool, harvest });
    survival.wearBlock(block, tool);
  }
  updateBlock(p[0], p[2], p[1]);
  renderHotbar();
  playBlockSound(false, block);
  destroyParticles(world, ...p, block, meta);
  markUnsaved();
  return true;
}
