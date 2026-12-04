import { readCommandBlock } from "./command-block.js";
import { LastOutputError, normalizeLastOutput } from "./chat-component.js";
import { makeSpawner, readNBT as readSpawnerNBT, spawnerJSON } from './mob-spawner.js';
import { readNoteTile } from "./note-blocks.js";
import { readJukeboxStack } from "./jukebox.js";
// WORLD-03g: convert an area of Java 1.7.10 region files into a new Blockworld export for the existing
// Import screen. The export is a version-9 Java world record whose `edits` rebuild the area over the
// generated terrain of `seed`; supported chest/furnace contents and dropped items travel in the player
// and runtime fields the importer already reads. Everything else is counted in the loss report.
import { parseStructureDataFiles } from './structure-data.js';
import { World, SIZE, MOB_SPAWNER, SAPLING, WEB, LADDER, YELLOW_FLOWER, RED_FLOWER, DYE, SNOW_LAYER, ICE, CACTUS, TNT, FENCE, RAIL } from './world.js';
import { DimensionWorld } from './dimension-world.js';
import { DIM_KEYS, TILE_KEYS } from './dimension-live.js';
import { importTileTicks, tickRecordFields, intOf } from './tile-ticks.js';
import { isJavaLandscape } from './java-world.js';
import { fromOriginal, isRegistered } from './block-registry.js';
import { readRegion, decodeRegionChunk, regionAddress, regionSlot } from './region-file.js';
import { chunkFromNbt } from './chunk-nbt.js';
import { nbtGet, hasNumber } from './nbt-get.js';
import { readFireworkNbt } from './fireworks-nbt.js';
import { readBookNbt } from './books-nbt.js';
import { readItemTagsNbt, readExtraRaw, rawOf, setRawForm, enchantEntryRaw } from './item-tags.js';
import { splitWrongTyped } from './tag-types.js';
import { profileOfSkullTile, skullBytes } from './skull-profile.js';
import { NBT } from './nbt.js';
import { potFromNbt, emptyPot, potContentsOfMeta } from './stone-utility.js';
import { ITEMS, burnTime } from './survival.js';
import { CHEST, CHEST_SLOTS } from './chest.js';
import { TRAPPED_CHEST, ENDER_CHEST, isChestBlock } from './chest-blocks.js';
import { DISPENSER } from './dispenser-piston.js';
import { PISTON_MOVING } from './redstone-blocks-2.js';
import { DISPENSER_SLOTS } from './dispenser-container.js';
import { ORIGINAL_ITEMS } from './original-items.js';
import { uuidFields, invulnerableFields } from './entity-uuid.js';
import { keptBaseImport } from './entity-base-nbt.js'; // b88 entnbt88
import { playerMountable } from './entities.js';
import { importedMobType, IMPORT_MOB_LIMIT, javaMobFromNbt } from './java-mobs.js';
import { relinkMobs } from './owner-links.js';
import { JAVA_PROJECTILES, IMPORT_PROJECTILE_LIMIT, javaProjectileFromNbt } from './java-projectiles.js';
import { JAVA_OBJECTS, IMPORT_OBJECT_LIMIT, javaObjectFromNbt, javaCrystalFromNbt } from './java-objects.js';
import { decodeCompressedNbt } from './nbt-compression.js';
import { villagesFromNbt } from './village.js';
import { isMapFile, mapsFromFiles } from './maps-nbt.js';
import { javaPlayerFromNbt, levelGenerator, statsRecordFromJson } from './level-dat.js';
import { populationBlockMapperReady } from './population-world.js';
import { CART_ENTITY_IDS, isContainerType, slotCount } from './cart-variants.js';
import { spawnerRecord } from './cart-summon.js';
import { getStringAny } from './nbt-string.js';
import { ARTS, Hanging } from './hanging.js';
import { scoreboardJSONFromNbt } from './scoreboard.js';

export const LIVE_CHUNKS = SIZE / 16;
// World.restore and the Import screen's file-size check (main.js).
export const IMPORT_EDIT_LIMIT = 100000, IMPORT_BYTE_LIMIT = 8 * 1024 * 1024;
// ItemEntities.load keeps at most this many saved drops.
export const IMPORT_DROP_LIMIT = 512;
const FURNACE = 14, CHUNK_INFLATE_LIMIT = 16 * 1024 * 1024, AREA_INFLATE_LIMIT = 256 * 1024 * 1024;

export { ORIGINAL_ITEMS };
// Subtype families whose stack damage the browser stores as the same variant index.
const COMPARATOR_BLOCKS = new Set([149, 150].map(o => fromOriginal(o, 0)?.id)); // the browser ids of the unpowered and powered comparator
const VARIANT_DAMAGE = new Set([35, 38, 351, 3, 5, 6, 12, 17, 18, 24, 44, 98, 97, 145, 155, 159, 161, 162, 175, 95, 160, 171, 397, 322]); // 397: ItemSkull, damage = SkullType 0-4 (skull.js); 322:1 the enchanted golden apple (food-items.js)

/** Browser stack fields for an original item ID/damage, or null when the build has no such item. */
export function itemFromOriginal(id, damage = 0) {
  if (!Number.isInteger(id) || !Number.isInteger(damage)) return null;
  // ItemStack.readFromNBT: negative damage reads as 0.
  if (damage < 0) damage = 0;
  const subtype = ORIGINAL_ITEMS[`${id}:${damage}`];
  if (subtype !== undefined) return { id: subtype, damage: 0, clamped: false };
  // ItemPotion: the damage value is the whole potion (effects, strength, splash); the browser keeps it unchanged (potions.js).
  if (id === 373) return damage < 65536 ? { id: 385, damage, clamped: false } : null;
  const base = ORIGINAL_ITEMS[id];
  if (base === undefined) return null;
  const item = ITEMS[base];
  if (item.durability) return { id: base, damage: Math.min(damage, item.durability), clamped: damage > item.durability };
  // ItemMonsterPlacer: the damage is the EntityList id (spawn-eggs.js); any value is a valid stack, unknown ones just spawn nothing.
  if (id === 383) return damage < 32768 ? { id: base, damage, clamped: false } : null;
  // ItemMap: the damage is the map_N id (maps.js), so every value names a map.
  if (id === 358) return damage < 32768 ? { id: base, damage, clamped: false } : null;
  if (VARIANT_DAMAGE.has(id)) return damage < (item.variants?.length ?? 1) ? { id: base, damage, clamped: false } : null;
  return damage === 0 ? { id: base, damage: 0, clamped: false } : null;
}

/**
 * itemFromOriginal for a saved stack. ItemStack.loadItemStackFromNBT keeps any Damage on a registered item (b107 entnbt107, executed: wool 20, dye 16, a log 5, stone 5, a
 * sword at 5000 all load and save back as written), so a Damage the browser has no variant for (or a tool past its maximum) loads as the item at its closest browser damage
 * with the saved value as `rawDamage` (the b82 convention, written back by the exporter). Null only for an unknown item id.
 */
export function itemFromOriginalRaw(id, damage = 0) {
  const mapped = itemFromOriginal(id, damage);
  if (!Number.isInteger(id) || !Number.isInteger(damage) || damage <= 0 || damage > 32767) return mapped;
  if (mapped && !mapped.clamped) return mapped;
  const base = mapped ?? itemFromOriginal(id, 0);
  return base ? { ...base, rawDamage: damage } : null;
}

// Cached fromOriginal for every (id << 4 | meta) key; air with metadata 0 is always exact.
const MAPPED = new Map();
// ItemStack.stackTagCompound, as far as the browser stack carries it: ench, StoredEnchantments, RepairCost, display.Name,
// display.color, Unbreakable, display.Lore, SkullOwner, CustomPotionEffects and map_is_scaling. Returns the keys it could not keep (nested display ones). Used by the Java
// import and by /give's data tag.
export function readItemTag(stack, tagNbt) {
  const split = splitWrongTyped(tagNbt), nbt = split.clean; // b99 tiles99: a known key of the wrong type stays raw (tag-types.js)
  const readEnchantments = (key) => {
    const value = get(nbt, key, NBT.LIST);
    // NBTTagCompound.getTagList accepts any element type when the list is empty.
    if (!value || (value.items.length && value.elementType !== NBT.COMPOUND)) return undefined;
    return value.items.slice(0, 64).map((e) => { const raw = enchantEntryRaw(e); return { id: get(e, 'id', NBT.SHORT, 0), lvl: get(e, 'lvl', NBT.SHORT, 0), ...(raw ? { raw } : {}) }; }); // b100 tiles100: raw keeps an int width / extra keys
  };
  const enchantments = readEnchantments('ench'), stored = readEnchantments('StoredEnchantments');
  if (enchantments) stack.enchantments = enchantments;
  if (stored) { stack.stored = stored; stack.storedEnchantments = stored.map((e) => ({ ...e })); }
  const repairCost = get(nbt, 'RepairCost', NBT.INT);
  if (repairCost !== undefined) stack.repairCost = repairCost | 0;
  const display = get(nbt, 'display', NBT.COMPOUND), name = get(display, 'Name', NBT.STRING);
  if (name !== undefined) stack.displayName = name;
  const color = get(display, 'color', NBT.INT);
  if (Number.isInteger(color) && color >= 0 && color <= 0xFFFFFF) stack.color = color;
  const unbreakable = get(nbt, 'Unbreakable', NBT.BYTE);
  if (unbreakable !== undefined) { stack.unbreakable = unbreakable !== 0; setRawForm(stack, 'Unbreakable', nbt.get('Unbreakable'), { type: NBT.BYTE, value: unbreakable !== 0 ? 1 : 0 }); } // b100 tiles100: keeps the width it was read at
  const lost = [], recognized = new Set(['ench', 'StoredEnchantments', 'RepairCost', 'display', 'Unbreakable', ...readFireworkNbt(stack, nbt), ...readBookNbt(stack, nbt), ...readItemTagsNbt(stack, nbt, lost)]);
  readExtraRaw(stack, nbt, recognized); // b97 tiles97: unknown keys of tag and display stay raw (ItemStack keeps the whole tag), so nothing is reported ignored
  for (const [k, t] of Object.entries(split.top)) (stack.extraRaw ??= {})[k] = rawOf(t);
  for (const [k, t] of Object.entries(split.display)) (stack.displayExtraRaw ??= {})[k] = rawOf(t);
  const ignored = [];
  if (display && display.has('Lore') && !(stack.lore || stack.loreRaw)) ignored.push('display.Lore');
  ignored.push(...lost); // SkullOwner.<key> of a profile compound (item-tags.js)
  return ignored;
}

const skullProfileFields = (tile) => { const profile = profileOfSkullTile(tile); return profile ? { owner: profile.name ?? '', profile } : { owner: '' }; };
// b80 fluids80: TileEntitySign.readFromNBT (getString, any tag read as its toString; a missing key is ""), each line cut to 15 characters. The falling-block
// tile path (falling-tiles.js) reads the same way; falling-tiles79-reference.json Sign rows (executed) replay through it (fluids80-b80.test.js).
export const readSignTile = (tile) => [1, 2, 3, 4].map(i => getStringAny(tile, `Text${i}`).slice(0, 15));
// b80 fluids80: TileEntityMobSpawner.readFromNBT -> MobSpawnerBaseLogic.readFromNBT (agq.a(dh)) on a fresh tile: EntityId (getString: "" when missing, any tag's
// toString) and Delay always, the hasKey(k, 99) groups, SpawnPotentials and SpawnData (cart-summon.js spawnerRecord), as the spawner JSON fields.
export function readSpawnerTile(tile) {
  const kept = makeSpawner(0, 0, 0);
  readSpawnerNBT(kept, spawnerRecord(tile));
  return spawnerJSON(kept);
}
// Shared TileEntity container readers for Java import and command data tags.
export function readContainerTile(id, tile, { convertItem = itemStackFromNbt, invalidSlot = () => {} } = {}) {
  const spec = { Chest: ['chests', 27, true], Trap: ['dispensers', 9, true], Dropper: ['dispensers', 9, true], Hopper: ['hoppers', 5, true], Cauldron: ['brewing', 4, true], Furnace: ['furnaces', 3, false] }[id];
  if (!spec) return null;
  const [name, size, unsigned] = spec, items = Array(size).fill(null), ignored = [], kept = new Set(['id', 'x', 'y', 'z', 'Items']);
  for (const entry of compounds(tile, 'Items')) {
    let slot = get(entry, 'Slot', NBT.BYTE, 0);
    if (unsigned) slot &= 255;
    if (slot < 0 || slot >= size) { invalidSlot(slot); continue; }
    const lost = [], stack = convertItem(entry, { ignored: lost, allowEmpty: true, keepCount: true }); // every container tile keeps Count 0 and -1 (neg-stacks-reference.json tileRead)
    ignored.push(...lost.map(k => `Items[${slot}].tag.${k}`));
    if (stack) items[slot] = stack;
  }
  const record = { items };
  // CustomName (every container tile; read when the tag is a string, kept when non-empty): record.name, null for hoppers as before.
  const customName = get(tile, 'CustomName', NBT.STRING, '') || (id === 'Trap' || id === 'Dropper' ? get(tile, 'CustomName', NBT.STRING, null) : null);
  if (id === 'Hopper') record.name = customName; else if (customName !== null) record.name = customName;
  kept.add('CustomName');
  if (id === 'Hopper') { record.cooldown = get(tile, 'TransferCooldown', NBT.INT, 0); kept.add('TransferCooldown'); }
  if (id === 'Cauldron') { record.brewTime = get(tile, 'BrewTime', NBT.SHORT, 0); kept.add('BrewTime'); }
  if (id === 'Furnace') { record.burn = get(tile, 'BurnTime', NBT.SHORT, 0); record.cook = get(tile, 'CookTime', NBT.SHORT, 0); record.burnTotal = burnTime(items[1]); kept.add('BurnTime'); kept.add('CookTime'); }
  return { name, record, ignored: [...tile.keys()].filter(k => !kept.has(k)).concat(ignored) };
}
// `allowEmpty`: an armour-slot stack of Count 0 is kept (InventoryPlayer.readFromNBT keeps it; ItemStack.damageItem leaves a Thorns-broken piece at size 0).
export function itemStackFromNbt(compound, { ignored = [], allowEmpty = false } = {}) {
  // ItemStack.readFromNBT: a negative Damage reads 0.
  const mapped = itemFromOriginalRaw(get(compound, 'id', NBT.SHORT), Math.max(0, get(compound, 'Damage', NBT.SHORT, 0))), count = get(compound, 'Count', NBT.BYTE, 0);
  if (!mapped || (!allowEmpty && count <= 0)) return null; // allowEmpty keeps Count 0 and negative bytes as loadItemStackFromNBT does
  const stack = { id: mapped.id, damage: mapped.damage, count };
  if (mapped.rawDamage) stack.rawDamage = mapped.rawDamage; // b107 entnbt107: a Damage the browser has no variant for stays as saved
  const savedId = get(compound, 'id', NBT.SHORT);
  if (savedId === 8 || savedId === 10) stack.rawId = savedId; // b79 falling79: flowing water/lava items share the still item's port id; export writes 8/10 back
  const nbt = get(compound, 'tag', NBT.COMPOUND);
  if (nbt) ignored.push(...readItemTag(stack, nbt));
  return stack;
}

/**
 * The stack a jukebox holds: any item, with its tag compound (b96 tiles96: ItemStack.readFromNBT keeps `tag` whole; `readItemTag` keeps what the port models).
 * Damage is read as a short, negative as 0. The port's item model has no damage on undamageable items, so a Damage it cannot hold (a disc at Damage 5, stone
 * at 9) keeps the item at damage 0 and the native Damage as `rawDamage` (the b82 convention), which the exporter writes back.
 */
export function jukeboxStackFromNbt(c) {
  const st = itemStackFromNbt(c, { allowEmpty: true });
  if (st) { const { id, count, damage, ...rest } = st; return { id, count, damage, ...rest }; }
  const mapped = itemFromOriginal(get(c, 'id', NBT.SHORT), 0);
  if (!mapped) return null;
  const stack = { id: mapped.id, count: get(c, 'Count', NBT.BYTE, 0), damage: mapped.damage }, raw = get(c, 'Damage', NBT.SHORT, 0);
  if (Number.isInteger(raw) && raw > 0 && raw <= 32767) stack.rawDamage = raw; // inventory.js validRawDamage
  const nbt = get(c, 'tag', NBT.COMPOUND);
  if (nbt) readItemTag(stack, nbt);
  return stack;
}

/** TileEntityPiston.readFromNBT: blockId through Block.getBlockById (an unregistered id is air, executed: 70000 and -3 write back 0), blockData and facing as ints, progress as a float, extending as a boolean (byte != 0). */
export function pistonFromNbt(tile) {
  const block = get(tile, 'blockId', NBT.INT, 0);
  return { block: isRegistered(block) ? block : 0, meta: get(tile, 'blockData', NBT.INT, 0), facing: get(tile, 'facing', NBT.INT, 0), progress: get(tile, 'progress', NBT.FLOAT, 0), extending: !!get(tile, 'extending', NBT.BYTE, 0) };
}

/** fromOriginal for a packed original state, memoized. */
export function mapOriginalState(key) {
  let mapped = MAPPED.get(key);
  if (mapped === undefined) {
    mapped = key === 0 ? { id: 0, meta: 0, exact: true } : fromOriginal(key >> 4, key & 15);
    MAPPED.set(key, mapped);
  }
  return mapped;
}
/** Packed original (id << 4 | meta) of an ExtendedBlockStorage cell; a missing section is air. */
export function originalState(section, dx, y, dz) {
  if (!section) return 0;
  const i = ((y & 15) << 8) | (dz << 4) | dx, shift = (i & 1) * 4;
  const high = section.msb ? (section.msb.data[i >> 1] >> shift) & 15 : 0;
  return (((high << 8) | section.lsb[i]) << 4) | ((section.metadata.data[i >> 1] >> shift) & 15);
}

/** Region coordinates of a canonical r.<x>.<z>.mca filename. */
export function parseRegionFilename(filename) {
  const match = /^r\.(-?\d+)\.(-?\d+)\.mca$/.exec(filename);
  if (!match || match[0] !== filename) throw new Error(`Expected r.<regionX>.<regionZ>.mca, found ${JSON.stringify(filename)}`);
  const [regionX, regionZ] = match.slice(1).map(Number);
  for (const value of [regionX, regionZ])
    if (!Number.isInteger(value) || value < -67108864 || value > 67108863) throw new Error('Region address exceeds signed chunk coordinates');
  return { regionX, regionZ };
}

// NBT accessors that read like NBTTagCompound getters (nbt-get.js): numeric tags convert across types, anything else
// must match; a missing or unreadable tag is the default.
const get = nbtGet;
const compounds = (map, key) => {
  const list = get(map, key, NBT.LIST);
  return list?.elementType === NBT.COMPOUND ? list.items : [];
};
const doubles = (map, key) => {
  const list = get(map, key, NBT.LIST);
  return list?.elementType === NBT.DOUBLE && list.items.length === 3 ? list.items : null;
};
const tally = (map, key, n = 1) => map.set(key, (map.get(key) ?? 0) + n);
const sortedCounts = (map, name = 'id') => [...map].sort(([a], [b]) => String(a).localeCompare(String(b), 'en', { numeric: true })).map(([key, count]) => ({ [name]: key, count }));

// EntityHanging.readEntityFromNBT (1.7.10): Direction (0 south, 1 west, 2 north, 3 east) when present, else Dir mapped 0->2,
// 1->1, 2->0, 3->3; TileX/Y/Z is the wall block. EntityPainting: Motive (an unknown name is Kebab, as hanging.js loads it).
// EntityItemFrame: Item, ItemRotation and ItemDropChance (1 when absent). The record is hanging.js toJSON's shape.
export function hangingFromNbt(tag, id, { shiftX = 0, shiftZ = 0, convertItem = (c, o) => itemStackFromNbt(c, o) } = {}) {
  // b107 entnbt107 (executed, entnbt107-hanging-reference.json): each TileX/Y/Z is read on its own with getInteger, so a missing one or a string is 0 and the entity still loads and saves.
  const tile = ['TileX', 'TileY', 'TileZ'].map((k) => get(tag, k, NBT.INT, 0));
  const dir = hasNumber(tag, 'Direction') ? get(tag, 'Direction', NBT.BYTE, 0) : [2, 1, 0, 3][get(tag, 'Dir', NBT.BYTE, 0)] ?? 0;
  const record = { kind: id === 'Painting' ? 'painting' : 'frame', dir, tx: tile[0] + shiftX, ty: tile[1], tz: tile[2] + shiftZ, ...invulnerableFields(tag), ...keptBaseImport(tag) }; // b88 entnbt88: Air, UUID, PortalCooldown, Dimension
  if (id === 'Painting') {
    const motive = get(tag, 'Motive', NBT.STRING, '');
    record.art = ARTS.some((a) => a[0] === motive) ? motive : ARTS[0][0];
  } else {
    // b107 entnbt107 (executed): setDisplayedItem copies the loaded stack at stackSize 1, so a saved Count of 0, -3, 64 or 127 all read and save as 1.
    const item = get(tag, 'Item', NBT.COMPOUND), loaded = item ? convertItem(item, { allowEmpty: true }) : null, stack = loaded ? { ...loaded, count: 1 } : null;
    if (stack) { record.item = stack; record.rotation = (get(tag, 'ItemRotation', NBT.BYTE, 0) % 4) | 0; } // b94 entnbt94: Java's i % 4 (7 -> 3, -1 -> -1)
    else record.rotation = 0;
    if (hasNumber(tag, 'ItemDropChance')) { const c = get(tag, 'ItemDropChance', NBT.FLOAT, 1); if (c !== 1) record.dropChance = c; }
  }
  return record;
}
// EntityMinecart.readEntityFromNBT and its subclasses (cart-summon.js summonCart reads the same keys) -> a minecarts.js toJSON
// cart: Pos[1] is posY, Rotation stays in native degrees, Items keep their original ids (minecarts.js maps them on load).
export function cartFromNbt(tag, type, { shiftX = 0, shiftZ = 0, lost = () => {} } = {}) {
  const pos = get(tag, 'Pos', NBT.LIST).items, motion = get(tag, 'Motion', NBT.LIST), rotation = get(tag, 'Rotation', NBT.LIST);
  const cart = { type, x: pos[0] + shiftX, y: pos[1], z: pos[2] + shiftZ,
    motion: motion?.elementType === NBT.DOUBLE && motion.items.length === 3 && motion.items.every(Number.isFinite) ? [...motion.items] : [0, 0, 0],
    rotation: rotation?.elementType === NBT.FLOAT && rotation.items.length === 2 && rotation.items.every(Number.isFinite) ? [...rotation.items] : [0, 0],
    fallDistance: get(tag, 'FallDistance', NBT.FLOAT, 0), fire: get(tag, 'Fire', NBT.SHORT, 0), onGround: get(tag, 'OnGround', NBT.BYTE, 0) !== 0, items: [], ...uuidFields(tag), ...invulnerableFields(tag), ...keptBaseImport(tag) }; // b88 entnbt88
  const name = get(tag, 'CustomName', NBT.STRING, '');
  if (name) cart.customName = name;
  // EntityMinecart.readEntityFromNBT (same keys as cart-summon.js): a custom display block, b91 entnbt91 (entnbt91-reference.json MinecartRideable).
  if (get(tag, 'CustomDisplayTile', NBT.BYTE, 0)) Object.assign(cart, { customDisplay: true, displayTile: get(tag, 'DisplayTile', NBT.INT, 0), displayData: get(tag, 'DisplayData', NBT.INT, 0), displayOffset: get(tag, 'DisplayOffset', NBT.INT, 0) });
  if (type === 2) { cart.fuel = get(tag, 'Fuel', NBT.SHORT, 0); cart.pushX = get(tag, 'PushX', NBT.DOUBLE, 0); cart.pushZ = get(tag, 'PushZ', NBT.DOUBLE, 0); }
  if (type === 3) cart.fuse = hasNumber(tag, 'TNTFuse') ? get(tag, 'TNTFuse', NBT.INT, -1) : -1;
  if (type === 5) cart.cooldown = get(tag, 'TransferCooldown', NBT.INT, 0); // b96 portals96: xr.a(dh) reads it unconditionally, absent = 0
  if (type === 4) { const s = makeSpawner(0, 0, 0); readSpawnerNBT(s, spawnerRecord(tag)); cart.spawner = spawnerJSON(s); }
  if (type === 6) {
    // CommandBlockLogic.readDataFromNBT (agp.b), the one reader of tile and cart (b95 tiles95, executed on the tile): Command through getString (any tag), CustomName
    // when a string tag (an empty name kept), TrackOutput only from a byte tag (an int 0 is ignored).
    cart.command = { command: getStringAny(tag, 'Command'), successCount: get(tag, 'SuccessCount', NBT.INT, 0), customName: '@', trackOutput: true }; // b105 entnbt105 (executed): the logic's defaults are "@" and TrackOutput true (the cart saved no name and crashed the export)
    if (tag.get('CustomName')?.type === NBT.STRING) cart.command.customName = tag.get('CustomName').value;
    if (tag.get('TrackOutput')?.type === NBT.BYTE) cart.command.trackOutput = get(tag, 'TrackOutput', NBT.BYTE, 1) !== 0;
    const last = get(tag, 'LastOutput', NBT.STRING);
    if (typeof last === 'string' && last !== '') cart.command.lastOutput = normalizeLastOutput(last); // b105 entnbt105 (executed): fk.a(LastOutput) then fk.a(component) on save, so a bare string saves as its JSON ("out" with quotes)
  }
  if (isContainerType(type)) for (const entry of compounds(tag, 'Items')) {
    const slot = get(entry, 'Slot', NBT.BYTE, 0) & 255, id = get(entry, 'id', NBT.SHORT), count = get(entry, 'Count', NBT.BYTE, 0);
    if (slot >= slotCount(type) || !Number.isInteger(id) || id === 0) { lost(`cart slot ${slot}`); continue; } // b105 tiles105 (bytecode-read): any Count byte is kept; b105 entnbt105 (executed): EntityMinecartContainer keeps Count 0 and negative stacks as read (loadItemStackFromNBT), and an id 0 entry holds nothing
    const item = { slot, id, damage: Math.max(0, get(entry, 'Damage', NBT.SHORT, 0)), count }; // setItemDamage: a negative Damage reads 0 (executed)
    const nbt = get(entry, 'tag', NBT.COMPOUND);
    if (nbt) readItemTag(item, nbt);
    const dup = cart.items.findIndex((x) => x.slot === slot); // a later entry for the same slot replaces the earlier one (setInventorySlotContents)
    if (dup >= 0) cart.items.splice(dup, 1);
    cart.items.push(item);
  }
  return cart;
}

// EntityBoat.readEntityFromNBT is empty: only Entity's fields come across (Pos[1] is posY, Rotation stays in native degrees) -> a boats.js toJSON record.
export function boatFromNbt(tag, { shiftX = 0, shiftZ = 0 } = {}) {
  const pos = get(tag, 'Pos', NBT.LIST).items, motion = get(tag, 'Motion', NBT.LIST), rotation = get(tag, 'Rotation', NBT.LIST);
  return { x: pos[0] + shiftX, y: pos[1], z: pos[2] + shiftZ,
    motion: motion?.elementType === NBT.DOUBLE && motion.items.length === 3 && motion.items.every(Number.isFinite) ? [...motion.items] : [0, 0, 0],
    rotation: rotation?.elementType === NBT.FLOAT && rotation.items.length === 2 && rotation.items.every(Number.isFinite) ? [...rotation.items] : [0, 0],
    fallDistance: get(tag, 'FallDistance', NBT.FLOAT, 0), fire: get(tag, 'Fire', NBT.SHORT, 0), onGround: get(tag, 'OnGround', NBT.BYTE, 0) !== 0, ...uuidFields(tag), ...invulnerableFields(tag), ...keptBaseImport(tag) }; // b88 entnbt88
}

// The level.dat half of a level import: the streamed generator, WorldInfo's flags and the player (level-dat.md).
// TileEntity "Control" and entity "MinecartCommandBlock" (including a Riding chain) read LastOutput through IChatComponent.Serializer on load.
function invalidLastOutput(entities, tileEntities) {
  const bad = (tag) => { const last = get(tag, 'LastOutput', NBT.STRING); if (typeof last !== 'string') return false; try { normalizeLastOutput(last); return false; } catch (e) { if (e instanceof LastOutputError) return true; throw e; } };
  for (const tile of tileEntities) if (get(tile, 'id', NBT.STRING, '') === 'Control' && bad(tile)) return true;
  for (const entity of entities) {
    let n = 0;
    for (let e = entity; e && n++ < 16; e = get(e, 'Riding', NBT.COMPOUND)) if (get(e, 'id', NBT.STRING, '') === 'MinecartCommandBlock' && bad(e)) return true;
  }
  return false;
}

function levelRecord(record, { level, levelGen, javaPlayer: first, world, generationVersion, mode, report, importedColumns, stats, name, convertItem }) {
  const ox = world.originX, oz = world.originZ;
  const worldSpawn = [level.spawn[0] - ox, level.spawn[1], level.spawn[2] - oz];
  const out = {
    ...record, biome: 'javaStreamed', generationVersion, worldType: level.worldType,
    ...(level.worldType === 'flat' ? { generatorOptions: levelGen.generatorOptions } : {}),
    seed: level.seed, mode, allowCommands: level.allowCommands, gameRules: { ...level.gameRules },
    name: String(name ?? (level.levelName || record.name)).slice(0, 40),
    worldSpawn, totalTime: level.time,
    ...(level.mapFeatures ? {} : { mapFeatures: false }), ...(level.hardcore ? { hardcore: true } : {}),
    weather: { rainTime: level.rainTime, thunderTime: level.thunderTime, raining: level.raining, thundering: level.thundering },
    populatedColumns: { version: 1, cells: Object.fromEntries(Object.entries(importedColumns).map(([k, v]) => [k, v.toString(16)])) },
  };
  report.level = { worldType: level.worldType, generatorOptions: levelGen.generatorOptions, mode, allowCommands: level.allowCommands, worldSpawn,
    ignoredKeys: level.ignored, notCarried: [...levelGen.approximate] };
  if (first) {
    const p = report.level.player = { dimension: first.dimension, lost: first.lost };
    out.player = { ...first.player, ...record.player, time: level.dayTime };
    out.experience = first.experience;
    // SpawnForced is a /spawnpoint (record.playerSpawn: no bed needed); otherwise the spawn is a bed that is checked on respawn.
    if (first.bedSpawn) {
      const spawn = [first.bedSpawn[0] - ox, first.bedSpawn[1], first.bedSpawn[2] - oz];
      if (first.spawnForced) out.playerSpawn = spawn; else out.bed = { spawn };
    }
    if (first.sleepTimer !== 0) out.bed = { ...out.bed, timer: first.sleepTimer }; // b96 entnbt96: an awake player's SleepTimer (bed.js restore counts it to 110)
    if (first.motion?.some((v) => v || Number.isNaN(v))) out.playerState = { motion: first.motion }; // Entity.readFromNBT Motion, restored into the server copy (main.js launch)
    // abilities.flying only means something in Creative (a Survival player's capabilities are reset by the game mode).
    if (first.flying && mode === 'creative') out.flying = true;
    // PlayerCapabilities flySpeed/walkSpeed are kept as loaded (b97 entnbt97, executed) and written back; the port's movement still uses 0.05/0.1.
    if (first.abilities && (first.abilities.flySpeed !== Math.fround(0.05) || first.abilities.walkSpeed !== Math.fround(0.1))) out.abilitySpeeds = { fly: first.abilities.flySpeed, walk: first.abilities.walkSpeed };
    if (first.uuid) {
      out.playerUuid = first.uuid;
      // Owners equal to the player need no stored string; a lead held by another UUID drops (native playerWrongUuid): owner-links.js.
      const dropped = relinkMobs(out.entities, first.uuid);
      if (dropped) p.lost.push(`${dropped} lead${dropped === 1 ? '' : 's'} held by another UUID`);
    }
    // Sleeping: the native load wakes the player at once (level-dat.js); the launch frees the bed and stands the player beside it.
    if (first.sleepingAt) out.wakeFromBed = [first.sleepingAt[0] - ox, first.sleepingAt[1], first.sleepingAt[2] - oz];
    if (first.dimension === 0 && first.position) out.position = { ...first.position, x: first.position.x - ox, z: first.position.z - oz };
    else { out.position = { x: worldSpawn[0] + 0.5, y: worldSpawn[1], z: worldSpawn[2] + 0.5, yaw: 0, pitch: 0 }; p.placed = 'world spawn (the player was saved in another dimension)'; }
    // The mount saved as the player's Riding: a boat or rideable minecart becomes a record with `rider: true` (boats.js / minecarts.js
    // restorePlayer seats the player on load). Other carts have no seat in the browser; the player stays at Pos.
    if (first.riding && first.dimension === 0) {
      const mid = get(first.riding, 'id', NBT.STRING, '?'), mpos = doubles(first.riding, 'Pos');
      if (!mpos?.every(Number.isFinite)) p.lost.push(`Riding ${mid} (no position)`);
      else if (mid === 'Boat') out.boats = [...(record.boats ?? []), { ...boatFromNbt(first.riding, { shiftX: -ox, shiftZ: -oz }), rider: true }];
      else if (Object.values(CART_ENTITY_IDS).includes(mid)) {
        // Any cart variant: the saved seat is kept (minecarts.js mount({saved}) seats the player in a chest/furnace/TNT/spawner/hopper/command cart too;
        // every one mounted in interchange-reference.json's playerRiding probe).
        const typeIndex = Object.values(CART_ENTITY_IDS).indexOf(mid);
        out.minecarts = { version: 1, carts: [...(record.minecarts?.carts ?? []), { ...cartFromNbt(first.riding, typeIndex, { shiftX: -ox, shiftZ: -oz }), rider: true }] };
      } else {
        // Any other mount is a live mob record flagged `playerRides`, which restorePlayerVehicle seats the player on (ServerConfigurationManager creates
        // the Riding entity with EntityList.createEntityFromNBT and mounts the player). A mob the port cannot represent is dropped with a note.
        const mob = javaMobFromNbt(first.riding, { shiftX: -ox, shiftZ: -oz, convertItem });
        if (mob && playerMountable(mob)) out.entities = [...(record.entities ?? []), { ...mob, playerRides: true }];
        else p.lost.push(`Riding ${mid} (${mob ? 'a ' + mob.type + ' cannot carry the player here' : 'not an importable entity'}; the player stays at Pos)`);
      }
    }
  } else out.player = { ...record.player, time: level.dayTime };
  if (typeof stats === 'string') {
    const parsed = statsRecordFromJson(stats);
    out.stats = parsed.stats; out.achievements = parsed.achievements;
    report.level.stats = { stats: Object.keys(parsed.stats).length, achievements: parsed.achievements.unlocked.length, biomes: parsed.achievements.biomes.length };
  }
  return out;
}

function validateArea(area) {
  if (!area || typeof area !== 'object') throw new TypeError('Area must be {chunkX, chunkZ, width, depth}');
  const { chunkX, chunkZ, width = LIVE_CHUNKS, depth = LIVE_CHUNKS } = area;
  for (const v of [chunkX, chunkZ]) if (!Number.isSafeInteger(v) || v < -1875000 || v >= 1875000) throw new RangeError('Area chunk coordinates exceed the 1.7.10 world border');
  for (const v of [width, depth]) if (!Number.isInteger(v) || v < 1 || v > LIVE_CHUNKS) throw new RangeError(`Area width and depth must be 1-${LIVE_CHUNKS} chunks (the browser world is ${SIZE}x${SIZE} blocks)`);
  if (chunkX + width > 1875000 || chunkZ + depth > 1875000) throw new RangeError('Area chunk coordinates exceed the 1.7.10 world border');
  return { chunkX, chunkZ, width, depth };
}

/**
 * Convert an area of chunks from one or more region files.
 * regions: iterable of {filename, bytes}. options:
 *   area         {chunkX, chunkZ, width, depth} in source chunk coordinates (width/depth 1-8); defaults to
 *                the 8x8 chunks the browser generates for `seed`
 *   seed         base world seed (the source world's seed makes the surrounding and unedited terrain match)
 *   landscape    java | javaAmplified | javaLargeBiomes
 *   destination  {chunkX, chunkZ} live chunk of the area's north-west corner; defaults to the generator's own
 *                position when the area lies inside the base world's 8x8 chunks, else centred
 *   missing      'generated' keeps base terrain for absent chunks, 'air' clears them to void
 *   mode, name, hasSky, dimension (0, -1 or 1; nonzero regions keep native coordinates)
 *   level        readLevelData(level.dat Data) (level-dat.js): the world continues as a streamed world with the save's seed,
 *                WorldType and generator options, in the generator's native frame (local = native - origin); the
 *                area defaults to the 8x8 chunks around the player; mode, cheats, game rules, spawn, time, weather and
 *                the player (Data.Player, or options.player) come from the save, and options.stats (stats/<uuid>.json
 *                text) fills the statistics and achievements. options.generationVersion (13 or 15) overrides the default.
 */
export async function importJavaRegionArea(regions, options = {}) {
  const level = options.level ?? null, levelGen = level ? levelGenerator(level) : null;
  const playerTag = level ? options.player ?? level.player : null;
  // A first read (native frame, no items) chooses the game mode and the area; the player is converted again below.
  const javaPlayer = playerTag ? javaPlayerFromNbt(playerTag, { convertItem: () => null }) : null;
  // EntityPlayerMP.playerGameType wins over WorldInfo.GameType (-1 is NOT_SET).
  const levelMode = level ? ['survival', 'creative', 'adventure'][javaPlayer?.playerGameType >= 0 ? javaPlayer.playerGameType : level.gameType] ?? 'survival' : null;
  const { seed = level ? level.seed : '1710', landscape = 'java', missing = 'generated', mode = levelMode ?? 'creative', dimension = 0, hasSky = dimension !== -1 } = options;
  if (level && (dimension || options.destination || options.landscape)) throw new Error('A level.dat import keeps the overworld in its native frame');
  if (level && options.generationVersion !== undefined && ![13, 15, 16, 17].includes(options.generationVersion)) throw new Error('generationVersion must be 13, 15, 16 or 17');
  if (![0, -1, 1].includes(dimension)) throw new Error('Unsupported dimension');
  if (dimension && options.destination) throw new Error('Dimension regions keep their native coordinates');
  if (!isJavaLandscape(landscape)) throw new Error(`Unknown Java landscape ${landscape}`);
  if (missing !== 'generated' && missing !== 'air') throw new Error("missing must be 'generated' or 'air'");
  if (mode !== 'creative' && mode !== 'survival' && !(level && mode === 'adventure')) throw new Error("mode must be 'creative' or 'survival'");
  const seedText = String(seed);
  if (!seedText || seedText.length > 80) throw new Error('Seed must be 1-80 characters (the Import screen keeps 80)');

  // Index the supplied files by region coordinate; parse headers only for regions the area needs.
  const files = new Map();
  for (const { filename, bytes } of regions) {
    const { regionX, regionZ } = parseRegionFilename(filename), key = `${regionX},${regionZ}`;
    if (files.has(key)) throw new Error(`Duplicate region ${filename}`);
    files.set(key, { filename, bytes, entries: null, used: false });
  }

  if (options.area) validateArea(options.area);
  const generationVersion = level ? options.generationVersion ?? levelGen.generationVersion : 9;
  if (level && level.worldType === 'flat' && generationVersion < 15) throw new Error('Superflat worlds need streamed generation version 15');
  if (level) await populationBlockMapperReady;
  // options.sink (whole-save-import.js ColumnSink): a stand-in for the generated world that records the converted cells
  // (absolute block | meta << 8 over air) instead of generating terrain, so a whole save can stream chunk by chunk.
  const world = options.sink ? options.sink : dimension ? new DimensionWorld(seedText, dimension)
    : level ? new World(seedText, 'javaStreamed', generationVersion, level.worldType, levelGen.generatorOptions) : new World(seedText, landscape, 9);
  const height = world.height, origin = { chunkX: world.originX >> 4, chunkZ: world.originZ >> 4 };
  // A level import defaults to the 8x8 chunks around the player (Pos), else around the world spawn.
  const centre = javaPlayer?.position && javaPlayer.dimension === 0 ? [javaPlayer.position.x, javaPlayer.position.z] : level ? [level.spawn[0], level.spawn[2]] : null;
  const area = validateArea(options.area ?? (centre ? { chunkX: Math.floor(centre[0] / 16) - 4, chunkZ: Math.floor(centre[1] / 16) - 4, width: LIVE_CHUNKS, depth: LIVE_CHUNKS }
    : { ...origin, width: LIVE_CHUNKS, depth: LIVE_CHUNKS }));
  const offset = { chunkX: area.chunkX - origin.chunkX, chunkZ: area.chunkZ - origin.chunkZ };
  const aligned = !!dimension || !!level || (offset.chunkX >= 0 && offset.chunkZ >= 0 && offset.chunkX + area.width <= LIVE_CHUNKS && offset.chunkZ + area.depth <= LIVE_CHUNKS);
  const destination = dimension ? { chunkX: area.chunkX, chunkZ: area.chunkZ } : level ? offset : options.destination ?? (aligned ? offset
    : { chunkX: (LIVE_CHUNKS - area.width) >> 1, chunkZ: (LIVE_CHUNKS - area.depth) >> 1 });
  // A streamed world's resident window is the 8x8 columns from the area's north-west corner.
  if (level) world.streamAround(destination.chunkX * 16 + 64, destination.chunkZ * 16 + 64);
  else if (!dimension) {
    for (const [v, size] of [[destination.chunkX, area.width], [destination.chunkZ, area.depth]])
      if (!Number.isInteger(v) || v < 0 || v + size > LIVE_CHUNKS) throw new RangeError('Destination must keep the area inside the browser world');
  } else world.streamAround((area.chunkX + 4) * 16, (area.chunkZ + 4) * 16);
  const shiftX = (destination.chunkX - area.chunkX) * 16, shiftZ = (destination.chunkZ - area.chunkZ) * 16;

  const report = {
    source: { area, regions: [], unusedRegions: [] },
    destination: { ...destination, blockX: destination.chunkX * 16, blockZ: destination.chunkZ * 16 },
    base: level ? { seed: seedText, biome: 'javaStreamed', worldType: level.worldType, generationVersion, generatorOrigin: origin, aligned, approximate: levelGen.approximate }
      : { seed: seedText, landscape, generationVersion: 9, generatorOrigin: origin, aligned },
    chunks: { converted: 0, missing: [], fill: missing },
    inflatedBytes: 0,
    edits: 0, editLimit: IMPORT_EDIT_LIMIT, bytes: 0, byteLimit: IMPORT_BYTE_LIMIT,
    blocks: { sourceCells: 0, exact: 0, approximated: 0, omitted: 0, unsupported: [], approximations: [] },
    biomes: { carried: false, compared: 0, matching: 0, differing: 0, unset: 0 },
    lighting: 'recomputed by the browser; source SkyLight and BlockLight are not carried',
    tileEntities: { total: 0, converted: {}, lost: [] },
    items: { converted: 0, lost: [], tagsStripped: 0, clamped: 0 },
    entities: { total: 0, converted: {}, lost: [] },
    scheduledTicks: 0,
  };
  const unsupported = new Map(), approximations = new Map(), tileLost = new Map(), tileConverted = new Map();
  const itemLost = new Map(), entityLost = new Map(), entityConverted = new Map();
  const commandBlocks = [], musicTiles = [];
  const pots = [], signs = [], skulls = [], beacons = [], spawners = [], importedColumns = {};
  const chests = {}, furnaces = {}, dispensers = {}, hoppers = {}, brewing = {}, tableNames = {}, pistons = [], drops = [], mobs = []; let chainCount = 0;
  const projectileLists = { projectiles: [], thrownPotions: [], arrows: [], fireballs: [], eyes: [], rockets: [] }, objectLists = { xpOrbs: [], tnt: [], falling: [] };
  const hanging = [], carts = [], boats = [];
  const tickList = { fluid: [], fire: [], falling: [], redstone: [], foreign: [] }, tickSeen = new Set(), tickDropped = new Map(), litRepeaters = [], comparatorSignals = [];
  let tickDuplicates = 0, tickOutside = 0;
  // A tick outside the area that a native save of an area chunk would still write (the 2 columns or rows below the low edge, WorldServer.getPendingBlockUpdates box
  // [c*16-2, c*16+16)) waits in the foreign list until its due time; a whole-save chunk leaves those to the neighbour that owns them.
  const reachAt3 = (x, y, z) => !options.wholeSave && x >= destination.chunkX * 16 - 2 && x < (destination.chunkX + area.width) * 16 && z >= destination.chunkZ * 16 - 2 && z < (destination.chunkZ + area.depth) * 16;
  const inAreaAt3 = (x, y, z) => x >= destination.chunkX * 16 && x < (destination.chunkX + area.width) * 16 && z >= destination.chunkZ * 16 && z < (destination.chunkZ + area.depth) * 16;
  let edits = 0;
  const write = (x, y, z, block, meta, original) => {
    if (world.get(x, y, z) === block && world.getMeta(x, y, z) === meta) return;
    // Past the limit keep counting, but stop growing the edit map.
    if (++edits <= IMPORT_EDIT_LIMIT) world.set(x, y, z, block, true, meta, original);
  };

  // `allowEmpty` (player inventory and mob Equipment) keeps Count 0 as ItemStack.loadItemStackFromNBT does (zero-stacks-reference.json).
  function convertItem(compound, { allowEmpty = false, keepCount = false } = {}) {
    const id = get(compound, 'id', NBT.SHORT), count = get(compound, 'Count', NBT.BYTE, 0), damage = get(compound, 'Damage', NBT.SHORT, 0);
    const mapped = id === undefined ? null : itemFromOriginalRaw(id, damage); // b107 entnbt107: a Damage with no browser variant keeps rawDamage
    if (!mapped || (!allowEmpty && count <= 0)) {
      tally(itemLost, id === undefined ? `${get(compound, 'id', NBT.STRING) ?? '?'}` : `${id}:${Math.max(0, damage)}`);
      return null;
    }
    const limit = ITEMS[mapped.id].stack ?? 64;
    const stack = { id: mapped.id, count: keepCount ? count : Math.min(count, limit), damage: mapped.damage }; // keepCount (container tiles): the Count byte as read
    if (mapped.rawDamage) stack.rawDamage = mapped.rawDamage;
    const nbt = get(compound, 'tag', NBT.COMPOUND);
    if (nbt && readItemTag(stack, nbt).length) report.items.tagsStripped++;
    if (mapped.clamped || (count > limit && !keepCount)) report.items.clamped++;
    report.items.converted++;
    return stack;
  }


  let inflated = 0, inhabitedSum = 0, inhabitedChunks = 0; // b109 inhabit109: Chunk.InhabitedTime of the converted chunks
  for (let i = 0; i < area.width; i++) for (let j = 0; j < area.depth; j++) {
    const cx = area.chunkX + i, cz = area.chunkZ + j, address = regionAddress(cx, cz);
    const baseX = (destination.chunkX + i) * 16, baseZ = (destination.chunkZ + j) * 16;
    const file = files.get(`${address.regionX},${address.regionZ}`);
    let entry = null;
    if (file) {
      file.used = true;
      file.entries ??= readRegion(file.bytes);
      entry = file.entries.get(regionSlot(address.x, address.z)) ?? null;
    }
    if (!entry) {
      report.chunks.missing.push({ x: cx, z: cz, reason: file ? 'empty region slot' : `r.${address.regionX}.${address.regionZ}.mca not supplied` });
      if (missing === 'air') for (let dx = 0; dx < 16; dx++) for (let dz = 0; dz < 16; dz++) for (let y = 0; y < height; y++) write(baseX + dx, y, baseZ + dz, 0, 0);
      continue;
    }
    let decoded;
    try {
      const remaining = AREA_INFLATE_LIMIT - inflated;
      if (remaining <= 0) throw new Error('Area expansion budget exhausted');
      const doc = await decodeRegionChunk(entry, { maxBytes: Math.min(CHUNK_INFLATE_LIMIT, remaining) });
      inflated += doc.bytesRead;
      decoded = chunkFromNbt(doc, { hasSky });
      options.sink?.chunkDecoded?.(decoded.chunk);
      if (decoded.chunk.x !== cx || decoded.chunk.z !== cz) throw new Error(`expected chunk (${cx}, ${cz}), found (${decoded.chunk.x}, ${decoded.chunk.z})`);
    } catch (cause) {
      throw new Error(`${file.filename} slot ${regionSlot(address.x, address.z)}: ${cause.message}`, { cause });
    }
    const { chunk, entities, tileEntities, tileTicks } = decoded;
    // AnvilChunkLoader.readChunkFromNBT (aqk.a(ahb, dh)) has no handler around TileEntity.c / EntityList.a, so the JsonSyntaxException of an invalid
    // LastOutput (CommandBlockLogic.readFromNBT) ends the chunk read; ChunkProviderServer.safeLoadChunk (ms.f) catches Exception, logs "Couldn't load chunk" and
    // returns null, and provideChunk generates the chunk again (bytecode-read). The whole chunk is therefore not imported, as an absent one.
    if (invalidLastOutput(entities, tileEntities)) {
      report.chunks.missing.push({ x: cx, z: cz, reason: "chunk failed to load: invalid LastOutput of a command block or cart" });
      if (missing === 'air') for (let dx = 0; dx < 16; dx++) for (let dz = 0; dz < 16; dz++) for (let y = 0; y < height; y++) write(baseX + dx, y, baseZ + dz, 0, 0);
      continue;
    }
    report.chunks.converted++;
    inhabitedChunks++; inhabitedSum += Math.max(0, Number(chunk.inhabitedTime)) || 0;
    if (dimension || level) {
      // Streamed population cells (streaming-population.js) are keyed by local chunk: the imported column is never re-populated.
      const lx = destination.chunkX + i, lz = destination.chunkZ + j;
      const k = `${lx >> 3},${lz >> 3}`, bit = 1n << BigInt((lx & 7) * 8 + (lz & 7));
      importedColumns[k] = ((importedColumns[k] ?? 0n) | bit);
    }

    // Blocks: full height, through the block registry. Chest facing is the cell metadata (b91; the chest record keeps a fallback copy).
    const facings = new Map();
    for (let y = 0; y < height; y++) {
      const section = chunk.sections[y >> 4];
      for (let dz = 0; dz < 16; dz++) for (let dx = 0; dx < 16; dx++) {
        const key = originalState(section, dx, y, dz), mapped = mapOriginalState(key);
        if (key) report.blocks.sourceCells++;
        if (!mapped) {
          report.blocks.omitted++;
          tally(unsupported, key);
          write(baseX + dx, y, baseZ + dz, 0, 0);
          continue;
        }
        if (isChestBlock(mapped.id)) facings.set(`${dx},${y},${dz}`, mapped.meta >= 2 && mapped.meta <= 5 ? mapped.meta : mapped.state?.facing >= 2 && mapped.state?.facing <= 5 ? mapped.state.facing : 3); // b91 tiles91: the facing is the cell's metadata (the record keeps a fallback copy)
        if (key && (!mapped.exact || mapped.state)) { report.blocks.approximated++; tally(approximations, key); }
        else if (key) report.blocks.exact++;
        write(baseX + dx, y, baseZ + dz, mapped.id, mapped.meta, key);
        if (mapped.state?.powered === true) litRepeaters.push(`${baseX + dx},${y},${baseZ + dz}`); // powered repeater (94): the live engine keeps it as side state
      }
    }
    for (const [cell, facing] of facings) {
      const [dx, y, dz] = cell.split(',').map(Number);
      chests[`${baseX + dx},${y},${baseZ + dz}`] = { facing, items: Array(CHEST_SLOTS).fill(null) };
    }

    // Biome bytes: the export has no biome field; the base world's generator supplies them. Compare.
    for (let dx = 0; dx < 16; dx++) for (let dz = 0; dz < 16; dz++) {
      const source = chunk.biomes[dx + dz * 16] & 255;
      if (source === 255) { report.biomes.unset++; continue; }
      report.biomes.compared++;
      if ((dimension ? world.biomeAt().id : level ? world.biomeAt(baseX + dx, baseZ + dz).id : world.biomeIds[(baseX + dx) * SIZE + baseZ + dz]) === source) report.biomes.matching++;
      else report.biomes.differing++;
    }

    // Tile entities: chests and furnaces whose cell converted to the matching browser block.
    for (const tile of tileEntities) {
      report.tileEntities.total++;
      const id = get(tile, 'id', NBT.STRING, '?'), x = get(tile, 'x', NBT.INT), y = get(tile, 'y', NBT.INT), z = get(tile, 'z', NBT.INT);
      const inside = [x, y, z].every(Number.isInteger) && x >> 4 === cx && z >> 4 === cz && y >= 0 && y < height;
      const lx = inside ? baseX + (x & 15) : 0, lz = inside ? baseZ + (z & 15) : 0, key = `${lx},${y},${lz}`;
      const block = world.get(lx, y, lz), expected = { Chest: block === TRAPPED_CHEST ? TRAPPED_CHEST : CHEST, Trap: DISPENSER, Dropper: 132, Hopper: 133, Cauldron: 134, Furnace: FURNACE }[id];
      if (inside && block === expected) {
        const loaded = readContainerTile(id, tile, { convertItem, invalidSlot: slot => tally(itemLost, `slot ${slot}`) });
        const stores = { chests, furnaces, dispensers, hoppers, brewing };
        stores[loaded.name][key] = { ...stores[loaded.name][key], ...loaded.record };
        // The furnace block id is the lit state (61 unlit, 62 lit); TileEntityFurnace only flips it when its burning flag changes.
        if (loaded.name === 'furnaces') stores.furnaces[key].lit = originalState(chunk.sections[y >> 4], x & 15, y, z & 15) >> 4 === 62;
        tally(tileConverted, id);
      } else if (inside && id === 'MobSpawner' && block === MOB_SPAWNER) {
        spawners.push({ x: lx, y, z: lz, ...readSpawnerTile(tile) });
        tally(tileConverted, id);
      } else if (inside && id === 'Airportal' && block === 149) {
        tally(tileConverted, id); // TileEntityEndPortal has no saved fields
      } else if (inside && id === 'FlowerPot' && block === fromOriginal(140, 0)?.id) {
        // TileEntityFlowerPot.readFromNBT: Item (int id) and Data (int). b81: a registered item the port does not draw is kept with its Item, Data and drop stack
        // (stone-utility.js potFromNbt); Item 0 or an unregistered id is an empty pot.
        const content = potFromNbt({ Item: get(tile, 'Item', NBT.INT, 0), Data: get(tile, 'Data', NBT.INT, 0) }, itemFromOriginal);
        const emptyData = get(tile, 'Data', NBT.INT, 0), metaPlant = potContentsOfMeta(originalState(chunk.sections[y >> 4], x & 15, y, z & 15) & 15);
        // b102: an empty read is an empty tile (Data kept), not the metadata's plant; a record is needed only where it differs from the implied pot
        if (content) pots.push({ x: lx, y, z: lz, ...content }); else if (metaPlant || emptyData !== 0) pots.push({ x: lx, y, z: lz, ...emptyPot(emptyData) });
        tally(tileConverted, id);
      } else if (inside && ((id === 'DLDetector' && block === fromOriginal(151, 0)?.id) || (id === 'EnchantTable' && block === fromOriginal(116, 0)?.id))) {
        // The sensor power is recomputed; a table's CustomName (read when a string) goes to player.tableNames (b74).
        const tableName = id === 'EnchantTable' ? get(tile, 'CustomName', NBT.STRING, '') : '';
        if (tableName) tableNames[key] = tableName;
        tally(tileConverted, id);
      } else if (inside && id === 'EnderChest' && block === ENDER_CHEST) {
        tally(tileConverted, id); // no saved data: the lid state is runtime, the inventory is the player's EnderItems
      } else if (inside && id === 'Control' && block === 139) {
        try { commandBlocks.push({ x: lx, y, z: lz, ...readCommandBlock(tile) }); tally(tileConverted, id); } catch (e) { if (!(e instanceof LastOutputError)) throw e; /* an invalid LastOutput: the tile does not load */ }
      } else if (inside && id === 'Music' && block === 177) {
        musicTiles.push({ kind: 'note', x: lx, y, z: lz, note: readNoteTile(tile).note }); tally(tileConverted, id);
      } else if (inside && id === 'RecordPlayer' && block === 178) {
        const { record } = readJukeboxStack(tile, jukeboxStackFromNbt); // b95 tiles95: any stack, as the tile keeps
        if (record) musicTiles.push({ kind: 'jukebox', x: lx, y, z: lz, record }); tally(tileConverted, id);
      } else if (inside && id === 'Skull' && block === 172) {
        // TileEntitySkull.readFromNBT: SkullType (byte), Rot (byte), the Owner GameProfile compound or else an ExtraType name (skull-profile.js).
        skulls.push({ x: lx, y, z: lz, ...skullBytes(Number(get(tile, 'SkullType', NBT.BYTE, 0)) | 0, Number(get(tile, 'Rot', NBT.BYTE, 0)) | 0), ...skullProfileFields(tile) }); tally(tileConverted, id);
      } else if (inside && id === 'Sign' && (block === 175 || block === 176)) {
        // TileEntitySign.readFromNBT: Text1-Text4, each cut to 15 characters; the loaded tile is not editable (signs.js).
        signs.push({ x: lx, y, z: lz, text: readSignTile(tile) }); tally(tileConverted, id);
      } else if (inside && id === 'Beacon' && block === 173) {
        beacons.push({ x: lx, y, z: lz, primary: get(tile, 'Primary', NBT.INT, 0), secondary: get(tile, 'Secondary', NBT.INT, 0), levels: get(tile, 'Levels', NBT.INT, 0) }); tally(tileConverted, id); // pyramid.js
      } else if (inside && id === 'Comparator' && COMPARATOR_BLOCKS.has(block)) {
        // TileEntityComparator.readFromNBT: OutputSignal (getInteger, any value kept); the live engine's comparator tile (redstone-live.js `comparators`).
        comparatorSignals.push([key, intOf(tile.get('OutputSignal'))]); tally(tileConverted, id);
      } else if (inside && id === 'Piston' && world.get(lx, y, lz) === PISTON_MOVING) {
        // TileEntityPiston.readFromNBT: blockId, blockData, facing, progress (lastProgress = progress), extending. The
        // restore (piston-live.js) lets the move finish on the first tick, as native does.
        pistons.push({ x: lx, y, z: lz, ...pistonFromNbt(tile) });
        tally(tileConverted, id);
      } else tally(tileLost, inside ? id : `${id} (outside its chunk)`);
    }

    // Entities: dropped items (EntityItem, Pos/Motion/Age/PickupDelay/Item) and the mobs java-mobs.js reads (a rider and its mount become a linked pair).
    for (const entity of entities) {
      report.entities.total++;
      const id = get(entity, 'id', NBT.STRING, '?'), pos = doubles(entity, 'Pos'), motion = doubles(entity, 'Motion');
      // An entity with a "Riding" compound is the rider, and the compound is its mount (Entity.writeToNBT; AnvilChunkLoader.loadEntities creates each
      // mount of the chain, adds it and calls rider.mountEntity(mount)). Mobs of the chain become linked records (`riding` is the mount's id, which
      // linkRiders turns back into the pair); a mount that is not an importable mob is counted as lost and its rider stays unmounted.
      const chain = [entity];
      for (let rider = get(entity, 'Riding', NBT.COMPOUND); rider && chain.length < 16; rider = get(rider, 'Riding', NBT.COMPOUND)) { chain.push(rider); report.entities.total++; }
      const inAreaAt = (p) => { const mx = p[0] + shiftX, mz = p[2] + shiftZ; return mx >= destination.chunkX * 16 && mx < (destination.chunkX + area.width) * 16 && mz >= destination.chunkZ * 16 && mz < (destination.chunkZ + area.depth) * 16; };
      const importMob = (member, mid) => {
        const mpos = doubles(member, 'Pos'), mtype = get(member, 'id', NBT.STRING, '?');
        if (!importedMobType(mtype) || !mpos?.every(Number.isFinite)) { if (mid) tally(entityLost, mtype); return null; }
        const inArea = inAreaAt(mpos), mob = inArea && mobs.length < IMPORT_MOB_LIMIT ? (mtype === 'EnderCrystal' ? javaCrystalFromNbt(member, { shiftX, shiftZ }) : javaMobFromNbt(member, { shiftX, shiftZ, convertItem })) : null; // b76: a crystal is no mob (java-objects.js)
        if (mob) { if (mid) mob.id = mid; mobs.push(mob); tally(entityConverted, mtype); } else tally(entityLost, !inArea ? `${mtype} (outside area)` : `${mtype} (over mob limit)`);
        return mob;
      };
      // A mount can also be an EntityBoat or EntityMinecart (vehicle-riders.js): the vehicle becomes a boats.js / minecarts.js record whose id
      // the rider's `riding` names ("boat-<id>", "cart-<id>"; linkVehicleRiders mounts it on load). Nothing rides beyond a vehicle.
      const vehicleOf = (member) => { const mid = get(member, 'id', NBT.STRING, '?'); return mid === 'Boat' ? { kind: 'boat', id: mid } : Object.values(CART_ENTITY_IDS).includes(mid) ? { kind: 'cart', id: mid, type: Object.values(CART_ENTITY_IDS).indexOf(mid) } : null; };
      const importVehicle = (member, v, vid) => {
        const mpos = doubles(member, 'Pos');
        if (!mpos?.every(Number.isFinite)) { tally(entityLost, v.id); return null; }
        const list = v.kind === 'boat' ? boats : carts;
        if (!inAreaAt(mpos) || list.length >= 1024) { tally(entityLost, !inAreaAt(mpos) ? `${v.id} (outside area)` : `${v.id} (over limit)`); return null; }
        list.push(Object.assign(v.kind === 'boat' ? boatFromNbt(member, { shiftX, shiftZ }) : cartFromNbt(member, v.type, { shiftX, shiftZ, lost: (k) => tally(itemLost, k) }), { id: vid }));
        tally(entityConverted, v.id);
        return { id: `${v.kind}-${vid}` };
      };
      if (chain.length > 1 && importedMobType(id) && pos?.every(Number.isFinite)) {
        const stamp = ++chainCount * 100;
        let ended = false;
        const made = chain.map((member, k) => {
          const v = k > 0 ? vehicleOf(member) : null;
          if (ended) { tally(entityLost, get(member, 'id', NBT.STRING, '?')); return null; }
          if (v) { ended = true; return importVehicle(member, v, 1000000 + stamp + k); }
          return importMob(member, `mob-${1000000 + stamp + k}`);
        });
        made.forEach((mob, k) => { if (mob && made[k + 1]) mob.riding = made[k + 1].id; });
        continue;
      }
      for (const lost of chain.slice(1)) tally(entityLost, get(lost, 'id', NBT.STRING, '?'));
      // JAVA_MOBS and JAVA_SUMMON_MOBS become live mobs (java-mobs.js).
      if (importMob(entity)) continue;
      if (importedMobType(id) && pos?.every(Number.isFinite)) continue;
      // Snowball, ThrownEnderpearl, ThrownPotion, ThrownExpBottle, Arrow, Fireball, SmallFireball, WitherSkull, EyeOfEnderSignal and FireworksRocketEntity
      // become the browser's saved in-flight projectiles (java-projectiles.js).
      if (JAVA_PROJECTILES[id] && pos?.every(Number.isFinite)) {
        const px = pos[0] + shiftX, pz = pos[2] + shiftZ, list = projectileLists[JAVA_PROJECTILES[id]];
        const inArea = px >= destination.chunkX * 16 && px < (destination.chunkX + area.width) * 16 && pz >= destination.chunkZ * 16 && pz < (destination.chunkZ + area.depth) * 16;
        const made = inArea && list.length < IMPORT_PROJECTILE_LIMIT[JAVA_PROJECTILES[id]] ? javaProjectileFromNbt(entity, { shiftX, shiftZ, convertItem, dimension }) : null;
        if (made?.record) { list.push(made.record); tally(entityConverted, id); }
        else tally(entityLost, !inArea ? `${id} (outside area)` : made?.lost ? `${id} (${made.lost})` : `${id} (over projectile limit)`);
        continue;
      }
      // XPOrb, PrimedTnt and FallingSand (java-objects.js) become the browser's saved orbs, primed TNT and falling blocks (b75: they were counted as lost).
      if (JAVA_OBJECTS[id] && pos?.every(Number.isFinite)) {
        const list = objectLists[JAVA_OBJECTS[id]], inArea = inAreaAt(pos);
        const made = inArea && list.length < IMPORT_OBJECT_LIMIT[JAVA_OBJECTS[id]] ? javaObjectFromNbt(entity, { shiftX, shiftZ }) : null;
        if (made?.record) { list.push(made.record); tally(entityConverted, id); }
        else tally(entityLost, !inArea ? `${id} (outside area)` : made?.lost ? `${id} (${made.lost})` : `${id} (over limit)`);
        continue;
      }
      // EntityLeashKnot (id LeashKnot) refuses to save in 1.7.10 (su.d returns false; mob-gear-nbt-reference.json), so a native chunk never holds
      // one: a knot is rebuilt from its mobs' Leash X/Y/Z (leashRestore). A foreign save's knot entity is counted, not lost.
      // EntityPainting / EntityItemFrame (EntityHanging.readEntityFromNBT): Direction, else the legacy Dir byte; the wall block
      // TileX/Y/Z; Motive, or Item, ItemRotation and ItemDropChance. hanging.js rebuilds the box and checks nothing else.
      if (id === 'Painting' || id === 'ItemFrame') {
        const made = hangingFromNbt(entity, id, { shiftX, shiftZ, convertItem });
        const inArea = made && inAreaAt([made.tx - shiftX + 0.5, 0, made.tz - shiftZ + 0.5]);
        if (made && inArea && made.ty >= 0 && made.ty < height && hanging.length < 4096) { hanging.push(made); tally(entityConverted, id); }
        else tally(entityLost, !made ? `${id} (no wall block)` : !inArea ? `${id} (outside area)` : `${id} (over limit)`);
        continue;
      }
      // EntityMinecart subclasses (EntityList ids MinecartRideable ... MinecartCommandBlock) become minecarts.js records.
      const cartType = Object.values(CART_ENTITY_IDS).indexOf(id);
      if (cartType >= 0 && pos?.every(Number.isFinite)) {
        if (!inAreaAt(pos) || carts.length >= 1024) { tally(entityLost, !inAreaAt(pos) ? `${id} (outside area)` : `${id} (over limit)`); continue; }
        carts.push(cartFromNbt(entity, cartType, { shiftX, shiftZ, lost: (k) => tally(itemLost, k) }));
        tally(entityConverted, id);
        continue;
      }
      if (id === 'Boat' && pos?.every(Number.isFinite)) {
        if (!inAreaAt(pos) || boats.length >= 1024) { tally(entityLost, !inAreaAt(pos) ? 'Boat (outside area)' : 'Boat (over limit)'); continue; }
        boats.push(boatFromNbt(entity, { shiftX, shiftZ }));
        tally(entityConverted, id);
        continue;
      }
      if (id === 'LeashKnot') { report.entities.leashKnots = (report.entities.leashKnots ?? 0) + 1; continue; }
      if (id !== 'Item' || !pos || !pos.every(Number.isFinite)) { tally(entityLost, id); continue; }
      const x = pos[0] + shiftX, z = pos[2] + shiftZ;
      const insideArea = x >= destination.chunkX * 16 && x < (destination.chunkX + area.width) * 16 && z >= destination.chunkZ * 16 && z < (destination.chunkZ + area.depth) * 16;
      const item = get(entity, 'Item', NBT.COMPOUND);
      if (!insideArea || drops.length >= IMPORT_DROP_LIMIT || !item) { tally(entityLost, !insideArea ? 'Item (outside area)' : !item ? 'Item (no stack)' : 'Item (over drop limit)'); continue; }
      // b106 entnbt106 (Bytecode-read add.a(dh): a stack whose item is null loads as null, then xk.a(dh) calls setDead; executed, entnbt106-items-reference.json id 0 / 99999 / no id rows save the stone fallback of xk.f()): a saved Item with id 0 is dead on load, not the inert drop b99 kept.
      const stack = convertItem(item, { allowEmpty: true, keepCount: true }); // b106 entnbt106 (executed): Count 100 and 127 stay as read (the stack is not clamped to the maximum); EntityItem.readEntityFromNBT keeps Count 0 (attributes2-reference.json itemRead)
      if (!stack) { tally(entityLost, 'Item (unsupported stack)'); continue; }
      const m = motion && motion.every(Number.isFinite) ? motion : [0, 0, 0];
      // Saved y is the bounding-box bottom; Pos[1] is posY (yOffset 0.125 above it).
      drops.push({ stack, x, y: pos[1] - 0.125, z, mx: m[0], my: m[1], mz: m[2],
        age: get(entity, 'Age', NBT.SHORT, 0), /* b87 summon87: xk.a(dh) keeps the raw short (a negative Age ages up from it; 6000 or more dies on the first update) */ delay: 0 /* b92 entnbt92: xk.a(dh) reads no pickup delay (delayBeforeCanPickup b starts 0 and is not saved; bytecode-read) */, fire: get(entity, 'Fire', NBT.SHORT, 0),
        health: get(entity, 'Health', NBT.SHORT, 0) & 255, ...invulnerableFields(entity), ...(get(entity, 'OnGround', NBT.BYTE, 0) !== 0 ? { onGround: true } : {}) }); // b86 summon86: EntityItem.readEntityFromNBT's Health & 255 (xk.a) and Entity's Invulnerable/OnGround // b79 falling79: Entity.fire is saved as is; an unticked item exports it back
      // EntityItem.readEntityFromNBT: Owner and Thrower strings (Bytecode-read xk.a(dh): hasKey, then getString) and Entity.readFromNBT's PortalCooldown; the live item
      // already keeps and saves all three (item-entities.js), the import dropped them before b77.
      for (const [key, field] of [['Owner', 'owner'], ['Thrower', 'thrower']]) { const text = get(entity, key, NBT.STRING, ''); if (text) drops[drops.length - 1][field] = text; }
      Object.assign(drops[drops.length - 1], keptBaseImport(entity)); // b88 entnbt88: Air, UUID, Dimension and the raw PortalCooldown (a negative one too; it was kept only above 0)
      tally(entityConverted, id);
    }
    report.scheduledTicks += tileTicks?.length ?? 0;
    // TileTicks (tile-ticks.js): ticks of the area go to the port's scheduled-tick lists, delay = saved t.
    if (tileTicks?.length) {
      const got = importTileTicks(tileTicks, { shiftX, shiftZ, seen: tickSeen, inside: inAreaAt3, reach: reachAt3 });
      for (const k of Object.keys(tickList)) tickList[k].push(...got[k]);
      for (const [id, n] of got.dropped) tickDropped.set(id, (tickDropped.get(id) ?? 0) + n);
      tickDuplicates += got.duplicates; tickOutside += got.outside;
    }
  }

  for (const file of files.values()) (file.used ? report.source.regions : report.source.unusedRegions).push(file.filename);
  report.inflatedBytes = inflated;
  report.edits = edits;
  report.blocks.unsupported = [...unsupported].sort(([a], [b]) => a - b).map(([key, cells]) => ({
    id: key >> 4, meta: key & 15, cells, reason: isRegistered(key >> 4) ? 'unmapped' : 'unregistered' }));
  report.blocks.approximations = [...approximations].sort(([a], [b]) => a - b).map(([key, cells]) => {
    const m = mapOriginalState(key);
    return { id: key >> 4, meta: key & 15, cells, to: [m.id, m.meta], exact: m.exact, ...(m.state ? { state: Object.keys(m.state) } : {}) };
  });
  report.ticks = { fluid: tickList.fluid.length, fire: tickList.fire.length, falling: tickList.falling.length, redstone: tickList.redstone.length, litRepeaters: litRepeaters.length, comparators: comparatorSignals.length, duplicates: tickDuplicates, outsideArea: tickOutside, foreign: tickList.foreign.length,
    dropped: [...tickDropped].sort(([a], [b]) => a - b).map(([id, count]) => ({ id, count })) };
  report.tileEntities.converted = Object.fromEntries(tileConverted);
  report.tileEntities.lost = sortedCounts(tileLost);
  report.items.lost = sortedCounts(itemLost);
  report.entities.converted = Object.fromEntries(entityConverted);
  report.entities.lost = sortedCounts(entityLost);
  if (edits > IMPORT_EDIT_LIMIT) {
    const error = new RangeError(`The area needs ${edits} block edits; the Import screen accepts at most ${IMPORT_EDIT_LIMIT}. ` +
      (aligned ? 'Choose a smaller area.' : "Pass the source world's seed (and its area around the generator origin) or choose a smaller area."));
    error.report = report;
    throw error;
  }

  // data/*.dat (options.structureData: iterable of {filename, bytes}): kept unchanged in native coordinates, which
  // only match the browser world's native frame when the area is aligned; unknown start ids are counted, never fatal.
  const isVillagesFile = ({ filename }) => /(^|\/)villages\.dat$/.test(filename);
  const isScoreboardFile = ({ filename }) => /(^|\/)scoreboard\.dat$/.test(filename);
  const parsedStructures = options.structureData ? await parseStructureDataFiles([...options.structureData].filter((f) => !isVillagesFile(f) && !isMapFile(f) && !isScoreboardFile(f))) : null;
  // data/map_N.dat + idcounts.dat (maps-nbt.js): shifted like the villages.
  const mapsImport = options.structureData ? await mapsFromFiles([...options.structureData].filter(isMapFile)) : { maps: null };
  if (mapsImport.maps) for (const m of mapsImport.maps.maps) { m.xCenter += shiftX; m.zCenter += shiftZ; }
  if (parsedStructures) report.structures = { ...parsedStructures.report, kept: aligned && Object.keys(parsedStructures.structureData).length > 0 };
  // data/villages.dat (VillageCollection "villages"): the villages whose centre is inside the area, shifted like entities.
  // Door rows keep their inside direction; reputations, golem counts and the tick counters come across unchanged.
  let villages = null;
  const villageFile = options.structureData ? [...options.structureData].find(isVillagesFile) : null;
  report.villages = { found: !!villageFile, kept: 0, outside: 0 };
  if (villageFile) {
    try {
      const root = (await decodeCompressedNbt(villageFile.bytes)).tag, data = root.value.get('data') ?? root;
      const json = villagesFromNbt(data), inside = (v) => {
        if (options.wholeSave) return true; // a whole-save import keeps every village
        const x = v.c[0] + shiftX, z = v.c[2] + shiftZ;
        return x >= destination.chunkX * 16 && x < (destination.chunkX + area.width) * 16 && z >= destination.chunkZ * 16 && z < (destination.chunkZ + area.depth) * 16;
      };
      const kept = json.villages.filter(inside);
      report.villages.kept = kept.length; report.villages.outside = json.villages.length - kept.length;
      if (kept.length) villages = { tick: json.tick, villages: kept.map((v) => ({ ...v, c: [v.c[0] + shiftX, v.c[1], v.c[2] + shiftZ], ac: [v.ac[0] + shiftX, v.ac[1], v.ac[2] + shiftZ], doors: v.doors.map((d) => [d[0] + shiftX, d[1], d[2] + shiftZ, ...d.slice(3)]) })) };
    } catch (error) { report.villages.error = String(error?.message ?? error); }
  }
  // data/scoreboard.dat (ScoreboardSaveData): world-wide, so it comes across whole (names and scores need no shifting).
  let scoreboard = null;
  const scoreboardFile = options.structureData ? [...options.structureData].find(isScoreboardFile) : null;
  if (scoreboardFile) {
    try {
      scoreboard = scoreboardJSONFromNbt((await decodeCompressedNbt(scoreboardFile.bytes)).tag);
      report.scoreboard = { objectives: scoreboard.objectives.length, scores: scoreboard.scores.length, teams: scoreboard.teams.length };
    } catch (error) { report.scoreboard = { error: String(error?.message ?? error) }; }
  }
  // Start above the centre of the area, on its highest solid block.
  const px = destination.chunkX * 16 + area.width * 8, pz = destination.chunkZ * 16 + area.depth * 8;
  let py = height - 1;
  if (dimension === -1) {
    // Prefer a sheltered floor in the imported area to the Nether's bedrock roof.
    py = 123;
    while (py > 1 && (!world.solid(px, py, pz) || world.get(px, py + 1, pz) || world.get(px, py + 2, pz))) py--;
  } else while (py > 0 && !world.solid(px, py, pz)) py--;
  let record = {
    format: 'blockworld', version: 1, generationVersion: 9, seed: seedText, biome: landscape, mode,
    name: String(options.name ?? `Java ${area.chunkX},${area.chunkZ} ${area.width}x${area.depth}`).slice(0, 40),
    edits: [...world.edits],
    position: { x: px + 0.5, y: py + 1.01, z: pz + 0.5, yaw: 0, pitch: 0 },
    // legacyPlayer() keeps these fields; without `slots` the Creative hotbar defaults apply.
    player: { chests, furnaces, dispensers, hoppers, brewing, ...(Object.keys(tableNames).length ? { tableNames } : {}) },
    pistons, commandBlocks, ...(musicTiles.length ? { musicTiles } : {}), ...(pots.length ? { pots } : {}), ...(signs.length ? { signs } : {}), ...(skulls.length ? { skulls } : {}), ...(beacons.length ? { beacons } : {}),
    drops,
    ...tickRecordFields(tickList, litRepeaters, comparatorSignals, Number.isSafeInteger(level?.time) && level.time >= 0 ? level.time : 0),
    ...(spawners.length ? { spawners } : {}),
    ...(mobs.length ? { entities: mobs } : {}),
    ...Object.fromEntries(Object.entries(projectileLists).filter(([, list]) => list.length).map(([name, list]) => [name, name === 'eyes' ? { eyes: list } : name === 'rockets' ? { rockets: list } : list])),
    ...(villages ? { villages } : {}),
    ...(mapsImport.maps ? { maps: mapsImport.maps } : {}),
    ...(report.structures?.kept ? { structureData: parsedStructures.structureData } : {}),
    // hanging.js fills in the entity position (EntityHanging.setDirection) that the column runtime is keyed by.
    ...(hanging.length ? { hanging: JSON.parse(JSON.stringify(Hanging.fromJSON(hanging).toJSON())) } : {}),
    ...(carts.length ? { minecarts: { version: 1, carts } } : {}),
    ...(boats.length ? { boats } : {}),
    ...Object.fromEntries(Object.entries(objectLists).filter(([, list]) => list.length)),
    ...(scoreboard ? { scoreboard } : {}),
  };
  // b109 inhabit109: the browser keeps one InhabitedTime for its whole 8 x 8 window (difficulty.js InhabitedTime, main.js `inhabited`), every chunk of which the player watches at once; the imported
  // chunks' values (AnvilChunkLoader's long InhabitedTime) become their mean, so the local difficulty of the save is not reset to 0 (Port choice; a per-chunk value is not modelled in single player).
  if (!dimension && inhabitedChunks && inhabitedSum > 0) record.inhabited = Math.floor(inhabitedSum / inhabitedChunks);
  // The player converted with the area's item tallies, in the native frame (levelRecord shifts it).
  const playerFull = playerTag ? javaPlayerFromNbt(playerTag, { convertItem }) : null;
  if (level) record = levelRecord(record, { level, levelGen, javaPlayer: playerFull, world, generationVersion, mode, report, importedColumns, stats: options.stats, name: options.name, convertItem });
  if (dimension) {
    const state = Object.fromEntries(DIM_KEYS.filter(k => Object.hasOwn(record, k)).map(k => [k, record[k]]));
    const tiles = Object.fromEntries(TILE_KEYS.filter(k => Object.hasOwn(record.player, k)).map(k => [k, record.player[k]]));
    state.populatedColumns = { version: 1, cells: Object.fromEntries(Object.entries(importedColumns).map(([k, v]) => [k, v.toString(16)])) };
    if (dimension === 1) state.dragonSpawned = true;
    record = {
      format: record.format, version: record.version, seed: seedText, name: record.name, mode,
      biome: 'javaStreamed', generationVersion: 15, dimension, position: record.position, edits: [],
      ...(record.fireballs ? { fireballs: record.fireballs } : {}), // tagged with `dimension`; main.js restores the ones of the world it opens
      ...(record.scoreboard ? { scoreboard: record.scoreboard } : {}), // world-wide, like the stats
      dimensions: { [dimension]: { state, tiles, edits: record.edits } },
    };
    report.source.dimension = dimension;
  }
  report.bytes = new TextEncoder().encode(JSON.stringify(record)).length;
  if (report.bytes > IMPORT_BYTE_LIMIT) {
    const error = new RangeError(`The export is ${report.bytes} bytes; the Import screen accepts at most ${IMPORT_BYTE_LIMIT}.`);
    error.report = report;
    throw error;
  }
  return { record, report };
}
