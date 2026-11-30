// b104 tiles104: hopper scenarios with stacks above the item maximum (65, 127), shared by tools/verify-tiles104.mjs (native HopperProbe run) and src/tiles104-b104.test.js.
// Slot count convention as neg-stacks3-hopper.mjs: 0 is an empty slot, any other count is the stack size.
const CHEST = 54, FURNACE = 61, DISPENSER = 23, DROPPER = 158, HOPPER = 154;
const IRON = 265, COAL = 263, STICK = 280, SNOW = 332, SWORD = 276;
const fill = (x, y, z, items) => items.map(([item, count, damage = 0], slot) => [x, y, z, slot, item, count, damage]);
const list = [];
function scenario(name, { ticks = 40, set = [], slots = [], entities = [], events = [] }) {
  const lines = [...set.map((v) => `set ${v.join(" ")}`), ...slots.map((v) => `slot ${v.join(" ")}`), ...entities.map((v) => `entity ${v.join(" ")}`), ...events.map((v) => `event ${v.join(" ")}`)];
  list.push({ name, ticks, set, slots, entities, events, lines });
}
scenario("push-over-chest", { ticks: 60, set: [[1, 3, 1, HOPPER, 0], [1, 2, 1, CHEST, 2]], slots: fill(1, 3, 1, [[IRON, 65], [COAL, 127], [STICK, 2], [SNOW, 100]]) });
scenario("push-over-into-same", { ticks: 60, set: [[1, 3, 1, HOPPER, 0], [1, 2, 1, CHEST, 2]], slots: [...fill(1, 3, 1, [[IRON, 65], [IRON, 3]]), ...fill(1, 2, 1, [[IRON, 64], [IRON, 65], [SNOW, 16], [SNOW, 70]])] });
scenario("pull-over-chest", { ticks: 60, set: [[1, 2, 1, HOPPER, 0], [1, 3, 1, CHEST, 2]], slots: fill(1, 3, 1, [[IRON, 65], [COAL, 127], [SNOW, 100], [SWORD, 1]]) });
scenario("pull-into-over-hopper", { ticks: 50, set: [[1, 2, 1, HOPPER, 0], [1, 3, 1, CHEST, 2]], slots: [...fill(1, 3, 1, [[IRON, 6], [IRON, 3]]), ...fill(1, 2, 1, [[IRON, 65], [IRON, 127]])] });
scenario("horizontal-over-chest", { ticks: 40, set: [[1, 1, 1, HOPPER, 5], [2, 1, 1, CHEST, 2]], slots: [...fill(1, 1, 1, [[IRON, 65], [COAL, 127]]), ...fill(2, 1, 1, [[IRON, 65]])] });
scenario("over-into-dropper", { ticks: 40, set: [[1, 1, 1, HOPPER, 5], [2, 1, 1, DROPPER, 3]], slots: fill(1, 1, 1, [[IRON, 65], [COAL, 127], [STICK, 2]]) });
scenario("over-into-dispenser", { ticks: 40, set: [[1, 1, 1, HOPPER, 5], [2, 1, 1, DISPENSER, 3]], slots: [...fill(1, 1, 1, [[IRON, 65], [STICK, 2]]), ...fill(2, 1, 1, [[IRON, 65]])] });
scenario("over-furnace-input", { ticks: 40, set: [[1, 3, 1, HOPPER, 0], [1, 2, 1, FURNACE, 2]], slots: [...fill(1, 3, 1, [[IRON, 65], [COAL, 3]]), ...fill(1, 2, 1, [[IRON, 65]])] });
scenario("over-furnace-side-fuel", { ticks: 40, set: [[1, 1, 1, HOPPER, 5], [2, 1, 1, FURNACE, 4]], slots: [...fill(1, 1, 1, [[COAL, 65], [COAL, 127], [COAL, 2]]), ...fill(2, 1, 1, [[0, 0], [COAL, 65]])] });
scenario("over-furnace-output-pull", { ticks: 50, set: [[1, 2, 1, HOPPER, 0], [1, 3, 1, FURNACE, 2]], slots: fill(1, 3, 1, [[IRON, 2], [COAL, 65], [IRON, 127]]) });
scenario("pickup-merge-over", { ticks: 40, set: [[1, 1, 1, HOPPER, 0]], slots: fill(1, 1, 1, [[IRON, 65], [COAL, 127], [SNOW, 100]]), entities: [[1.5, 2.2, 1.5, IRON, 4, 0], [1.5, 2.2, 1.5, COAL, 3, 0], [1.5, 2.2, 1.5, SNOW, 3, 0]] });
export const hopperScenarios = list;
