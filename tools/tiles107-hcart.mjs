// b107 tiles107: hopper-cart scenarios (EntityMinecartHopper xr / EntityMinecartChest xm joined with the Hopper104Probe tile world), shared by tools/verify-tiles107.mjs
// (native Tiles107Probe run) and src/tiles107-b107.test.js. Rail row at y 2 over stone at y 1; the cart at (1, 2, 1) so "above" is (1, 3, 1).
// Slot count convention as tiles104-hopper.mjs: 0 is an empty slot, -999 a size 0 stack, any other count is the raw stack size (65, 127 and -1 included).
const CHEST = 54, FURNACE = 61, DISPENSER = 23, HOPPER = 154, BREWING = 117, STONE = 1, RAIL = 66, ACTIVATOR = 157;
const IRON = 265, COAL = 263, STICK = 280, SNOW = 332, SWORD = 276, POTION = 373;
const fill = (x, y, z, items) => items.map(([item, count, damage = 0], slot) => [x, y, z, slot, item, count, damage]);
const cfill = (id, items) => items.map(([item, count, damage = 0], slot) => [id, slot, item, count, damage]);
const list = [];
function scenario(name, { ticks = 60, set = [], slots = [], carts = [], cslots = [], entities = [], events = [] }) {
  const lines = [...set.map((v) => `set ${v.join(" ")}`), ...slots.map((v) => `slot ${v.join(" ")}`), ...carts.map((v) => `cart ${v.join(" ")}`),
    ...cslots.map((v) => `cslot ${v.join(" ")}`), ...entities.map((v) => `entity ${v.join(" ")}`), ...events.map((v) => `event ${v.join(" ")}`)];
  list.push({ name, ticks, set, slots, carts, cslots, entities, events, lines });
}
const base = [[1, 1, 1, STONE, 0], [1, 2, 1, RAIL, 0]];
const over = (id, meta = 2, extra = []) => [...base, [1, 3, 1, id, meta], ...extra];
const cart = (kind = "hopper") => [["a", kind, 1, 2, 1]];
const RAW = [[IRON, 65], [COAL, 127], [STICK, 2], [SNOW, 100], [SWORD, 1]];

// ---- pull from above (the cart's suck: TileEntityHopper.suckItemsIntoHopper over the cart)
scenario("above-chest", { set: over(CHEST), slots: fill(1, 3, 1, RAW), carts: cart() });
scenario("above-chest-negative", { set: over(CHEST), slots: fill(1, 3, 1, [[IRON, -1], [COAL, -999], [STICK, 3], [IRON, 4]]), carts: cart() });
scenario("above-double-chest", { set: over(CHEST, 2, [[2, 3, 1, CHEST, 2]]), slots: [...fill(1, 3, 1, [[IRON, 65], [COAL, 3]]), ...fill(2, 3, 1, [[IRON, 127], [STICK, 5]])], carts: cart() });
scenario("above-double-chest-far-half", { set: over(CHEST, 2, [[0, 3, 1, CHEST, 2]]), slots: [...fill(1, 3, 1, [[IRON, 2]]), ...fill(0, 3, 1, [[COAL, 127], [STICK, 5]])], carts: cart() });
scenario("above-furnace", { set: over(FURNACE), slots: fill(1, 3, 1, [[IRON, 65], [COAL, 127], [STICK, 2]]), carts: cart() });
scenario("above-furnace-bucket-fuel", { set: over(FURNACE), slots: fill(1, 3, 1, [[IRON, 4], [325, 3], [0, 0]]), carts: cart() });
scenario("above-hopper-down", { set: over(HOPPER, 0), slots: fill(1, 3, 1, [[IRON, 65], [COAL, 127], [STICK, 2]]), carts: cart() });
scenario("above-hopper-side", { set: over(HOPPER, 5), slots: fill(1, 3, 1, [[IRON, 65], [COAL, 127], [STICK, 2]]), carts: cart() });
scenario("above-brewing", { set: over(BREWING, 0), slots: fill(1, 3, 1, [[POTION, 65], [IRON, 127], [POTION, 2], [STICK, 3]]), carts: cart() });
const BOTTLE = 374;
scenario("above-brewing-partial-merge", { set: over(BREWING, 0), slots: fill(1, 3, 1, [[BOTTLE, 65], [BOTTLE, 3], [POTION, 1], [STICK, 2]]), carts: cart(), cslots: cfill("a", [[BOTTLE, 40], [BOTTLE, 64], [STICK, 1]]) });
scenario("above-brewing-hopper-block", { set: [[1, 2, 1, HOPPER, 0], [1, 3, 1, BREWING, 0], [1, 1, 1, CHEST, 2]], slots: fill(1, 3, 1, [[BOTTLE, 65], [BOTTLE, 127], [POTION, 1], [STICK, 2]]) });
scenario("above-dispenser", { set: over(DISPENSER, 1), slots: fill(1, 3, 1, [[IRON, 65], [COAL, 127], [STICK, 2], [SNOW, 100], [SWORD, 1], [IRON, 3]]), carts: cart() });
scenario("above-chest-into-chest-cart", { set: over(CHEST), slots: fill(1, 3, 1, RAW), carts: cart("chest") });
scenario("above-chest-into-merge-cart", { set: over(CHEST), slots: fill(1, 3, 1, [[IRON, 65], [IRON, 3], [COAL, 70]]), carts: cart(), cslots: cfill("a", [[IRON, 64], [IRON, 65], [COAL, 64], [COAL, 9], [STICK, 1]]) });
scenario("above-chest-cart-full", { set: over(CHEST), slots: fill(1, 3, 1, [[IRON, 65], [COAL, 2]]), carts: cart(), cslots: cfill("a", [[IRON, 64], [IRON, 64], [IRON, 64], [IRON, 64], [COAL, 64]]) });
scenario("above-chest-cart-one-room", { set: over(CHEST), slots: fill(1, 3, 1, [[IRON, 65], [COAL, 5]]), carts: cart(), cslots: cfill("a", [[IRON, 65], [IRON, 65], [IRON, 64], [IRON, 64], [COAL, 63]]) });
scenario("above-chest-cart-size0", { set: over(CHEST), slots: fill(1, 3, 1, [[IRON, 5]]), carts: cart(), cslots: cfill("a", [[IRON, -999], [COAL, -1], [IRON, 127]]) });
scenario("above-air-no-pull", { set: base, carts: cart(), cslots: cfill("a", [[IRON, 3]]) });
scenario("above-chest-closed", { set: over(CHEST, 2, [[1, 4, 1, STONE, 0]]), slots: fill(1, 3, 1, [[IRON, 65]]), carts: cart() });
// ---- cooldown timing: a late fill, a partly full target, a refill after the chest ran empty
scenario("above-chest-late", { ticks: 40, set: over(CHEST), carts: cart(), events: [[10, "slot", 1, 3, 1, 0, IRON, 9, 0]] });
// ---- the powered activator rail lock (xr.a(III Z): enabled = !powered; the cooldown stops with it)
// The rail is powered by a lit redstone torch under a stone block beside it (strong power into the block, indirect power into the rail): `TORCH_ON` places it, `air` removes it.
const TORCH = 76, power = [[2, 2, 1, STONE, 0], [2, 0, 1, STONE, 0]];
scenario("activator-lock", { ticks: 50, set: [...over(CHEST), ...power], slots: fill(1, 3, 1, RAW), carts: cart(), events: [[6, "place", 1, 2, 1, ACTIVATOR, 0], [8, "place", 2, 1, 1, TORCH, 5], [30, "air", 2, 1, 1]] });
scenario("activator-powered-start", { ticks: 40, set: [[1, 1, 1, STONE, 0], [1, 2, 1, ACTIVATOR, 8], [1, 3, 1, CHEST, 2], ...power, [2, 1, 1, TORCH, 5]], slots: fill(1, 3, 1, RAW), carts: cart(), events: [[20, "air", 2, 1, 1]] });
scenario("activator-unpowered", { ticks: 30, set: [[1, 1, 1, STONE, 0], [1, 2, 1, ACTIVATOR, 0], [1, 3, 1, CHEST, 2]], slots: fill(1, 3, 1, RAW), carts: cart() });
scenario("activator-lock-mid-cooldown", { ticks: 30, set: [[1, 1, 1, STONE, 0], [1, 2, 1, ACTIVATOR, 0], [1, 3, 1, CHEST, 2], ...power], slots: fill(1, 3, 1, RAW), carts: cart(), events: [[2, "place", 2, 1, 1, TORCH, 5], [15, "air", 2, 1, 1]] });
// ---- a hopper block under the rail pulls from the cart (func_145893_b entity search); the hopper's own facing pushes onward
const under = (meta, extra = []) => [[1, 2, 1, RAIL, 0], [1, 1, 1, HOPPER, meta], ...extra];
scenario("below-hopper-pulls-chest-cart", { set: under(0, [[1, 0, 1, CHEST, 2]]), carts: cart("chest"), cslots: cfill("a", [[IRON, 65], [COAL, 127], [STICK, 2], [SNOW, 100]]) });
scenario("below-hopper-pulls-hopper-cart", { set: under(0, [[1, 0, 1, CHEST, 2]]), carts: cart(), cslots: cfill("a", [[IRON, 65], [COAL, 127], [STICK, 2], [SNOW, 100], [SWORD, 1]]) });
scenario("below-hopper-side-pulls-cart", { set: under(5, [[2, 1, 1, CHEST, 2]]), carts: cart(), cslots: cfill("a", [[IRON, 65], [COAL, 127], [STICK, 2]]) });
scenario("below-hopper-negative", { set: under(0, [[1, 0, 1, CHEST, 2]]), carts: cart("chest"), cslots: cfill("a", [[IRON, -1], [COAL, -999], [STICK, 3]]) });
scenario("below-hopper-full-chest", { set: under(0, [[1, 0, 1, CHEST, 2]]), slots: fill(1, 0, 1, Array.from({ length: 27 }, () => [SNOW, 64])), carts: cart(), cslots: cfill("a", [[IRON, 65], [COAL, 5]]) });
scenario("below-hopper-powered", { ticks: 40, set: under(8, [[1, 0, 1, CHEST, 2]]), carts: cart(), cslots: cfill("a", [[IRON, 65], [COAL, 5]]), events: [[20, "place", 1, 1, 1, HOPPER, 0]] });
// ---- the whole chain: chest -> hopper cart -> hopper -> chest
scenario("chain-chest-cart-hopper-chest", { ticks: 90, set: over(CHEST, 2, [[1, 1, 1, HOPPER, 0], [1, 0, 1, CHEST, 2]]).filter((s) => !(s[0] === 1 && s[1] === 1 && s[2] === 1 && s[3] === STONE)), slots: fill(1, 3, 1, RAW), carts: cart() });
scenario("chain-chest-chestcart-hopper", { ticks: 90, set: [[1, 2, 1, RAIL, 0], [1, 3, 1, CHEST, 2], [1, 1, 1, HOPPER, 0], [1, 0, 1, CHEST, 2]], carts: cart("chest"), cslots: cfill("a", [[IRON, 65], [COAL, 127], [STICK, 2]]) });
export const hcartScenarios = list;
