// b109 entnbt109: ContainerRepair, ContainerEnchantment and ContainerBrewingStand over stacks the browser catalogue has no variant for (a tool past its maximum Damage,
// wool 20) and over stacks above the maximum count or with a zero or negative count. Rows are executed records of the unchanged 1.7.10 classes
// (tools/probes/Entnbt109Probe.java -> public/research/entnbt109-reference.jsonl).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { AnvilContainer, liveStackToNative, nativeStackToLive } from './anvil-container.js';
import { EnchantingContainer } from './enchanting-container.js';
import { BrewingContainer } from './brewing-container.js';
import { brewingView } from './brewing.js';
import { JavaRandom } from './java-random.js';
import { Survival, ITEMS } from './survival.js';
import { PlayerInventory } from './inventory.js';
import { validRawDamage } from './inventory.js';
import { fromOriginal } from './block-registry.js';
import { Hanging } from './hanging.js';
import { ClientHanging } from './multiplayer/client-hanging.js';

const rows = readFileSync(new URL('../public/research/entnbt109-reference.jsonl', import.meta.url), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
const of = (kind) => rows.filter((r) => r.kind.startsWith(kind));
const inventory = () => new Survival({}, 'survival').inventory;

// [id, count, damage, ench, stored, unbreakable, repairCost, name] <-> a live stack
const fromEnc = (e) => e && nativeStackToLive({
  id: e[0], count: e[1], damage: e[2],
  ...(e[3].length ? { enchantments: e[3].map(([id, lvl]) => ({ id, lvl })) } : {}),
  ...(e[4].length ? { storedEnchantments: e[4].map(([id, lvl]) => ({ id, lvl })) } : {}),
  ...(e[5] ? { unbreakable: true } : {}), ...(e[6] ? { repairCost: e[6] } : {}), ...(e[7] !== null ? { displayName: e[7] } : {}),
});
const toEnc = (s) => {
  if (!s) return null;
  const n = liveStackToNative(s);
  return [n.id, n.count, n.damage ?? 0, (n.enchantments ?? []).map((x) => [x.id, x.lvl]), (n.storedEnchantments ?? []).map((x) => [x.id, x.lvl]), n.unbreakable ? 1 : 0, n.repairCost ?? 0, n.displayName ?? null];
};
// The probe prints the whole native Damage; the live stack keeps it as damage + rawDamage.
const nativeDamage = (s) => (validRawDamage(s.rawDamage) ? s.rawDamage : s.damage);

function replayAnvil(row) {
  const [left, right, name, creative, , , , level, , outS, maxCost, used, can, take] = row;
  const paid = [];
  const anvil = new AnvilContainer({ inventory: inventory(), creative: () => !!creative, experienceLevel: () => level, payExperienceLevels: (n) => paid.push(n), itemName: () => 'item' });
  anvil.setInput(0, fromEnc(left));
  anvil.setInput(1, fromEnc(right));
  if (name !== null) anvil.setName(name);
  const got = { out: toEnc(anvil.output), maxCost: anvil.maximumCost, used: anvil.stackSizeToBeUsedInRepair, can: anvil.canTake() ? 1 : 0 };
  const want = { out: outS, maxCost, used, can };
  const result = { got, want };
  if (can && take) {
    anvil.takeOutput();
    result.gotTake = { right: toEnc(anvil.inputs.getStack(1)), level: level - (paid[0] ?? 0), left: toEnc(anvil.inputs.getStack(0)) };
    result.wantTake = { right: take[0], level: take[1], left: take[7] };
  }
  return result;
}

test('anvil: a tool past its maximum Damage repairs, combines and renames as ContainerRepair does (executed)', () => {
  const set = of('raw-');
  assert.ok(set.length > 400);
  let bad = 0, first = null;
  for (const r of set) {
    const res = replayAnvil(r.row);
    try {
      assert.deepEqual(res.got, res.want);
      if (res.wantTake) assert.deepEqual(res.gotTake, res.wantTake);
    } catch (e) { bad++; first ??= { row: JSON.stringify(r), res: JSON.stringify(res) }; }
  }
  assert.equal(bad, 0, first && `${first.row}\n${first.res}`);
});

test('anvil: zero, negative and above-maximum counts follow ContainerRepair (executed)', () => {
  const set = of('count-');
  assert.ok(set.length > 250);
  let bad = 0, first = null;
  for (const r of set) {
    const res = replayAnvil(r.row);
    try {
      assert.deepEqual(res.got, res.want);
      if (res.wantTake) assert.deepEqual(res.gotTake, res.wantTake);
    } catch (e) { bad++; first ??= { row: JSON.stringify(r), res: JSON.stringify(res) }; }
  }
  assert.equal(bad, 0, first && `${first.row}\n${first.res}`);
});


const BOOKSHELF = fromOriginal(47).id, TABLE = fromOriginal(116).id;
// The probe's table at (5, 64, -2) with `shelves` bookshelves filled over the ring at distance 2 (dz, dx, then dy order).
function shelfWorld(shelves) {
  const tx = 5, ty = 64, tz = -2, cells = new Map();
  let placed = 0;
  for (let dz = -2; dz <= 2; dz++) for (let dx = -2; dx <= 2; dx++) {
    if (Math.max(Math.abs(dx), Math.abs(dz)) !== 2) continue;
    for (let dy = 0; dy < 2 && placed < shelves; dy++) { cells.set(`${tx + dx},${ty + dy},${tz + dz}`, BOOKSHELF); placed++; }
  }
  cells.set(`${tx},${ty},${tz}`, TABLE);
  return { get: (x, y, z) => cells.get(`${x},${y},${z}`) ?? 0 };
}

function replayTable(row) {
  const [item, shelves, level, creative, seed, steps] = row;
  const out = [];
  for (const [slot] of steps) {
    const inv = inventory();
    inv.random = new JavaRandom(0n);
    // The probe seeds java.util.Random with `seed`; JavaRandom takes the same long seed.
    inv.random = new JavaRandom(BigInt(seed));
    let lvl = level;
    const c = new EnchantingContainer({ inventory: inv, world: shelfWorld(shelves), x: 5, y: 64, z: -2, creative: () => !!creative, experienceLevel: () => lvl, payExperienceLevels: (n) => { lvl = Math.max(0, lvl - n); } });
    c.setItem(fromEnc(item));
    const entry = [slot, toEnc(c.item), c.levels, null];
    if (slot >= 0) {
      const ok = c.enchant(slot);
      entry[3] = [ok, toEnc(c.item), lvl];
    }
    out.push(entry);
  }
  return out;
}
const wantTable = (steps) => steps.map(([slot, item, levels, after]) => [slot, item, levels, after && [after[0], after[1], after[2]]]);

for (const [name, kind, min] of [['a tool past its maximum Damage and plain stacks', 'table-raw', 100], ['zero, negative and above-maximum counts', 'table-count', 40]]) {
  test(`enchanting table: ${name} (executed)`, () => {
    const set = of(kind);
    assert.ok(set.length >= min);
    let bad = 0, first = null;
    for (const r of set) {
      const got = replayTable(r.row);
      const want = wantTable(r.row[5]);
      // creative rows pay nothing: the probe's level stays, as does the live level
      try { assert.deepEqual(got, want); } catch (e) { bad++; first ??= JSON.stringify(r.row.slice(0, 5)) + '\n' + JSON.stringify(got) + '\n' + JSON.stringify(want); }
    }
    assert.equal(bad, 0, `${bad} rows differ; first: ${first}`);
  });
}

test('enchanting table: a shift-click puts a copy at the same native Damage (bytecode-read aag.b: new ItemStack(item, 1, getItemDamage()))', () => {
  const inv = inventory();
  inv.random = new JavaRandom(5n);
  const c = new EnchantingContainer({ inventory: inv, world: shelfWorld(32), x: 5, y: 64, z: -2 });
  inv.main[0] = fromEnc([276, 3, 5000, [], [], 0, 0, null]); // a stack of 3 swords at Damage 5000 (stacking is not limited for a raw stack)
  assert.ok(c.transfer(c.slots.findIndex((s) => s.stack === inv.main[0])));
  assert.equal(nativeDamage(c.item), 5000);
  assert.equal(c.item.count, 1);
  assert.equal(inv.main[0].count, 2);
});

// ContainerBrewingStand clicks over stacks of 0, negative, 65 and 127 in the tile slots, the main inventory and the cursor (zz over aov, executed).
test('brewing stand: clicks, shift-clicks and hotbar swaps over oversize, zero and negative stacks (executed)', () => {
  const set = of('brewing');
  assert.ok(set.length >= 100);
  const state = (stand, inv) => [stand.map(toEnc), inv.main.map(toEnc), toEnc(inv.cursor)];
  let bad = 0, first = null, steps = 0;
  for (const r of set) {
    const [tile, main, cursor] = r.start;
    const inv = new PlayerInventory(ITEMS, []);
    main.forEach((e, i) => { inv.main[i] = fromEnc(e); });
    inv.cursor = fromEnc(cursor);
    const data = { items: tile.map(fromEnc), brewTime: 0 };
    const c = new BrewingContainer(inv, brewingView(data));
    for (const [slot, button, mode, ...rest] of r.steps) {
      c.click(slot, button, mode);
      steps++;
      try { assert.deepEqual(state(data.items, inv), rest); } catch (e) { bad++; first ??= `${JSON.stringify(r.start)} step ${slot},${button},${mode}\n${JSON.stringify(state(data.items, inv))}\n${JSON.stringify(rest)}`; break; }
    }
  }
  assert.ok(steps > 500);
  assert.equal(bad, 0, `${bad} scripts differ; first: ${first}`);
});

// Item frame: the frame's item is a deep copy of the stack, so a raw Damage rides the single player save record, the JSON the server saves and sends (hset), and the Item
// compound of an imported frame (hangingFromNbt reads it through itemFromOriginalRaw, entnbt107). Port-read for the save and wire paths; the import is replayed.
test('item frame: a raw-Damage item survives the save record, the wire copy and a reload', () => {
  const sword = fromEnc([276, 1, 5000, [], [], 0, 0, null]), wool = fromEnc([35, 1, 20, [], [], 0, 0, null]);
  assert.equal(nativeDamage(sword), 5000);
  assert.equal(nativeDamage(wool), 20);
  for (const item of [sword, wool]) {
    const h = new Hanging();
    const frame = h.make('frame', 2, 3, 64, 3, { item: structuredClone(item) });
    h.entities.push(frame);
    const saved = JSON.parse(JSON.stringify(h.toJSON())); // the JSON text of the single player save and of the server's world file
    const back = Hanging.fromJSON(saved);
    assert.deepEqual(back.entities[0].item, item);
    const wire = JSON.parse(JSON.stringify({ k: 'h1', p: 'S0E', t: 71, x: 96, y: 2048, z: 96, data: 2, meta: [[5, 2, frame.item], [0, 3, 0]] }));
    const client = new ClientHanging();
    client.apply({ hset: [wire] });
    assert.deepEqual(client.list()[0].item, item);
  }
});
