// b104 abilities104: capabilities.isCreativeMode readers (anvil / enchanting cost text), the entity middle-click pick (bao.ao) and the S39 / S07 respawn order.
import test from "node:test";
import assert from "node:assert/strict";
import { setAbilityFlags, abilityFlags, applyGameType, capabilityCreative } from "./ability-flags.js";
import { entityPickStack, entityPickAction, aimedPickEntity } from "./entity-pick.js";
import { AnvilContainer } from "./anvil-container.js";
import { EnchantingContainer } from "./enchanting-container.js";
import { anvilCost } from "./gui.js";
import { enchantOptionDraw } from "./container-widgets.js";
import { Survival } from "./survival.js";
import { makeStack } from "./inventory.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { abilitiesMessage } from "./multiplayer/abilities.js";
import { writePackets } from "./multiplayer/net-packet-ids.js";
import { World } from "./world.js";
import { PAINTING_ITEM, FRAME_ITEM } from "./hanging.js";
import { LEAD_ITEM } from "./horse-gear.js";
import { BOAT_ITEM } from "./boats.js";
import { ITEM_SPAWN_EGG } from "./spawn-eggs.js";

const S39 = (o) => ({ invulnerable: false, flying: false, allowFlying: false, creative: false, ...o });
const withFlags = (m, fn) => { setAbilityFlags(m); try { return fn(); } finally { setAbilityFlags(); } };
const newInventory = () => new Survival({}, "survival").inventory;

test("the anvil's Too Expensive cap, red cost and take check read the S39 creative flag, not the mode", () => {
  const build = (mode, flag) => withFlags(flag === null ? null : S39({ creative: flag, allowFlying: flag }), () => {
    const a = new AnvilContainer({ inventory: newInventory(), creative: capabilityCreative(() => mode), experienceLevel: () => 0, payExperienceLevels: () => {} });
    a.setInput(0, makeStack(103, 1, 900, undefined, { repairCost: 63 })); // a damaged pickaxe with a huge repair cost: cost >= 40
    a.setInput(1, makeStack(103, 1, 0));
    return { cost: a.maximumCost, tooExpensive: a.tooExpensive, text: anvilCost(a).text, canTake: a.canTake() };
  });
  const survivalMode = build(false, false);
  assert.equal(survivalMode.tooExpensive, true); assert.equal(survivalMode.text, "Too Expensive!"); assert.equal(survivalMode.canTake, false);
  const flagged = build(false, true); // survival mode, isCreativeMode true: the cap is gone and any cost is takeable
  assert.equal(flagged.tooExpensive, false); assert.match(flagged.text, /^Enchantment Cost: \d+$/); assert.equal(flagged.canTake, true);
  const modeOnly = build(true, false); // creative mode, isCreativeMode false (a later S39): capped
  assert.equal(modeOnly.tooExpensive, true); assert.equal(modeOnly.canTake, false);
  const single = build(true, null); // single player: no S39, the mode is the capability
  assert.equal(single.tooExpensive, false); assert.equal(single.canTake, true);
});

test("an enchanting button's level check reads the S39 creative flag, not the mode", () => {
  const flat = { get: () => 0 };
  const make = (mode, flag) => withFlags(flag === null ? null : S39({ creative: flag }), () => {
    const c = new EnchantingContainer({ inventory: newInventory(), world: flat, x: 0, y: 64, z: 0, creative: capabilityCreative(() => mode), experienceLevel: () => 0, payExperienceLevels: () => {} });
    c.table.enchantLevels = [8, 16, 30];
    c.setItem(makeStack(103, 1, 0));
    return { can: c.canEnchant(2), draw: enchantOptionDraw(2, { level: 30, xpLevel: 0, creative: c.creative(), mouseX: 0, mouseY: 0 }).state };
  });
  assert.deepEqual(make(false, false), { can: false, draw: "poor" });
  assert.deepEqual(make(false, true), { can: true, draw: "on" });
  assert.equal(make(true, false).can, false);
  assert.equal(make(true, null).can, true);
});

test("entity middle-click: the item per entity (bao.ao bytecode table)", () => {
  assert.deepEqual(entityPickStack({ kind: "painting", art: 0 }), { id: PAINTING_ITEM });
  assert.deepEqual(entityPickStack({ kind: "frame", item: null }), { id: FRAME_ITEM });
  assert.deepEqual(entityPickStack({ kind: "frame", item: { id: 103, damage: 7 } }), { id: 103, damage: 7, raw: undefined }); // the displayed stack, item + damage
  assert.deepEqual(entityPickStack({ kind: "knot" }), { id: LEAD_ITEM });
  assert.deepEqual(entityPickStack({ type: "leash_knot", knotRef: {} }), { id: LEAD_ITEM });
  assert.deepEqual(entityPickStack({ boat: true, type: 0 }), { id: BOAT_ITEM }); // a boat has numeric type 0 too
  const ids = [0, 1, 2, 3, 4, 5, 6].map((type) => entityPickStack({ type }).id);
  assert.equal(new Set(ids).size, 6); assert.equal(ids[0], ids[4]); // spawner cart: the plain minecart (default branch)
  assert.deepEqual([2, 1, 3, 5, 6].map((t) => entityPickStack({ type: t }).id), [2090, 450, 2091, 2092, 2093]);
  assert.equal(entityPickStack({ type: "pig" }).id, ITEM_SPAWN_EGG); assert.equal(entityPickStack({ type: "pig" }).damage, 90);
  assert.equal(entityPickStack({ type: "pigman" }).damage, 57); assert.equal(entityPickStack({ type: "horse" }).damage, 100); assert.equal(entityPickStack({ type: "mooshroom" }).damage, 96);
  for (const t of ["wither", "ender_dragon", "iron_golem", "snow_golem", "giant", "player", "arrow"]) assert.equal(entityPickStack({ type: t }), null, t); // no egg in EntityList.entityEggs
});

test("entity middle-click needs the S39 creative flag; the picked stack goes to the hotbar", () => {
  const cart = { type: 2 };
  const run = (flag, entity = cart) => { const inv = newInventory(); const act = entityPickAction(inv, entity, flag); return { act, inv }; };
  assert.equal(run(false).act, null); // survival: nothing, and main.js does not fall through to the block
  const { act, inv } = run(true); act();
  assert.equal(inv.held.id, 2090); assert.equal(inv.held.count, 1);
  const again = run(true); again.inv.main[4] = makeStack(2090, 3, 0); again.act(); assert.equal(again.inv.current, 4); // an existing hotbar stack is selected
  const egg = run(true, { type: "pig" }); egg.act(); assert.deepEqual([egg.inv.held.id, egg.inv.held.damage], [ITEM_SPAWN_EGG, 90]);
  assert.equal(run(true, { type: "wither" }).act, null);
  // flag follows S39 through the module the clients use
  assert.equal(withFlags(S39({ creative: true }), () => entityPickAction(newInventory(), cart, abilityFlags().creative)) !== null, true);
  assert.equal(withFlags(S39({ creative: false }), () => entityPickAction(newInventory(), cart, abilityFlags().creative)), null);
});

test("aimedPickEntity unwraps each aimed shape and treats another player as a pickless hit", () => {
  const e = { n: 1 };
  assert.equal(aimedPickEntity({ aimedEntity: { entity: e } }), e); assert.equal(aimedPickEntity({ aimedCart: { cart: e } }), e); assert.equal(aimedPickEntity({ aimedHanging: { entity: e } }), e);
  assert.equal(aimedPickEntity({ aimedRemoteMob: { entity: e } }), e); assert.equal(aimedPickEntity({ aimedRemoteVeh: { vehicle: e } }), e);
  assert.equal(entityPickStack(aimedPickEntity({ aimedRemotePlayer: { id: 3 } })), null); assert.equal(aimedPickEntity({}), null);
});

test("S07 respawn order: S39 precedes S07, and S07's setGameType leaves the S39 flags unchanged", () => {
  for (const mode of ["creative", "survival", "adventure"]) {
    const world = new World("abilities104");
    for (let x = 40; x <= 90; x++) for (let z = 40; z <= 90; z++) for (let y = 9; y <= 20; y++) world.put(x, y, z, y === 9 ? 3 : 0, 0, false);
    world.spawn = () => ({ x: 64.5, y: 10, z: 64.5 });
    const s = new DedicatedSimulation({}, { world, gameMode: mode }), p = s.addPlayer("a", "A", "00000000-0000-0000-0000-000000000001");
    p.survival.mode = mode; p.survival.health = 0; p.dead = true; p.flying = true;
    assert.equal(s.serverSurvival.respawn(p), true);
    const ab = p.dimOut.find((m) => m.type === "abilities");
    assert.deepEqual(writePackets(ab, {}).slice(0, 3).map((r) => r[0]), [57, 7, 8]); // S39, S07, S08 (bytecode-read oi.a(mw, int, boolean))
    setAbilityFlags(ab); const afterS39 = { ...abilityFlags() };
    applyGameType(p.survival.mode); // S07 -> PlayerControllerMP.setGameType -> ahk.a(yw)
    assert.deepEqual(abilityFlags(), afterS39, mode);
    assert.deepEqual(afterS39, { disableDamage: abilitiesMessage(p).invulnerable, flying: false, allowFlying: mode === "creative", creative: mode === "creative" }, mode);
    setAbilityFlags();
  }
  // the reverse order (S07 after a stale creative S39) is the native clobber: only a non-server S39 would differ
  withFlags(S39({ creative: true, allowFlying: true, invulnerable: true, flying: true }), () => { applyGameType("survival"); assert.deepEqual(abilityFlags(), { disableDamage: false, flying: false, allowFlying: false, creative: false }); });
});
