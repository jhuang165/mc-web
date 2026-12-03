// b106 tiles106: mob Equipment keeps the saved Count byte (above 64, 0 and negative) through load, save, death drops and the canPickUpLoot pickup loop, compared with
// public/research/tiles106-reference.json (tools/probes/Tiles106Probe.java on the unchanged 1.7.10 classes, tools/verify-tiles106.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { itemStackFromNbt } from "./region-import.js";
import { stackNbt } from "./region-export.js";
import { javaMobFromNbt } from "./java-mobs.js";
import { NBT } from "./nbt.js";
import { JavaRandom } from "./java-random.js";
import { dropEquipment, readGear, saveGear } from "./mob-equipment.js";
import { gearFieldsFrom, pickUpLoot, toLiveStack } from "./mob-equipment-live.js";
import { mobScript, cartScript, benchScript } from "../tools/tiles106-scripts.mjs";
import { solidBlock } from "./world.js";
import { Minecarts } from "./minecarts.js";
import { hopperSuck } from "./cart-hopper.js";
import { itemFromOriginal } from "./region-import.js";
import { ITEMS } from "./survival.js";
import { replay } from "../tools/inventory-replay.mjs";
import { populationBlockMapperReady } from "./population-world.js";

await populationBlockMapperReady;
const ref = JSON.parse(await readFile(new URL("../public/research/tiles106-reference.json", import.meta.url)));
const f = Math.fround;
const nat = (s) => (s ? [s.id, s.count, s.damage ?? 0] : null);
const JAVA_ID = { zombie: "Zombie", skeleton: "Skeleton", pigman: "PigZombie", creeper: "Creeper" };
const short = (v) => ({ type: NBT.SHORT, value: v }), byte = (v) => ({ type: NBT.BYTE, value: v });

// Parse the probe script into cases of {kind, eq[], chances, seed, pickup, items[], steps[]}.
function mobCases() {
  const cases = [];
  for (const line of mobScript().script.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const a = line.split(/\s+/);
    if (a[0] === "case") cases.push({ name: a[1], eq: [], chances: null, seed: 1, pickup: false, items: [], steps: [] });
    else {
      const c = cases.at(-1);
      if (a[0] === "mob") c.kind = a[1];
      else if (a[0] === "eq") c.eq.push(a.slice(1).map(Number));
      else if (a[0] === "chance") c.chances = a.slice(1).map(Number);
      else if (a[0] === "pickup") c.pickup = a[1] === "1";
      else if (a[0] === "seed") c.seed = +a[1];
      else if (a[0] === "item") c.items.push(a.slice(1).map(Number));
      else if (a[0] === "die" || a[0] === "tick") c.steps.push(a);
    }
  }
  return cases;
}
function recordOf(c) {
  const compounds = Array.from({ length: 5 }, () => new Map());
  for (const [slot, id, count, damage] of c.eq) compounds[slot] = new Map([["id", short(id)], ["Count", byte(count)], ["Damage", short(damage)]]);
  const tag = new Map([["id", { type: NBT.STRING, value: JAVA_ID[c.kind] }], ["Pos", { type: NBT.LIST, value: { elementType: NBT.DOUBLE, items: [0.5, 64, 0.5] } }],
    ["Health", { type: NBT.FLOAT, value: 20 }], ["Equipment", { type: NBT.LIST, value: { elementType: NBT.COMPOUND, items: compounds } }], ["CanPickUpLoot", byte(c.pickup ? 1 : 0)]]);
  if (c.chances) tag.set("DropChances", { type: NBT.LIST, value: { elementType: NBT.FLOAT, items: c.chances.map(f) } });
  return javaMobFromNbt(tag, { convertItem: itemStackFromNbt });
}
const ORIG = (s) => s; // equipment stacks are native (1.7.10) ids already

test("native: record count", () => assert.deepEqual(ref.counts, { mob: 1800, cart: 40, bench: 786 }));

test("mob Equipment load, save, death drops and pickup keep a raw Count (1800 records, zombie / skeleton / pigman / creeper)", () => {
  const cases = mobCases(), bad = [];
  assert.equal(cases.length, ref.mob.length);
  cases.forEach((c, k) => {
    const [name, loaded, saved, log] = ref.mob[k];
    assert.equal(c.name, name);
    const record = recordOf(c), got = [];
    const mine = (label, a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) bad.push([name, label, a, b]); };
    mine("loaded", loaded, record.equipment.map(nat));
    const gear = gearFieldsFrom(record);
    mine("gear", loaded, gear.equipment.map(nat));
    mine("saved", saved.map((s) => (s ? [s[0], s[1], s[2]] : null)), gear.equipment.map((s) => { const m = stackNbt(s, undefined, { unmappedItems: 0 }, true); return m ? [m.get("id").value, m.get("Count").value, m.get("Damage").value] : null; }));
    const live = { ...gear, persistent: false }, rand = new JavaRandom(BigInt(c.seed)), items = c.items.map(([id, count, damage]) => ({ stack: toLiveStack({ id, count, damage }), dead: false }));
    c.steps.forEach((step, i) => {
      const want = log[i];
      if (step[0] === "die") {
        const out = dropEquipment(live, rand, { playerHit: step[1] === "1", looting: +step[2] });
        mine("die", want[1], out.map(nat));
      } else {
        const dropped = pickUpLoot(live, items, [0.2, 64, 0.2, 0.8, 65.8, 0.8], () => [0.375, 64, 0.375, 0.625, 64.25, 0.625], rand, null);
        mine("tick-gear", want[2], live.equipment.map(nat));
        mine("tick-chances", want[3].map(f), live.dropChances.map(f));
        mine("tick-dead", want[4], items.filter((x) => x.dead).length);
        mine("tick-dropped", want[5], dropped.map(nat));
      }
    });
  });
  const byLabel = {}; for (const b of bad) byLabel[b[1]] = (byLabel[b[1]] ?? 0) + 1;
  assert.equal(bad.length, 0, `${bad.length} mismatches ${JSON.stringify(byLabel)}, first: ${bad[0] && JSON.stringify(bad[0])}`);
});

// The port's death path: mobDrops hands the whole stack on (`stackCount`) and ItemEntities.dropMob spawns one entity of Count 100 or -1, as Entity.entityDropItem does
// (Executed: tiles106-reference.json mob "die" rows show [307,-1,...] and [276,100,...] dropped whole; the port used to spawn `count` pieces).
import { mobDrops } from "./combat.js";
import { ItemEntities } from "./item-entities.js";
test("a dying mob drops a raw-Count equipment stack as one item entity", () => {
  for (const count of [100, 127, -1, 65]) {
    const gear = { equipment: [null, null, null, { id: 307, count, damage: 0 }, null], dropChances: [0.085, 0.085, 0.085, 2, 0.085] };
    const drops = mobDrops({ type: "zombie", ...gear }, { playerHit: true, looting: 0, toLive: toLiveStack }, new JavaRandom(9n)).filter((d) => d[3] !== undefined);
    assert.equal(drops.length, 1, String(count));
    const [id, damage, enchantments, stackCount] = drops[0];
    assert.equal(stackCount, count);
    const items = new ItemEntities(() => 0.5);
    items.dropMob(id, 1, { x: 0.5, y: 64, z: 0.5 }, damage, { stackCount, enchantments });
    assert.deepEqual(items.items.map((i) => i.stack.count), [count]);
  }
});

// ---- chest and hopper carts holding raw stacks (Executed: reference "cart" section, EntityMinecartChest / EntityMinecartHopper).
const RAIL = 9001;
function cartCases() {
  const cases = [];
  for (const line of cartScript().script.split("\n").map((l) => l.trim()).filter(Boolean)) {
    const a = line.split(/\s+/);
    if (a[0] === "scenario") cases.push({ name: a[1], ticks: +a[2], rails: [], carts: [], slots: [], entities: [], events: [] });
    else {
      const c = cases.at(-1);
      if (a[0] === "rail") c.rails.push(a.slice(1).map(Number));
      else if (a[0] === "cart") c.carts.push([a[1], a[2], +a[3], +a[4], +a[5]]);
      else if (a[0] === "cslot") c.slots.push(a.slice(2).map(Number));
      else if (a[0] === "entity") c.entities.push(a.slice(1).map(Number));
      else if (a[0] === "event") c.events.push(a.slice(1).map((v) => (/^\d+$/.test(v) ? +v : v)));
    }
  }
  return cases;
}
const portId = (id, dmg) => itemFromOriginal(id, dmg);
function cartReplay(c, want) {
  const map = new Map(c.rails.map(([x, y, z, m]) => [`${x},${y},${z}`, [RAIL, m]]));
  const cell = (x, y, z) => map.get(`${x},${y},${z}`) ?? [y < 0 ? 3 : 0, 0];
  const world = { get: (x, y, z) => cell(x, y, z)[0], getMeta: (x, y, z) => cell(x, y, z)[1], solid: (x, y, z) => solidBlock(...cell(x, y, z)) };
  const carts = new Minecarts({ rails: { [RAIL]: "rail" } });
  const [, kind, cx, cy, cz] = c.carts[0];
  const cart = carts.spawnCart(kind === "hopper" ? 5 : 1, { x: cx + 0.5, y: cy + 0.5, z: cz + 0.5, items: [] }, { seed: 1000 });
  for (const [slot, id, count, damage] of c.slots) carts.put(cart, slot, { id, count, damage });
  const entities = c.entities.map(([x, y, z, id, count]) => ({ stack: { ...portId(id, 0), count }, x, y: y - 0.125, z, dead: false }));
  const host = { explode() {}, particle() {}, transfer: { world, items: () => entities.filter((e) => !e.dead), maxStack: (st) => ITEMS[st.id]?.stack ?? 64, chests: () => ({}), changed() {} } };
  const kill = c.events.find((e) => e[1] === "kill");
  const field = (n) => (n ? n : 0);
  let frame = null, k = 0;
  const stateOf = (spawned) => JSON.stringify([cart.dead ? 1 : 0, ...(kind === "hopper" ? [cart.cooldown] : []),
    cart.slots.map((st, i) => (st ? [st.id, st.count, st.damage ?? 0] : 0)),
    entities.map((e) => [e.dead ? 0 : 1, e.stack.id, e.stack.count]), spawned]);
  const wantState = (fr, original) => {
    const parts = fr[1][0].split(","), dead = +parts[0], rest = parts.slice(4);
    const cd = kind === "hopper" ? [+rest.shift().slice(2)] : [];
    const slots = rest.map((t) => { if (t === "0") return 0; const [id, n, d] = t.split(":").map(Number); const m = portId(id, d); return n === 0 && original ? 0 : [m.id, n, m.damage ?? 0]; });
    const ents = fr[2].slice(0, entities.length).map((t) => { const [alive, id, n, d] = t.split(":").map(Number); return [alive, portId(id, d).id, n]; });
    const spawned = fr[3].map((t) => { const [, id, n, d] = t.split(":").map(Number); return [portId(id, d).id, n, portId(id, d).damage ?? 0]; });
    return { dead, cd, slots, ents, spawned };
  };
  let last = null;
  for (let t = 1; t <= c.ticks; t++) {
    if (kill && kill[0] === t) carts.attack(cart, 5, { source: null });
    carts.tick(world, { entities: [], host });
    const out = carts.drain().map((d) => (d.stack ? [d.stack.id, d.stack.count, d.stack.damage ?? 0] : null));
    while (k < want.length - 1 && want[k + 1][0] <= t) k++;
    const fr = want[k][0] <= t ? want[k] : null;
    if (fr) last = wantState(fr);
    const w = last, got = { dead: cart.dead ? 1 : 0, cd: kind === "hopper" ? [cart.cooldown] : [], ents: entities.map((e) => [e.dead ? 0 : 1, e.stack.id, e.stack.count]), spawned: out };
    // a native slot that was spilled keeps a size-0 stack; the port empties it
    const slotsGot = cart.slots.map((st) => (st ? [st.id, st.count, st.damage ?? 0] : 0));
    const slotsWant = w.slots.map((s, i) => (s && w.dead && !(c.slots.find((q) => q[0] === i)?.[2] <= 0) ? (s[1] === 0 ? 0 : s) : s));
    const fresh = fr && fr[0] === t;
    const label = `${c.name} tick ${t}`;
    assert.deepEqual({ ...got, slots: slotsGot, spawned: fresh ? got.spawned : [] }, { dead: w.dead, cd: w.cd, ents: w.ents, slots: slotsWant, spawned: fresh ? w.spawned : [] }, label);
  }
}
test("chest and hopper carts: raw slot stacks, hopper pickup merge and killMinecart spill replay the native cart (40 scenarios)", () => {
  const byName = new Map(ref.cart);
  const cases = cartCases();
  assert.equal(cases.length, ref.cart.length);
  for (const c of cases) cartReplay(c, byName.get(c.name));
});

// ---- the 3x3 workbench container with raw stacks (Executed: reference "bench" section, ContainerWorkbench aaf).
test("workbench grid and result slot: cursor, number keys, shift-click, double-click, drags, Q and recipe results over raw stacks (786 records)", () => {
  const sparse = (list) => list.flatMap((v, i) => (v === null ? [] : [[i, v]]));
  const { script } = benchScript(), actual = replay(script);
  assert.equal(actual.length, ref.bench.length);
  const bad = [];
  ref.bench.forEach((r, i) => {
    const a = actual[i], got = [a.case, sparse(a.inventory), a.cursor, sparse(a.armor), a.current, sparse(a.slots), a.results, a.drops, a.broken];
    if (JSON.stringify(r) !== JSON.stringify(got)) bad.push([r, got]);
  });
  const names = bad.map(([r]) => r[0]);
  assert.equal(bad.length, 0, `bench: ${bad.length} mismatches (${names.slice(0, 12).join(", ")}), first: ${bad[0] && JSON.stringify(bad[0])}`);
});
