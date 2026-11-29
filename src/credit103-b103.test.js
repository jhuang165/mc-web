// b103 credit103: (1) minecart TNT has no placer (single player and server); (2) a mob killed by a hazard inside the 100-tick recentlyHit window keeps the player's credit;
// (3) EntityIronGolem.onDeath reads attackingPlayer, not recentlyHit; (4) a burning arrow's TNT has the old EntityPlayerMP (dead body or removed record) as placer;
// (5) a snowball or egg wakes a sleeping player.
// Bytecode-read (javap -c -p, 1.7.10 jar):
//   xv (EntityMinecartTNT).b(double): ahb.a(this, x, y, z, 4 + rand * 1.5 * d, true): the exploder is the cart; agw.c() (getExplosivePlacedBy) is null for a null exploder, the placer for an xw (primed TNT),
//     the entity itself for an sv, else null: a cart is none of them, so no source entity.
//   wt.a(ro) (EntityIronGolem.onDeath): `!cc() && aR != null && bp != null` -> village.a(aR.name, -5): attackingPlayer, so a tamed wolf (aS 100, aR null) costs nothing.
//   sv.a(ro, F) 208-296: a yz source entity sets aS = 100 and aR; a tamed wolf sets aS = 100 and clears aR. sv.C 417-439: `aS > 0 ? aS-- : aR = null`.
//   aob.a(ahb, III, sa): a burning arrow's TNT takes zc.c (the shooter field, the old EntityPlayerMP after a respawn or a logout) when it is an sv.
//   yz.a(ro, F): invulnerable / Creative / dead return first, then `bm()` (sleeping) wakes the player, and only then `if (amount == 0) return false`.
import { test } from "node:test";
import assert from "node:assert/strict";
import { EntityWorld } from "./entities.js";
import { World, TNT } from "./world.js";
import { Survival } from "./survival.js";
import { langReady } from "./chat-component.js";
import { applyExplosion } from "./explosion-simulation.js";
import { JavaRandom } from "./java-random.js";
import { tntExplode } from "./cart-variants.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { BED } from "./world.js";

await langReady;
const key = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;

// ---- 1. minecart TNT: single player (main.js cartHost: exploder null, no attacker) ----
function sp() {
  const world = new World("b103-credit", "meadow");
  for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) { world.put(x, 60, z, 1, 0, false); for (let y = 61; y < 72; y++) world.put(x, y, z, 0, 0, false); }
  world.put(8, 61, 6, TNT, 0, false);
  const w = new EntityWorld(world, []), s = new Survival(); s.health = 20; s.protection = 0;
  const primed = [], xp = [];
  const state = { world, random: new JavaRandom(1), weather: { random: new JavaRandom(1) }, mobs: w, items: { spawn() {}, items: [] }, xpOrbs: { spawn() {}, orbs: [] }, arrows: [], projectiles: [], primed, survival: s, position: { x: 8.5, y: 61, z: 8.5 }, velocity: { x: 0, y: 0, z: 0 }, farming: { observe() {} } };
  return { world, w, s, state, primed, xp };
}
test("credit103: a TNT minecart's blast (single player, main.js cartHost) has no source entity: no credit, no revenge, a chained TNT has no placer", () => {
  const { w, s, state, primed } = sp();
  const z = w.create("zombie", 8.5, 61, 7.5); w.entities.push(z); z.health = 0.5;
  const cart = { x: 8.5, posY: 61.5, z: 6.5, type: 3, dead: false, random: new JavaRandom(3), fuse: -1 };
  tntExplode(cart, 0, { explode: (c, x, y, zz, power) => applyExplosion(state, { x, y, z: zz, size: power, exploder: null, attacker: null }) });
  assert.equal(cart.dead, true);
  assert.ok(z.health <= 0, "the zombie died in the blast");
  assert.equal(z.recentlyHit ?? 0, 0, "no recentlyHit: no experience, no player-only drops");
  assert.ok(!z.attackingPlayer);
  assert.equal(primed.length, 1, "the TNT block in the blast primed");
  assert.equal(primed[0].placer, null, "agw.c() is null for a cart exploder");
  assert.equal(s.health < 20, true, "the player is in reach");
  assert.equal(s.combat.entries.at(-1).src.entity ?? null, null, "the player's source has no entity");
});

// ---- server harness ----
function server(names) {
  const world = new World("b103-credit");
  for (let x = 30; x <= 100; x++) for (let z = 30; z <= 100; z++) for (let y = 9; y <= 30; y++) world.put(x, y, z, y === 9 ? 3 : 0, 0, false);
  world.spawn = () => ({ x: 64.5, y: 10, z: 64.5 });
  const sim = new DedicatedSimulation({}, { world, mobs: true, gameMode: "survival" });
  sim.mobs.mobs.entities.length = 0;
  sim.mobs.spawning = false;
  const ps = names.map((name, i) => { const p = sim.addPlayer("p" + i, name, key(i + 1)); p.position.copy({ x: 64.5 + i * 2, y: 10, z: 64.5 }); p.previous.copy(p.position); return p; });
  for (let i = 0; i < 3; i++) sim.tick();
  for (const p of ps) p.survival.protection = 0;
  return { sim, ps };
}
test("credit103: a TNT minecart's blast on the dedicated server names nobody: the death message is the plain one and nobody is credited", () => {
  const { sim, ps: [victim] } = server(["Victim"]);
  victim.survival.health = 1;
  const z = sim.mobs.mobs.create("zombie", 65.5, 10, 65.5); sim.mobs.mobs.entities.push(z);
  const cart = sim.vehicles.spawnVehicle("tnt_minecart", 66.5, 10.5, 64.5);
  assert.ok(cart, "a TNT cart");
  sim.events = [];
  tntExplode(cart, 0, sim.vehicles.cartHost);
  sim.tick();
  const ev = sim.events.find((e) => e.type === "death" && e.id === victim.id);
  assert.ok(ev, "the player died");
  assert.equal(ev.killer, undefined);
  assert.match(JSON.stringify(ev.component), /death\.attack\.explosion"|blew up/);
  assert.doesNotMatch(JSON.stringify(ev.component), /explosion\.player/);
  assert.equal(z.recentlyHit ?? 0, 0);
});

// ---- 2. recentlyHit window: any later hazard kill keeps the credit ----
test("credit103 (sv.a(ro) / sv.aF): a mob a player hit and then fall, lava, fire, drowning or the void killed within 100 ticks still gives experience; later it does not", () => {
  for (const name of ["fall", "lava", "onFire", "drown", "outOfWorld", "inWall"]) {
    const w = new EntityWorld(new World("b103-hazard", "meadow"), []);
    const z = w.create("zombie", 0.5, 10, 0.5); w.entities.push(z);
    w.attackEntityFrom(z, 1, { from: { x: 0, z: 0 }, player: true, name: "player" });
    assert.equal(z.recentlyHit, 100);
    z.hurt = 0; z.health = 1;
    w.hazard(z, 40, name);
    assert.ok(z.health <= 0, name);
    for (let i = 0; i < 20; i++) w.deathUpdate(z, { width: 0.6, height: 1.8 });
    assert.equal(w.events.filter((e) => e.xp).length, 1, `${name}: experience`);
  }
  const w = new EntityWorld(new World("b103-hazard", "meadow"), []);
  const z = w.create("zombie", 0.5, 10, 0.5); w.entities.push(z);
  z.recentlyHit = 0; z.health = 1;
  w.hazard(z, 40, "fall");
  for (let i = 0; i < 20; i++) w.deathUpdate(z, { width: 0.6, height: 1.8 });
  assert.equal(w.events.filter((e) => e.xp).length, 0, "no recent hit, no experience");
});

// ---- 3. iron golem reputation ----
function villageGolem() {
  const world = new World("b103-golem", "meadow");
  for (let x = -20; x < 20; x++) for (let z = -20; z < 20; z++) { world.put(x, 60, z, 1, 0, false); for (let y = 61; y < 70; y++) world.put(x, y, z, 0, 0, false); }
  const w = new EntityWorld(world, []);
  const g = w.create("iron_golem", 5.5, 61, 5.5); w.entities.push(g);
  const calls = [];
  w.ai.brain(g).village = { changeReputation: (name, n) => calls.push([name, n]), addOrRenewAggressor() {}, findNearestAggressor: () => null, isInside: () => true, getCenter: () => null };
  return { w, g, calls };
}
test("credit103 (wt.a(ro)): a village golem a player hit and then a fall killed costs that player 5 reputation; a tamed wolf's last hit costs nothing", () => {
  { const { w, g, calls } = villageGolem(); w.attackEntityFrom(g, 1, { from: { x: 0, z: 0 }, player: true, name: "player" }); g.hurt = 0; g.health = 1; w.hazard(g, 50, "fall"); assert.deepEqual(calls, [["Player", -5]]); }
  { const { w, g, calls } = villageGolem(); const wolf = w.create("wolf", 4.5, 61, 4.5); wolf.owner = 'Player'; w.entities.push(wolf);
    g.health = 1; w.attackEntityFrom(g, 5, { attacker: wolf, name: "mob", player: false });
    assert.equal(g.recentlyHit, 100); assert.equal(g.attackingPlayer ?? null, null);
    assert.deepEqual(calls, [], "aR is null: nothing"); }
  { // a player's hit, then a tamed wolf's: the wolf clears aR (sv.a(ro, F)), so the kill costs nothing
    const { w, g, calls } = villageGolem(); const wolf = w.create("wolf", 4.5, 61, 4.5); wolf.owner = 'Player'; w.entities.push(wolf);
    w.attackEntityFrom(g, 1, { from: { x: 0, z: 0 }, player: true, name: "player" }); g.hurt = 0; g.health = 1;
    w.attackEntityFrom(g, 5, { attacker: wolf, name: "mob", player: false });
    assert.deepEqual(calls, []); }
});
test("credit103 (sv.C 417-439): attackingPlayer lasts one tick longer than recentlyHit's 100, then the golem's death costs nothing", () => {
  const { w, g, calls } = villageGolem();
  const player = { x: 0.5, y: 61, z: 0.5, vx: 0, vy: 0, vz: 0, onGround: true }, s = new Survival();
  w.attackEntityFrom(g, 1, { from: { x: 0, z: 0 }, player: true, name: "player" });
  for (let i = 0; i < 100; i++) w.tick(player, s);
  assert.equal(g.recentlyHit, 0); assert.equal(g.attackingPlayer, "Player", "aR is still set on the tick recentlyHit reached 0");
  w.tick(player, s);
  assert.equal(g.attackingPlayer, null);
  g.hurt = 0; g.health = 1; w.hazard(g, 50, "fall");
  assert.deepEqual(calls, []);
});

// ---- 4. a burning arrow's TNT ----
function arrowAtTnt(sim, shooter, extra = {}) {
  const d = sim.dispense, arrows = d.arrows;
  sim.world.put(70, 10, 70, TNT, 0, false);
  const a = arrows.make({ x: 70.5, y: 10.5, z: 68.8, mx: 0, my: 0, mz: 1, yaw: 0, pitch: 0 }, arrows.rng(), { shooter: "player", pickup: 1, owner: shooter, ownerName: shooter.name, ...extra });
  a.fire = 200; arrows.list.push(a);
  return { d, a };
}
test("credit103 (aob.a(ahb, III, sa)): a burning arrow's TNT is placed by the live shooter, by his old body after a respawn, and by his removed record after a logout", () => {
  for (const mode of ["live", "dead", "gone"]) {
    const { sim, ps: [p] } = server(["Shooter"]);
    const { d, a } = arrowAtTnt(sim, p);
    if (mode === "dead") a.ownerBody = sim.serverSurvival.deadBody(p);
    if (mode === "gone") sim.removePlayer("p0");
    for (let i = 0; i < 4 && !d.primed.length; i++) sim.tick();
    assert.equal(d.primed.length, 1, mode);
    const placer = d.primed[0].placer;
    if (mode === "live") assert.equal(placer, p);
    if (mode === "dead") { assert.equal(placer.corpseOf, p); assert.equal(placer.dead, true); }
    if (mode === "gone") assert.equal(placer, p, "the stale record stands for the removed EntityPlayerMP");
  }
});

// ---- 5. snowball / egg wakes a sleeper ----
function bedFixture() {
  const { sim, ps } = server(["Sleeper", "Thrower"]);
  sim.time = 14000; sim.gameRules.doMobSpawning = "false";
  sim.world.put(64, 10, 64, BED, 0, false); sim.world.put(64, 10, 65, BED, 8, false);
  const [sleeper, thrower] = ps;
  sleeper.position.copy({ x: 64.5, y: 10, z: 63.5 }); sleeper.previous.copy(sleeper.position);
  assert.equal(sim.sleep.use(sleeper, 64, 10, 65), true);
  assert.ok(sleeper.sleeping);
  return { sim, sleeper, thrower };
}
test("credit103 (yz.a(ro, F)): a snowball that hits a sleeping player wakes him and does nothing else", () => {
  const { sim, sleeper, thrower } = bedFixture();
  const health = sleeper.survival.health;
  assert.equal(sim.dispense.ballHit(sim.mobs.mobs, sleeper, { thrower, owner: thrower, kind: "snowball" }), false);
  assert.ok(!sleeper.sleeping, "woken");
  assert.equal(sleeper.survival.health, health, "no damage");
});
test("credit103 (mw.a(ro, F)): with PvP off the thrower's snowball does not wake him; a Creative sleeper stays down too", () => {
  { const { sim, sleeper, thrower } = bedFixture(); sim.pvp = false; sim.dispense.ballHit(sim.mobs.mobs, sleeper, { thrower, owner: thrower, kind: "snowball" }); assert.ok(sleeper.sleeping); }
  { const { sim, sleeper, thrower } = bedFixture(); sleeper.survival.mode = "creative"; sim.dispense.ballHit(sim.mobs.mobs, sleeper, { thrower, owner: thrower, kind: "egg" }); assert.ok(sleeper.sleeping); }
});
