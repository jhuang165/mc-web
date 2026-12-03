// In-flight projectile entities <-> Java 1.7.10 chunk NBT (EntityList ids Snowball, ThrownEnderpearl, ThrownPotion, ThrownExpBottle, Arrow,
// Fireball, SmallFireball, WitherSkull, EyeOfEnderSignal, FireworksRocketEntity).
// Layouts and read-back come from public/research/projectile-nbt-reference.json (tools/probes/ProjectileNbtProbe.java, which writes each
// entity with Entity.writeToNBTOptional and reads it with EntityList.createEntityFromNBT); src/projectile-nbt.test.js replays them.
// Notes: public/research/projectile-nbt.md. EntityEgg and EntityFishHook have no EntityList id (the native writeToNBTOptional returns
// false for an egg; the bobber class is not registered), so neither is converted.
import { NBT } from './nbt.js';
import { nbtGet } from './nbt-get.js';
import { fromOriginal, toOriginal } from './block-registry.js';
import { ITEM_FIREWORK_ROCKET, normalizeFireworks } from './fireworks.js';
import { keptBaseImport } from './entity-base-nbt.js'; // b88 entnbt88

// EntityList id -> the browser list that holds the record ('projectiles' = Projectiles.serialize, 'arrows' = Arrows.serialize,
// 'thrownPotions' = WitchPotions.serialize, which also holds the player's potions and bottles o' enchanting; 'fireballs' = the blaze/ghast
// fireballs and wither skulls (fireballs.js serialize, main.js `active.fireballs`); 'eyes' / 'rockets' = EyesOfEnder / FireworkRockets).
export const JAVA_PROJECTILES = Object.freeze({
  Snowball: 'projectiles', ThrownEnderpearl: 'projectiles', ThrownPotion: 'thrownPotions', ThrownExpBottle: 'thrownPotions', Arrow: 'arrows',
  Fireball: 'fireballs', SmallFireball: 'fireballs', WitherSkull: 'fireballs', EyeOfEnderSignal: 'eyes', FireworksRocketEntity: 'rockets',
});
export const IMPORT_PROJECTILE_LIMIT = { projectiles: 256, thrownPotions: 256, arrows: 300, fireballs: 128, eyes: 64, rockets: 128 }; // Arrows.load keeps 300
// The browser fireball record kinds by EntityList id, and back.
const FIREBALL_KINDS = { Fireball: 'fireball', SmallFireball: 'smallFireball', WitherSkull: 'witherSkull' };
const FIREBALL_IDS = Object.fromEntries(Object.entries(FIREBALL_KINDS).map(([id, kind]) => [kind, id]));
// EntityThrowable.ownerName is a player name; the single player here is the only owner a thrown pearl or potion can have.
export const PLAYER_OWNER_NAME = 'Player';
const ITEM_POTION = 373;

const numbers = (map, key, type, n) => {
  const list = nbtGet(map, key, NBT.LIST);
  return list?.elementType === type && list.items.length === n && list.items.every(Number.isFinite) ? list.items : null;
};
const tag = (type, value) => ({ type, value });
const byte = (v) => tag(NBT.BYTE, (v << 24) >> 24), short = (v) => tag(NBT.SHORT, (v << 16) >> 16), int = (v) => tag(NBT.INT, v | 0), str = (v) => tag(NBT.STRING, v);
const potionStack = (damage) => tag(NBT.COMPOUND, new Map([['id', short(ITEM_POTION)], ['Count', byte(1)], ['Damage', short(damage)]]));

// Entity NBT -> { list, record } for the browser save, or { lost } with the reason (the caller tallies `${id} (reason)`).
// `convertItem` turns an item compound into a browser stack (the importer's own, which tallies lost items); `dimension` tags a fireball with
// the dimension it flies in (the browser keeps one `fireballs` list for the active world).
// b88 entnbt88: every record also takes the Entity keys no projectile update changes but the cooldown (entity-base-nbt.js keptBaseImport: Air, UUID, PortalCooldown,
// Dimension; executed, entnbt88-reference.json Arrow and Snowball rows).
export function javaProjectileFromNbt(entity, options) {
  const made = projectileRecordOf(entity, options);
  if (made.record) Object.assign(made.record, keptBaseImport(entity));
  return made;
}
function projectileRecordOf(entity, { shiftX = 0, shiftZ = 0, convertItem = null, dimension = 0 } = {}) {
  const id = nbtGet(entity, 'id', NBT.STRING, ''), list = JAVA_PROJECTILES[id], pos = numbers(entity, 'Pos', NBT.DOUBLE, 3);
  if (!list || !pos) return { lost: 'unusable' };
  // Entity.readFromNBT zeroes a motion component beyond 10.
  const motion = (numbers(entity, 'Motion', NBT.DOUBLE, 3) ?? [0, 0, 0]).map((v) => (Math.abs(v) > 10 ? 0 : v)), rotation = numbers(entity, 'Rotation', NBT.FLOAT, 2) ?? [0, 0];
  const base = { x: pos[0] + shiftX, y: pos[1], z: pos[2] + shiftZ, mx: motion[0], my: motion[1], mz: motion[2], yaw: rotation[0], pitch: rotation[1] };
  // EntityThrowable.readEntityFromNBT: ownerName (an empty name is null). A named owner is the local player.
  const owned = String(nbtGet(entity, 'ownerName', NBT.STRING, '')).length > 0;
  // b80 fluids80: Entity.readFromNBT's Fire counter of a snowball, pearl (b81: or thrown potion and bottle) (it burns on in Projectiles.step; a throwable never moves with moveEntity, so it never rests below 0).
  const thrownFire = nbtGet(entity, 'Fire', NBT.SHORT, 0), burning = thrownFire !== 0 ? { fire: thrownFire } : {}; // b84 cmdfix84: the raw short (a negative one too: sa.C leaves it, writeToNBT gives it back)
  if (id === 'Snowball') return { list, record: { ...base, ...(owned ? {} : { dispensed: true }), ...burning } }; // b90 credit90: an empty ownerName is a null thrower (b89 dispensed ball); a named one keeps the player's hit
  // EntityEnderPearl.onImpact only teleports an EntityPlayerMP thrower; a pearl without one loads and just dies on impact (pearl-player.js).
  if (id === 'ThrownEnderpearl') return { list, record: { ...base, kind: 'enderPearl', ...(owned ? { owner: 'player' } : {}), ...burning } };
  if (FIREBALL_KINDS[id]) {
    // EntityFireball.readEntityFromNBT: the "direction" list is the motion (a missing list is setDead); the acceleration, the shooter and
    // EntityWitherSkull's dangerous flag are not saved, so a loaded ball has acceleration 0 and no owner. ExplosionPower (EntityLargeFireball,
    // read only when numeric) defaults to 1.
    const direction = numbers(entity, 'direction', NBT.DOUBLE, 3);
    if (!direction) return { lost: 'no direction' };
    const power = nbtGet(entity, 'ExplosionPower', NBT.INT);
    // b92 entnbt92: EntityFireball.readEntityFromNBT (ze.a, bytecode-read) takes xTile/yTile/zTile (shorts), inTile (byte & 255) and inGround (byte == 1); a tag without them reads 0
    // (a fresh ball is -1, -1, -1, 0 and false). A ball that is not the fresh default keeps its tile; Fireballs.stick runs the in-ground update (a missing block lets go on the first update).
    const tileRaw = [nbtGet(entity, 'xTile', NBT.SHORT, 0), nbtGet(entity, 'yTile', NBT.SHORT, 0), nbtGet(entity, 'zTile', NBT.SHORT, 0)], orig = nbtGet(entity, 'inTile', NBT.BYTE, 0) & 255;
    const grounded = nbtGet(entity, 'inGround', NBT.BYTE, 0) === 1, fresh = tileRaw.every((v) => v === -1) && orig === 0 && !grounded;
    const block = fresh ? null : fromOriginal(orig, 0), tileFields = fresh ? {} : { tile: { x: tileRaw[0] + shiftX, y: tileRaw[1], z: tileRaw[2] + shiftZ, id: block && block.id <= 255 ? block.id : -1, orig }, ...(grounded ? { inGround: true } : {}) };
    return { list, record: { ...tileFields, kind: FIREBALL_KINDS[id], x: base.x, y: base.y, z: base.z, vx: direction[0], vy: direction[1], vz: direction[2], ax: 0, ay: 0, az: 0,
      ...(id === 'Fireball' ? { power: Number.isFinite(power) ? power : 1 } : {}), rotation, dimension, ...(nbtGet(entity, 'Fire', NBT.SHORT, 0) !== 0 ? { fire: nbtGet(entity, 'Fire', NBT.SHORT, 0) } : {}) } }; // b84 cmdfix84: Fire (setFire(1) lifts it to 20 on the first update) // b81 render81: Entity.readFromNBT's Rotation, which RenderWitherSkull draws (b82 fireext82: every fireball keeps it)
  }
  if (id === 'EyeOfEnderSignal') {
    // EntityEnderEye.readEntityFromNBT is empty: the target (0, 0, 0 of the Java world, moved with the import), the age and the
    // shatter-or-drop flag keep their defaults, so the eye flies for 80 ticks towards that block and shatters.
    return { list, record: { x: base.x, y: base.y, z: base.z, px: base.x, py: base.y, pz: base.z, vx: motion[0], vy: motion[1], vz: motion[2],
      yaw: base.yaw, pitch: base.pitch, prevYaw: base.yaw, prevPitch: base.pitch, tx: shiftX, ty: 0, tz: shiftZ, age: 0, drops: false, ...burning } }; // b82 fireext82: Entity's Fire (the eye never moves with moveEntity, so it never rests below 0)
  }
  if (id === 'FireworksRocketEntity') {
    // EntityFireworkRocket.readEntityFromNBT: Life and LifeTime (ints, 0 when absent) and FireworksItem when it loads as a stack.
    const item = nbtGet(entity, 'FireworksItem', NBT.COMPOUND), stack = item && convertItem ? convertItem(item, { allowEmpty: true, keepCount: true }) : null; // b105 entnbt105 (executed): the rocket's item keeps Count 0 and 9 as read
    const fireworks = stack?.id === ITEM_FIREWORK_ROCKET ? normalizeFireworks(stack.fireworks) : null;
    // b82 fireext82: Entity's Fire as saved; a rocket's moveEntity rests it at -1 out of fire, so any value loads (the next fire block lights it from -1 to 0: setFire(8))
    const rocketFire = nbtGet(entity, 'Fire', NBT.SHORT, 0);
    return { list, record: { x: base.x, y: base.y, z: base.z, px: base.x, py: base.y, pz: base.z, mx: base.mx, my: base.my, mz: base.mz, ...(Number.isInteger(rocketFire) && rocketFire !== 0 ? { fire: rocketFire } : {}),
      yaw: base.yaw, pitch: base.pitch, prevYaw: base.yaw, prevPitch: base.pitch, life: nbtGet(entity, 'Life', NBT.INT, 0), lifetime: nbtGet(entity, 'LifeTime', NBT.INT, 0),
      ...(stack ? { stack: { ...stack, id: stack.id, count: Number.isInteger(stack.count) ? stack.count : 1, damage: stack.damage ?? 0, ...(fireworks ? { fireworks } : {}) } } : {}) } }; // b106 entnbt106: the whole loaded stack (rawForms, extraRaw) so the item tag is saved as read
  }
  // b81 throwfire81: an EntityPotion or EntityExpBottle is an EntityThrowable too, so its Fire short loads and burns on (witch-potions.js load).
  if (id === 'ThrownExpBottle') return { list, record: { ...base, kind: 'expBottle', damage: 0, ticks: 0, ...(owned ? { owner: 'player' } : {}), ...burning } };
  if (id === 'ThrownPotion') {
    // EntityPotion.readEntityFromNBT: the Potion item compound, or the legacy int potionValue when it is absent.
    const stack = nbtGet(entity, 'Potion', NBT.COMPOUND);
    let damage;
    if (stack) {
      if (nbtGet(stack, 'id', NBT.SHORT, 0) !== ITEM_POTION) return { lost: 'not a potion item' };
      damage = nbtGet(stack, 'Damage', NBT.SHORT, 0);
    } else damage = nbtGet(entity, 'potionValue', NBT.INT, 0);
    if (!Number.isInteger(damage) || damage < 0) return { lost: 'negative damage' };
    return { list, record: { ...base, damage, ticks: 0, ...(owned ? { owner: 'player' } : {}), ...burning } };
  }
  // EntityArrow.readEntityFromNBT: xTile/yTile/zTile (shorts), life (short), inTile/inData/shake/inGround (bytes), pickup (byte, or the
  // legacy boolean "player"), damage (double, default 2) and Entity's Fire. The shooter is not saved.
  const inGround = nbtGet(entity, 'inGround', NBT.BYTE, 0) === 1;
  const tile = [nbtGet(entity, 'xTile', NBT.SHORT, -1), nbtGet(entity, 'yTile', NBT.SHORT, -1), nbtGet(entity, 'zTile', NBT.SHORT, -1)];
  const unset = tile[0] === -1 && tile[1] === -1 && tile[2] === -1; // the native default; any other triple is a block position (Java coordinates can be negative)
  let inTile = 0, inData = 0, stuck = inGround;
  if (inGround) {
    const block = fromOriginal(nbtGet(entity, 'inTile', NBT.BYTE, 0) & 255, nbtGet(entity, 'inData', NBT.BYTE, 0));
    if (block && block.id <= 255) { inTile = block.id; inData = block.meta; } else stuck = false; // a block this port lacks: the arrow falls on
  }
  const pickup = nbtGet(entity, 'pickup', NBT.BYTE) ?? (nbtGet(entity, 'player', NBT.BYTE) !== undefined ? (nbtGet(entity, 'player', NBT.BYTE) ? 1 : 0) : 0);
  const fire = nbtGet(entity, 'Fire', NBT.SHORT, 0);
  return { list, record: { ...base,
    xTile: unset ? -1 : Math.max(-1, tile[0] + shiftX), yTile: tile[1], zTile: unset ? -1 : Math.max(-1, tile[2] + shiftZ),
    life: Math.max(0, nbtGet(entity, 'life', NBT.SHORT, 0)), inTile, inData, shake: nbtGet(entity, 'shake', NBT.BYTE, 0) & 255, inGround: stuck, pickup: Math.max(0, Math.min(2, pickup)),
    damage: nbtGet(entity, 'damage', NBT.DOUBLE) ?? 2, ...(fire !== 0 ? { fire } : {}) } }; // b84 cmdfix84: raw Fire
}

// Browser record -> { id, fields } (Entity's own fields are added by the exporter), or null for a record Java cannot hold: an egg
// has no EntityList id, and a pearl or potion needs nothing more. `ox`/`oz` are the export's block origin; `itemNbt(stack)` writes a
// rocket's FireworksItem (the exporter's stackNbt, a Map or null).
export function javaProjectileToNbt(list, e, { ox = 0, oz = 0, itemNbt = null } = {}) {
  const owner = e.owner === 'player' ? PLAYER_OWNER_NAME : '';
  // EntityThrowable.writeEntityToNBT: xTile/yTile/zTile (shorts, -1 unset), inTile (byte), shake and inGround (bytes), ownerName.
  const throwable = () => ({ xTile: short(-1), yTile: short(-1), zTile: short(-1), inTile: byte(0), shake: byte(0), inGround: byte(0), ownerName: str(owner) });
  if (list === 'projectiles') {
    if (e.kind === 'egg') return null;
    if (e.kind === 'enderPearl') return { id: 'ThrownEnderpearl', fields: throwable() };
    return { id: 'Snowball', fields: { ...throwable(), ownerName: str(e.dispensed ? '' : PLAYER_OWNER_NAME) } }; // b90 credit90: only a dispensed ball has no thrower; the player's own snowball keeps its ownerName so a round trip does not make it ownerless
  }
  if (list === 'thrownPotions') {
    if (e.kind === 'expBottle') return { id: 'ThrownExpBottle', fields: throwable() };
    return Number.isInteger(e.damage) ? { id: 'ThrownPotion', fields: { ...throwable(), Potion: potionStack(e.damage) } } : null;
  }
  if (list === 'fireballs') {
    // EntityFireball.writeEntityToNBT: xTile/yTile/zTile (shorts, -1), inTile and inGround (bytes), direction (the motion); EntityLargeFireball
    // adds ExplosionPower (int). The acceleration, the shooter and the wither skull's dangerous flag are not saved.
    const id = FIREBALL_IDS[e.kind];
    if (!id || ![e.vx, e.vy, e.vz].every(Number.isFinite)) return null;
    const t = e.tile && [e.tile.x, e.tile.y, e.tile.z].every(Number.isInteger) ? e.tile : null, tOrig = t ? (Number.isInteger(t.orig) ? t.orig : t.id >= 0 ? toOriginal(t.id, 0)?.[0] ?? 0 : 0) : 0; // b92 entnbt92: ze.b writes the stored tile and block id
    return { id, fields: { xTile: short(t ? t.x + ox : -1), yTile: short(t ? t.y : -1), zTile: short(t ? t.z + oz : -1), inTile: byte(tOrig), inGround: byte(t && e.inGround === true ? 1 : 0),
      direction: tag(NBT.LIST, { elementType: NBT.DOUBLE, items: [e.vx, e.vy, e.vz] }), ...(id === 'Fireball' ? { ExplosionPower: int(Number.isInteger(e.power) ? e.power : 1) } : {}),
      // b81 render81: a wither skull's saved rotation as Entity.writeToNBT's Rotation (replaces the exporter's record yaw/pitch, which fireball records lack); b82 fireext82: every fireball.
      ...(Array.isArray(e.rotation) && e.rotation.length === 2 && e.rotation.every(Number.isFinite) ? { Rotation: tag(NBT.LIST, { elementType: NBT.FLOAT, items: e.rotation.map(Math.fround) }) } : {}) } };
  }
  if (list === 'eyes') return { id: 'EyeOfEnderSignal', fields: {} }; // EntityEnderEye saves nothing of its own
  if (list === 'rockets') {
    const fields = { Life: int(e.life ?? 0), LifeTime: int(e.lifetime ?? 0) }, item = e.stack && itemNbt ? itemNbt({ ...e.stack, count: Number.isInteger(e.stack.count) ? e.stack.count : 1 }) : null;
    if (item) fields.FireworksItem = tag(NBT.COMPOUND, item);
    return { id: 'FireworksRocketEntity', fields };
  }
  if (list === 'arrows') {
    // EntityArrow.writeEntityToNBT: tile shorts, life, inTile/inData/shake/inGround/pickup (bytes), damage (double).
    const stuck = e.inGround === true, original = stuck ? toOriginal(e.inTile, e.inData) : null;
    const where = e.xTile >= 0 && e.zTile >= 0;
    return { id: 'Arrow', fields: {
      xTile: short(where ? e.xTile + ox : -1), yTile: short(where ? e.yTile : -1), zTile: short(where ? e.zTile + oz : -1), life: short(e.life ?? 0),
      inTile: byte(original ? original[0] : 0), inData: byte(original ? original[1] : 0), shake: byte(e.shake ?? 0), inGround: byte(stuck && original ? 1 : 0),
      pickup: byte(e.pickup ?? 0), damage: tag(NBT.DOUBLE, Number.isFinite(e.damage) ? e.damage : 2) } };
  }
  return null;
}
