import { readNbt as readHorseNbt, SADDLE_ID, HORSE_ARMOR_IDS, canCarryChest } from './horse.js';
// Java entity NBT -> saved browser mob records, for the entities whose live behaviour this build ports from 1.7.10:
// JAVA_MOBS have their own readers here (Villager yv, VillagerGolem wt, Zombie yq with its zombie villager state, ...);
// JAVA_SUMMON_MOBS reuse summonedMobRecord. The record is what EntityWorld's
// constructor reads back (entities.js); fields it re-derives (AI timers, velocities, the village home) are not written.
// The exporter is the mirror image in region-export.js; src/java-mobs.test.js round-trips them.
import { uuidFields, invulnerableFields } from './entity-uuid.js';
import { mobBaseOf } from './entity-base-nbt.js'; // b88 entnbt88
import { attributeFieldsFromNbt } from './mob-attributes.js';
import { livingAttributeFields, JAVA_ATTRIBUTE_BASES } from './mob-attribute-list.js';
import { maxHealthOf, OWN_MAX_HEALTH } from './mob-riding.js';
import { OWNED_TYPES, ownerFields, ownerFromNbt, leashHolderUuid } from './owner-links.js';
import { ocelotFieldsFrom } from './ocelot.js';
import { NBT, encodeNbt, decodeNbt } from './nbt.js';
import { endermanFieldsFrom } from './enderman.js';
import { nbtGet } from './nbt-get.js';
import { slimeRawFields } from './slime.js';
import { GEAR_TYPES, defaultGear } from './mob-equipment-live.js';
import { DEFAULT_DROP_CHANCE, skullFields, emptyGear } from './mob-equipment.js';

export const JAVA_MOBS = Object.freeze({ Villager: 'villager', VillagerGolem: 'iron_golem', Zombie: 'zombie', Slime: 'slime', Enderman: 'enderman', Squid: 'squid', Bat: 'bat', LavaSlime: 'magma_cube', PigZombie: 'pigman', Ozelot: 'ocelot', EntityHorse: 'horse', Blaze: 'blaze', Ghast: 'ghast', WitherBoss: 'wither', Skeleton: 'skeleton', EnderDragon: 'ender_dragon', EnderCrystal: 'ender_crystal', Giant: 'giant' });
// The mobs whose chunk NBT goes through the /summon reader (summonedMobRecord; EntityList.createEntityFromNBT is the same call for
// both): their layouts are public/research/mob-nbt-reference.json (MobNbtProbe), checked by src/mob-nbt.test.js.
export const JAVA_SUMMON_MOBS = Object.freeze({ Pig: 'pig', Cow: 'cow', MushroomCow: 'mooshroom', Sheep: 'sheep', Chicken: 'chicken', Wolf: 'wolf', Spider: 'spider', CaveSpider: 'cave_spider', Creeper: 'creeper', Witch: 'witch', Silverfish: 'silverfish', SnowMan: 'snow_golem' });
export const importedMobType = (id) => JAVA_MOBS[id] ?? JAVA_SUMMON_MOBS[id];
export const IMPORT_MOB_LIMIT = 256; // EntityWorld keeps at most this many saved mobs

const tagValue = nbtGet; // NBTTagCompound getters: numeric tags convert across types (nbt-get.js)
const numbers = (map, key, type, n) => {
  const list = tagValue(map, key, NBT.LIST);
  return list?.elementType === type && list.items.length === n && list.items.every(Number.isFinite) ? list.items : null;
};

// ActiveEffects: Id (byte), Amplifier (byte), Duration (int). EntityWorld keeps only the effects mob-effects.js models.
export function readActiveEffects(entity) {
  const list = tagValue(entity, 'ActiveEffects', NBT.LIST);
  if (list?.elementType !== NBT.COMPOUND) return [];
  // b94 entnbt94 (executed, entnbt94-reference.json): PotionEffect.readCustomPotionEffectFromNBT drops an Id with no Potion (0, 24 to 31, 32 and up, negative); 1 to 23 exist in 1.7.10
  // b101 entnbt101 (executed, Entnbt101Probe): EntityLivingBase.readEntityFromNBT puts each effect into the activePotionsMap by id, so a second entry with the same Id replaces the first (the last one wins whatever its amplifier or duration)
  const byId = new Map();
  for (const e of list.items) { const id = tagValue(e, 'Id', NBT.BYTE, 0); if (id >= 1 && id <= 23) byId.set(id, e); }
  return [...byId.values()].map((e) => ({ id: tagValue(e, 'Id', NBT.BYTE, 0), amplifier: tagValue(e, 'Amplifier', NBT.BYTE, 0), duration: tagValue(e, 'Duration', NBT.INT, 0), ...(tagValue(e, 'Ambient', NBT.BYTE, 0) !== 0 ? { ambient: true } : {}) }));
}

// `convertItem(compound)` is region-import's item converter (null for an unknown stack). Returns null when the id is not
// one of JAVA_MOBS or the position is unusable; the caller counts it as lost.
// EntityHorse.readEntityFromNBT (wi.a(dh), horse.js readNbt): Type, Variant, Temper, Tame, OwnerUUID, flags, SaddleItem / ArmorItem
// (or the legacy Saddle byte) and the Attributes list's maxHealth, movementSpeed and horse.jumpStrength.
export const HORSE_NBT_KEYS = ['EatingHaystack', 'ChestedHorse', 'HasReproduced', 'Bred', 'Type', 'Variant', 'Temper', 'Tame', 'OwnerUUID', 'Saddle', 'SaddleItem', 'ArmorItem', 'Items', 'Attributes', 'Age', 'InLove'];
export function horseNbtFields(tag, convertItem = () => null) {
  const b = (k) => tagValue(tag, k, NBT.BYTE, 0) !== 0;
  const idOf = (k) => { const c = tagValue(tag, k, NBT.COMPOUND); return c ? { id: tagValue(c, 'id', NBT.SHORT, 0) } : undefined; };
  const h = readHorseNbt({ EatingHaystack: b('EatingHaystack'), ChestedHorse: b('ChestedHorse'), HasReproduced: b('HasReproduced'), Bred: b('Bred'),
    Type: (tagValue(tag, 'Type', NBT.INT, 0) << 24) >> 24 /* b103 entnbt103 (executed): the type is stored as a datawatcher byte, 128 reads -128 and 300 reads 44 */, Variant: tagValue(tag, 'Variant', NBT.INT, 0), Temper: tagValue(tag, 'Temper', NBT.INT, 0), Tame: b('Tame'),
    OwnerUUID: String(tagValue(tag, 'OwnerUUID', NBT.STRING, '')).trim(), Saddle: b('Saddle'), SaddleItem: idOf('SaddleItem'), ArmorItem: idOf('ArmorItem') });
  // A type outside 0..4 (5, -1, 127) is kept raw by the class (executed): the port plays it as a plain horse and keeps the byte as `rawType` for the save.
  if (h.type < 0 || h.type > 4) { h.rawType = h.type; h.type = 0; }
  const list = tagValue(tag, 'Attributes', NBT.LIST);
  for (const a of list?.elementType === NBT.COMPOUND ? list.items : []) {
    const name = tagValue(a, 'Name', NBT.STRING, ''), base = tagValue(a, 'Base', NBT.DOUBLE);
    if (base === undefined) continue;
    if (name === 'generic.maxHealth') h.maxHealth = base; else if (name === 'generic.movementSpeed') h.speed = base; else if (name === 'horse.jumpStrength') h.jump = base;
  }
  const { age, health, inLove, rearing, ...rest } = h;
  // EntityHorse.readEntityFromNBT (wi.a(dh), bytecode-read and executed, entnbt103-reference.json): every stack goes through loadItemStackFromNBT and the AnimalChest
  // (InventoryBasic.setInventorySlotContents): a Count of 0 or a negative byte is kept, a count above 64 is lowered to 64, an unknown item id loads null (and so clears an
  // earlier stack of the same slot). A negative Damage reads 0 (convertItem).
  const loadStack = (c) => {
    let stack = convertItem(c, { allowEmpty: true });
    // A registered item keeps whatever Damage the save holds (ItemStack.loadItemStackFromNBT -> setItemDamage; stone with Damage 5, wool above 15, a saddle with 32767): the port
    // has no such variant, so the stack loads as the item at damage 0 and `rawDamage` writes the saved value back on export.
    const raw = tagValue(c, 'Damage', NBT.SHORT, 0);
    if (!stack && raw > 0) {
      const plain = new Map(c); plain.set('Damage', { type: NBT.SHORT, value: 0 });
      stack = convertItem(plain, { allowEmpty: true });
      if (stack) stack.rawDamage = raw;
    }
    return stack ? { ...stack, count: Math.min(tagValue(c, 'Count', NBT.BYTE, 0), 64) } : null;
  };
  const slots = [];
  let touched = false; // a slot read as no stack (an unknown id) still makes the list, so an earlier stack of the slot is cleared
  // The saddle slot takes a saddle item only, the armour slot a horse armour only (their ids; any Count, Damage and tag).
  for (const [key, slot, ok] of [['SaddleItem', 0, (id) => id === SADDLE_ID], ['ArmorItem', 1, (id) => !!HORSE_ARMOR_IDS[id]]]) {
    const c = tagValue(tag, key, NBT.COMPOUND);
    if (c && ok(tagValue(c, 'id', NBT.SHORT, 0))) { slots[slot] = loadStack(c); touched = true; }
  }
  // wi.cM: the AnimalChest has 17 slots only for a chested donkey or mule (Type 1 or 2), else 2, so Items load into [2, 17) for those two types alone (a chested type 0, 3, 4 or a raw type keeps
  // the ChestedHorse flag and no stacks).
  const chest = rest.chested && canCarryChest(rest.type);
  if (chest) {
    const stacks = tagValue(tag, 'Items', NBT.LIST);
    for (const c of stacks?.elementType === NBT.COMPOUND ? stacks.items : []) {
      const slot = tagValue(c, 'Slot', NBT.BYTE, -1) & 255;
      if (slot < 2 || slot >= 17) continue;
      slots[slot] = loadStack(c); touched = true;
    }
  }
  if (touched) rest.items = Array.from({ length: chest ? 17 : 2 }, (_, i) => slots[i] ?? null);
  return { horse: { ...rest, owner: rest.owner ? 'player' : '' }, growingAge: tagValue(tag, 'Age', NBT.INT, 0), love: tagValue(tag, 'InLove', NBT.INT, 0) };
}

// EntityLiving.readEntityFromNBT: CustomName, CustomNameVisible, PersistenceRequired and the Leashed / Leash compound (a knot's X/Y/Z,
// else the holder's UUID, which is the single player here). `shift` moves a knot with the imported region.
// Leash tag <-> JSON-safe string: a one-entry compound wrapper encoded to base64; null when the key was absent.
export function leashRaw(leash) {
  if (!leash) return {};
  try { return { raw: btoa(String.fromCharCode(...encodeNbt({ tag: { type: NBT.COMPOUND, value: new Map([['Leash', leash]]) } }))) }; } catch { return {}; }
}
export function leashRawTag(raw) {
  if (typeof raw !== 'string') return null;
  try { return decodeNbt(Uint8Array.from(atob(raw), (c) => c.charCodeAt(0))).tag.value.get('Leash') ?? null; } catch { return null; }
}
export const GEAR_NBT_KEYS = ['CustomName', 'CustomNameVisible', 'PersistenceRequired', 'Leashed', 'Leash'];
export function gearNbtFields(tag, shiftX = 0, shiftZ = 0) {
  const out = {}, name = String(tagValue(tag, 'CustomName', NBT.STRING, '')).slice(0, 32767); // b101 entnbt101 (executed): a name of any length up to the NBT string limit is kept (was cut at 64), and CustomNameVisible is read on its own (an unnamed mob keeps the 1b)
  if (name) out.customName = name;
  if (tagValue(tag, 'CustomNameVisible', NBT.BYTE, 0)) out.customNameVisible = true;
  if (tagValue(tag, 'PersistenceRequired', NBT.BYTE, 0)) out.persistent = true;
  if (tagValue(tag, 'Leashed', NBT.BYTE, 0)) {
    // sw.bP (bytecode-read, probed leads2-reference.json leadRead): a UUIDMost/UUIDLeast pair of two long tags wins over X/Y/Z (a wrong UUID is not
    // rescued by the knot); otherwise X, Y and Z of any numeric tag type (byte to double) are floored into a knot; anything else drops the lead.
    const l = tagValue(tag, 'Leash', NBT.COMPOUND), kind = (k) => l?.get(k)?.type, isNum = (k) => kind(k) >= NBT.BYTE && kind(k) <= NBT.DOUBLE;
    if (l && kind('UUIDMost') === NBT.LONG && kind('UUIDLeast') === NBT.LONG) out.leash = { holder: 'player' };
    else if (l && isNum('X') && isNum('Y') && isNum('Z')) out.leash = { knot: { x: Math.floor(Number(l.get('X').value)) + shiftX, y: Math.floor(Number(l.get('Y').value)), z: Math.floor(Number(l.get('Z').value)) + shiftZ } };
    // No usable holder: sw.bP finds none and clearLeashed(false, true) drops a lead item at the mob's feet on its first tick (leads3-reference.json
    // leadRead). `lost` keeps the Leashed flag until horse-gear-live.js leashRestore does that.
    // The unusable tag itself rides along (a base64 NBT wrapper, JSON-safe) so the export writes it back as it was (EntityLiving keeps no copy,
    // but the unticked mob is only a load away from the original tag; leashRaw/leashRawTag below).
    else out.leash = { lost: true, ...leashRaw(tag.get?.('Leash') ?? tag.value?.get?.('Leash')) };
  }
  return out;
}
// EntityLiving.readEntityFromNBT (sw.a, mob-gear-nbt-reference.json): CanPickUpLoot (always read, absent = false), Equipment (a list of
// any element type replaces all five slots, a compound that is missing or empty is an empty slot: held, boots, leggings, chestplate,
// helmet) and DropChances (a float list; each entry replaces a chance, the rest stay 0.085). The mob types the browser equips
// (zombie, zombie villager, pigman, skeleton, wither skeleton) take the native stacks `equipment` / `dropChances` / `canPickUpLoot`
// (mob-equipment.js); a tag with none of the three keys leaves the type's default gear. `convertItem` validates and tallies each stack.
export const MOB_GEAR_NBT_KEYS = ['Equipment', 'DropChances', 'CanPickUpLoot'];
export function mobGearNbtFields(tag, type, convertItem = () => null, other = false) {
  // b103 entnbt103 (executed, entnbt102-reference.json `{}` rows): a compound read through readFromNBT never runs onSpawnWithEgg, so a skeleton or pigman with no Equipment tag holds nothing
  // (the default bow / sword is that method's); only a record with none of the three keys that is not one of these NBT readers' mobs keeps the type's default gear.
  if (!MOB_GEAR_NBT_KEYS.some((k) => tag.has(k))) return !other && GEAR_TYPES.has(type) ? emptyGear() : {};
  if (!other && !GEAR_TYPES.has(type)) { // b77 spdispense77: any other EntityLiving (not the witch's own potion slot) keeps CanPickUpLoot and worn stacks; an all-default tag stays field-free
    const g = mobGearNbtFields(tag, 'zombie_other', convertItem, true);
    if (type === 'witch' && g.equipment) g.equipment[0] = null; // b92 entnbt92: slot 0 is the witch's `held` potion (witch-potion code); slots 1-4, DropChances and CanPickUpLoot stay as EntityLiving holds them
    return g.canPickUpLoot || g.equipment?.some(Boolean) || g.dropChances?.some((v) => Math.fround(v) !== Math.fround(DEFAULT_DROP_CHANCE)) ? g : {};
  }
  const gear = other ? emptyGear() : defaultGear(type);
  const equipment = tagValue(tag, 'Equipment', NBT.LIST);
  if (equipment) {
    gear.equipment = [0, 1, 2, 3, 4].map((i) => {
      const c = equipment.elementType === NBT.COMPOUND ? equipment.items[i] : undefined, id = c && tagValue(c, 'id', NBT.SHORT);
      const live = id ? convertItem(c, { allowEmpty: true }) : null; // The Count byte stays as read (EntityLiving.readEntityFromNBT stores loadItemStackFromNBT results directly: 65, 127, 0 and -128 all stay; zero-stacks-reference.json mobNbt, tiles106-reference.json mob)
      if (!live) return null;
      return { id, count: tagValue(c, 'Count', NBT.BYTE, 1), damage: Math.max(0, tagValue(c, 'Damage', NBT.SHORT, 0)), ...(live.enchantments?.length ? { enchantments: live.enchantments.map((e) => ({ id: e.id, lvl: e.lvl })) } : {}), ...skullFields(live) };
    });
  }
  const chances = tagValue(tag, 'DropChances', NBT.LIST);
  if (chances?.elementType === NBT.FLOAT) chances.items.slice(0, 5).forEach((v, i) => { gear.dropChances[i] = Math.fround(v); });
  gear.dropChances = gear.dropChances.map((v) => v ?? DEFAULT_DROP_CHANCE);
  gear.canPickUpLoot = tagValue(tag, 'CanPickUpLoot', NBT.BYTE, 0) !== 0;
  return gear;
}
// Entity.readFromNBT: PortalCooldown (an int, not clamped by 1.7.10; b88 entnbt88: kept raw, a negative one too, as entnbt88-reference.json's Pig -7 row).
export const portalCooldownFields = (tag) => { const t = tagValue(tag, 'PortalCooldown', NBT.INT, 0); return t !== 0 ? { portalCooldown: t } : {}; };
// EntityLivingBase.readEntityFromNBT reads Attributes before HealF, so setHealth clamps to the saved generic.maxHealth.
function savedMaxHealth(entity) {
  const list = tagValue(entity, 'Attributes', NBT.LIST);
  for (const a of list?.elementType === NBT.COMPOUND ? list.items : []) if (tagValue(a, 'Name', NBT.STRING, '') === 'generic.maxHealth') return tagValue(a, 'Base', NBT.DOUBLE);
  return undefined;
}
// EntityLivingBase.readEntityFromNBT: AbsorptionAmount (float) goes through setAbsorptionAmount, which floors at 0. Only a positive amount is kept on the record.
export const absorptionFields = (tag) => { const a = tagValue(tag, 'AbsorptionAmount', NBT.FLOAT, 0); return a > 0 ? { absorption: a } : {}; };
// b102 entnbt102 (executed, Entnbt102Probe): a mob with neither HealF nor Health keeps the maximum health its constructor set (bat 6, wither 300, ...); an ender crystal has 5.
const nativeMaxHealth = (javaId, type) => JAVA_ATTRIBUTE_BASES[javaId]?.[0]?.[1] ?? (type === 'ender_crystal' ? 5 : 20);
function javaMobFromNbtBase(entity, { shiftX = 0, shiftZ = 0, convertItem = () => null } = {}) {
  const summonType = JAVA_SUMMON_MOBS[tagValue(entity, 'id', NBT.STRING, '')];
  if (summonType) {
    const pos = numbers(entity, 'Pos', NBT.DOUBLE, 3), parsed = pos && summonedMobRecord(summonType, entity, { convertItem });
    if (!parsed) return null;
    const max = savedMaxHealth(entity), record = { ...parsed.record, x: pos[0] + shiftX, y: pos[1], z: pos[2] + shiftZ, fire: tagValue(entity, 'Fire', NBT.SHORT, 0) /* b89 entnbt89: sa.f's raw getShort (0 when absent); moveEntity rests it at -1 on the first update */ };
    if (Number.isFinite(max) && max > 0) record.health = Math.min(tagValue(entity, 'HealF', NBT.FLOAT, tagValue(entity, 'Health', NBT.SHORT, max)), max);
    return Object.assign(record, gearNbtFields(entity, shiftX, shiftZ), portalCooldownFields(entity));
  }
  const nativeType = JAVA_MOBS[tagValue(entity, 'id', NBT.STRING, '')];
  const type = nativeType === 'skeleton' && tagValue(entity, 'SkeletonType', NBT.BYTE, 0) === 1 ? 'wither_skeleton' : nativeType;
  const pos = numbers(entity, 'Pos', NBT.DOUBLE, 3);
  if (!type || !pos) return null;
  const rotation = numbers(entity, 'Rotation', NBT.FLOAT, 2);
  const healF = tagValue(entity, 'HealF', NBT.FLOAT), health = healF !== undefined ? healF : tagValue(entity, 'Health', NBT.SHORT, nativeMaxHealth(tagValue(entity, 'id', NBT.STRING, ''), type));
  const record = {
    type, x: pos[0] + shiftX, y: pos[1], z: pos[2] + shiftZ, health,
    // Entity.rotationYaw is degrees counter-clockwise from +z toward -x; the browser yaw is the negated radian value.
    yaw: rotation ? -rotation[0] * Math.PI / 180 : 0,
    fire: tagValue(entity, 'Fire', NBT.SHORT, 0) /* b89 entnbt89: sa.f's raw getShort (0 when absent); moveEntity rests it at -1 on the first update */,
    effects: readActiveEffects(entity), ...absorptionFields(entity), ...invulnerableFields(entity),
  };
  if (type === 'villager') {
    record.profession = tagValue(entity, 'Profession', NBT.INT, 0);
    record.riches = tagValue(entity, 'Riches', NBT.INT, 0);
    record.growingAge = tagValue(entity, 'Age', NBT.INT, 0);
    // b102 entnbt102 (executed): an Offers compound always makes a (possibly empty) recipe list, whatever Recipes holds (`Offers:{}`, an empty list, a non-list, non-compound items);
    // only a villager with no Offers compound rolls its trades on first use (EntityVillager.getRecipes tests buyingList == null).
    const offersTag = tagValue(entity, 'Offers', NBT.COMPOUND), offers = tagValue(offersTag, 'Recipes', NBT.LIST);
    if (offersTag) {
      record.offers = (offers?.elementType !== NBT.COMPOUND ? [] : offers.items).flatMap((r) => {
        const buy = tagValue(r, 'buy', NBT.COMPOUND), sell = tagValue(r, 'sell', NBT.COMPOUND), buyB = tagValue(r, 'buyB', NBT.COMPOUND);
        // A registered item keeps whatever Damage the save holds (emerald with Damage 5): the stack loads at damage 0 here and `native` below writes the saved Damage back.
        const conv = (c) => convertItem(c, { allowEmpty: true }) ?? (tagValue(c, 'Damage', NBT.SHORT, 0) > 0 ? convertItem(new Map([...c, ['Damage', { type: NBT.SHORT, value: 0 }]]), { allowEmpty: true }) : null);
        const b = buy && conv(buy), s = sell && conv(sell), b2 = buyB ? conv(buyB) : null; // b103 entnbt103 (executed): Count 0 and -1 are kept
        if (!b || !s) return []; // b102 entnbt102 (executed): a buyB that loads as no stack (`buyB:{}`, an unknown id) is only absent, the trade stays (MerchantRecipe's buyB is null)
        const native = (stack, tag) => ({ ...stack, count: tagValue(tag, 'Count', NBT.BYTE, 0) /* b103 entnbt103 (executed): a trade stack keeps its Count byte raw, 100 too */, id: tagValue(tag, 'id', NBT.SHORT, 0), damage: Math.max(0, tagValue(tag, 'Damage', NBT.SHORT, 0)) });
        return [{ buy: native(b, buy), ...(b2 ? { buyB: native(b2, buyB) } : {}), sell: native(s, sell), uses: tagValue(r, 'uses', NBT.INT, 0), maxUses: tagValue(r, 'maxUses', NBT.INT, 7) }];
      });
    }
  } else if (type === 'enderman') {
    // EntityEnderman.readEntityFromNBT: carried and carriedData (shorts; the original block id and its metadata).
    Object.assign(record, endermanFieldsFrom({ carried: tagValue(entity, 'carried', NBT.SHORT, 0), carriedData: tagValue(entity, 'carriedData', NBT.SHORT, 0) }));
  } else if (type === 'iron_golem') {
    record.playerCreated = tagValue(entity, 'PlayerCreated', NBT.BYTE, 0) !== 0;
  } else if (type === 'slime' || type === 'magma_cube') {
    // EntitySlime (and EntityMagmaCube).readEntityFromNBT: Size (size - 1; setSlimeSize heals to full).
    Object.assign(record, slimeRawFields(tagValue(entity, 'Size', NBT.INT, 0)));
  } else if (type === 'pigman') {
    // EntityPigZombie.writeEntityToNBT / readEntityFromNBT: only the short Anger (1.7.10 has no HurtBy tag); the sword is Equipment[0].
    record.angerLevel = tagValue(entity, 'Anger', NBT.SHORT, 0);
    record.growingAge = tagValue(entity, 'IsBaby', NBT.BYTE, 0) !== 0 ? -1 : 0; // a baby pigman is a Zombie child (yq.a(dh) reads IsBaby)
    zombieConversionFields(entity, record); // b103 entnbt103 (executed): yq.a(dh) reads IsVillager and ConversionTime for a pigman too (the port never counts a pigman's cure down)
    record.canBreakDoors = tagValue(entity, 'CanBreakDoors', NBT.BYTE, 0) !== 0; // yq.a(dh) reads it for a pigman too; its AI is off, so only saved
    const equipment = tagValue(entity, 'Equipment', NBT.LIST);
    if (equipment?.elementType === NBT.COMPOUND && equipment.items[0]) record.held = convertItem(equipment.items[0]) ?? null;
  } else if (type === 'skeleton') {
    Object.assign(record, rawSkeletonType(entity) !== undefined ? { skeletonType: rawSkeletonType(entity) } : {});
  } else if (type === 'bat') {
    record.batHanging = (tagValue(entity, 'BatFlags', NBT.BYTE, 0) & 1) !== 0; // EntityBat.readEntityFromNBT
  } else if (type === 'ocelot') {
    // EntityTameable/EntityOcelot.readEntityFromNBT: OwnerUUID (or Owner), Sitting, CatType (0 to 3), Age and InLove.
    const owner = ownerFromNbt(entity, 'ocelot'); // an OwnerUUID key wins even when empty; any non-empty text tames (owner-links.js, probed)
    record.growingAge = tagValue(entity, 'Age', NBT.INT, 0);
    record.love = tagValue(entity, 'InLove', NBT.INT, 0);
    Object.assign(record, ocelotFieldsFrom({ owner: owner ? 'player' : '', sitting: !!tagValue(entity, 'Sitting', NBT.BYTE, 0), catType: tagValue(entity, 'CatType', NBT.INT, 0) }));
  } else if (type === 'horse') {
    Object.assign(record, horseNbtFields(entity, convertItem));
    record.health = Math.min(record.health, record.horse.maxHealth);
  } else if (type === 'squid' || type === 'blaze') {
    // EntitySquid and EntityBlaze have no NBT of their own.
  } else if (type === 'wither') {
    record.invul = Math.max(0, tagValue(entity, 'Invul', NBT.INT, 0)); // EntityWither.readEntityFromNBT: Invul (func_82215_s)
  } else if (type === 'ghast') {
    record.explosionPower = tagValue(entity, 'ExplosionPower', NBT.INT, 1); // EntityGhast.readEntityFromNBT
  } else if (type === 'zombie') {
    // EntityZombie.readEntityFromNBT: IsBaby, IsVillager and ConversionTime (read, and the countdown restarted, only when
    // above -1); a zombie child is growingAge < 0 here (a zombie never ages up).
    record.growingAge = tagValue(entity, 'IsBaby', NBT.BYTE, 0) !== 0 ? -1 : 0;
    zombieConversionFields(entity, record);
    record.canBreakDoors = tagValue(entity, 'CanBreakDoors', NBT.BYTE, 0) !== 0; // setBreakDoorsAItask(getBoolean): the break-door task
  }
  Object.assign(record, gearNbtFields(entity, shiftX, shiftZ), mobGearNbtFields(entity, type, convertItem), portalCooldownFields(entity));
  return record;
}

// EntityZombie.readEntityFromNBT (a pigman inherits it, yq.a(dh)): IsVillager, then ConversionTime, whose startConversion adds Strength after ActiveEffects were read.
function zombieConversionFields(entity, record) {
    record.villager = tagValue(entity, 'IsVillager', NBT.BYTE, 0) !== 0;
    const conversion = tagValue(entity, 'ConversionTime', NBT.INT, -1);
    if (conversion > -1) {
      record.conversionTime = conversion;
      // b102 entnbt102 (executed, Entnbt102Probe): startConversion runs after ActiveEffects are read and adds Strength (id 5, amplifier 0, duration = the time; ambient 0) through
      // addPotionEffect, so PotionEffect.combine applies to a saved Strength: the longer duration wins at an equal amplifier, a higher amplifier replaces.
      const own = record.effects.find((x) => x.id === 5);
      if (!own) record.effects.push({ id: 5, amplifier: 0, duration: conversion });
      else if (own.amplifier < 0) { own.amplifier = 0; own.duration = conversion; }
      else if (own.amplifier === 0 && own.duration < conversion) own.duration = conversion;
    }
}
// b103 entnbt103 (executed, bytecode-read yl): SkeletonType is a byte kept raw (2b, -1b and 127b are written back); only 1 is the wither skeleton,
// every other value plays as a regular skeleton (yl.cb() == 1 is the only test), so the port keeps the raw byte on a skeleton record for the save.
const rawSkeletonType = (tag) => { const v = tagValue(tag, 'SkeletonType', NBT.BYTE, 0); return v === 0 || v === 1 ? undefined : v; };
// EntityList.createEntityFromNBT for /summon. A supplied compound skips onSpawnWithEgg entirely.
export function summonedMobRecord(type, tag, { convertItem = () => null } = {}) {
  if (type === 'skeleton' && tagValue(tag, 'SkeletonType', NBT.BYTE, 0) === 1) type = 'wither_skeleton'; // EntitySkeleton.readEntityFromNBT (wither-skeleton.js)
  const health = { horse: 53, pig: 10, cow: 10, mooshroom: 10, snow_golem: 4, sheep: 8, chicken: 4, wolf: 8, zombie: 20, skeleton: 20, wither_skeleton: 20, spider: 16, cave_spider: 12, creeper: 20, villager: 20, iron_golem: 100, silverfish: 8, witch: 26, slime: 1, magma_cube: 1, pigman: 20, enderman: 40, squid: 10, bat: 6, ocelot: 10, blaze: 20, ghast: 10, wither: 300, giant: 100, ender_dragon: 200, ender_crystal: 5 }[type]; // b83 cmdexec83 (executed): /summon EnderDragon and EnderCrystal with a data tag succeed natively
  if (health === undefined) return null;
  const rotation = numbers(tag, 'Rotation', NBT.FLOAT, 2);
  const record = { type, health: tagValue(tag, 'HealF', NBT.FLOAT, tagValue(tag, 'Health', NBT.SHORT, health)), yaw: rotation ? -rotation[0] * Math.PI / 180 : 0,
    effects: readActiveEffects(tag), ...absorptionFields(tag), growingAge: ['pig','cow','mooshroom','sheep','chicken','wolf','villager','ocelot'].includes(type) ? tagValue(tag, 'Age', NBT.INT, 0) : 0, love: ['pig','cow','mooshroom','sheep','chicken','wolf','ocelot'].includes(type) ? tagValue(tag, 'InLove', NBT.INT, 0) : 0, knockbackResistance: 0 };
  const kept = new Set(['id', 'Pos', 'Rotation', 'HealF', 'Health', 'ActiveEffects', 'AbsorptionAmount', 'Fire', 'Motion', 'OnGround', 'FallDistance', 'Air']); // b83 cmdexec83: the last three are set by command-host.js summon (executed)
  if (type === 'skeleton' && rawSkeletonType(tag) !== undefined) record.skeletonType = rawSkeletonType(tag);
  if (type === 'wither_skeleton' || type === 'skeleton') kept.add('SkeletonType');
  Object.assign(record, invulnerableFields(tag)); kept.add('Invulnerable'); // b86 summon86: Entity.readFromNBT's flag (sa.i), honoured by attackEntityFrom (b85) and written back by writeToNBT
  if (['pig', 'cow', 'mooshroom', 'sheep', 'chicken', 'wolf', 'villager', 'ocelot'].includes(type)) kept.add('Age');
  if (['pig', 'cow', 'mooshroom', 'sheep', 'chicken', 'wolf', 'ocelot'].includes(type)) kept.add('InLove');
  if (type === 'pig') { record.saddled = !!tagValue(tag, 'Saddle', NBT.BYTE, 0); kept.add('Saddle'); } // EntityPig.readEntityFromNBT
  // EntityChicken.readEntityFromNBT: IsChickenJockey (a byte; mob-riding.md: no eggs, 10 XP, despawns only when not ridden).
  if (type === 'chicken') { record.chickenJockey = !!tagValue(tag, 'IsChickenJockey', NBT.BYTE, 0); kept.add('IsChickenJockey'); }
  if (type === 'sheep') { record.color = tagValue(tag, 'Color', NBT.BYTE, 0) & 15; record.sheared = !!tagValue(tag, 'Sheared', NBT.BYTE, 0); kept.add('Color'); kept.add('Sheared'); }
  if (type === 'wolf') {
    // EntityTameable/EntityWolf.readEntityFromNBT: OwnerUUID (or the pre-UUID Owner name), Sitting, Angry, CollarColor.
    // The single player here is the only possible owner, so any non-blank owner means "the player" (wolf.js).
    const owner = ownerFromNbt(tag, 'wolf'); // an OwnerUUID key wins even when empty; any non-empty text tames (owner-links.js, probed)
    record.owner = owner ? 'player' : '';
    record.sitting = record.sitWish = !!tagValue(tag, 'Sitting', NBT.BYTE, 0); // b103 entnbt103 (executed): kept without an owner too
    record.angry = !!tagValue(tag, 'Angry', NBT.BYTE, 0);
    record.collar = tagValue(tag, 'CollarColor', NBT.BYTE, 14) & 15;
    for (const k of ['OwnerUUID', 'Owner', 'Sitting', 'Angry', 'CollarColor']) kept.add(k);
  }
  if (type === 'ocelot') {
    const owner = ownerFromNbt(tag, 'wolf'); // an OwnerUUID key wins even when empty; any non-empty text tames (owner-links.js, probed)
    Object.assign(record, ocelotFieldsFrom({ owner: owner ? 'player' : '', sitting: !!tagValue(tag, 'Sitting', NBT.BYTE, 0), catType: tagValue(tag, 'CatType', NBT.INT, 0) }));
    for (const k of ['OwnerUUID', 'Owner', 'Sitting', 'CatType']) kept.add(k);
  }
  if (type === 'villager' || type === 'iron_golem' || type === 'zombie') {
    const native = new Map(tag);
    native.set('id', { type: NBT.STRING, value: Object.keys(JAVA_MOBS).find(k => JAVA_MOBS[k] === type) });
    native.set('Pos', { type: NBT.LIST, value: { elementType: NBT.DOUBLE, items: [0, 0, 0] } });
    Object.assign(record, javaMobFromNbt(native, { convertItem }));
    record.health = tagValue(tag, 'HealF', NBT.FLOAT, tagValue(tag, 'Health', NBT.SHORT, health));
    for (const k of type === 'villager' ? ['Profession', 'Riches', 'Offers'] : type === 'iron_golem' ? ['PlayerCreated'] : ['IsBaby', 'IsVillager', 'ConversionTime', 'CanBreakDoors', 'Attributes']) kept.add(k);
  }
  if (type === 'horse') { Object.assign(record, horseNbtFields(tag, convertItem)); for (const k of HORSE_NBT_KEYS) kept.add(k); }
  if (type === 'pigman') {
    Object.assign(record, attributeFieldsFromNbt(tag)); kept.add('Attributes');
    record.angerLevel = tagValue(tag, 'Anger', NBT.SHORT, 0);
    record.canBreakDoors = tagValue(tag, 'CanBreakDoors', NBT.BYTE, 0) !== 0;
    const equipment = tagValue(tag, 'Equipment', NBT.LIST);
    if (equipment?.elementType === NBT.COMPOUND && equipment.items[0]) record.held = convertItem(equipment.items[0]) ?? null;
    kept.add('Anger');
    kept.add('CanBreakDoors');
  }
  if (type === 'slime' || type === 'magma_cube') { Object.assign(record, slimeRawFields(tagValue(tag, 'Size', NBT.INT, 0))); kept.add('Size'); }
  // EntityEnderman.readEntityFromNBT: carried / carriedData (shorts; the original block id and metadata).
  if (type === 'enderman') { Object.assign(record, endermanFieldsFrom({ carried: tagValue(tag, 'carried', NBT.SHORT, 0), carriedData: tagValue(tag, 'carriedData', NBT.SHORT, 0) })); kept.add('carried'); kept.add('carriedData'); }
  if (type === 'ghast') { record.explosionPower = tagValue(tag, 'ExplosionPower', NBT.INT, 1); kept.add('ExplosionPower'); }
  if (type === 'wither') { record.invul = Math.max(0, tagValue(tag, 'Invul', NBT.INT, 0)); kept.add('Invul'); } // a summoned Wither keeps its 220 tick spawn phase
  if (type === 'bat') { record.batHanging = (tagValue(tag, 'BatFlags', NBT.BYTE, 0) & 1) !== 0; kept.add('BatFlags'); } // EntityBat.readEntityFromNBT; a supplied compound without BatFlags is not hanging
  if (type === 'creeper') { record.powered = !!tagValue(tag, 'powered', NBT.BYTE, 0); record.ignited = !!tagValue(tag, 'ignited', NBT.BYTE, 0); kept.add('powered'); kept.add('ignited');
    // EntityCreeper.readEntityFromNBT: Fuse (short) and ExplosionRadius (byte) replace the defaults only when numeric (nbtGet keeps the tag's own type).
    const fuse = tagValue(tag, 'Fuse', NBT.SHORT), radius = tagValue(tag, 'ExplosionRadius', NBT.BYTE);
    if (fuse !== undefined) record.maxFuse = fuse;
    if (radius !== undefined) record.explosionRadius = radius;
    kept.add('Fuse'); kept.add('ExplosionRadius'); }
  if (type === 'witch') {
    const equipment = tagValue(tag, 'Equipment', NBT.LIST);
    if (equipment?.elementType === NBT.COMPOUND && equipment.items[0]) record.held = convertItem(equipment.items[0]);
    for (const k of MOB_GEAR_NBT_KEYS) kept.add(k); // b92 entnbt92: slots 1-4, DropChances and CanPickUpLoot are kept below (mobGearNbtFields)
  }
  // Equipment / DropChances / CanPickUpLoot for the equipped mob types (the other types' slots have no live implementation: the witch's
  // potion is slot 0 above, any other stack is reported ignored) and Entity's PortalCooldown.
  if (GEAR_TYPES.has(type)) { Object.assign(record, mobGearNbtFields(tag, type, convertItem)); for (const k of MOB_GEAR_NBT_KEYS) kept.add(k); }
  else { const g = mobGearNbtFields(tag, type, convertItem); if (g.equipment || g.dropChances) { Object.assign(record, g); for (const k of MOB_GEAR_NBT_KEYS) kept.add(k); } } // b77 spdispense77: see mobGearNbtFields
  Object.assign(record, portalCooldownFields(tag)); kept.add('PortalCooldown');
  record.health = type === 'ender_crystal' ? health : Math.max(0, Math.min(type === 'wolf' && record.owner ? 20 : type === 'horse' ? record.horse.maxHealth : health, record.health)); // EntityEnderCrystal is no EntityLivingBase: its health field (5) reads no NBT
  if (type !== 'ender_crystal') { Object.assign(record, gearNbtFields(tag)); for (const k of GEAR_NBT_KEYS) kept.add(k); } // EntityLiving's keys (b83 cmdexec83, executed: a crystal drops CustomName)
  Object.assign(record, uuidFields(tag)); kept.add('UUIDMost'); kept.add('UUIDLeast');
  record.nbtDimension = tagValue(tag, 'Dimension', NBT.INT, 0); kept.add('Dimension'); // b88 entnbt88 (executed, entnbt88-reference.json nether rows): readFromNBT's getInteger, 0 when absent, in the Nether too
  const ignored = [...tag.keys()].filter(k => !kept.has(k));
  // b88 entnbt88: Rotation[1] (pitch) is no longer reported ignored: command-host.js facing sets it and the mob save keeps it (entities.js serializeOne)
  if (type === 'witch' && record.held && record.held.id !== 385) ignored.push('Equipment[0]');
  return { record, ignored };
}

// A chunk or Riding mob compound as a record: the type's own fields (above) plus Entity's UUID and a zombie or pigman's saved Attributes
// (the leader bonus and the other spawn modifiers: mob-attributes.js).
export function javaMobFromNbt(entity, options) {
  const record = javaMobFromNbtBase(entity, options);
  if (record) {
    Object.assign(record, uuidFields(entity));
    Object.assign(record, mobBaseOf(entity)); // b88 entnbt88: Dimension, Rotation pitch, OnGround, FallDistance as read (entity-base-nbt.js)
    // EntityLivingBase's Attributes (every living class; mob-attribute-list.js) and the owner / leash holder links (owner-links.js).
    const javaId = tagValue(entity, 'id', NBT.STRING, '');
    Object.assign(record, livingAttributeFields(entity, record, javaId));
    // setHealth(HealF) runs after the Attributes, so the cap is the modified maximum (probed `modEffect` bases: HealF 28 kept under maxHealth 30).
    if (Number.isFinite(record.maxHealth) && !OWN_MAX_HEALTH.has(record.type)) {
      const healF = tagValue(entity, 'HealF', NBT.FLOAT, tagValue(entity, 'Health', NBT.SHORT));
      if (Number.isFinite(healF)) record.health = Math.max(0, Math.min(healF, record.maxHealth));
      else if (!entity.has('HealF') && !entity.has('Health')) record.health = Math.max(0, record.maxHealth); // b97 entnbt97 (executed): no HealF and no Health tag sets health to the modified maximum (readEntityFromNBT)
    }
    else if (!OWN_MAX_HEALTH.has(record.type) && record.type !== 'ender_crystal' && Number.isFinite(record.health)) { // b102 entnbt102 (executed): setHealth clamps a saved HealF / Health to the constructor maximum too (Bat Health 7s reads 6, Chicken 4)
      const cap = JAVA_ATTRIBUTE_BASES[tagValue(entity, 'id', NBT.STRING, '')]?.[0]?.[1];
      if (Number.isFinite(cap)) record.health = Math.max(0, Math.min(record.health, cap));
    }
    // Wolves, slimes and horses: HealF is clamped to the maximum read from the list, then setTamed / setSlimeSize may reset the base; a slime is
    // healed to its full modified maximum (probed attributes2 `maxHealth`). mob-riding.js maxHealthOf is the live maximum afterwards.
    if (OWN_MAX_HEALTH.has(record.type)) {
      const healF = tagValue(entity, 'HealF', NBT.FLOAT, tagValue(entity, 'Health', NBT.SHORT));
      const cap = record.loadHealthCap ?? (record.type === 'wolf' ? 8 : record.type === 'horse' ? record.horse.maxHealth : Infinity);
      if (record.type === 'slime' || record.type === 'magma_cube') record.health = maxHealthOf(record, 1);
      else if (Number.isFinite(healF)) record.health = Math.max(0, Math.min(healF, cap));
      else record.health = Math.max(0, Math.min(record.health, cap));
    }
    delete record.loadHealthCap;
    // b93 entnbt93: a mob saved at Health 0 inside its animation (DeathTime 0..19) loads dying and finishes it (onDeathUpdate counts to 20); the restore needs the counter
    {
      // b94 entnbt94 (executed): deathTime is an int counted only while health is 0 (onDeathUpdate removes the mob when the count reaches exactly 20), so a Health 0 record below 20 (negative too) is dying,
      // a Health 0 record at 20 or more is an immortal corpse that counts on, a live mob keeps the value untouched, and the dragon (its own onDeathUpdate) never counts. `deathKept` is the counter the port does not run itself.
      const dt = record.deathTime ?? 0; delete record.deathTime;
      if (record.type === 'ender_crystal') { /* not living: no DeathTime */ }
      else if (record.type === 'ender_dragon') { if (dt !== 0) record.deathKept = dt; }
      else if (record.health <= 0 && dt < 20) record.death = dt;
      else if (dt !== 0) { record.deathKept = dt; if (record.health <= 0) record.death = 0; } // the immortal corpse: the port's own counter stays below 20 so the removal marker (death 20) never fires
    }
    if (OWNED_TYPES.has(record.type)) { const owned = ownerFields(entity, record.type); if (owned.owner) record.ownerUuid = owned.ownerUuid; }
    const holder = record.leash?.holder === 'player' ? leashHolderUuid(entity) : undefined;
    if (holder) record.leash = { ...record.leash, holderUuid: holder };
  }
  return record;
}
