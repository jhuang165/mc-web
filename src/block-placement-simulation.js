// Ordinary held-block placement from main.js edit(place = true). The world and
// Survival own gameplay state; synchronous hooks keep UI/audio observers in
// their original positions without requiring a browser or scene.
import { QUARTZ_BLOCK, quartzPlacedMeta } from './nether-blocks.js';
import { validRawDamage } from "./inventory.js"; // b82 pots82
import { rawPlacedDamage } from "./raw-damage.js"; // b108 entnbt108
import { LILY_PAD, collides, collisionBoxes, WOOL, RED_FLOWER, SNOW_LAYER, SAPLING, REEDS, LADDER, CACTUS, TORCH, RAIL, ANVIL, TALL_GRASS, VINE, DEAD_BUSH, DEAD_SHRUB, FERN, FIRE, YELLOW_FLOWER, isLiquid, isFlower, isPlant, normalCube } from "./world.js";
import { stackedSnowMeta, snowCanStay } from "./snow.js";
import { placeSound } from "./block-sounds.js";
import { reedTarget, canPlaceReeds, cactusCanPlace, REEDS_ITEM } from "./plants.js";
import { canPlaceChest, placeChest, placementFacing } from "./chest.js";
import { isChestBlock, chestBlockOfItem, ENDER_CHEST, newEnderTile } from "./chest-blocks.js";
import { flowerCanStay } from "./flowers.js";
import { rawDamageCell } from "./plant-damage.js"; // b83 plants83
import { isMushroom, mushroomCanStay } from "./plant-light.js";
import { saplingCanStay, placedLeavesMeta } from "./trees.js";
import { canPlaceLadder, placedLadderMeta, clickedSide } from "./ladders.js";
import { placedTorchMeta } from "./torches.js";
import { railCanPlace, solidTop as railSolidTop, railAdded, railItemBlock, isRailId } from "./rails.js";
import { anvilPlacementMeta } from './anvil-block.js';
import { isStair, stairPlacementMeta } from './stairs.js';
import { paneItemBlock, doorItemBlock, useDoorItem, doorRotationYaw, solidTopSurface, doorReplaceable } from './doors-panes.js';
import { blockOfItem as shapedItemBlock, WOOD_SLAB, FENCE_GATE, TRAPDOOR, woodSlabType, planWoodSlabUse, gatePlacedMeta, trapPlacedMeta, trapSupports, TRAP_SUPPORT } from './shaped-blocks.js';
import { blockOfItem as stoneUtilityItemBlock, heldSlabType, planSlabUse, endFrameFacing, STONE_BRICKS, END_PORTAL_FRAME, FLOWER_POT } from './stone-utility.js';
import { blockForItem as dispenserPistonItemBlock, isDispenserPiston, DISPENSER, DROPPER, pistonOrientation, minecraftYaw } from './dispenser-piston.js';
import { newDispenser } from './dispenser-container.js';
import { nameStoreOf, nameTileFromStack, BREWING, FURNACE } from './tile-names.js';
import { brewingItemBlock, newBrewingTile } from './brewing.js';
import { HOPPER, hopperPlacedMeta, newHopperTile } from './hopper.js';
import { blockOfItem as redstoneItemBlock, isRedstoneBlock, redstonePlacedMeta, ITEM_REDSTONE } from './redstone-blocks.js';

import { logPlacedMeta } from './wood-types.js';
import { coloredItemBlock, isColoredBlock, coloredPlacedMeta, pumpkinFacingMeta, CARPET, carpetCanStay } from './colored-blocks.js';
import { lilyCanStay } from './lily-use.js';
const BLOCK_MAX = new Set([STONE_BRICKS,68,4,5,7,48,69,70,71,82,WOOL, RED_FLOWER, 2, 6, 56, 58]);
const result = (placed, reason, block = null, position = null) => ({ placed, reason, block, position });
// ItemBlock.onItemUse: clicking vines, tall grass (with its dead-shrub and fern variants) or a dead bush places into the
// clicked cell itself instead of the neighbour on the clicked face.
const CLICK_REPLACED = new Set([TALL_GRASS, VINE, DEAD_BUSH, DEAD_SHRUB, FERN]);
// World.canPlaceEntityOnSide: the target cell's Material.isReplaceable (air, water, lava, fire, snow layer, Material.vine);
// public/research/replaceable-reference.json holds the native flags for every original block.
export const placementReplaceable = doorReplaceable;
// Material.isSolid is false for air, liquids, plants, vines, fire, snow layers and circuits (torches, ladders, rails, redstone wire).
const shapedNonSolid = (b) => b === 0 || isLiquid(b) || b === SNOW_LAYER || b === FIRE || b === TORCH || b === LADDER || b === VINE || isPlant(b) || isRailId(b) || (b >= 107 && b <= 108) || b === 113 || b === 114;

/**
 * Place the selected held ItemBlock/snow/reed at the request's copied target.
 *
 * `state`: `{world,survival,position:{x,y,z},flowers,yaw,farming}`.
 * `request`: `{id,item,target:{block:[x,y,z],adjacent:[x,y,z]}}`.
 * Hooks: `collides` (the placing player), `entities(box)` (World.checkNoEntityCollision for every other entity, placement-entities.js), `toast`, `updateBlock(x,z,y)`, `renderHotbar`,
 * `sound(placed,id)`, `playSound(name,options)`, and `markUnsaved`.
 * Returns `{placed,reason,block,position}` for the caller's action result.
 */
export function placeHeldBlock(state, request, hooks = {}) {
  const { world, survival, position, flowers, farming, yaw } = state;
  const { id: itemId, item, target } = request;
  const id = (itemId === 1139 ? 139 : itemId === 1177 || itemId === 1178 ? itemId - 1000 : 0) || coloredItemBlock(itemId) || dispenserPistonItemBlock(itemId) || redstoneItemBlock(itemId) || railItemBlock(itemId) || brewingItemBlock(itemId) || paneItemBlock(itemId) || stoneUtilityItemBlock(itemId) || shapedItemBlock(itemId) || chestBlockOfItem(itemId) || itemId; // the glass pane item (1100) places block 100; stone utility items 1101-1106 their blocks 101-106
  const {
    collides: intersects = collides,
    toast = () => {},
    updateBlock = () => {},
    renderHotbar = () => {},
    sound = () => {},
    playSound = () => {},
    scheduleFalling = () => {},
    markUnsaved = () => {},
    entities = null,
  } = hooks;
  // b81 collide81: checkNoEntityCollision against the other entities with the cell's collision box (getCollisionBoundingBoxFromPool: one box, the
  // union of the port's boxes; a block without one tests nothing), in world coordinates.
  const entityBlocked = (cell) => {
    if (!entities) return false;
    const boxes = collisionBoxes(world, ...cell);
    if (!boxes.length) return false;
    const u = [0, 1, 2].map((i) => Math.min(...boxes.map((b) => b[i]))).concat([3, 4, 5].map((i) => Math.max(...boxes.map((b) => b[i]))));
    return !!entities([cell[0] + u[0], cell[1] + u[1], cell[2] + u[2], cell[0] + u[3], cell[1] + u[4], cell[2] + u[5]]);
  };
  if (!target?.block) return result(false, "no-target");
  // ItemBlock, ItemReed, ItemSlab and ItemSnow.onItemUse open with `if (stack.stackSize == 0) return false` in either game mode; ItemRedstone,
  // ItemDoor and ItemDye (cocoa) have no such check (probed: attributes2-reference.json use, stone/torch/slab/cake/reed/string/repeater/flower pot).
  const held = survival.held;
  if (held?.id === itemId && held.count === 0 && itemId !== ITEM_REDSTONE && !doorItemBlock(itemId) && !(itemId === 351 && held.damage === 3)) return result(false, "empty-stack", itemId, target.adjacent ?? target.block);
  const here = [...target.block], adjacent = target.adjacent ? [...target.adjacent] : null,
    block = world.get(...here), hereMeta = block === SNOW_LAYER ? world.getMeta(...here) : 0,
    stacked = stackedSnowMeta(hereMeta);
  const withinBounds = (p) => p && p[1] !== 0 && p[1] < (world.height === 256 ? 256 : world.height - 1) && world.inside(...p);

  // ItemSnow.onItemUse (aec.a, b80 spswing80 bytecode-read): add one layer to the clicked snow cell first. checkNoEntityCollision tests the layer's
  // CURRENT box ((meta & 7) / 8 high, BlockSnow ann.a, read before setBlockMetadata), so a player standing on the snow does not stop it; when an
  // entity is in that box the item falls to ItemBlock.onItemUse (abe/abh: the cell on the clicked side) instead of refusing.
  // Every entity counts (b81 collide81): the player through `intersects`, the others through `entities` with the same current box.
  if (id === SNOW_LAYER && block === SNOW_LAYER && stacked !== null && (survival.creative || survival.count(id)) && !intersects(world, position.x, position.y, position.z) && !entityBlocked(here)) {
    world.set(...here, SNOW_LAYER, true, stacked);
    if (!survival.creative) survival.take(id);
    updateBlock(here[0], here[2], here[1]);
    renderHotbar();
    const placed = placeSound(SNOW_LAYER); // ItemSnow.onItemUse: the snow layer's place sound at (volume + 1) / 2, frequency * 0.8
    playSound(placed.name, { position: { x: here[0] + 0.5, y: here[1] + 0.5, z: here[2] + 0.5 }, volume: placed.volume, pitch: placed.pitch });
    markUnsaved();
    return result(true, "stacked-snow", SNOW_LAYER, here);
  }

  // ItemReed.onItemUse: replace a one-layer snow/tall-grass cell, otherwise use
  // the clicked face. This item silently fails when unsupported/out of stock.
  if (id === REEDS_ITEM) {
    const cell = reedTarget(world, here, adjacent);
    if (!withinBounds(cell) || (!survival.creative && !survival.count(id)) || !canPlaceReeds(world, ...cell))
      return result(false, "cannot-place-reeds", REEDS, cell);
    world.set(...cell, REEDS, true, 0);
    if (!survival.creative) survival.take(id);
    updateBlock(cell[0], cell[2], cell[1]);
    renderHotbar();
    sound(true, REEDS, cell);
    markUnsaved();
    return result(true, "reeds", REEDS, cell);
  }

  // ItemDoor.onItemUse: only the top face (side 1) of the clicked block places, on the cell above it, with
  // the facing from the player's yaw; no entity check, both cells must be replaceable over a solid top.
  if (doorItemBlock(id)) {
    const above = [here[0], here[1] + 1, here[2]];
    if (!adjacent || adjacent[0] !== above[0] || adjacent[1] !== above[1] || adjacent[2] !== above[2]) return result(false, "door-side", id, adjacent);
    if (!withinBounds(above) || (!survival.creative && !survival.count(id))) return result(false, "empty-stack", id, above);
    const door = useDoorItem(world, id, here[0], here[1], here[2], 1, doorRotationYaw(yaw));
    if (!door) return result(false, "door-support", id, above);
    farming.observe(...above);
    if (!survival.creative) survival.take(id);
    updateBlock(above[0], above[2], above[1]);
    updateBlock(above[0], above[2], above[1] + 1);
    renderHotbar();
    sound(true, door, above);
    markUnsaved();
    return result(true, "door", door, above);
  }
  // ItemBlock.onItemUse: replace a one-layer snow cell; full snow remains the
  // clicked block and placement uses the adjacent target.
  // Snow counts as clicking its top face (side 1); the Material.vine blocks keep the clicked face.
  const snowTop = block === SNOW_LAYER && !hereMeta, p = snowTop || CLICK_REPLACED.has(block) ? here : adjacent;
  if (!withinBounds(p)) return result(false, "invalid-position", id, p);
  const side = snowTop || !adjacent ? 1 : clickedSide(here, adjacent);
  if(id===351&&survival.held?.damage===3){
    if(!survival.creative&&!survival.count(id))return result(false,"empty-stack",73,p);
    if(block!==4||(world.getMeta(...here)&3)!==3||p[1]!==here[1]||world.get(...p)!==0)return result(false,'cocoa-support',73,p);
    const dx=here[0]-p[0],dz=here[2]-p[2],dir=dz===1?0:dx===-1?1:dz===-1?2:3;
    world.set(...p,73,true,dir);if(!survival.creative)survival.take(id);updateBlock(p[0],p[2],p[1]);markUnsaved();return result(true,'cocoa',73,p);
  }
  if(id===69){
    if(![1,2,29,30].includes(world.get(p[0],p[1]-1,p[2]))||!placementReplaceable(world.get(...p))||world.get(p[0],p[1]+1,p[2])!==0||!withinBounds([p[0],p[1]+1,p[2]]))return result(false,'double-plant-support',id,p);
    if(!survival.creative&&!survival.count(id))return result(false,'empty-stack',id,p);
    // b83 plants83: ItemDoublePlant.getMetadata is the damage (a rawDamage stack's & 15); BlockDoublePlant.onBlockPlacedBy (ako, bytecode-read) then
    // sets the top to 8 | (((floor(yaw * 4 / 360 + 0.5) & 3) + 2) % 4), the facing bits the port used to leave at 0.
    const lower=validRawDamage(survival.held?.rawDamage)?survival.held.rawDamage&15:survival.held?.damage||0;
    world.put(...p,id,lower,true);world.set(p[0],p[1]+1,p[2],id,true,8|(((Math.floor(Math.fround(Math.fround(minecraftYaw(yaw||0)*4)/360)+0.5)&3)+2)%4));
    if(!survival.creative)survival.take(id);updateBlock(p[0],p[2],p[1]);updateBlock(p[0],p[2],p[1]+1);sound(true,id,p);markUnsaved();return result(true,'double-plant',id,p);
  }
  // ItemSlab.onItemUse (stone-utility.js planSlabUse): merge into a double slab on the open face or in the adjacent cell, else
  // place the half chosen by the side and the hit height. Item 82 is the sandstone slab (type 1); 1103's damage is the type.
  // b81 collide81: the merges read the clicked cell and func_150946_a's cell (aeg, bytecode-read: always the cell offset by the clicked side, a
  // one-layer snow or vine clicked included) with the real side; only the ItemBlock fall-through uses the replaced cell `p` and side 1 for snow.
  const slabType = id === WOOD_SLAB ? woodSlabType(survival.held?.damage || 0) : heldSlabType(itemId, survival.held?.damage || 0);
  if (slabType >= 0) {
    if (!survival.creative && !survival.count(itemId)) return result(false, "empty-stack", id, p);
    const hitY = Math.fround(Math.fround(target.hit?.[1] ?? here[1] + 0.5) - here[1]);
    const planUse = id === WOOD_SLAB ? planWoodSlabUse : planSlabUse, realSide = adjacent ? clickedSide(here, adjacent) : side;
    let plan = planUse(slabType, { id: block, meta: world.getMeta(...here) }, adjacent ? { id: world.get(...adjacent), meta: world.getMeta(...adjacent) } : null, realSide, hitY);
    if (!plan.merge) {
      // ItemBlock.onItemUse's canPlaceEntityOnSide: the fall-through needs a replaceable cell (a torch or rail there keeps the slab).
      if (!placementReplaceable(world.get(...p))) return result(false, "occupied", id, p);
      plan = planUse(slabType, { id: 0, meta: 0 }, null, side, hitY);
    }
    const cell = plan.merge === "clicked" ? here : plan.merge === "adjacent" ? adjacent : p, was = world.get(...cell), wasMeta = world.getMeta(...cell);
    if (!withinBounds(cell)) return result(false, "invalid-position", plan.id, cell);
    world.set(...cell, plan.id, false, plan.meta);
    if (intersects(world, position.x, position.y, position.z) || entityBlocked(cell)) {
      const player = intersects(world, position.x, position.y, position.z);
      world.set(...cell, was, false, wasMeta);
      return result(false, player ? "player-collision" : "entity-collision", plan.id, cell);
    }
    world.set(...cell, plan.id, true, plan.meta);
    farming.observe(...cell);
    if (!survival.creative) survival.take(itemId);
    updateBlock(cell[0], cell[2], cell[1]);
    renderHotbar();
    sound(true, plan.id, cell);
    markUnsaved();
    return result(true, plan.merge ? "slab-merge" : "slab", plan.id, cell);
  }
  if ((!item?.block && !dispenserPistonItemBlock(itemId) && !redstoneItemBlock(itemId) && !brewingItemBlock(itemId) && !stoneUtilityItemBlock(itemId)) || isLiquid(id)) {
    return result(false, "not-a-building-block", id, p);
  }
  if (!survival.creative && !survival.count(itemId)) {
    return result(false, "empty-stack", id, p);
  }
  // World.canPlaceEntityOnSide: an occupied, non-replaceable cell (a torch, rail or flower the ray passed through, say)
  // refuses the placement and keeps the item. Before this check the block was silently overwritten.
  if (!placementReplaceable(world.get(...p))) return result(false, "occupied", id, p);
  // BlockFenceGate.canPlaceBlockAt: the block below has a solid Material. BlockTrapDoor.canPlaceBlockOnSide: a side face whose
  // support (behind the placed cell) is a normal cube, glowstone, slab or stair (shaped-blocks.js).
  if (id === LILY_PAD && !lilyCanStay(world, ...p)) return result(false, "lily-support", id, p); // b84 mpplace84: BlockLilyPad.canPlaceBlockAt
  if (id === FENCE_GATE && shapedNonSolid(world.get(p[0], p[1] - 1, p[2]))) return result(false, "gate-support", id, p);
  const trapMeta = id === TRAPDOOR ? trapPlacedMeta(side, Math.fround(Math.fround(target.hit?.[1] ?? here[1] + 0.5) - here[1])) : 0;
  if (id === TRAPDOOR) {
    const [dx, dz] = trapMeta === null ? [0, 0] : TRAP_SUPPORT[trapMeta & 3];
    if (trapMeta === null || !trapSupports(world.get(p[0] + dx, p[1], p[2] + dz), normalCube, isStair, (b) => b === 82 || b === 103 || b === WOOD_SLAB)) return result(false, "trapdoor-support", id, p);
  }
  if (isChestBlock(id) && !canPlaceChest(world, ...p, id)) return result(false, "chest-support", id, p); // pairs only with its own kind
  // BlockCarpet.canPlaceBlockAt: any non-air block below (colored-blocks.js).
  if (id === CARPET && !carpetCanStay(world, ...p)) return result(false, "carpet-support", id, p);
  // BlockPumpkin.canPlaceBlockAt (pumpkin 86, jack o'lantern 91): replaceable cell and a solid top surface below (block-audit-reference.json place rows).
  if ((id === 67 || id === 148) && !railSolidTop(world, p[0], p[1] - 1, p[2])) return result(false, "pumpkin-support", id, p);
  if (isFlower(id) && !flowerCanStay(world, flowers, ...p)) return result(false, "flower-support", id, p);
  // b83 plants83: BlockTallGrass is a BlockBush, so canPlaceBlockAt needs grass, dirt or farmland below like the flowers (ajr.j).
  if ((id === TALL_GRASS || id === DEAD_SHRUB || id === FERN) && !flowerCanStay(world, flowers, ...p)) return result(false, "plant-support", id, p);
  // BlockBush.canPlaceBlockAt = canBlockStay; the mushroom's adds the full-light < 13 term (plant-light.js).
  if (isMushroom(id) && !mushroomCanStay(world, ...p)) return result(false, "mushroom-support", id, p);
  if (id === SAPLING && !saplingCanStay(world, ...p)) return result(false, "sapling-support", id, p);
  if (id === SNOW_LAYER && !snowCanStay(world, ...p)) return result(false, "snow-support", id, p);
  if (id === LADDER && !canPlaceLadder(world, ...p)) return result(false, "ladder-support", id, p);
  if (id === CACTUS && !cactusCanPlace(world, ...p)) return result(false, "cactus-support", id, p);
  if (isRailId(id) && !railCanPlace(world, ...p)) return result(false, "rail-support", id, p);
  // BlockFlowerPot.canPlaceBlockAt: the block below needs a solid top surface.
  if (id === FLOWER_POT && !solidTopSurface(world, p[0], p[1] - 1, p[2])) return result(false, "pot-support", id, p);
  // BlockTorch.canPlaceBlockAt, then onBlockPlaced/onBlockAdded pick the wall (1-4) or floor
  // metadata; replacing a snow layer counts as clicking its top (side 1).
  const torchMeta = id === TORCH ? placedTorchMeta(world, ...p, side) : 0;
  if (torchMeta < 0) return result(false, "torch-support", id, p);

  // Redstone components (redstone-blocks.js): metadata from the clicked face and yaw, and the support rule; the item is kept on failure.
  const rsMeta = isRedstoneBlock(id) ? redstonePlacedMeta(world, id, ...p, side, yaw) : 0;
  if (rsMeta === null) return result(false, "redstone-support", id, p);

  const old = world.get(...p), oldMeta = world.getMeta(...p);
  // b83 plants83: a dandelion or tallgrass:0 stack with rawDamage places that metadata (ItemMultiTexture/ItemColored.getMetadata return the damage,
  // bytecode-read); tallgrass:1/2 are the port's tall grass and fern cells (plant-damage.js rawDamageCell).
  const rawCell = (id === YELLOW_FLOWER || id === DEAD_SHRUB) && validRawDamage(survival.held?.rawDamage) ? rawDamageCell(id, survival.held.rawDamage) : null;
  const cellId = rawCell?.id ?? id;
  // b82 pots82: ItemMultiTexture (adl, the rose and sapling items) returns the damage from getMetadata (bytecode-read), stored as meta & 15: a rawDamage stack places that.
  // b108 entnbt108: ItemBlock.getMetadata of a rawDamage wool / glass / carpet / log / planks stack (raw-damage.js); the block code masks it as native.
  const heldDamage = rawPlacedDamage(survival.held) ?? survival.held?.damage ?? 0;
  const meta = isColoredBlock(id) ? coloredPlacedMeta(id, heldDamage || 0, side, doorRotationYaw(yaw)) : id === 67 ? pumpkinFacingMeta(doorRotationYaw(yaw)) : id===5||id===71?placedLeavesMeta(survival.held?.damage||0):id===4||id===70?logPlacedMeta(heldDamage||0,side):id===QUARTZ_BLOCK?quartzPlacedMeta(survival.held?.damage||0,side):BLOCK_MAX.has(id) ? ((id === RED_FLOWER || id === SAPLING) && validRawDamage(survival.held?.rawDamage) ? survival.held.rawDamage & 15 : heldDamage || 0)
    : id === LADDER ? placedLadderMeta(world, ...p, side)
        : id === TORCH ? torchMeta
          : id === ANVIL ? anvilPlacementMeta(yaw,survival.held?.damage||0)
          // BlockEndPortalFrame.onBlockPlacedBy: facing from the yaw (Minecraft degrees = 180 - camera yaw).
          : id === END_PORTAL_FRAME ? endFrameFacing(Math.fround(180 - (yaw * 180) / Math.PI))
          // ItemBlock.onItemUse: onBlockPlaced(side, hit) sets the upside-down bit, onBlockPlacedBy the facing from the yaw.
          : id === FENCE_GATE ? gatePlacedMeta(Math.fround(180 - (yaw * 180) / Math.PI))
          : id === TRAPDOOR ? trapMeta
          : id === 169 ? survival.held?.damage || 0
          : id === 14 || id === ENDER_CHEST ? placementFacing(yaw) // Furnace/ender chest onBlockPlacedBy: face the placer
          : isStair(id) ? stairPlacementMeta(yaw, side, Math.fround(Math.fround(target.hit?.[1] ?? here[1] + 0.5) - here[1]))
          : isRedstoneBlock(id) ? rsMeta
          // BlockPistonBase/BlockDispenser.onBlockPlacedBy -> determineOrientation: from the player's position and yaw (six facings).
          // BlockHopper.onBlockPlaced: the opposite of the clicked side (never up).
          : id === HOPPER ? hopperPlacedMeta(side)
          : isDispenserPiston(id) ? pistonOrientation(p[0], p[1], p[2], position.x, position.y, position.z, minecraftYaw(yaw))
          : 0;
  const cellMeta = rawCell ? rawCell.meta : meta;
  world.set(...p, cellId, false, cellMeta);
  if (intersects(world, position.x, position.y, position.z) || entityBlocked(p)) {
    const player = intersects(world, position.x, position.y, position.z);
    world.set(...p, old, false, oldMeta);
    return result(false, player ? "player-collision" : "entity-collision", id, p);
  }
  world.set(...p, cellId, true, cellMeta);
  if (isChestBlock(id)) placeChest(world, survival.chests, ...p, yaw, id);
  if (id === ENDER_CHEST) (survival.enderTiles ??= {})[p.join(',')] ??= newEnderTile(); // the lid state chest-renderer.js draws
  if (id === DISPENSER || id === DROPPER) (survival.dispensers ??= {})[p.join(',')] ??= newDispenser();
  if (id === HOPPER) (survival.hoppers ??= {})[p.join(',')] ??= newHopperTile();
  // b74 tilenames: onBlockPlacedBy copies a named stack's display name onto the new tile (chest, furnace, dispenser/dropper, hopper, brewing stand, enchanting table).
  if (nameStoreOf(id)) {
    const key = p.join(','), store = nameStoreOf(id);
    if (id === BREWING) (survival.brewing ??= {})[key] ??= newBrewingTile();
    if (id === FURNACE) survival.furnace(key);
    if (store === 'tableNames') delete survival.tableNames?.[key]; // a table placed over a stale entry starts unnamed
    nameTileFromStack(survival, id, key, survival.held);
  }
  if (id === ANVIL) scheduleFalling(...p);
  // BlockRailBase.onBlockAdded: the rail takes its shape and reshapes the rails it joins.
  if (isRailId(id)) railAdded(world, ...p);
  farming.observe(...p);
  if (!survival.creative) survival.take(itemId);
  updateBlock(p[0], p[2], p[1]);
  renderHotbar();
  sound(true, cellId, p);
  markUnsaved();
  return result(true, "block", cellId, p);
}
