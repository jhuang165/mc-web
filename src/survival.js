import { rawFloat, jsonFloat } from "./player-nbt.js"; // b98 entnbt98
import {miningState,blockWear} from "./mining.js";
import { BLOCKS, HOTBAR, WOOL, WOOL_COLORS, DYE, DYES, RED_FLOWER, RED_FLOWERS, YELLOW_FLOWER, SAPLING, WEB, LADDER, SNOW_LAYER, WATER, LAVA, CARROTS, POTATOES, CACTUS, REEDS, TNT, FENCE, RAIL, MOB_SPAWNER, FIRE } from "./world.js";
import { SPAWNER_HARDNESS, spawnerXp } from "./spawner-block.js";
import { ENCHANTED_BOOK_ITEM } from "./enchanted-books.js";
import { REEDS_ITEM, PAPER, SUGAR } from "./plants.js";
import {PlayerInventory,PlayerContainer,WorkbenchContainer,FurnaceContainer,ChestContainer,StackArray,makeStack,copyStack,STACK_LIMIT} from "./inventory.js";
import {normalCube} from "./world.js";
import {CHEST_SLOTS,FACING,newChest,openChest} from "./chest.js";
import {ENDER_SLOTS,ENDER_CHEST,enderOpenable,newEnderTile} from "./chest-blocks.js";
import { Effects } from "./status-effects.js";
import { damageSourceKey, isAbsolute, isUnblockable, blockedDamage, enchantedDamage, setFireTicks, decreaseAir, thornsReaction } from "./armor-enchantments.js";
import { NORMAL, scaleDamage, starvationHurts, hungerDrops, peacefulRegen } from "./difficulty.js";
import { installSkullItems, installSkullMaterials } from './skull.js';
import { installSignItems, installSignMaterials, installSignRecipes } from './signs.js';
import { installSpawnEggItems, installSpawnEggRecipes } from './spawn-eggs.js';
import { installCartItems, ITEM_FURNACE_CART, ITEM_TNT_CART, ITEM_HOPPER_CART } from './cart-variants.js';
import { installStemCakeItems, installStemCakeMaterials, installStemCakeRecipes } from './stems-cake.js';
import { disablesDamage } from './ability-flags.js'; // b101 abilities101
import { installFishingItems, installFishingRecipes, installFishingSmelting } from './fishing-content.js';
import { installPopulationItems, installPopulationMaterials, installPopulationRecipes, populationCraftingResult, installPopulationSmelting } from './population-content.js';

import {CARROT,POTATO,BAKED_POTATO,POISONOUS_POTATO} from './crops.js';
import {hasTileName,namedTitle} from './tile-names.js';
import {newDispenser,DISPENSER_SLOTS} from './dispenser-container.js';
import { leatherDyeResult } from './leather-dye.js';
import { mapsCraftingResult } from './maps-clock-live.js';
import { fireworksResult } from './fireworks.js';
import { installBookItems, bookCloneResult, ITEM_WRITABLE_BOOK } from './books.js';
import { stepStuckArrows } from "./stuck-arrows.js";
import { installNetherItems, installNetherMaterials, installNetherRecipes, installNetherSmelting, netherCraftingResult } from './nether-blocks.js';
import { applyNativeNames } from './item-names.js';
import { hasRawStack, nativeCraftingResult, smeltsNatively } from './native-recipes.js'; // b108 entnbt108
import { installFoodItems, installFoodRecipes, foodCraftingResult } from './food-items.js';
import { queueKnockBack } from './player-knockback.js';
import { attackedAtOf, hitPoseSource } from './death-throw.js';
import { CombatTracker, damageSource } from "./combat-tracker.js";
import { installColoredItems, installColoredMaterials, COLORED_FUELS } from './colored-blocks.js';
import { installNoteJukeboxItems, installNoteJukeboxMaterials, installNoteJukeboxRecipes } from './note-jukebox-content.js';
// The lastDamage reason of DamageSource.outOfWorld (death-messages.js).
export const VOID = "void";
const FIRE_REASONS = new Set(["burning", "lava", "fire", "fireball"]); // DamageSource.isFireDamage (onFire, inFire, lava)

export const ITEMS = Object.fromEntries(
  BLOCKS.map((b, id) => [id, { ...b, id, block: id > 0, stack: 64 }]).filter(([, b]) => !b.reserved),
  BLOCKS.map((b, id) => [id, { ...b, id, block: id > 0, stack: 64 }]).filter(Boolean), // .filter drops the holes between the block families
);
ITEMS[1139]={...ITEMS[139],id:1139,block:true};
installColoredItems(ITEMS); // colored-blocks.js: items 1140-1148
ITEMS[2].variants=['Dirt','Coarse dirt','Podzol'];
ITEMS[6].variants=['Sand','Red sand'];
ITEMS[56].variants=['Sandstone','Chiseled sandstone','Smooth sandstone'];
ITEMS[58].variants=WOOL_COLORS.map(c=>c.label+' stained clay');
// ItemCloth: the stack's damage value is the wool colour and names the item.
ITEMS[WOOL].variants = WOOL_COLORS.map((c) => c.label + " wool");
// BlockFlower: the red flower's metadata names the species. ItemDye (id 351):
// damage 0-15 names the dye; damage 15 replaces the old internal bone meal.
ITEMS[RED_FLOWER].variants = RED_FLOWERS.map((f) => f.label);
ITEMS[YELLOW_FLOWER].name = "Dandelion";
ITEMS[DYE] = { id: DYE, name: "Dye", variants: DYES.map((d) => d.label), stack: 64, color: "#ede9d8", glyph: "●" };
const toolMaterials = [
  ["Wooden", 0, 59, 2, 7],
  ["Stone", 1, 131, 4, 12],
  ["Iron", 2, 250, 6, 302],
  ["Diamond", 3, 1561, 8, 303],
];
const toolKinds = ["pickaxe", "axe", "shovel", "sword"];
for (let kind = 0; kind < 4; kind++)
  for (let tier = 0; tier < 4; tier++) {
    const [name, level, durability, speed, ingredient] = toolMaterials[tier],
      id = 100 + kind * 4 + tier;
    ITEMS[id] = {
      id,
      name: `${name} ${toolKinds[kind]}`,
      kind: toolKinds[kind],
      tier: level,
      durability,
      speed,
      ingredient,
      stack: 1,
      color: ["#aa8553", "#969b96", "#cdd5d2", "#65c8bb"][tier],
      glyph: ["⛏", "⚒", "♠", "†"][kind],
    };
  }
for (let kind = 0; kind < 4; kind++) {
  const id = 116 + kind;
  ITEMS[id] = {
    id,
    name: `Golden ${toolKinds[kind]}`,
    kind: toolKinds[kind],
    tier: 0,
    durability: 32,
    speed: 12,
    ingredient: 304,
    stack: 1,
    color: "#e5c35e",
    glyph: ["⛏", "⚒", "♠", "†"][kind],
  };
}
// ItemSword/ItemTool attack modifiers: kind base plus ToolMaterial damage.
for (const item of Object.values(ITEMS))
  if (item.kind in { sword: 1, axe: 1, pickaxe: 1, shovel: 1 })
    item.attack = { sword: 4, axe: 3, pickaxe: 2, shovel: 1 }[item.kind] + (item.name.startsWith("Golden") ? 0 : item.tier);
for(const [tier,name,durability,ingredient]of[[0,'Wooden',59,7],[1,'Stone',131,12],[2,'Iron',250,302],[3,'Diamond',1561,303],[0,'Golden',32,304]]){const id=120+Object.values(ITEMS).filter(i=>i.kind==='hoe').length;ITEMS[id]={id,name:name+' hoe',kind:'hoe',tier,durability,speed:1,ingredient,stack:1,color:'#b7a274',glyph:'⚒'};}
ITEMS[125]={id:125,name:"Shears",kind:"shears",durability:238,speed:1,stack:1,color:"#d8d8d8"};
// ItemFlintAndSteel (acw, vanilla 259): maxDamage 64, stack 1, Tools tab; use is in main.js.
ITEMS[126]={id:126,name:"Flint and steel",kind:"flint_and_steel",durability:64,stack:1,texture:"flint_and_steel",color:"#8d8d90",glyph:"✦"};
// ItemBow (abq: Item.bow, Minecraft 261): stack 1, durability 384, EnumAction.bow, max use
// duration 72000. Item.arrow (262) and Item.string (287) are plain items. The ids are this
// build's own (127, 320, 321); see src/bow.js.
ITEMS[127]={id:127,name:"Bow",kind:"bow",texture:"bow_standby",durability:384,stack:1,color:"#8d6a3f",glyph:")"};
ITEMS[320]={id:320,name:"Arrow",texture:"arrow",stack:64,color:"#b0905f",glyph:"\u2191"};
ITEMS[326]={id:326,name:"Spider eye",texture:"spider_eye",food:2,saturation:0.8,stack:64,color:"#803f47",glyph:"●"};
ITEMS[321]={id:321,name:"String",texture:"string",stack:64,color:"#eee",glyph:"~"};
// Mineshaft loot items (StructureMineshaftPieces chest list): Items.redstone (331), pumpkin and
// melon seeds (361, 362), saddle (329), iron horse armor (417) and the enchanted book (403). Only
// the book does anything here (its stored enchantments show in the tooltip); redstone does not
// place wire, the seeds do not plant and there are no horses. Ids are this build's own.
ITEMS[360]={id:360,name:"Redstone",texture:"redstone_dust",stack:64,color:"#b01010",glyph:"·"};
ITEMS[361]={id:361,name:"Pumpkin seeds",texture:"seeds_pumpkin",stack:64,color:"#e0d68a",glyph:"·"};
ITEMS[362]={id:362,name:"Melon seeds",texture:"seeds_melon",stack:64,color:"#3a2a17",glyph:"·"};
ITEMS[363]={id:363,name:"Saddle",texture:"saddle",stack:1,color:"#8a5a2b",glyph:"▰"};
ITEMS[364]={id:364,name:"Iron horse armor",texture:"iron_horse_armor",stack:1,color:"#c8c8c8",glyph:"▣"};
// ItemHangingEntity (original 321 painting, 389 item frame); placement and rules are in hanging.js.
ITEMS[1700]={id:1700,name:"Painting",texture:"painting",stack:64,color:"#a0742f",glyph:"\u25a3"};
ITEMS[1701]={id:1701,name:"Item Frame",texture:"item_frame",stack:64,color:"#a0742f",glyph:"\u25a2"};
// ItemMinecart (original 328/342); placement and riding are in vehicle-simulation.js.
ITEMS[366]={id:366,name:"Minecart",texture:"minecart_normal",stack:1,minecartType:0,color:"#8a8a8a",glyph:"\u25ad"};
ITEMS[495]={id:495,name:"Boat",texture:"boat",stack:1,boat:true,color:"#8b6a3a",glyph:"\u25ad"};
ITEMS[450]={id:450,name:"Minecart with Chest",texture:"minecart_chest",stack:1,minecartType:1,color:"#a0742f",glyph:"\u25ad"};
// ItemEnchantedBook: stack 1; `stored` on the stack is its StoredEnchantments list.
ITEMS[ENCHANTED_BOOK_ITEM]={id:ENCHANTED_BOOK_ITEM,name:"Enchanted book",texture:"book_enchanted",stack:1,storesEnchantments:true,color:"#a04fbf",glyph:"▰"};
// Item.gunpowder (original 289, this build's 330): a plain item, Materials tab.
ITEMS[330]={id:330,name:"Gunpowder",texture:"gunpowder",stack:64,color:"#5a5a5a",glyph:"*"};
for (const item of [
  {id:312,name:"Snowball",color:"#fff",glyph:"●",stack:16},{id:315,name:"Leather",color:"#a06540",glyph:"▰",texture:"leather"},{id:313,name:"Flint",color:"#555",glyph:"◆"},{id:314,name:"Book",texture:"book_normal",color:"#8d4f39",glyph:"▰"},
  // ItemReed (Items.reeds, 338) places the sugar cane block; Items.paper (339) and Items.sugar (353)
  // are plain items. Ids are this build's own.
  {id:REEDS_ITEM,name:"Sugar cane",texture:"reeds",color:"#94c065",glyph:"|"},{id:PAPER,name:"Paper",texture:"paper",color:"#f2f2ea",glyph:"▭"},{id:SUGAR,name:"Sugar",texture:"sugar",color:"#f4f4f4",glyph:"·"},
  // ItemEgg (344, stack 16), Item.feather (288), and ItemFood chicken (365: 2 hunger, 0.3
  // saturation, 30 s Hunger effect at 30%) and cooked chicken (366: 6, 0.6).
  {id:316,name:"Egg",color:"#e8d8b0",glyph:"●",stack:16},{id:317,name:"Feather",color:"#eee",glyph:"╱"},
  {id:318,name:"Raw chicken",food:2,saturation:0.3,color:"#d9a89a",glyph:"◕"},{id:319,name:"Cooked chicken",food:6,saturation:0.6,color:"#b9824f",glyph:"◕"},
  {id:309,name:"Wheat seeds",color:"#8eab54",glyph:"·"},{id:311,name:"Bone",color:"#dedac6",glyph:"╱"},
  {
    id: 204,
    name: "Raw beef",
    food: 3,
    saturation: 0.3,
    color: "#b87266",
    glyph: "◕",
  },
  {
    id: 205,
    name: "Steak",
    food: 8,
    saturation: 0.8,
    color: "#8c5c40",
    glyph: "◕",
  },
  {
    id: 206,
    name: "Rotten flesh",
    food: 4,
    saturation: 0.1,
    color: "#8c7350",
    glyph: "◕",
  },
  {
    id: 200,
    name: "Apple",
    food: 4,
    saturation: 0.3,
    color: "#bf5c45",
    glyph: "●",
  },
  {
    id: 201,
    name: "Bread",
    food: 5,
    saturation: 0.6,
    color: "#c8a35a",
    glyph: "▰",
  },
  {
    id: 202,
    name: "Raw porkchop",
    food: 3,
    saturation: 0.3,
    color: "#ce968c",
    glyph: "◕",
  },
  {
    id: 203,
    name: "Cooked porkchop",
    food: 8,
    saturation: 0.8,
    color: "#a6784d",
    glyph: "◕",
  },
  { id: 300, name: "Stick", color: "#b0905f", glyph: "╱" },
  { id: 301, name: "Coal", color: "#48534c", glyph: "◆" },
  { id: 302, name: "Iron ingot", color: "#c5d0cd", glyph: "▰" },
  { id: 303, name: "Diamond", color: "#70cfc3", glyph: "◆" },
  { id: 304, name: "Gold ingot", color: "#e5c35e", glyph: "▰" },
  { id: 305, name: "Wheat", color: "#c9ae62", glyph: "♧" },
  { id: 306, name: "Clay brick", color: "#ba7960", glyph: "▰" },
  { id: 307, name: "Clay ball", color: "#acb7bc", glyph: "●" },
  { id: 308, name: "Charcoal", color: "#4e554c", glyph: "◆" },
])
  ITEMS[item.id] = { stack:64,...item };
// ItemSeedFood (carrot and potato) plant themselves; food values are 1.7.10's.
for(const item of [
 {id:CARROT,name:'Carrot',texture:'carrot',food:4,saturation:0.6,color:'#df8629'},
 {id:POTATO,name:'Potato',texture:'potato',food:1,saturation:0.3,color:'#c4a76a'},
 {id:BAKED_POTATO,name:'Baked potato',texture:'potato_baked',food:6,saturation:0.6,color:'#a47747'},
 {id:POISONOUS_POTATO,name:'Poisonous potato',texture:'potato_poisonous',food:2,saturation:0.3,color:'#91a455'},
])ITEMS[item.id]={stack:64,glyph:'●',...item};
// ItemBucket (abo) and ItemBucketMilk (adi). The empty bucket stacks to 16, the filled
// ones to 1. The ids are this build's own (Minecraft 325, 326, 327, 335); `contains` is
// the liquid a filled bucket places and `bucket` marks every item that has bucket behaviour.
for (const item of [
  { id: 340, name: "Bucket", texture: "bucket_empty", stack: 16, bucket: "empty", color: "#c5d0cd", glyph: "U" },
  { id: 341, name: "Water bucket", texture: "bucket_water", stack: 1, bucket: "filled", contains: WATER, color: "#5f9fbc", glyph: "U" },
  { id: 342, name: "Lava bucket", texture: "bucket_lava", stack: 1, bucket: "filled", contains: LAVA, color: "#d4560f", glyph: "U" },
  { id: 343, name: "Milk bucket", texture: "bucket_milk", stack: 1, bucket: "milk", color: "#f4f4f0", glyph: "U" },
]) ITEMS[item.id] = item;

// ItemArmor: ArmorMaterial durability factor x [11, 16, 15, 13] per piece and
// damage-reduction points; armorType 0 helmet, 1 chestplate, 2 leggings, 3 boots.
export const ARMOR_MATERIALS = [
  ["Leather", 5, [1, 3, 2, 1], 315, "leather"],
  ["Chain", 15, [2, 5, 4, 1], FIRE, "chainmail"], // b78: CraftingManager crafts chainmail from fire blocks (recipe-registry-reference.json 25, 26, 125, 126); fire is an item since falling78
  ["Iron", 15, [2, 6, 5, 2], 302, "iron"],
  ["Golden", 7, [2, 5, 3, 1], 304, "gold"],
  ["Diamond", 33, [3, 8, 6, 3], 303, "diamond"],
];
const ARMOR_PIECES = [["helmet", 11], ["chestplate", 16], ["leggings", 15], ["boots", 13]];
const LEATHER_NAMES = ["Leather cap", "Leather tunic", "Leather pants", "Leather boots"];
ARMOR_MATERIALS.forEach(([name, factor, defense, ingredient, texture], m) =>
  ARMOR_PIECES.forEach(([piece, base], armor) => {
    const id = 400 + m * 4 + armor;
    ITEMS[id] = { id, name: m === 0 ? LEATHER_NAMES[armor] : `${name} ${piece}`, armor, defense: defense[armor], durability: base * factor, ingredient, stack: 1, color: "#9a9a9a", glyph: "▣", texture: `${texture}_${piece}`, ...(m === 0 ? { tint: "#a06540", overlay: `${texture}_${piece}_overlay` } : {}) };
  }),
);

installPopulationItems(ITEMS);
installFoodItems(ITEMS); // pumpkin pie, enchanted golden apple (food-items.js)
installFishingItems(ITEMS);
installNetherItems(ITEMS);
installNoteJukeboxItems(ITEMS); // note block 1177, jukebox 1178, discs 530-541
installSignItems(ITEMS);
installSkullItems(ITEMS); // mob head item 2050 (skull.js)
installStemCakeItems(ITEMS); // cake 1930; stems and cake have no block items
// ItemCarrotOnAStick (abp, original 398): stack 1, 25 durability, held full 3D (pig-saddle.js).
ITEMS[2100]={id:2100,name:"Carrot on a Stick",texture:"carrot_on_a_stick",stack:1,durability:25,color:"#d98a2b",glyph:"/"};
installBookItems(ITEMS); // Book and Quill 2110, Written Book 2111 (books.js)
installCartItems(ITEMS); // furnace, TNT, hopper and command block carts 2090-2093 (cart-variants.js)
installSpawnEggItems(ITEMS); // spawn egg 1950, Bottle o' Enchanting 1951, fire charge 1952 (spawn-eggs.js)
// Every item name and damage subtype is the 1.7.10 en_US display name (item-names.js); internal-only items get Title Case.
applyNativeNames(ITEMS);
export const MATERIALS = {
  139: {hardness:Infinity,drop:0},
  1: { hardness: 0.6, drop: 2 },
  2: { hardness: 0.5 },
  3: { hardness: 1.5, kind: "pickaxe", tier: 0, drop: 12 },
  4: { hardness: 2, kind: "axe" },
  5: { hardness: 0.2, drop: 0 },
  6: { hardness: 0.5, kind: "shovel" },
  7: { hardness: 2, kind: "axe" },
  8: { hardness: 2, kind: "pickaxe", tier: 0 },
  9: { hardness: 0.3, drop: 0 },
  11: { hardness: Infinity, drop: 0 },
  12: { hardness: 2, kind: "pickaxe", tier: 0 },
  13: { hardness: 2.5, kind: "axe" },
  14: { hardness: 3.5, kind: "pickaxe", tier: 0 },
  15: { hardness: 3, kind: "pickaxe", tier: 0, drop: 301 },
  16: { hardness: 3, kind: "pickaxe", tier: 1 },
  17: { hardness: 3, kind: "pickaxe", tier: 2, drop: 303 },
  18: { hardness: 3, kind: "pickaxe", tier: 2 },
  19: { hardness: 0.8 },
  20: { hardness: 0 },
  21: { hardness: 1.5, kind: "axe", drop: 314, count:3 },
  22: { hardness: 50, kind: "pickaxe", tier: 3 },
  23: { hardness: 0.2, kind: "shovel",drop:312,count:4 },
  24: { hardness: 0.6, kind: "shovel", drop: 307, count: 4 },
  25: { hardness: 0.6, kind: "shovel" },
  26: { hardness: 5, kind: "pickaxe", tier: 1 },
  27: { hardness: 3, kind: "pickaxe", tier: 2 },
  28: { hardness: 5, kind: "pickaxe", tier: 2 },
  40: { hardness: 1.25, kind: "pickaxe", tier: 0 },
  56: { hardness: 0.8, kind: "pickaxe", tier: 0 },
  57: { hardness: 0.6, kind: "shovel", drop: 2 },
  58: { hardness: 1.25, kind: "pickaxe", tier: 0 },
  59: { hardness: 0 },
  // BlockSnow (hardness 0.1, shovel only, drops meta+1 snowballs) and BlockIce (0.5, no drop).
  46: { hardness: 0.1, kind: "shovel", drop: 312 },
  47: { hardness: 0.5, drop: 0 },
  41: { hardness: 2.5, kind: "axe" },
};

for(let id=29;id<=39;id++)MATERIALS[id]={hardness:id<=30?.6:0,kind:id<=30?'shovel':undefined,drop:id<=30?2:0};
MATERIALS[YELLOW_FLOWER]=MATERIALS[RED_FLOWER]={hardness:0};
// BlockSapling: instant break (hardness 0), drops itself (damage 0 for the oak).
MATERIALS[SAPLING]={hardness:0};
MATERIALS[WEB]={hardness:4,drop:321};
// BlockLadder: hardness 0.4, Material.circuits (no effective tool), drops itself.
MATERIALS[LADDER]={hardness:.4};
// BlockCactus: hardness 0.4, Material.cactus (no effective tool, none needed), drops itself.
// BlockReed: hardness 0, Material.plants, drops Items.reeds.
MATERIALS[CACTUS]={hardness:.4};
MATERIALS[REEDS]={hardness:0,drop:REEDS_ITEM};
MATERIALS[CARROTS]=MATERIALS[POTATOES]={hardness:0,drop:0};
// BlockTNT (original 46): hardness 0, Material.tnt, drops itself when broken (a plain
// break never primes it: removedByPlayer passes metadata 0).
MATERIALS[TNT]={hardness:0};
// BlockFence: hardness 2, Material.wood (axe), drops itself. BlockRail: hardness 0.7,
// Material.circuits (no tool needed; ItemPickaxe lists it), drops itself. BlockMobSpawner:
// hardness 5, Material.rock (pickaxe needed), no item; 15 + rand(15) + rand(15) experience.
MATERIALS[FENCE]={hardness:2,kind:"axe"};
MATERIALS[RAIL]={hardness:.7};
MATERIALS[MOB_SPAWNER]={hardness:SPAWNER_HARDNESS,kind:"pickaxe",tier:0,drop:0,xp:spawnerXp};
installPopulationMaterials(MATERIALS);
installNetherMaterials(MATERIALS);
installColoredMaterials(MATERIALS); // colored-blocks.js blocks 140-148
installNoteJukeboxMaterials(MATERIALS);
installSignMaterials(MATERIALS);
installSkullMaterials(MATERIALS);
installStemCakeMaterials(MATERIALS);
// b16 block audit (block-audit-reference.json facts): nether portal hardness -1, nether wart hardness 0 (drops via block-break-simulation), dragon egg hardness 3.
MATERIALS[164] = { hardness: Infinity, drop: 0 }; MATERIALS[170] = { hardness: 0, drop: 386 }; MATERIALS[171] = { hardness: 3 };
export const RECIPES = [];
function recipe(id, name, rows, keys, output, count = 1) {
  const width = Math.max(...rows.map((r) => r.length));
  RECIPES.push({
    id,
    name: ITEMS[output]?.name ?? name, // the output item's 1.7.10 display name
    width,
    height: rows.length,
    pattern: rows.flatMap((row) =>
      [...row.padEnd(width)].map((c) => keys[c] || 0),
    ),
    output,
    count,
  });
}
recipe("shears","Shears",[" I","I "],{I:302},125);
// RecipesWeapons (afl): bow " #X","# X"," #X" with stick and string (the mirror matches
// too), arrow "X","#","Y" with flint, stick and feather for four arrows.
recipe("bow","Bow",[" #X","# X"," #X"],{"#":300,X:321},127);
recipe("string-wool","Wool",["SS","SS"],{S:321},WOOL);
recipe("arrow","Arrow",["X","#","Y"],{X:313,"#":300,Y:317},320,4);
// CraftingManager: "# #", " # " of iron ingots makes one bucket.
recipe("bucket","Bucket",["I I"," I "],{I:302},340);
recipe("snow","Snow block",["SS","SS"],{S:312},23);
// CraftingManager: three snow blocks make six layers; four clay balls
// recombine into a clay block (original recipe catalogue entries 192/173).
recipe("snow-layers","Snow layers",["SSS"],{S:23},SNOW_LAYER,6);
recipe("clay","Clay block",["CC","CC"],{C:307},24);
recipe("bookshelf","Bookshelf",["PPP","BBB","PPP"],{P:7,B:314},21);
recipe("planks", "Oak planks", ["L"], { L: 4 }, 7, 4);
recipe("sticks", "Sticks", ["P", "P"], { P: 7 }, 300, 4);
recipe("ladder", "Ladder", ["S S", "SSS", "S S"], { S: 300 }, LADDER, 3);
// CraftingManager: 6 sticks make 2 fences; 6 iron ingots around a stick make 16 rails.
recipe("fence", "Fence", ["###", "###"], { "#": 300 }, FENCE, 2);
recipe("rail", "Rail", ["X X", "X#X", "X X"], { X: 302, "#": 300 }, RAIL, 16);
// CraftingManager: five iron ingots make a minecart; a chest above it makes a chest cart.
// RecipesCrafting: a painting is eight sticks around any wool, an item frame eight sticks around leather.
recipe("painting", "Painting", ["SSS", "SWS", "SSS"], { S: 300, W: WOOL }, 1700);
recipe("item-frame", "Item Frame", ["SSS", "SLS", "SSS"], { S: 300, L: 315 }, 1701);
recipe("minecart", "Minecart", ["X X", "XXX"], { X: 302 }, 366);
recipe("boat", "Boat", ["X X", "XXX"], { X: 7 }, 495);
recipe("chest-minecart", "Minecart with Chest", ["C", "M"], { C: 41, M: 366 }, 450);
// RecipesMinecart-style 1x2 recipes: furnace, TNT or hopper above a minecart (original 343, 407, 408).
recipe("furnace-minecart", "Minecart with Furnace", ["F", "M"], { F: 14, M: 366 }, ITEM_FURNACE_CART);
recipe("tnt-minecart", "Minecart with TNT", ["T", "M"], { T: TNT, M: 366 }, ITEM_TNT_CART);
recipe("hopper-minecart", "Minecart with Hopper", ["H", "M"], { H: 1133, M: 366 }, ITEM_HOPPER_CART);
// CraftingManager: "X#X", "#X#", "X#X" with gunpowder (X) and sand (#) makes one TNT.
recipe("tnt", "TNT", ["X#X", "#X#", "X#X"], { X: 330, "#": 6 }, TNT);
recipe("table", "Crafting table", ["PP", "PP"], { P: 7 }, 13);
recipe("furnace", "Furnace", ["CCC", "C C", "CCC"], { C: 12 }, 14);
recipe("chest", "Chest", ["PPP", "P P", "PPP"], { P: 7 }, 41);
recipe("torch", "Torches", ["C", "S"], { C: 301, S: 300 }, 20, 4);
recipe(
  "charcoal-torch",
  "Torches (charcoal)",
  ["C", "S"],
  { C: 308, S: 300 },
  20,
  4,
);
recipe("bread", "Bread", ["WWW"], { W: 305 }, 201);
// CraftingManager: "###" of sugar cane makes three paper.
recipe("paper", "Paper", ["###"], { "#": REEDS_ITEM }, PAPER, 3);
recipe("bricks", "Brick block", ["BB", "BB"], { B: 306 }, 8);
for (let kind = 0; kind < 4; kind++)
  for (let tier = 0; tier < 4; tier++) {
    const id = 100 + kind * 4 + tier;
    recipe(
      String(id),
      ITEMS[id].name,
      [
        ["XXX", " S ", " S "],
        ["XX", "XS", " S"],
        ["X", "S", "S"],
        ["X", "X", "S"],
      ][kind],
      { X: ITEMS[id].ingredient, S: 300 },
      id,
    );
  }
for (let kind = 0; kind < 4; kind++) {
  const id = 116 + kind;
  recipe(
    String(id),
    ITEMS[id].name,
    [
      ["XXX", " S ", " S "],
      ["XX", "XS", " S"],
      ["X", "S", "S"],
      ["X", "X", "S"],
    ][kind],
    { X: 304, S: 300 },
    id,
  );
}
for(let id=120;id<=124;id++)recipe(String(id),ITEMS[id].name,['XX',' S',' S'],{X:ITEMS[id].ingredient,S:300},id);

for (let id = 400; id < 420; id++)
  if (ITEMS[id].ingredient)
    recipe(String(id), ITEMS[id].name, [["XXX", "X X"], ["X X", "XXX", "XXX"], ["XXX", "X X", "X X"], ["X X", "X X"]][ITEMS[id].armor], { X: ITEMS[id].ingredient }, id);
for (const [block, ingot] of [
  [26, 302],
  [27, 304],
  [28, 303],
]) {
  recipe(
    "pack-" + block,
    ITEMS[block].name,
    ["III", "III", "III"],
    { I: ingot },
    block,
  );
  recipe("unpack-" + block, ITEMS[ingot].name, ["B"], { B: block }, ingot, 9);
}
// ShapelessRecipes (afi): the listed ingredients, as {id, damage} (damage null
// matches any), must match the grid's non-empty stacks one to one in any order.
// RecipesDyes order and counts, from public/research/dyes-reference.json.
export const SHAPELESS = [];
function shapeless(output, count, damage, ...ingredients) {
  SHAPELESS.push({ output, count, damage, ingredients: ingredients.map((i) => (Array.isArray(i) ? { id: i[0], damage: i[1] } : { id: i, damage: null })) });
}
const dye = (n) => [DYE, n];
for (let i = 0; i < 16; i++) shapeless(WOOL, 1, 15 - i, dye(i), [WOOL, 0]);
shapeless(DYE, 4, 13, dye(4), dye(1), dye(1), dye(15));
shapeless(DYE, 3, 7, dye(0), dye(15), dye(15));
shapeless(DYE, 3, 13, dye(4), dye(1), dye(9));
for (const [out, n, a, b] of [[9, 2, 1, 15], [14, 2, 1, 11], [10, 2, 2, 15], [8, 2, 0, 15], [7, 2, 8, 15], [12, 2, 4, 15], [6, 2, 4, 2], [5, 2, 4, 1], [13, 2, 5, 9]])
  shapeless(DYE, n, out, dye(a), dye(b));
// ItemStack -> dye: dandelion, red flowers (metadata -> dye) and bone.
const FLOWER_DYES = [1, 12, 13, 7, 1, 14, 7, 9, 7];
shapeless(DYE, 1, 11, YELLOW_FLOWER);
RED_FLOWERS.forEach((_, m) => shapeless(DYE, 1, FLOWER_DYES[m], [RED_FLOWER, m]));
shapeless(DYE, 3, 15, 311);
// RecipesTools: ShapelessRecipes iron ingot + flint -> flint and steel.
shapeless(126, 1, 0, 302, 313);
// CraftingManager: sugar from one sugar cane; a book from three paper and leather (shapeless).
shapeless(SUGAR, 1, 0, REEDS_ITEM);
shapeless(314, 1, 0, PAPER, PAPER, PAPER, 315);
// ShapelessRecipes: a book, an ink sac (dye damage 0) and a feather make a Book and Quill.
shapeless(ITEM_WRITABLE_BOOK, 1, 0, 314, [DYE, 0], 317);
installPopulationRecipes({recipe,shapeless});
installFoodRecipes({shapeless});
installFishingRecipes({recipe});
// RecipesTools: fishing rod over a carrot -> carrot on a stick.
recipe('carrot-on-a-stick', 'Carrot on a Stick', ['# ', ' X'], { '#': 700, X: 322 }, 2100);
installNetherRecipes({recipe});
installNoteJukeboxRecipes({recipe});
installSignRecipes({recipe});
installStemCakeRecipes({recipe});
installSpawnEggRecipes({shapeless}); // fire charge (spawn-eggs.js)
export function matchShapeless(stacks) {
  const filled = stacks.filter(Boolean);
  for (const r of SHAPELESS) {
    if (r.ingredients.length !== filled.length) continue;
    const left = [...r.ingredients];
    let ok = true;
    for (const s of filled) {
      const i = left.findIndex((w) => w.id === s.id && (w.damage === null || w.damage === s.damage));
      if (i < 0) { ok = false; break; }
      left.splice(i, 1);
    }
    if (ok) return r;
  }
  return null;
}
export function matchRecipe(grid, size) {
  for (const r of RECIPES) {
    if (r.width > size || r.height > size) continue;
    for (let ox = 0; ox <= size - r.width; ox++)
      for (let oy = 0; oy <= size - r.height; oy++)
        for (const mirror of [false, true]) {
          let matches = true;
          for (let y = 0; y < size; y++)
            for (let x = 0; x < size; x++) {
              const rx = x - ox,
                ry = y - oy;
              const expected =
                rx >= 0 && rx < r.width && ry >= 0 && ry < r.height
                  ? r.pattern[ry * r.width + (mirror ? r.width - 1 - rx : rx)]
                  : 0;
              if ((grid[y * size + x] || 0) !== expected) matches = false;
            }
          if (matches) return r;
        }
  }
  return null;
}
export function ingredients(recipe) {
  const counts = {};
  for (const id of recipe.pattern) if (id) counts[id] = (counts[id] || 0) + 1;
  return counts;
}
// CraftingManager.findMatchingRecipe: two single damageable items of one kind
// repair with a 5% bonus before any recipe is consulted.
export function craftingResult(cells, size) {
  const filled = cells.filter(Boolean), [a, b] = filled, max = a && ITEMS[a.id]?.durability;
  if (filled.length === 2 && a.id === b.id && a.count === 1 && b.count === 1 && max) {
    // b108 entnbt108: the repair sums the native Damage (a stack past its maximum keeps it as rawDamage); the result is not clamped to the maximum (executed: two swords at 5000 make 8361).
    const left = Number.isInteger(a.rawDamage) && a.rawDamage > 0 ? a.rawDamage : a.damage, right = Number.isInteger(b.rawDamage) && b.rawDamage > 0 ? b.rawDamage : b.damage;
    const k = Math.max(0, max - (max - left + max - right + Math.floor((max * 5) / 100)));
    return k > max ? makeStack(a.id, 1, max, undefined, { rawDamage: k }) : makeStack(a.id, 1, k);
  }
  const dyedArmor = leatherDyeResult(cells);
  if (dyedArmor) return dyedArmor;
  const maps=mapsCraftingResult(cells,size);if(maps)return maps; // RecipesMapCloning / RecipesMapExtending
  const clonedBook = bookCloneResult(cells); // RecipeBookCloning: a written book plus writable books
  if (clonedBook) return makeStack(clonedBook.id, clonedBook.count, 0, undefined, clonedBook);
  const fireworks = fireworksResult(cells);
  if (fireworks) return fireworks;
  if (hasRawStack(cells)) { // b108 entnbt108: the executed CraftingManager table on native ids and Damage (native-recipes.js) instead of the port's id-only matchers
    const n = nativeCraftingResult(cells, size, ITEMS);
    return n ? makeStack(n.id, n.count, n.damage, undefined, n.rawDamage ? { rawDamage: n.rawDamage } : undefined) : null;
  }
  const food=foodCraftingResult(cells,size);if(food)return makeStack(food.id,food.count,food.damage);
  const population=populationCraftingResult(cells,size);
  if(population)return makeStack(population.id,population.count,population.damage);
  const nether=netherCraftingResult(cells,size);
  if(nether)return makeStack(nether.id,nether.count,nether.damage);
  const r = matchRecipe(cells.map((c) => c?.id || 0), size);
  if (r) return makeStack(r.output, r.count);
  const sl = matchShapeless(cells);
  return sl ? makeStack(sl.output, sl.count, sl.damage) : null;
}
// FurnaceRecipes and TileEntityFurnace.getItemBurnTime for this build's items,
// checked against the original classes in public/research/inventory-reference.json.
export const SMELTING = {
  [POTATO]: BAKED_POTATO,
  204: 205,
  12: 3,
  6: 9,
  24: 40,
  15: 301,
  16: 302,
  17: 303,
  18: 304,
  4: 308,
  202: 203,
  318: 319,
  307: 306,
  // FurnaceRecipes: cactus smelts to cactus green, dye damage 2 ([id, damage]).
  [CACTUS]: [DYE, 2],
};
installPopulationSmelting(SMELTING);
installNetherSmelting(SMELTING);
installFishingSmelting(SMELTING);
export const FUELS = {
  70:300,77:300,78:300,
  4: 300,
  7: 300,
  13: 300,
  21: 300,
  41: 300,
  1940: 300, // trapped chest (BlockChest, wood)
  100: 200,
  104: 200,
  108: 200,
  112: 200,
  120: 200,
  300: 100,
  301: 1600,
  308: 1600,
  // TileEntityFurnace.getItemBurnTime: a sapling burns for 100 ticks.
  [SAPLING]: 100,
  // Material.wood blocks burn 300 ticks.
  [FENCE]: 300,
};
// TileEntityFurnace.getItemBurnTime: a lava bucket burns 20000 ticks and, like every
// Item with a container item, leaves the empty bucket behind when it is used up.
FUELS[342] = 20000;
// b108 entnbt108: TileEntityFurnace.getItemBurnTime (apg.a) over every registered item (executed sweep, entnbt108-smelt-reference.jsonl): Material.wood blocks burn 300 (the wooden
// stairs, fence gate, trapdoor, pressure plate, note block, jukebox, daylight sensor), a wooden slab 150, a blaze rod 2400. These were missing from the table.
for (const id of [87, 91, 92, 93, 95, 96, 1167, 1168, 1110, 1177, 1178, 1129]) FUELS[id] = 300;
FUELS[1165] = 150;
FUELS[387] = 2400;
Object.assign(FUELS, COLORED_FUELS); // block of coal: 16000
const CONTAINER_ITEMS = { 342: 340 };
const clamp = (v, min, max, fallback) =>
  Number.isFinite(v) ? Math.max(min, Math.min(max, v)) : fallback;
export const burnTime = (s) => (s ? FUELS[s.id] || 0 : 0);
export const smeltingResult = (s) => {
  const r = s && smeltsNatively(s) && SMELTING[s.id]; // b108 entnbt108: a raw-Damage raw fish does not smelt (FurnaceRecipes compares the Damage)
  return !r ? null : Array.isArray(r) ? makeStack(r[0], 1, r[1]) : makeStack(r);
};
// Saves before 0.7 kept one aggregate count and remaining durability per item.
// Hotbar choices keep their slots; everything else fills the main rows.
function legacySlots({ inventory, durability, hotbar }, creative) {
  const slots = Array(36).fill(null), left = new Map();
  for (const [key, n] of Object.entries(inventory && typeof inventory === "object" ? inventory : {}))
    if (ITEMS[+key] && +key && Number.isInteger(n) && n > 0) left.set(+key, Math.min(ITEMS[+key].stack, n));
  const stack = (id) => {
    const max = ITEMS[id].durability, remaining = durability?.[id];
    return makeStack(id, left.get(id), max && Number.isFinite(remaining) ? Math.max(0, Math.min(max - 1, Math.round(max - remaining))) : 0);
  };
  (Array.isArray(hotbar) ? hotbar : creative ? HOTBAR : []).slice(0, 9).forEach((id, i) => {
    if (left.has(id)) { slots[i] = stack(id); left.delete(id); }
    else if (creative && id && ITEMS[id]) slots[i] = makeStack(id);
  });
  const order = [...Array.from({ length: 27 }, (_, i) => i + 9), ...Array.from({ length: 9 }, (_, i) => i)];
  for (const id of left.keys()) {
    const i = order.find((i) => !slots[i]);
    if (i !== undefined) slots[i] = stack(id);
  }
  return slots;
}
function legacyFurnace(f, read) {
  if (Array.isArray(f.items)) return [0, 1, 2].map((i) => read(f.items[i]));
  return ["input", "fuel", "output"].map((slot) => read({ id: f[slot], count: f[slot + "Count"] }));
}

// WorldSettings.GameType names the port keeps (survival 0, creative 1, adventure 2); anything else reads as creative, the
// default of records saved before game modes were stored.
export const GAME_MODE_IDS = Object.freeze({ survival: 0, creative: 1, adventure: 2 });
export const gameModeOf = (mode) => (Object.hasOwn(GAME_MODE_IDS, mode) ? mode : "creative");
export class Survival {
  constructor(data = {}, mode = "survival") {
    data = data && typeof data === "object" ? data : {};
    this.mode = gameModeOf(mode);
    const loadedHealth = rawFloat(data.health, 20);
    this.health = Number.isNaN(loadedHealth) ? NaN : clamp(Math.max(0, Math.min(100, loadedHealth)), 0, 100, 20); // b98 entnbt98 (executed): a NaN HealF is kept (setHealth's clamp_float passes NaN through)
    // FoodStats.readNBT keeps foodLevel, foodTickTimer, foodSaturationLevel and foodExhaustionLevel as loaded, whatever their range (b97 entnbt97, executed:
    // -5, 500, 99, -3 and 40 all write back unchanged); only the int fields' 32 bits and a non-finite value are bounded here.
    this.food = Math.floor(clamp(data.food, -2147483648, 2147483647, 20));
    this.saturation = Math.fround(rawFloat(data.saturation, 5)); // b98 entnbt98: NaN and infinity are kept as loaded too (executed food-sat-nan)
    this.exhaustion = Math.fround(rawFloat(data.exhaustion, 0));
    this.timer = Math.floor(clamp(data.timer, -2147483648, 2147483647, 0));
    this.air = Math.floor(clamp(data.air, -20, 300, 300));
    this.time = Math.floor(clamp(data.time, 0, Number.MAX_SAFE_INTEGER, 0));
    this.effects = new Effects(data.effects);
    this.health = Math.min(this.health, this.maxHealth); // Health Boost (generic.maxHealth) raises the cap
    this.absorption = this.effects.has(22) ? clamp(data.absorption, 0, 1024, 0) : 0; // EntityLivingBase absorption amount (Absorption potion)
    this.effects.player = this; // Effects.add/remove adjust the Absorption amount (Potion.applyAttributesModifiersToEntity); linked after the saved amount is read
    this.inventory = new PlayerInventory(ITEMS, Array.isArray(data.slots) ? data.slots : legacySlots(data, this.creative), data.armor, data.inventoryRandom);
    this.inventory.creative = this.creative;
    this.inventory.current = Math.floor(clamp(data.current, 0, 8, 0));
    this.furnaces = {};
    for (const [key, f] of Object.entries(data.furnaces || {})) {
      if (!/^-?\d+,\d+,-?\d+$/.test(key) || !f || typeof f !== "object") continue;
      this.furnaces[key] = {
        items: legacyFurnace(f, (s) => this.inventory.read(s, true, true)), // b104 tiles104: container tiles keep Count 0, negative and above-maximum bytes
        burn: Math.floor(clamp(f.burn, -32768, 32767, 0)), // b103 tiles103: furnaceBurnTime / furnaceCookTime are shorts (readShort/setShort): a negative or large saved value is kept, not clamped
        burnTotal: Math.floor(clamp(f.burnTotal, 0, 20000, 0)),
        cook: Math.floor(clamp(f.cook, -32768, 32767, 0)),
        ...(typeof f.lit === "boolean" ? { lit: f.lit } : {}), // an imported furnace keeps its block id (61/62) until the burning flag flips
        ...(hasTileName(f.name) ? { name: f.name } : {}), // TileEntityFurnace CustomName
      };
    }
    // TileEntityChest contents and facing metadata; lid state is not saved.
    this.chests = {};
    for (const [key, c] of Object.entries(data.chests || {})) {
      if (!/^-?\d+,\d+,-?\d+$/.test(key) || !c || typeof c !== "object") continue;
      const chest = newChest(FACING[c.facing] ? c.facing : 3);
      if (Array.isArray(c.items)) c.items.slice(0, CHEST_SLOTS).forEach((s, i) => (chest.items[i] = this.inventory.read(s, true, true)));
      if (hasTileName(c.name)) chest.name = c.name; // TileEntityChest CustomName
      this.chests[key] = chest;
    }
    // InventoryEnderChest (EnderItems of the player record): one 27-slot inventory per player, shared by every ender chest.
    this.enderItems = Array(ENDER_SLOTS).fill(null);
    if (Array.isArray(data.enderItems)) data.enderItems.slice(0, ENDER_SLOTS).forEach((s, i) => { const st = this.inventory.read(s, true, true); if (st && st.count > STACK_LIMIT) st.count = STACK_LIMIT; this.enderItems[i] = st; }); // b105 tiles105: InventoryEnderChest.loadInventoryFromNBT goes through setInventorySlotContents (rh.a(int,add)): a Count above 64 is cut to 64 whatever the item's maximum, 0 and negative bytes stay (executed)
    this.enderTiles = {}; // TileEntityEnderChest lid state (users, lid), runtime only
    // TileEntityDispenser contents (Trap tile entity, nine slots); dispensing itself is inert.
    this.dispensers = {};
    for (const [key, d] of Object.entries(data.dispensers || {})) {
      if (!/^-?\d+,\d+,-?\d+$/.test(key) || !d || typeof d !== "object") continue;
      const dispenser = newDispenser();
      if (Array.isArray(d.items)) d.items.slice(0, DISPENSER_SLOTS).forEach((s, i) => (dispenser.items[i] = this.inventory.read(s, true, true)));
      if (typeof d.name === "string") dispenser.name = d.name; // TileEntityDispenser.hasCustomInventoryName is name != null: "" counts (probed) // TileEntityDispenser/Dropper CustomName
      this.dispensers[key] = dispenser;
    }
    // TileEntityHopper: five slots, TransferCooldown and CustomName.
    this.hoppers = {};
    for (const [key, h] of Object.entries(data.hoppers || {})) {
      if (!/^-?\d+,\d+,-?\d+$/.test(key) || !h || typeof h !== "object") continue;
      const hopper = { items: Array(5).fill(null), cooldown: Number.isInteger(h.cooldown) ? h.cooldown | 0 : 0, /* b103 tiles103: TransferCooldown is any int (readFromNBT getInteger); updateEntity counts a large one down and resets a negative one */ name: typeof h.name === "string" && h.name ? h.name.slice(0, 64) : null };
      if (Array.isArray(h.items)) h.items.slice(0, 5).forEach((s, i) => (hopper.items[i] = this.inventory.read(s, true, true))); // Count 0 kept (TileEntityHopper.readFromNBT, probed)
      this.hoppers[key] = hopper;
    }
    // TileEntityBrewingStand: four slots (bottles 0-2, ingredient 3) and BrewTime.
    this.brewing = {};
    for (const [key, b] of Object.entries(data.brewing || {})) {
      if (!/^-?\d+,\d+,-?\d+$/.test(key) || !b || typeof b !== "object") continue;
      const tile = { items: [null, null, null, null], brewTime: Number.isInteger(b.brewTime) ? (b.brewTime << 16) >> 16 : 0 }; // b103 tiles103: BrewTime is a short, any value (brewing.js counts it down, a negative one restarts at 400 when a brew is possible)
      if (Array.isArray(b.items)) b.items.slice(0, 4).forEach((st, i) => (tile.items[i] = this.inventory.read(st, true, true)));
      if (hasTileName(b.name)) tile.name = b.name; // TileEntityBrewingStand CustomName
      this.brewing[key] = tile;
    }
    // TileEntityEnchantmentTable CustomName (a table has no other saved field).
    this.tableNames = {};
    for (const [key, n] of Object.entries(data.tableNames || {})) if (/^-?\d+,\d+,-?\d+$/.test(key) && hasTileName(n)) this.tableNames[key] = n;
    this.hurtTicks = 0;
    // EntityLivingBase.lastDamage (the amount of the hit that opened the window) and the number of
    // fresh hits; EntityPlayerMP.field_147101_bU, the spawn protection main.js sets to 60 on a join.
    this.hurtAmount = 0;
    // EntityPlayer.isBlocking: a sword in use (EnumAction.block). main.js syncs it from the item-use state every tick.
    this.blocking = false;
    this.hurtCount = 0;
    this.protection = 0;
    // EntityPlayerSP.hurtTime (the hurt camera tilt and model tint). setPlayerSPHealth [blk.n]
    // restarts it at 10 whenever the server's health drops, so a top-up hit, which opens no new
    // window and sends no hurt status, restarts it too.
    this.hurtTime = 0;
    // EntityLivingBase DataWatcher byte 9 (arrows stuck in the player) and arrowHitTimer; not saved (no NBT key).
    this.arrowCount = 0;
    this.arrowHitTimer = 0;
    // The client player's hurtResistantTime (the hearts' blink, GuiIngame): setPlayerSPHealth sets it to 20 when the
    // health the server sends drops and to 10 when it rises; it runs down by 1 a tick. `syncedHealth` is the health
    // the client last saw (damage-hud.js).
    this.clientResist = 0;
    this.syncedHealth = this.health;
    // Client sounds of the hurt statuses (EntityLivingBase.handleHealthUpdate [sv.a(B)]): 2, sent
    // only for a fresh hit, plays game.player.hurt; 3, sent by onDeath, plays game.player.die.
    // main.js plays and clears them. `died` marks a death by a hit since main.js last looked,
    // for the chat message EntityPlayerMP.onDeath broadcasts (death-messages.js).
    this.hurtSounds = [];
    this.died = false;
    // World.difficultySetting (difficulty.js); main.js sets it from the Difficulty option.
    this.difficulty = NORMAL;
    // Entity.ticksExisted, which is not saved.
    this.ticks = 0;
    // Entity's Fire NBT tag is a signed short, including negative ignition delay.
    this.fire = Number.isInteger(data.fire) && data.fire >= -32768 && data.fire <= 32767 ? data.fire : 0;
    this.lastDamage = "";
    this.lastSource = null; this.lastAttacker = null;
    // CombatTracker (combat-tracker.js): the hit entries behind the death message. `combatSite` ("ladder", "vines", "water" or null) and
    // `combatFall` (Entity.fallDistance) are set by player-environment.js before a hit.
    this.combat = new CombatTracker(); this.combatSite = null; this.combatFall = 0;
    this.broken = 0;
  }
  get creative() {
    return this.mode === "creative";
  }
  // GameType.ADVENTURE: survival in every respect but PlayerCapabilities.allowEdit (adventure.js).
  get adventure() {
    return this.mode === "adventure";
  }
  get held() {
    return this.inventory.held;
  }
  count(id) {
    return this.inventory.count(id);
  }
  // Adds through InventoryPlayer.addItemStackToInventory; returns the amount stored.
  add(id, n = 1, damage = 0) {
    if (!ITEMS[id] || id === 0 || n <= 0) return 0;
    const s = makeStack(id, n, damage);
    this.inventory.add(s);
    return n - s.count;
  }
  // Placing, eating and feeding shrink the held stack in 1.7.10.
  // A held stack that is already at size 0 or below still acts and keeps shrinking (`--stackSize` without a check): 0 becomes -1 and stays,
  // only an exact 0 after the decrement clears the slot (neg-stacks-reference.json use / rightClick).
  usable(id) { return this.inventory.held?.id === id || this.count(id) > 0; }
  take(id, n = 1) {
    const held = this.inventory.held;
    if (held?.id === id && held.count <= 0) {
      held.count -= n;
      if (held.count === 0) this.inventory.main[this.inventory.current] = null;
      return true;
    }
    if (this.count(id) < n) return false;
    const inv = this.inventory;
    for (let k = 0; k < n; k++)
      if (inv.held?.id === id) { if (--inv.held.count <= 0) inv.main[inv.current] = null; }
      else inv.consume(id);
    return true;
  }
  exhaust(n) {
    if (!this.creative)
      this.exhaustion = Math.fround(Math.min(40, this.exhaustion + Math.fround(n))); // b89 mobrec89: FoodStats.addExhaustion(float): a 0.3 hit adds 0.3F (executed, b89mr-player-poison2-cave-8923)
  }
  // EntityPlayer.attackEntityFrom with a difficulty-scaled source (mob melee, explosions):
  // the scaled amount, then armour. A scaled 0 (Peaceful) is no hit at all. `options.source` names the
  // DamageSource ("explosion", otherwise a mob's); `options.attacker` ({ hurt(damage), sound() }) is the
  // attacking mob, which a successful hit exposes to the Thorns reaction (EntityMob.attackEntityAsMob).
  scaledDamage(n, reason, options = {}) {
    const amount = scaleDamage(this.difficulty, n);
    const hit = amount > 0 && this.damage(amount, reason, true, options.source, options.from);
    if (hit && options.attacker) this.thorns(options.attacker);
    return hit;
  }
  // Entity.setFire(seconds) (sa.e): seconds * 20 shortened by Fire Protection, and the counter only grows.
  setFire(seconds) {
    this.fire = setFireTicks(this.inventory.armor, this.fire, seconds);
  }
  // EnchantmentHelper.func_151384_a(this, attacker): the Thorns of every armour piece, rolled on the player's
  // Entity.rand (the inventory's saved random, which durability damage also uses). The piece that carries Thorns
  // loses 3 durability on a hit and 1 on a miss; a broken piece sets `broken`. Returns the damage dealt per hit.
  // b95 credit95 (afv.a(sv, sa) bytecode-read): `byPlayer` (the attacker is an EntityPlayer) visits the victim's held item a second time, after the armour (PvP).
  thorns({ hurt, sound, byPlayer = false } = {}) {
    const inv = this.inventory;
    return thornsReaction({
      items: () => inv.armor, random: inv.random, hurt, sound,
      extra: byPlayer ? () => inv.held : null,
      wear: (i, amount) => {
        const s = inv.getStack(36 + i);
        if (s && inv.damage(36 + i, amount, true)) this.broken = s.id; // Thorns calls ItemStack.damageItem: the piece stays at size 0
      },
    });
  }
  // EntityLivingBase.attackEntityFrom for DamageSource.anvil. The helmet receives
  // its special hit before hurt-resistance filtering; wearing one also reduces the
  // incoming amount by 25% before normal armour calculations. EntityPlayerMP
  // spawn protection and Creative immunity reject the whole hit before helmet wear.
  // `kind` is the DamageSource, "anvil" or "fallingBlock": EntityLivingBase.attackEntityFrom gives both the helmet rule (probed).
  anvilDamage(amount, kind = "anvil") {
    if (disablesDamage(this.creative) || this.health <= 0 || this.protection > 0 || !(amount > 0)) return false; // b101 abilities101: capabilities.disableDamage
    amount = Math.fround(amount);
    const helmet = this.inventory.getStack(39);
    if (helmet) {
      // EntityLivingBase: (amount * 4 + rand.nextFloat() * amount * 2) cast to int.
      const randomPart = Math.fround(Math.fround(this.inventory.random.nextFloat() * amount) * 2),
        helmetWear = Math.trunc(Math.fround(Math.fround(amount * 4) + randomPart));
      if (helmetWear > 0 && this.inventory.damage(39, helmetWear, true)) this.broken = helmet.id; // ItemStack.damageItem (bytecode-read): leaves size 0
      amount = Math.fround(amount * Math.fround(0.75));
    }
    return this.damage(amount, kind, true);
  }
  // EntityPlayerMP.attackEntityFrom and EntityLivingBase.attackEntityFrom. Spawn protection
  // (60 ticks after joining or respawning, `protection`) refuses everything but the void
  // (DamageSource.outOfWorld); Creative refuses everything but the void too
  // (setDamageAllowedInCreativeMode), and a dead player refuses all. While hurtResistantTime is
  // above 10 (`hurtTicks` > 0) a hit no larger than the last one is refused and a larger one deals
  // only the difference, with no new window and no hurt status, so no hurt sound; otherwise it
  // starts the window (`hurtCount` counts those fresh hits). Mob attacks are blockable; falls,
  // drowning, starvation, suffocation and the void bypass armor. player-damage-reference.json.
  // `source` is an optional DamageSource key (armor-enchantments.js damageSourceKey), else the reason names it.
  // generic.maxHealth: 20 plus Health Boost's 4 per level (the attribute modifier of potions.js).
  get maxHealth() { const boost = this.effects?.get(21); return 20 + (boost && !boost.bare ? 4 * (boost.amplifier + 1) : 0); } // b96: a bare (loaded) Health Boost has no modifier
  // EntityLivingBase.heal: the amount capped at the maximum health.
  heal(n) { if (this.health > 0 && n > 0) this.health = Math.min(this.maxHealth, Math.fround(this.health + n)); }
  // `from` ({ x, z }) is the DamageSource entity (getEntity: a mob, the shooter of an arrow or fireball, the thrower of a potion). A fresh
  // hit with one runs EntityLivingBase.knockBack, queued for the movement tick (player-knockback.js drainKnockback).
  damage(n, reason = "an accident", blockable = false, source = undefined, from = undefined, via = undefined) {
    const outOfWorld = reason === VOID;
    if ((disablesDamage(this.creative) && !outOfWorld) || this.health <= 0 || n <= 0 || (this.protection > 0 && !outOfWorld))
      return false;
    this.onDamageTaken?.(Math.fround(n)); // EntityPlayer.attackEntityFrom: the damageTaken stat runs before the invulnerability frames
    // EntityLivingBase.attackEntityFrom: Fire Resistance refuses fire damage (the burning counter still runs).
    if (FIRE_REASONS.has(reason) && this.effects.has(12)) return false;
    n = Math.fround(n);
    let fresh = true;
    if (this.hurtTicks > 0) {
      if (n <= this.hurtAmount) return false;
      fresh = false;
    }
    let dealt = fresh ? n : Math.fround(n - this.hurtAmount);
    // EntityPlayer.damageEntity: the halving of a blocking sword comes before applyArmorCalculations and applies to the amount that gets through
    // the hurt-resistance window (amount - lastDamage), not to the stored lastDamage (`hurtAmount` stays the raw hit).
    const key = damageSourceKey(source ?? (reason === "an accident" ? "generic" : reason)); // the default reason is DamageSource.generic, not a mob
    dealt = blockedDamage(dealt, key, this.blocking);
    // EntityLivingBase.applyArmorCalculations: `if (!source.isUnblockable())` armour reduces the amount and loses durability. Native decides by the DamageSource
    // alone (setDamageBypassesArmor: onFire, inWall, drown, starve, fall, outOfWorld, generic, magic, wither, indirectMagic), so the caller's `blockable` is not read
    // (batch 49, executed: armor-source-reference.json).
    if (!isUnblockable(key)) dealt = this.applyArmor(dealt);
    // EntityLivingBase.applyPotionDamageCalculations: the enchantment step comes after armour, also for the
    // sources that bypass armour (fall, drowning, magic ...), and is skipped only for starvation.
    // EntityLivingBase.applyPotionDamageCalculations: Resistance takes 20% per level (all but the void), then enchantments, then Absorption.
    const resistance = this.effects.get(11);
    // applyPotionDamageCalculations returns first for an absolute source (starvation): neither Resistance nor the enchantments touch it.
    if (resistance && reason !== VOID && !isAbsolute(key)) dealt = Math.fround(Math.fround(dealt * (25 - (resistance.amplifier + 1) * 5)) / 25);
    dealt = enchantedDamage(this.inventory.armor, damageSourceKey(source ?? reason), dealt);
    if (this.absorption > 0 && dealt > 0) { const taken = Math.min(this.absorption, dealt); this.absorption = Math.fround(this.absorption - taken); dealt = Math.fround(dealt - taken); }
    // EntityPlayer.damageEntity: nothing left after absorption returns before addExhaustion(source.hungerDamage); 0.3 by default, 0 for the sources
    // that bypass armour (setDamageBypassesArmor) and for starvation (setDamageIsAbsolute).
    if (dealt !== 0 && !isUnblockable(key)) this.exhaust(0.3);
    const before = this.health;
    this.health = Math.max(0, Math.fround(this.health - dealt));
    this.hurtAmount = n;
    this.lastDamage = reason;
    this.lastSource = source ?? null; this.lastAttacker = from ?? null; // DamageSource.getEntity for the death message (death-messages.js)
    // EntityLivingBase.damageEntity: CombatTracker.func_94547_a after the health is set; attackEntityFrom sets the revenge target.
    const hit = damageSource(reason, source, from, via);
    if (dealt !== 0) this.combat.record(hit, before, dealt, this.ticks, { alive: this.health > 0, site: this.combatSite, fall: this.combatFall });
    this.combat.noteAttacker(hit, this.ticks);
    if (this.health <= 0 && before > 0) this.combat.freeze(); // b107 credit107: onDeath's aX() and message come before the end of sv.C clears the revenge target
    if (hit.entity?.living && hit.entity.raw) this.onRevenge?.(hit.entity.raw); // the owner's wolves (ai.js beginTick)
    this.combatSite = null; this.combatFall = 0; // sampled per fall, not carried to the next hit
    this.attackedAt = attackedAtOf(fresh, from, Math.random, hitPoseSource.get?.() ?? null); // b75: hitPose = the player's x, z and yaw at this hit; attackedAtYaw for EntityPlayer.onDeath's throw (death-throw.js)
    if (fresh) {
      this.hurtTicks = 10;
      this.hurtCount++;
      this.hurtSounds.push("game.player.hurt");
      if (from && Number.isFinite(from.x) && Number.isFinite(from.z)) queueKnockBack(this, from);
    }
    if (fresh || this.health < before) this.hurtTime = 10;
    if (this.health < before) { this.clientResist = 20; this.syncedHealth = this.health; }
    if (this.health <= 0) {
      this.hurtSounds.push("game.player.die");
      this.died = true;
      this.arrowCount = 0; this.arrowHitTimer = 0;
    }
    return true;
  }
  get armorValue() {
    return this.inventory.armor.reduce((total, s) => total + (ITEMS[s?.id]?.defense || 0), 0);
  }
  // EntityLivingBase.applyArmorCalculations and InventoryPlayer.damageArmor:
  // damage x (25 - armor) / 25; each piece loses max(1, damage / 4) durability.
  applyArmor(n) {
    const reduced = Math.fround(Math.fround(n * (25 - this.armorValue)) / 25),
      wear = Math.floor(Math.max(1, Math.fround(n / 4)));
    for (let i = 36; i < 40; i++) {
      const s = this.inventory.getStack(i);
      // InventoryPlayer.damageArmor clears a size-0 piece after damageItem (probed), including one Thorns already emptied.
      if (s && s.count === 0) { this.inventory.setStack(i, null); continue; }
      if (s && ITEMS[s.id]?.armor !== undefined && this.inventory.damage(i, wear)) this.broken = s.id;
    }
    return reduced;
  }
  eat(id, random = Math.random) {
    const item = ITEMS[id];
    if (!item?.food || (this.food >= 20 && !item.alwaysEdible) || !this.usable(id)) return false;
    const inv = this.inventory, eaten = inv.held?.id === id ? inv.held : inv.main[inv.find(id)], damage = eaten?.damage | 0; // ItemAppleGold.onFoodEaten reads the stack's damage
    if (!this.take(id)) return false;
    // FoodStats.addStats (zr.a): Java int addition and float arithmetic.
    // A positive rounding residue can delay hunger loss by an entire drain.
    this.food = Math.min(20, (this.food + item.food) | 0);
    const gain = Math.fround(item.food * Math.fround(item.saturation)) * 2;
    this.saturation = Math.min(Math.fround(this.food), Math.fround(this.saturation + gain));
    this.effects.food(id, random, damage);
    if(item.container)this.inventory.add(makeStack(item.container));
    return true;
  }
  // Damages the held stack (or the first of that item); `broken` names a break.
  wear(id, amount = 1, keepEmpty = false) {
    const inv = this.inventory, i = inv.held?.id === id ? inv.current : inv.find(id);
    if (i < 0 || !inv.damage(i, amount, keepEmpty)) return false;
    this.broken = id;
    return true;
  }
  openInventory() {
    return new PlayerContainer(this.inventory, { craft: craftingResult });
  }
  openWorkbench() {
    return new WorkbenchContainer(this.inventory, { craft: craftingResult });
  }
  openFurnace(key, onSmelt) {
    const f = this.furnace(key);
    return Object.assign(new FurnaceContainer(this.inventory, f.items, { smelts: (s) => !!smeltingResult(s), burnTime, onSmelt }), namedTitle(f.name)); // b74: CustomName
  }
  // BlockChest.onBlockActivated: null when the lid is blocked.
  openChest(world, x, y, z) {
    const found = openChest(world, this.chests, x, y, z);
    return found && Object.assign(new ChestContainer(this.inventory, found.inventory), { title: found.title, keys: found.keys }, found.localized ? { titleLocalized: true } : {});
  }
  // BlockEnderChest.onBlockActivated: nothing opens while a normal cube sits above it; otherwise the player's own
  // InventoryEnderChest, with this tile counted as a user (the lid) until the screen closes.
  openEnderChest(world, x, y, z) {
    if (world.get(x, y, z) !== ENDER_CHEST || !enderOpenable(normalCube(world.get(x, y + 1, z)))) return null;
    const key = `${x},${y},${z}`, tile = (this.enderTiles[key] ??= newEnderTile()), inv = new StackArray(this.enderItems);
    inv.open = () => { tile.users = Math.max(0, tile.users) + 1; };
    inv.closed = () => { tile.users--; };
    return Object.assign(new ChestContainer(this.inventory, inv), { title: "Ender Chest", keys: [key] });
  }
  mining(block, toolId, underwater = false, onGround = true) {
    return miningState(block,MATERIALS[block],this.count(toolId)?ITEMS[toolId]:null,{underwater,onGround});
  }
  wearBlock(block,toolId){return this.wear(toolId,blockWear(block,MATERIALS[block]||{},ITEMS[toolId]));}

  countDown() {
    this.countersOwed = false;
    this.protection = Math.max(0, this.protection - 1);
    this.hurtTicks = Math.max(0, this.hurtTicks - 1);
    this.hurtTime = Math.max(0, this.hurtTime - 1);
  }
  tick(environment = {}) {
    this.tickEnvironment(environment);
    // b107 credit107 (executed, tools/probes/Credit107Probe.java, public/research/credit-timing-reference.json): the attackingPlayer countdown and the revenge-target clearing are the END of sv.C (417-439), after the
    // fire, lava, void, suffocation and drowning damage of the same update, so a hazard death at ticksExisted hit + 101 still names the revenge target ("whilst fighting"); the port ran them first.
    if (this.health > 0) this.combat.thaw();
    this.combat.tick(this.ticks, (who) => !(who.raw?.health <= 0 || who.raw?.dead));
  }
  tickEnvironment({ underwater = false, inWater = false, inLava = false, inWall = false, outOfWorld = false } = {}) {
    if (!this.timeFrozen) this.time++; // gamerule doDaylightCycle false stops the world clock
    this.ticks++;
    // EntityPlayerMP.onUpdateEntity: --field_147101_bU and --hurtResistantTime (the latter is
    // skipped for the player in onEntityUpdate), before the update.
    // b102 mobrec102 (bytecode-read): natively the decrement is EntityPlayerMP.onUpdate (mw.h) at the player's place in the entity walk, and the effects/food/fall part is onUpdateEntity (mw.i), run by the
    // movement packet in the network phase after the world tick. With `deferCounters` (main.js) the countdown runs at the player's turn in EntityWorld.tickMobs (countDown), after this tick's
    // effects; a tick whose walk did not run settles the owed countdown here.
    if (this.deferCounters) { if (this.countersOwed) this.countDown(); this.countersOwed = true; } else this.countDown();
    ({ count: this.arrowCount, timer: this.arrowHitTimer } = stepStuckArrows(this.arrowCount, this.arrowHitTimer));
    // EntityPlayerSP.setPlayerSPHealth for a change of health damage() did not report (regeneration, healing, commands).
    if (this.health !== this.syncedHealth) { this.clientResist = this.health < this.syncedHealth ? 20 : 10; this.syncedHealth = this.health; }
    else this.clientResist = Math.max(0, this.clientResist - 1);
    this.tickFurnaces();
    // Entity.onEntityUpdate (sa.C): water puts the fire out; a burning entity takes
    // 1 (onFire, ignores armor) whenever the counter is a multiple of 20; lava
    // deals 4 (lava, armor applies) and sets fire for 15 s. The hurt-resistance
    // window (hurtTicks) still gates every hit.
    if (inWater) this.fire = 0;
    if (this.fire > 0) {
      if (this.fire % 20 === 0) this.damage(1, "burning");
      this.fire--;
    }
    if (inLava) {
      this.damage(4, "lava", true);
      this.setFire(15);
    }
    // Entity.onEntityUpdate [sa.C]: below posY -64 (the caller's `outOfWorld`), kill(), which
    // EntityLivingBase makes attackEntityFrom(outOfWorld, 4) [sv.G]. It passes spawn protection,
    // Creative and armour, and the hurt window gates it, so 4 every 10 ticks.
    if (outOfWorld) this.damage(4, VOID);
    // EntityLivingBase.onEntityUpdate: alive and inside an opaque block (suffocation.js, computed
    // by the caller), attackEntityFrom(inWall, 1), which bypasses armor; Creative refuses it.
    if (inWall && this.health > 0) this.damage(1, "suffocation");
    this.effects.tick(this);
    if (this.creative) return;
    if (underwater && this.health > 0 && !this.effects.has(13)) { // b102 spcopy102: EntityLivingBase.onEntityUpdate drowns only while isEntityAlive (a corpse refills to 300, no bubbles); Water Breathing: EntityLivingBase.onEntityUpdate refills the air
      // EntityLivingBase.decreaseAirSupply: Respiration (best armour piece) may keep the air for a tick.
      this.air = decreaseAir(this.inventory.armor, this.air, this.inventory.random);
      if (this.air === -20) {
        this.air = 0;
        // EntityLivingBase.onEntityUpdate's 8 bubbles (main.js spawns them); not saved.
        this.drowned = true;
        this.damage(2, "drowning");
      }
    } else this.air = 300;
    // EntityPlayer.onLivingUpdate: Peaceful heals 1 every 20 ticks (naturalRegeneration on).
    if (this.naturalRegeneration !== false && peacefulRegen(this.difficulty, this.ticks) && this.health > 0 && this.health < this.maxHealth) this.health = Math.min(this.maxHealth, this.health + 1);
    this.foodTick();
  }
  // FoodStats.onUpdate (zr.a(yz)): exhaustion over 4 takes saturation, or food except on
  // Peaceful; food 18+ heals every 80 ticks; at food 0 starvation hurts per difficulty.
  foodTick() {
    if (this.exhaustion > 4) {
      this.exhaustion = Math.fround(this.exhaustion - 4);
      if (this.saturation > 0)
        this.saturation = Math.max(0, Math.fround(this.saturation - 1));
      else if (hungerDrops(this.difficulty)) this.food = Math.max(0, (this.food - 1) | 0);
    }
    if (this.naturalRegeneration !== false && this.food >= 18 && this.health < this.maxHealth && this.health > 0) { // gamerule naturalRegeneration
      if ((this.timer = (this.timer + 1) | 0) >= 80) { // b100 entnbt100: FoodStats.foodTimer is an int (zr.d + 1 wraps)
        this.health = Math.min(this.maxHealth, this.health + 1);
        this.exhaust(3);
        this.timer = 0;
      }
    } else if (this.food <= 0) {
      if ((this.timer = (this.timer + 1) | 0) >= 80) { // b100 entnbt100: FoodStats.foodTimer is an int (zr.d + 1 wraps)
        if (starvationHurts(this.difficulty, this.health)) this.damage(1, "starvation");
        this.timer = 0;
      }
    } else this.timer = 0;
  }
  furnace(key) {
    return (this.furnaces[key] ??= { items: [null, null, null], burn: 0, burnTotal: 0, cook: 0 });
  }
  // TileEntityFurnace.canSmelt, updateEntity and smeltItem.
  canSmelt(f) {
    const [input, , output] = f.items, result = smeltingResult(input);
    if (!result) return false;
    if (!output) return true;
    if (output.id !== result.id || output.damage !== result.damage) return false;
    const total = output.count + result.count;
    return total <= 64 && total <= (ITEMS[output.id]?.stack ?? 64);
  }
  tickFurnaces() {
    for (const [key, f] of Object.entries(this.furnaces)) {
      if (this.furnaceActive && !this.furnaceActive(key)) continue;
      const burning = f.burn > 0; // TileEntityFurnace.updateEntity: the block flips only when this flag changes
      if (f.burn > 0) f.burn--;
      // b103 tiles103 (bytecode-read apg.h): everything below runs only while burnTime != 0 (any sign) or fuel and input are both present; otherwise cookTime keeps its value
      // (an empty fuel slot that burns out mid-smelt keeps the progress) and a negative burnTime never refuels.
      if (f.burn !== 0 || (f.items[1] && f.items[0])) {
        if (f.burn === 0 && this.canSmelt(f)) {
          f.burn = f.burnTotal = burnTime(f.items[1]);
          // TileEntityFurnace.updateEntity: a used-up fuel stack becomes its container item.
          if (f.burn > 0 && f.items[1] && --f.items[1].count === 0) f.items[1] = CONTAINER_ITEMS[f.items[1].id] ? makeStack(CONTAINER_ITEMS[f.items[1].id]) : null;
          // World.func_147453_f: the fuel slot changed (comparators beside the furnace re-read it).
          if (f.burn > 0) this.furnaceChanged?.(key);
        }
        if (f.burn > 0 && this.canSmelt(f)) {
          if (++f.cook === 200) {
            f.cook = 0;
            const result = smeltingResult(f.items[0]);
            if (!f.items[2]) f.items[2] = result;
            else f.items[2].count += result.count;
            if (--f.items[0].count <= 0) f.items[0] = null;
            this.furnaceChanged?.(key);
          }
        } else f.cook = 0;
      }
      if (f.lit !== undefined && burning !== f.burn > 0) delete f.lit;
    }
  }
  serialize() {
    const { health, food, saturation, exhaustion, timer, air, time, fire, furnaces, chests, dispensers } = this;
    return {
      health: jsonFloat(health),
      food,
      saturation: jsonFloat(saturation),
      exhaustion: jsonFloat(exhaustion),
      timer,
      air,
      time,
      fire,
      effects: this.effects.serialize(),
      absorption: this.absorption,
      slots: this.inventory.serialize(),
      armor: this.inventory.serializeArmor(),
      inventoryRandom: this.inventory.serializeRandom(),
      current: this.inventory.current,
      furnaces: structuredClone(furnaces),
      chests: Object.fromEntries(Object.entries(chests).map(([key, c]) => [key, { facing: c.facing, items: c.items.map(copyStack), ...(hasTileName(c.name) ? { name: c.name } : {}) }])),
      enderItems: this.enderItems.map(copyStack),
      dispensers: Object.fromEntries(Object.entries(dispensers).map(([key, d]) => [key, { items: d.items.map(copyStack), ...(typeof d.name === "string" ? { name: d.name } : {}) }])),
      brewing: Object.fromEntries(Object.entries(this.brewing).map(([key, b]) => [key, { items: b.items.map(copyStack), brewTime: b.brewTime | 0, ...(hasTileName(b.name) ? { name: b.name } : {}) }])),
      ...(Object.keys(this.tableNames ?? {}).length ? { tableNames: { ...this.tableNames } } : {}),
      hoppers: Object.fromEntries(Object.entries(this.hoppers).map(([key, h]) => [key, { items: h.items.map(copyStack), cooldown: h.cooldown, name: h.name }])),
    };
  }
}
