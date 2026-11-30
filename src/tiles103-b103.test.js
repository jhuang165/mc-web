// b103 tiles103: tile entity NBT round trips through the dedicated server (/setblock tag, save, load) replayed against public/research/tiles103-reference.json
// (tools/probes/Tiles103Probe.java on the unchanged 1.7.10 tile classes), the server's flower pot save record, and the furnace / hopper / brewing stand values
// the survival load kept clamped. Notes: .shared-memory/notes/tiles103-b103-track.md.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { worldCommandsHost } from "./multiplayer/server-worldcmds.js";
import { spawnerTileNbt } from "./region-export.js";
import { potNbtOf } from "./stone-utility.js";
import { Survival } from "./survival.js";
import { makeStack } from "./inventory.js";
import { itemFromOriginal } from "./region-import.js";
import { populationBlockMapperReady } from "./population-world.js";

await populationBlockMapperReady;
const ref = JSON.parse(readFileSync(new URL("../public/research/tiles103-reference.json", import.meta.url), "utf8"));
const unq = (s) => s.slice(1, -1).replace(/\\(["\\])/g, "$1");
const parse = (j) => {
  switch (j.t) {
    case 10: return { type: 10, value: new Map(Object.entries(j.v).map(([k, v]) => [k, parse(v)])) };
    case 9: return { type: 9, value: { elementType: j.v.length ? (j.v[0].t ?? 10) : 0, items: j.v.map((x) => parse(x).value) } };
    case 8: return { type: 8, value: unq(j.v) };
    case 4: return { type: 4, value: BigInt(j.v.replace("L", "")) };
    case 5: case 6: return { type: j.t, value: parseFloat(j.v) };
    default: return { type: j.t, value: parseInt(j.v) };
  }
};
const plain = (t) => {
  if (t.type === 10) return { t: 10, v: Object.fromEntries([...t.value].sort(([a], [b]) => (a < b ? -1 : 1)).map(([k, v]) => [k, plain(v)])) };
  if (t.type === 9) return { t: 9, v: t.value.items.map((i) => plain({ type: t.value.elementType, value: i })) };
  return { t: t.type, v: String(t.value) };
};
const BLOCK = { Sign: 63, MobSpawner: 52, Furnace: 61, Cauldron: 117, Hopper: 154, Trap: 23, Dropper: 158, Chest: 54 };
// A stack count above the item's maximum or below 1 is the port's own inventory limit (region import reports it as clamped); native keeps the raw byte.
const portLimit = () => false; // b104 tiles104: the Count rows replay too now
const noXyz = (o) => { for (const k of ["x", "y", "z", "id"]) delete o.v[k]; return o; };

test("reference has the audited rows", () => {
  assert.ok(ref.records.length >= 120);
  for (const id of Object.keys(BLOCK)) assert.ok(ref.records.some((r) => r.id === id && r.loaded), id);
  assert.ok(ref.records.some((r) => r.label === "furnace times Long"));
});

test("tile tags set by /setblock survive the dedicated save and load as the native tile writes them", () => {
  const p = { dimension: 0 };
  const sim = new DedicatedSimulation({}, {});
  const host = worldCommandsHost(sim, p, () => ({}));
  const rows = [];
  let i = 0;
  for (const r of ref.records) {
    if (!BLOCK[r.id] || !r.loaded || portLimit(r)) continue;
    const tag = parse(r.in).value;
    for (const k of ["id", "x", "y", "z"]) tag.delete(k);
    const x = 2 + (i % 30) * 2, z = 2 + Math.floor(i / 30) * 2; i++;
    assert.equal(host.setBlock(x, 70, z, BLOCK[r.id], 0, "replace", tag), true, r.label);
    rows.push({ r, x, z });
  }
  const saved = JSON.parse(JSON.stringify(sim.save()));
  const again = new DedicatedSimulation(saved, {});
  const host2 = worldCommandsHost(again, p, () => ({}));
  const bad = [];
  for (const { r, x, z } of rows) {
    const want = noXyz(plain(parse(r.nbt)));
    let got;
    if (r.id === "MobSpawner") got = plain({ type: 10, value: spawnerTileNbt(again.tileEntities.spawners.toJSON().find((t) => t.x === x && t.z === z), 1, 2, 3) });
    else if (r.id === "Sign") {
      const e = again.tileEntities.signs.toJSON().find((t) => t.x === x && t.z === z);
      got = { t: 10, v: Object.fromEntries(e.text.map((s, n) => [`Text${n + 1}`, { t: 8, v: s.replace(/\ud83d$/, "?") }])) };
      for (const k of Object.keys(want.v)) if (!/^Text/.test(k)) delete want.v[k];
      for (const k of Object.keys(want.v)) if (want.v[k].t === 8) want.v[k].v = want.v[k].v.replace(/\ud83d$/, "?");
    } else got = plain({ type: 10, value: host2.tileAt(x, 70, z) });
    noXyz(got);
    if (JSON.stringify(got) !== JSON.stringify(want)) bad.push(`${r.label}\n  port   ${JSON.stringify(got).slice(0, 260)}\n  native ${JSON.stringify(want).slice(0, 260)}`);
  }
  assert.equal(bad.length, 0, bad.slice(0, 4).join("\n"));
});

test("the dedicated save keeps flower pot records (empty pot Data, a plant the metadata does not imply)", () => {
  const p = { dimension: 0 };
  const sim = new DedicatedSimulation({}, {});
  const host = worldCommandsHost(sim, p, () => ({}));
  const tag = (o) => new Map(Object.entries(o).map(([k, v]) => [k, { type: 3, value: v }]));
  assert.equal(host.setBlock(2, 70, 2, 140, 0, "replace", tag({ Item: 0, Data: 7 })), true);
  assert.equal(host.setBlock(4, 70, 2, 140, 0, "replace", tag({ Item: 38, Data: 5 })), true);
  assert.equal(host.setBlock(6, 70, 2, 140, 0, "replace", tag({ Item: 6000, Data: 3 })), true);
  const before = [2, 4, 6].map((x) => potNbtOf(sim.world.pots.get(`${x},70,2`)));
  const saved = JSON.parse(JSON.stringify(sim.save()));
  assert.equal(saved.tileEntities.pots.length, 3);
  const again = new DedicatedSimulation(saved, {});
  assert.deepEqual([2, 4, 6].map((x) => potNbtOf(again.world.pots.get(`${x},70,2`))), before);
  assert.deepEqual(before[0], { Item: 0, Data: 7 });
  assert.equal(JSON.stringify(new DedicatedSimulation({}, {}).save().tileEntities).includes("pots"), false); // no pots, no field
});

const mk = (orig, count) => { const m = itemFromOriginal(orig, 0); return makeStack(m.id, count, m.damage); }; // native ids: 4 cobblestone (smelts), 263 coal
const furnaceOf = (f) => { const s = new Survival({}, "survival"); s.furnaces["1,2,3"] = { items: [null, null, null], burn: 0, burnTotal: 0, cook: 0, ...f }; return s; };

test("furnace cook progress is kept while the fuel slot is empty and burn time is 0 (apg.h outer condition)", () => {
  const f = { items: [mk(4, 5), null, null], burn: 1, burnTotal: 100, cook: 120 };
  const s = furnaceOf(f);
  s.tickFurnaces(); // burn 1 -> 0: no fuel left, the block of code is skipped
  assert.equal(s.furnaces["1,2,3"].burn, 0);
  assert.equal(s.furnaces["1,2,3"].cook, 120);
  s.tickFurnaces();
  assert.equal(s.furnaces["1,2,3"].cook, 120);
  s.furnaces["1,2,3"].items[1] = mk(263, 1); // coal back in: refuel, cooking resumes from 120
  s.tickFurnaces();
  assert.equal(s.furnaces["1,2,3"].cook, 121);
  assert.ok(s.furnaces["1,2,3"].burn > 1000);
});

test("a negative BurnTime never refuels and resets the cook time (burnTime != 0 enters the block, isBurning is false)", () => {
  const s = furnaceOf({ items: [mk(4, 5), mk(263, 1), null], burn: -5, cook: 7 });
  for (let n = 0; n < 5; n++) s.tickFurnaces();
  const f = s.furnaces["1,2,3"];
  assert.equal(f.burn, -5);
  assert.equal(f.cook, 0);
  assert.equal(f.items[1].count, 1);
});

test("saved furnace, hopper and brewing stand times keep the short and int values of the native tile", () => {
  const s = new Survival({
    furnaces: { "1,2,3": { items: [], burn: -5, cook: -25536 }, "4,2,3": { items: [], burn: 30000, cook: 250 } },
    hoppers: { "1,2,3": { items: [], cooldown: 70000 }, "4,2,3": { items: [], cooldown: -2 } },
    brewing: { "1,2,3": { items: [], brewTime: 4464 }, "4,2,3": { items: [], brewTime: -4 }, "7,2,3": { items: [], brewTime: 70000 } },
  }, "survival");
  assert.deepEqual([s.furnaces["1,2,3"].burn, s.furnaces["1,2,3"].cook, s.furnaces["4,2,3"].burn, s.furnaces["4,2,3"].cook], [-5, -25536, 30000, 250]);
  assert.deepEqual([s.hoppers["1,2,3"].cooldown, s.hoppers["4,2,3"].cooldown], [70000, -2]);
  assert.deepEqual([s.brewing["1,2,3"].brewTime, s.brewing["4,2,3"].brewTime, s.brewing["7,2,3"].brewTime], [4464, -4, 4464]);
});
