// Batch 104 entnbt104: how loaded raw entity values behave in play. Bytecode-read on the 1.7.10 jar (wi.cB / cC / cE / cF / cM / cT / a(wf) / a(rx) / cO / cs, ym.a(int) / bX / bT / B,
// wn.cg, yh.h -> yq.h, tg owner compare); see .shared-memory/notes/entnbt104-b104-track.md.
import test from "node:test";
import assert from "node:assert/strict";
import { Survival } from "./survival.js";
import { EntityWorld } from "./entities.js";
import { canCure } from "./zombie-villager.js";
import * as H from "./horse.js";
import { horseFieldsFrom } from "./horse-live.js";
import { gearSize, layout, syncGear, slotValid, HorseContainer } from "./horse-gear.js";
import { slimeRawFields, slimeRestore, slimeChildren, slimeTouches, slimeSaveSize, mobScale } from "./slime.js";
import { ownerFromNbt, ownerPresent, relinkMobs } from "./owner-links.js";
import { ownedBy } from "./multiplayer/server-owners.js";
import { offlineUuid } from "./stats.js";
import { NBT } from "./nbt.js";
import { JavaRandom } from "./lighting.js";

const grass = { numericSeed: 1, solid: (x, y, z) => y < 0, get: (x, y, z) => (y < 0 ? 1 : 0), surface: () => 0, spawn: () => ({ x: 64.5, y: 0, z: 64.5 }) };
const player = { x: 64, y: 0, z: 64, alive: true, width: 0.6, height: 1.8, eyeHeight: 1.62 };

test("item 1: a pigman with ConversionTime counts down and becomes a villager (yh.h calls yq.h); the apple cure stays zombie only (yh.a(yz) returns false)", () => {
  const w = new EntityWorld(grass, [{ id: "mob-1", type: "pigman", x: 64, y: 0, z: 66, health: 20, conversionTime: 3, villager: true }], () => 0.5);
  for (let i = 0; i < 3; i++) w.tick(player, new Survival({}));
  assert.deepEqual(w.entities.map((e) => e.type), ["villager"]);
  assert.equal(canCure({ type: "pigman", villager: true, effects: [{ id: 18 }] }, 322 + 50), false);
  assert.equal(canCure({ type: "pigman", villager: true, effects: [{ id: 18 }] }, 322), false);
});

const fresh = () => ({ horse: H.blankHorse() });
test("item 2: a raw horse Type plays as type 0 for sounds and drops but its predicates are the raw byte's (no armour, no chest, breeds only with its own Type)", () => {
  const raw = { ...H.blankHorse(), rawType: 5, tame: true };
  assert.equal(H.nativeType(raw), 5);
  assert.equal(H.interactHorse(raw, 417).action, "mount", "horse armour does nothing for a non-cB type");
  assert.equal(H.interactHorse({ ...H.blankHorse(), tame: true }, 417).action, "gui");
  assert.equal(H.interactHorse(raw, 54).action, "mount", "no chest on a raw Type");
  const f = horseFieldsFrom({ horse: { type: 0, rawType: 5, tame: true, armor: 2 } }, fresh()).horse;
  assert.equal(f.rawType, 5);
  assert.equal(f.armor, 0, "wi.cO sets the armour only when cB()");
  const a = { ...H.blankHorse(), rawType: 5, tame: true, health: 53 }, b = { ...a }, z = { ...H.blankHorse(), tame: true, health: 53 };
  assert.equal(H.canMateWith(a, b), true);
  assert.equal(H.canMateWith(a, z), false);
  assert.equal(H.canMateWith({ ...z }, { ...z, type: 1 }), true);
  assert.equal(H.canMateWith({ ...z, type: 1 }, { ...z }), true);
  assert.equal(H.canMateWith({ ...z, type: 3 }, { ...z, type: 3 }), false);
  const r = new JavaRandom(7);
  const c = H.childOf(a, b, r);
  assert.equal(c.rawType, 5);
  assert.equal(c.variant, 0, "a foal of another Type than 0 rolls no colour");
  assert.equal(H.childOf(z, z, new JavaRandom(1)).rawType, undefined);
});

test("item 3: ChestedHorse is kept on a live restore for every Type; only a chested donkey or mule has the 17 slots", () => {
  for (const type of [0, 3, 4]) {
    const h = horseFieldsFrom({ horse: { type, chested: true } }, fresh()).horse;
    assert.equal(h.chested, true, `type ${type}`);
    assert.equal(gearSize(h), 2);
    assert.equal(layout(h).filter((s) => s.slot >= 2 && s.slot < 17 && s.y < 80).length, 0, "no chest slots to draw");
    assert.equal(new HorseContainer({ hotbar: [], main: [] }, h).size, 2);
  }
  for (const type of [1, 2]) assert.equal(gearSize(horseFieldsFrom({ horse: { type, chested: true } }, fresh()).horse), 17);
  const raw = horseFieldsFrom({ horse: { type: 0, rawType: 9, chested: true } }, fresh()).horse;
  assert.equal(raw.chested, true);
  assert.equal(gearSize(raw), 2);
  const armoured = { ...H.blankHorse(), rawType: 9, items: [null, { id: 417, count: 1, damage: 0 }] };
  assert.equal(syncGear(armoured).armor, 0);
  assert.equal(slotValid(armoured, 1, { id: 417, count: 1, damage: 0 }), false);
});

test("item 4: a slime above Size 126 has a watcher byte size, an int box and imul health", () => {
  const raw = slimeRawFields(127); // s = 128
  assert.equal(raw.size, -128);
  assert.equal(raw.rawSize, 128);
  assert.equal(slimeRawFields(255).size, 0);
  assert.equal(slimeRawFields(126).rawSize, undefined);
  assert.deepEqual(slimeRawFields(126), { size: 127 });
  const e = { type: "slime", ...slimeRestore({ size: -128, rawSize: 128 }, { jumpDelay: 5 }) };
  assert.equal(e.size, -128);
  assert.equal(e.health, 16384);
  assert.equal(Math.fround(0.6 * mobScale(e)), Math.fround(0.6 * 128));
  assert.equal(slimeSaveSize(e), -129);
  assert.equal(slimeChildren(new JavaRandom(1), { ...e, health: 0 }).length, 0, "bX() <= 1 never splits");
  assert.equal(slimeTouches(e.size, 0, true), false, "bT: size > 1");
  assert.equal(slimeChildren(new JavaRandom(1), { type: "slime", size: 127, health: 0, x: 0, y: 0, z: 0 })[0].size, 63);
  const w = new EntityWorld(grass, [{ id: "mob-1", type: "slime", x: 64, y: 0, z: 66, health: 16384, ...slimeRawFields(127) }], () => 0.5);
  assert.ok(Math.abs(w.size(w.entities[0])[0] - 76.8) < 1e-5);
});

test("item 5: a legacy Owner name is compared by its UUID, in single player and on the server (already native)", () => {
  const tag = new Map([["Owner", { type: NBT.STRING, value: "Steve" }]]);
  assert.equal(ownerFromNbt(tag, "wolf"), offlineUuid("Steve"));
  const wolf = { type: "wolf", owner: "player", ownerUuid: offlineUuid("Steve") };
  assert.equal(ownerPresent(wolf), false, "a foreign owner is no owner here");
  relinkMobs([wolf], offlineUuid("Steve"));
  assert.equal(ownerPresent(wolf), true);
  const other = { type: "wolf", owner: "player", ownerUuid: offlineUuid("Steve") };
  relinkMobs([other], offlineUuid("Alex"));
  assert.equal(ownerPresent(other), false);
  const s = { type: "ocelot", owner: "player", ownerUuid: offlineUuid("Steve") };
  assert.equal(ownedBy(s, { name: "Steve", resumeKey: "k1" }), true);
  assert.equal(ownedBy(s, { name: "Alex", resumeKey: "k2" }), false);
});
