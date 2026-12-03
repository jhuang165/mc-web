import { test } from "node:test";
import assert from "node:assert/strict";
import { World } from "./world.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { IDLE_INPUT } from "./multiplayer/protocol.js";
import { makeStack } from "./inventory.js";
import { equipArmor } from "./sp-dispense76.js";
import { ItemEntities } from "./item-entities.js";
import { tickEntitySimulation } from "./entity-simulation.js";

const key = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
function server() {
  const world = new World("credit105");
  for (let x = 40; x <= 90; x++) for (let z = 40; z <= 90; z++) for (let y = 9; y <= 20; y++) world.put(x, y, z, y === 9 ? 1 : 0, 0, false);
  world.spawn = () => ({ x: 64.5, y: 10, z: 64.5 });
  const sim = new DedicatedSimulation({}, { world, mobs: true, gameMode: "survival" });
  sim.mobs.mobs.entities.length = 0; sim.mobs.spawning = false;
  const p = sim.addPlayer("p0", "Alex", key(1)); p.position.copy({ x: 64.5, y: 10, z: 64.5 }); p.previous.copy(p.position);
  sim.input(p.id, { type: "input", controls: { ...IDLE_INPUT }, yaw: 0, pitch: 0, current: 0, hotbar: Array(9).fill(null) });
  for (let i = 0; i < 3; i++) sim.tick();
  return { sim, p };
}
const count = (p) => p.survival.inventory.main.filter(Boolean).length;
// yz.e() builds the collision list from boundingBox.expand(1, 0.5, 1) of the CURRENT box; sleepInBedAt did setSize(0.2, 0.2). An item 1.3 away in x is inside the grown standing box (1.425 with the item's half 0.125) and outside the sleeper's (1.225).
function pickupAt(sleeping) {
  const { sim, p } = server();
  p.sleeping = sleeping;
  const e = sim.items.spawn({ id: 1, count: 1, damage: 0 }, p.position.x + 1.3, p.position.y, p.position.z, { motion: [0, 0, 0] });
  e.delay = 0;
  sim.serverItems.pickup(p, [e.eid], null);
  return count(p);
}
test("credit105: the client's pickup message: a standing player takes an item 1.3 away, a sleeper does not", () => {
  assert.equal(pickupAt(false), 1);
  assert.equal(pickupAt(true), 0);
});
test("credit105: the server's orb pass collects with the sleeper's 0.2 box", () => {
  for (const [sleeping, w] of [[false, 0.6], [true, 0.2]]) {
    const { sim, p } = server(); p.sleeping = sleeping;
    const seen = []; const collect = sim.serverItems.xp.collect.bind(sim.serverItems.xp);
    sim.serverItems.xp.collect = (pos, width, height) => { seen.push([width, height]); return collect(pos, width, height); };
    sim.serverItems.tickOrbs(0);
    assert.deepEqual(seen.map(([a]) => +a.toFixed(2)), [w]);
    assert.equal(+seen[0][1].toFixed(2), sleeping ? 0.2 : 1.8);
  }
});
test("credit105: a stuck arrow 1.45 away (inside the grown standing box) is not taken by a sleeper (tick pass)", () => {
  for (const sleeping of [false, true]) {
    const { sim, p } = server(); p.sleeping = sleeping;
    const arrows = sim.dispense.arrows;
    const a = arrows.make({ x: p.position.x + 1.45, y: p.position.y + 0.5, z: p.position.z, mx: 0, my: 0, mz: 0, yaw: 0, pitch: 0 }, arrows.rng(), { inGround: true, pickup: 1, shooter: null });
    a.shake = 0; arrows.list.push(a);
    sim.dispense.collectArrows(sim.dispense);
    assert.equal(a.dead === true, !sleeping, sleeping ? "a sleeper's 0.2 box does not reach it" : "a standing player takes it");
  }
});
test("credit105: dispenser armour: the selector searches the sleeper's 0.2 x 0.2 box (server)", () => {
  for (const sleeping of [false, true]) {
    const { sim, p } = server(); p.sleeping = sleeping; p.position.copy({ x: 64.8, y: 10, z: 64.5 });
    assert.equal(sim.dispense.equip([65, 10, 64], makeStack(298, 1), 4), !sleeping);
  }
});
test("credit105: dispenser armour: the selector searches the sleeper's 0.2 x 0.2 box (single player)", () => {
  for (const sleeping of [false, true]) {
    const survival = { health: 20, inventory: { armor: [null, null, null, null] } };
    const ok = equipArmor({ player: { position: { x: 64.8, y: 10, z: 64.5 }, width: 0.6, height: 1.8, sleeping }, survival, mobs: { entities: [] }, size: () => [0.6, 1.8] }, [65, 10, 64], makeStack(298, 1), 4);
    assert.equal(ok, !sleeping);
  }
});
test("credit105: single player item pickup uses the sleeper's box", () => {
  for (const sleeping of [false, true]) {
    const items = new ItemEntities(), taken = [];
    const e = items.spawn({ id: 1, count: 1, damage: 0 }, 65.8, 10, 64.5, { motion: [0, 0, 0] }); e.delay = 0;
    const survival = { health: 20, inventory: { add: (s) => { taken.push(s); return 0; } } };
    tickEntitySimulation({ world: new World("credit105sp"), items, primed: [], projectiles: { tick() {}, drain: () => [] }, arrows: { tick() {}, collect: () => 0, list: [] }, mobs: null, survival, position: { x: 64.5, y: 10, z: 64.5 }, width: 0.6, height: 1.8, sleeping });
    assert.equal(taken.length, sleeping ? 0 : 1);
  }
});

// ---- a dragon killed through the end crystal's blast (xa.bP: attackEntityFromPart(head, DamageSource.setExplosionSource(null), 10)) ----
import { EntityWorld } from "./entities.js";
import { spawnDragonIfAbsent, dragonUpdate } from "./dragon-mobs.js";
import { ServerStats } from "./multiplayer/server-stats.js";
import { watchMobStats } from "./stats-live.js";
import { STAT } from "./stats.js";
function dragonWorld() {
  const cells = new Map();
  const world = { numericSeed: 1, solid: () => false, surface: () => 0, spawn: () => ({ x: 0, y: 64, z: 0 }), get: (x, y, z) => cells.get(x + "," + y + "," + z) ?? 0, getMeta: () => 0, set(x, y, z, id) { cells.set(x + "," + y + "," + z, id); return true; }, put() {}, setMeta() {}, getMetaAt: () => 0 };
  const w = new EntityWorld(world, [], () => 0.5), d = spawnDragonIfAbsent(world, w);
  return { w, d };
}
const playerHit = (w, d, n) => w.attackEntityFrom(d, n, { player: true, name: "player", from: { x: 0, z: 0 } });
const healKill = (w, d) => { d.dragon.healer = { dead: true }; d.hurtResist = 0; dragonUpdate(w, d, { x: 0, y: 64, z: 0 }, { health: 20 }); };
function scoreSp(w) { const got = { mobKills: 0, kills: 0 }; watchMobStats(w, { live: { stats: { increment: (id) => { if (id === STAT.mobKills) got.mobKills++; }, kill: () => got.kills++ } } }); return got; }
test("credit105 (single player): a crystal-heal kill scores the last player to hit (mobKills) but runs no Entity.onKillEntity", () => {
  const { w, d } = dragonWorld(), got = scoreSp(w);
  playerHit(w, d, 10); d.hurtResist = 0; d.health = 5;
  healKill(w, d);
  assert.ok(d.health <= 0 && got.mobKills === 1 && got.kills === 0, JSON.stringify([d.health, got]));
});
test("credit105 (single player): a heal kill with nobody having hit the dragon scores nobody; the player's own kill still scores both", () => {
  { const { w, d } = dragonWorld(), got = scoreSp(w); d.health = 5; healKill(w, d); assert.deepEqual(got, { mobKills: 0, kills: 0 }); }
  { const { w, d } = dragonWorld(), got = scoreSp(w); d.health = 5; playerHit(w, d, 10); assert.deepEqual(got, { mobKills: 1, kills: 1 }); }
});
test("credit105: the dragon's recentlyHit and attackingPlayer run down (sv.C), so an old hit scores nothing", () => {
  const { w, d } = dragonWorld(), got = scoreSp(w);
  playerHit(w, d, 10); d.health = 5;
  assert.equal(d.attackingPlayer, "Player");
  for (let i = 0; i < 101; i++) dragonUpdate(w, d, { x: 0, y: 64, z: 0 }, { health: 20 });
  assert.equal(d.recentlyHit, 0); assert.equal(d.attackingPlayer, null);
  healKill(w, d);
  assert.ok(d.health <= 0 && got.mobKills === 0);
});
test("credit105 (server): a crystal-heal kill credits the last player to hit (attackingPlayer, the dragon feeds the CombatTracker too), with mobKills only", () => {
  const { w, d } = dragonWorld();
  const mk = (id) => ({ id, stats: { n: 0, k: 0, increment(s) { if (s === STAT.mobKills) this.n++; }, kill() { this.k++; } } });
  const a = mk("a"), b = mk("b"), sim = { players: new Map([["a", a], ["b", b]]), achievements: { attacker: a } };
  new ServerStats(sim).watchMobs(w);
  playerHit(w, d, 10); d.hurtResist = 0; sim.achievements.attacker = b; playerHit(w, d, 30); // b hit last
  d.health = 5; healKill(w, d);
  assert.ok(d.health <= 0);
  assert.deepEqual([a.stats.n, b.stats.n, a.stats.k, b.stats.k], [0, 1, 0, 0], "the last player to hit (attackingPlayer; the lethal blow emptied the tracker) scored, nobody got the kill-by-type stat");
});
