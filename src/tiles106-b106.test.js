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
import { mobScript } from "../tools/tiles106-scripts.mjs";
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

test("native: record count", () => assert.deepEqual(ref.counts, { mob: 1800 }));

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
