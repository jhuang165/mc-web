// b104 abilities104: Minecraft.middleClickMouse (bao.ao, 1.7.10) for an entity hit. Bytecode-read:
//  - the entity branch needs capabilities.isCreativeMode (S39 on a multiplayer client): otherwise nothing happens (no block pick either);
//  - EntityPainting (tb) -> painting; EntityLeashKnot (su) -> lead; EntityItemFrame (st) -> its displayed stack (item, damage, "checkNBT" true: the slot match is item + damage)
//    or the item frame when empty; EntityMinecart (xl) by getMinecartType: 2 furnace, 1 chest, 3 TNT, 5 hopper, 6 command block, anything else (0, 4 spawner) the plain minecart;
//    EntityBoat (xi) -> boat; any other entity: the spawn egg whose damage is EntityList.getEntityID(entity) (exact class), only when that id has an egg in EntityList.entityEggs, else nothing
//    (players, items, arrows, the wither, the dragon, golems...).
//  - InventoryPlayer.func_146030_a(item, damage, checkNBT, creative) then runs (inventory.pick), and a creative pick always sends the hotbar slot packet.
import { PAINTING_ITEM, FRAME_ITEM } from "./hanging.js";
import { LEAD_ITEM } from "./horse-gear.js";
import { BOAT_ITEM } from "./boats.js";
import { ITEM_FURNACE_CART, ITEM_TNT_CART, ITEM_HOPPER_CART, ITEM_COMMAND_CART } from "./cart-variants.js";
import { ITEM_SPAWN_EGG, SPAWN_EGGS } from "./spawn-eggs.js";
import { SUMMONABLE } from "./commands.js";
import { EMPTY_CART_ITEM, CHEST_CART_ITEM } from "./vehicle-simulation.js";

const CART_ITEMS = { 1: CHEST_CART_ITEM, 2: ITEM_FURNACE_CART, 3: ITEM_TNT_CART, 5: ITEM_HOPPER_CART, 6: ITEM_COMMAND_CART };
let eggByType = null;
const eggDamageOfType = (type) => {
  if (!eggByType) {
    const eggs = new Map(SPAWN_EGGS.map((e) => [e.entity, e.damage]));
    eggByType = new Map(Object.entries(SUMMONABLE).filter(([name]) => eggs.has(name)).map(([name, type]) => [type, eggs.get(name)]));
  }
  return eggByType.get(type) ?? null;
};

/** The stack the pick is for, `{ id, damage, raw }` (damage undefined: any stack of the item matches), or null for an entity that gives nothing. */
export function entityPickStack(e) {
  if (!e || typeof e !== "object") return null;
  if (e.kind === "painting") return { id: PAINTING_ITEM };
  if (e.kind === "knot" || e.knotRef || e.type === "leash_knot") return { id: LEAD_ITEM };
  if (e.kind === "frame") return e.item?.id ? { id: e.item.id, damage: e.item.damage | 0, raw: e.item.rawDamage } : { id: FRAME_ITEM };
  if (e.boat) return { id: BOAT_ITEM };
  if (typeof e.type === "number") return { id: CART_ITEMS[e.type] ?? EMPTY_CART_ITEM };
  if (typeof e.type === "string") { const damage = eggDamageOfType(e.type); return damage === null ? null : { id: ITEM_SPAWN_EGG, damage }; }
  return null;
}

/** Which entity the crosshair holds, from main.js's aimed* variables (each `{ entity | cart | vehicle }`), nearest-first has already been decided by the aiming code. */
export function aimedPickEntity({ aimedEntity, aimedCart, aimedHanging, aimedRemoteMob, aimedRemoteVeh, aimedRemotePlayer }) {
  if (aimedEntity) return aimedEntity.entity;
  if (aimedCart) return aimedCart.cart;
  if (aimedHanging) return aimedHanging.entity;
  if (aimedRemoteMob) return aimedRemoteMob.entity;
  if (aimedRemoteVeh) return aimedRemoteVeh.vehicle;
  return aimedRemotePlayer ? {} : null; // another player is an entity hit with no item: the click does nothing
}

/** The pick as a closure for `inventory.pick`, or null when nothing happens (no capability flag, or an entity with no item). */
export function entityPickAction(inventory, entity, creativeFlag) {
  const s = creativeFlag ? entityPickStack(entity) : null;
  return s ? () => inventory.pick(s.id, true, s.damage, s.raw) : null;
}
