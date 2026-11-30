// b104 tiles104: stacks above the item maximum (65, 127) in container tiles, replayed against public/research/tiles104-reference.json (tools/probes/Tiles104Probe.java,
// NegStacks3Probe and HopperProbe on the unchanged 1.7.10 classes, tools/verify-tiles104.mjs), and the saved-tile load that kept clamping them.
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JavaRandom } from "./java-random.js";
import { Dispensing, dispenserBehaviour, ITEM, DROPPER_BLOCK } from "./dispense.js";
import { itemFromOriginal } from "./region-import.js";
import { makeStack } from "./inventory.js";
import { Survival, ITEMS } from "./survival.js";
import { inventorySignal } from "./inventory-transfer.js";
import { BrewingContainer } from "./brewing-container.js";
import { PlayerInventory } from "./inventory.js";
import { BrewingStand, brewingView } from "./brewing.js";
import { replay } from "../tools/inventory-replay.mjs";
import { overStackScript } from "../tools/tiles104-scripts.mjs";
import { replayHopperScenario } from "./hopper-replay.js";
import { hopperScenarios } from "../tools/tiles104-hopper.mjs";

const ref = JSON.parse(await readFile(new URL("../public/research/tiles104-reference.json", import.meta.url)));
const X = 10, Y = 64, Z = 10;
const FACE = [[0, -1, 0], [0, 1, 0], [0, 0, -1], [0, 0, 1], [-1, 0, 0], [1, 0, 0]];
const TO_INTERNAL = { 262: ITEM.ARROW, 344: ITEM.EGG, 332: ITEM.SNOWBALL, 373: ITEM.POTION, 328: ITEM.MINECART, 342: ITEM.CHEST_MINECART, 325: ITEM.BUCKET, 326: ITEM.WATER_BUCKET, 327: ITEM.LAVA_BUCKET, 259: ITEM.FLINT_AND_STEEL, 46: ITEM.TNT };
const TO_ORIGINAL = Object.fromEntries(Object.entries(TO_INTERNAL).map(([o, i]) => [i, Number(o)]));
const parse = (s) => { if (s === null) return null; const [id, count, damage] = s.split(":").map(Number); return { id: TO_INTERNAL[id] ?? id, count, damage }; };
const enc = (s) => (s ? [TO_ORIGINAL[s.id] ?? s.id, s.count, s.damage ?? 0] : null);
class Fake {
  constructor(seed) { this.rand = new JavaRandom(seed); this.blocks = new Map(); this.metas = new Map(); this.log = []; this.spawned = []; this.powered = new Set(); }
  put(x, y, z, id, meta = 0) { this.blocks.set(`${x},${y},${z}`, id); this.metas.set(`${x},${y},${z}`, meta); }
  getBlock(x, y, z) { return this.blocks.get(`${x},${y},${z}`) ?? 0; }
  getBlockMetadata(x, y, z) { return this.metas.get(`${x},${y},${z}`) ?? 0; }
  setBlockMetadataWithNotify(x, y, z, m, f) { this.log.push(`meta,${x},${y},${z},${m},${f}`); this.metas.set(`${x},${y},${z}`, m); }
  scheduleBlockUpdate(x, y, z, id, d) { this.log.push(`tick,${x},${y},${z},${id},${d}`); }
  setBlock(x, y, z, id, m, f) { this.log.push(`set,${x},${y},${z},${id},${m},${f}`); this.put(x, y, z, id, m); }
  setBlockToAir(x, y, z) { this.log.push(`air,${x},${y},${z}`); this.blocks.delete(`${x},${y},${z}`); }
  isBlockIndirectlyGettingPowered(x, y, z) { return this.powered.has(`${x},${y},${z}`); }
  isNormalCube(id) { return id === 1; }
  primeTnt(x, y, z) { this.log.push("entitySound,game.tnt.primed,1.0,1.0"); this.spawned.push({ class: "xw", x: x + 0.5, y: y + 0.5, z: z + 0.5 }); }
}
function hostFor(w, tile) {
  const mk = (class_, e, extra = {}) => w.spawned.push({ class: class_, x: e.x, y: e.y, z: e.z, mx: e.mx, my: e.my, mz: e.mz, yaw: e.yaw, pitch: e.pitch, ...extra });
  return {
    tile: () => tile,
    aux: (id, x, y, z, data) => w.log.push(`aux,${id},${x},${y},${z},${data}`),
    spawnItem: (s, x, y, z, mx, my, mz) => mk("xk", { x, y, z, mx, my, mz }, { stack: enc(s) }),
    arrow: (e) => mk("zc", e),
    thrown: (kind, e) => mk({ egg: "zl", snowball: "zj", potion: "zo" }[kind], e),
    cart: (type, x, y, z) => w.spawned.push({ class: type ? "xm" : "xs", x, y, z }),
    breakBlock: (x, y, z) => w.log.push(`break,${x},${y},${z},true`),
    spawnTnt: (x, y, z) => w.spawned.push({ class: "xw", x: x + 0.5, y: y + 0.5, z: z + 0.5 }),
    maxStack: () => 64,
  };
}
const near = (a, b, m) => assert.ok(Math.abs(a - b) < 1e-9, `${m}: ${a} vs ${b}`);

// Original (Minecraft) item id for a port stack, found by probing itemFromOriginal (the port stores internal ids).
const ORIG = new Map();
for (let id = 1; id < 500; id++) { const m = itemFromOriginal(id, 0); if (m && !ORIG.has(m.id)) ORIG.set(m.id, id); }
const origId = (s) => ORIG.get(s.id) ?? TO_ORIGINAL[s.id] ?? s.id;
const encAny = (s) => (s ? [origId(s), s.count, s.damage ?? 0] : null);
const stackOf = (spec) => { if (spec === "x") return null; const [id, count, damage] = spec.split(":").map(Number); const m = itemFromOriginal(id, damage); return makeStack(m.id, count, m.damage ?? damage); };
const sparse = (list) => list.flatMap((v, i) => (v === null ? [] : [[i, v]]));
const mismatches = (rows, run, label) => {
  const bad = [];
  for (const r of rows) { const got = run(r); try { assert.deepEqual(got.actual, got.expected); } catch { bad.push(got.name + " " + JSON.stringify(got.actual) + " vs " + JSON.stringify(got.expected)); } }
  assert.equal(bad.length, 0, `${label}: ${bad.length} mismatches, first: ${bad[0]}`);
};


test("native: record counts", () => {
  assert.deepEqual(ref.counts, { inventory: 4248, furnace: 312, brewing: 72, dispense: 56, comparator: 120, hopper: 11 });
});

test("container clicks, shift-clicks, number keys, drops, drags and closes with 65 and 127 stacks (4248 records)", () => {
  const { script } = overStackScript(), actual = replay(script);
  assert.equal(actual.length, ref.inventory.length);
  const pack = (c) => [c.case, sparse(c.inventory), c.cursor, sparse(c.armor), c.current, sparse(c.slots), c.results, c.drops, c.broken];
  mismatches(ref.inventory, (r) => { const i = ref.inventory.indexOf(r); return { name: r[0], actual: pack(actual[i]), expected: r }; }, "inventory");
});

test("hopper transfers and pickups with 65 and 127 stacks replay the native frames (11 scenarios)", () => {
  assert.equal(ref.hopper.length, hopperScenarios.length);
  for (const [i, native] of ref.hopper.entries()) {
    const s = hopperScenarios[i];
    assert.equal(native.name, s.name);
    const mine = replayHopperScenario(s);
    for (let t = 0; t < s.ticks; t++) assert.equal(JSON.stringify(mine.frames[t]), JSON.stringify(native.frames[t]), `${s.name} tick ${t + 1}`);
  }
});

test("furnace updateEntity with 65 and 127 stacks in input, fuel and output (312 records)", () => {
  mismatches(ref.furnace, (r) => {
    const s = new Survival(), key = "0,0,0", items = r.slots.map(stackOf);
    s.furnaces[key] = { items, burn: r.hot ? 30 : 0, burnTotal: r.hot ? 50 : 0, cook: r.hot ? 5 : 0 };
    const snaps = [];
    for (let tick = 1; tick <= 206; tick++) {
      s.tickFurnaces();
      if (tick <= 2 || tick === 100 || tick >= 205) { const f = s.furnaces[key]; snaps.push([tick, f.items.map(encAny), f.burn, f.burnTotal, f.cook]); }
    }
    return { name: `furnace ${r.slots} hot ${r.hot}`, actual: snaps, expected: r.snaps };
  }, "furnace");
});

test("brewing stand updateEntity with 65 and 127 stacks (72 records)", () => {
  mismatches(ref.brewing, (r) => {
    const stand = new BrewingStand();
    r.slots.forEach((sp, i) => (stand.slots[i] = stackOf(sp)));
    if (r.start) stand.brewTime = 5;
    stand.lastBits = stand.bottleBits();
    const snaps = [];
    for (let tick = 1; tick <= 403; tick++) {
      stand.tick();
      if (tick <= 2 || tick === 6 || tick >= 402) snaps.push([tick, stand.slots.map(encAny), stand.brewTime]);
    }
    return { name: `brewing ${r.slots} start ${r.start}`, actual: snaps, expected: r.snaps };
  }, "brewing");
});

test("dispenser and dropper rows with 65 and 127 stacks replay in order", () => {
  const engine = new Dispensing({});
  mismatches(ref.dispense.filter((r) => r.kind === "dispense"), (r) => {
    const w = new Fake(r.seed), tile = { items: Array(9).fill(null) };
    r.slots.forEach((s, i) => (tile.items[i] = parse(s)));
    w.put(X, Y, Z, r.block, r.facing);
    const [fx, fy, fz] = FACE[r.facing];
    for (const c of r.cells) { const [dx, dy, dz, id, meta] = c.split(",").map(Number); w.put(X + fx + dx, Y + fy + dy, Z + fz + dz, id, meta); }
    engine.host = hostFor(w, tile);
    engine.slotRandom = new JavaRandom(555);
    dispenserBehaviour(engine, r.block === 158).updateTick(w, X, Y, Z);
    const strip = (e) => ({ c: e.class, stack: e.stack });
    return { name: `${r.name} ${r.block} f${r.facing} ${r.slots}`, actual: [tile.items.map(enc), w.log, w.rand.nextInt(1000000), w.spawned.map((e) => strip({ ...e, stack: e.stack }))], expected: [r.after, r.log, r.worldNext, r.spawned.map((e) => strip(e))] };
  }, "dispense");
  const INTERNAL = { 23: 115, 61: 14, 54: 41, 154: 133 };
  mismatches(ref.dispense.filter((r) => r.kind === "dropperInto"), (r) => {
    const w = new Fake(7), tile = { items: Array(9).fill(null) }, [fx, fy, fz] = FACE[r.facing], tx = X + fx, ty = Y + fy, tz = Z + fz;
    r.slots.forEach((s, i) => (tile.items[i] = parse(s)));
    w.put(X, Y, Z, 158, r.facing);
    const cells = new Map([[`${X},${Y},${Z}`, DROPPER_BLOCK], [`${tx},${ty},${tz}`, INTERNAL[r.target]]]);
    const dispensers = {}, chests = {}, furnaces = {}, hoppers = {};
    const targetKey = `${tx},${ty},${tz}`, targetItems = r.targetSlots.map(parse);
    if (r.target === 23) dispensers[targetKey] = { items: Array(9).fill(null).map((_, i) => targetItems[i] ?? null) };
    if (r.target === 61) furnaces[targetKey] = { items: [null, null, null].map((_, i) => targetItems[i] ?? null), burn: 0, burnTotal: 0, cook: 0 };
    if (r.target === 154) hoppers[targetKey] = { items: [null, null, null, null, null].map((_, i) => targetItems[i] ?? null), cooldown: 0, name: null };
    if (r.target === 54) chests[targetKey] = { facing: 3, items: Array(27).fill(null).map((_, i) => targetItems[i] ?? null) };
    const transfer = { world: { get: (x, y, z) => cells.get(`${x},${y},${z}`) ?? 0 }, chests: () => chests, furnaces: () => furnaces, dispensers: () => dispensers, hoppers: () => hoppers, maxStack: () => 64, burnTime: (s) => (s.id === 263 ? 1600 : 0), changed() {} };
    const host = { ...hostFor(w, tile), transfer: () => transfer };
    const engine2 = new Dispensing(host, { slotRandom: new JavaRandom(555) });
    dispenserBehaviour(engine2, true).updateTick(w, X, Y, Z);
    const got = (r.target === 23 ? dispensers[targetKey].items : r.target === 61 ? furnaces[targetKey].items : r.target === 154 ? hoppers[targetKey].items : chests[targetKey].items).slice(0, r.targetAfter.length);
    return { name: `${r.name} f${r.facing} ${r.slots} -> ${r.targetSlots}`, actual: [tile.items.map(enc), got.map(enc), w.log, w.spawned.length], expected: [r.after, r.targetAfter, r.log, r.spawned.length] };
  }, "dropperInto");
});

test("comparator signal over container tiles holding 65, 127, negative and zero stacks (120 records)", () => {
  const SIZE = { chest: 27, dispenser: 9, hopper: 5, furnace: 3, brewing: 4 };
  mismatches(ref.comparator, (r) => {
    const stacks = r.slots.map(stackOf), inv = { size: SIZE[r.kind], get: (i) => stacks[i] ?? null };
    return { name: `comparator ${r.kind} ${r.slots}`, actual: inventorySignal(inv, (s) => ITEMS[s.id]?.stack ?? 64), expected: r.signal };
  }, "comparator");
});

test("saved container tiles keep a Count above the item maximum, 0 and negative bytes on load (chest, dispenser, furnace, hopper, brewing stand)", () => {
  const rec = (id, count) => { const m = itemFromOriginal(id, 0); return { id: m.id, count, damage: 0 }; };
  const s = new Survival({
    chests: { "1,2,3": { items: [rec(4, 65), rec(5, -3), rec(332, 127), rec(4, 0)] } },
    dispensers: { "1,2,3": { items: [rec(4, 65), rec(5, -3)] } },
    furnaces: { "1,2,3": { items: [rec(4, 127), rec(263, 65), rec(265, -1)] } },
    hoppers: { "1,2,3": { items: [rec(4, 65), rec(5, -3)] } },
    brewing: { "1,2,3": { items: [rec(373, 2), null, null, rec(372, 127)] } },
  }, "survival");
  const c = (st) => st.map((x) => (x ? x.count : null));
  assert.deepEqual(c(s.chests["1,2,3"].items.slice(0, 4)), [65, -3, 127, 0]);
  assert.deepEqual(c(s.dispensers["1,2,3"].items.slice(0, 2)), [65, -3]);
  assert.deepEqual(c(s.furnaces["1,2,3"].items), [127, 65, -1]);
  assert.deepEqual(c(s.hoppers["1,2,3"].items.slice(0, 2)), [65, -3]);
  assert.deepEqual(c(s.brewing["1,2,3"].items), [2, null, null, 127]);
  // the player's own slots are not container tiles: still cut to the item maximum
  const p = new Survival({ slots: [rec(4, 100)] }, "survival");
  assert.equal(p.inventory.main.find(Boolean).count, 64);
});

test("a brewing stand slot gives up its whole stack to any click amount (aov.a(int,int)), not half", () => {
  const stand = new BrewingStand();
  const container = new BrewingContainer(new PlayerInventory(ITEMS, []), brewingView({ items: stand.slots, brewTime: 0 }));
  const wart = itemFromOriginal(372, 0);
  container.slots[3].put(makeStack(wart.id, 10, 0));
  const got = container.click(3, 1, 0); // right click: a chest would take 5
  assert.equal(got?.count ?? container.inventory.cursor?.count, 10);
  assert.equal(container.slots[3].stack, null);
});

test("a dispenser leaves at most 64 of a loaded 127 stack (setInventorySlotContents cut)", () => {
  const w = new Fake(11), tile = { items: Array(9).fill(null) };
  tile.items[0] = parse("280:127:0");
  w.put(X, Y, Z, 23, 2);
  const [fx, fy, fz] = FACE[2];
  w.put(X + fx, Y + fy, Z + fz, 0, 0);
  const engine = new Dispensing({});
  engine.host = hostFor(w, tile);
  engine.slotRandom = new JavaRandom(555);
  dispenserBehaviour(engine, false).updateTick(w, X, Y, Z);
  assert.equal(tile.items[0].count, 64);
});
