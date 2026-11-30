import { test } from "node:test";
import assert from "node:assert/strict";
import { World, WOODEN_DOOR } from "./world.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { IDLE_INPUT } from "./multiplayer/protocol.js";
import { BED } from "./world.js";
import { EntityWorld } from "./entities.js";
import { spawnDragonIfAbsent } from "./dragon-mobs.js";
import { langReady } from "./chat-component.js";

await langReady;
const key = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
function server(names) {
  const world = new World("mp-village-b66");
  for (let x = 20; x <= 110; x++) for (let z = 20; z <= 110; z++) for (let y = 9; y <= 24; y++) world.put(x, y, z, y === 9 ? 1 : 0, 0, false);
  world.spawn = () => ({ x: 64.5, y: 10, z: 64.5 });
  const sim = new DedicatedSimulation({}, { world, mobs: true, gameMode: "survival" });
  sim.mobs.mobs.entities.length = 0;
  sim.mobs.spawning = false;
  const ps = names.map((name, i) => { const p = sim.addPlayer("p" + i, name, key(i + 1)); p.position.copy({ x: 64.5 + i * 2, y: 10, z: 64.5 }); p.previous.copy(p.position); return p; });
  for (const p of ps) sim.input(p.id, { type: "input", controls: { ...IDLE_INPUT }, yaw: 0, pitch: 0, current: 0, hotbar: Array(9).fill(null) });
  for (let i = 0; i < 3; i++) sim.tick();
  for (const p of ps) p.survival.protection = 0;
  return { sim, ps };
}
function village(sim, x = 66.5, z = 64.5) {
  const door = (dx, dz) => { sim.world.put(dx, 10, dz, WOODEN_DOOR, 0, false); sim.world.put(dx, 11, dz, WOODEN_DOOR, 8, false); for (let a = dx - 6; a < dx; a++) for (let b = dz - 4; b <= dz + 4; b++) sim.world.put(a, 13, b, 1, 0, false); };
  const v = sim.mobs.mobs.create("villager", x, 10, z); sim.mobs.mobs.entities.push(v);
  door(70, 64);
  for (let i = 0; i < 10; i++) sim.tick();
  const col = sim.mobs.mobs.villages;
  assert.equal(col.villages.length, 1);
  sim.mobs.mobs.ai.brain(v).village = col.villages[0];
  return { v, vg: col.villages[0] };
}
test("credit104: an arrow of one player hits a village villager while the AI's view is another player's: the shooter pays the reputation", () => {
  const { sim, ps: [alex, bob] } = server(["Alex", "Bob"]);
  const { v, vg } = village(sim);
  sim.mobs.use(sim.mobs.views.get(alex.id));
  const arrows = sim.dispense.arrows;
  const a = arrows.make({ x: v.x, y: 10.9, z: v.z - 1.5, mx: 0, my: 0, mz: 1, yaw: 0, pitch: 0 }, arrows.rng(), { shooter: "player", pickup: 1, owner: bob, ownerName: bob.name });
  arrows.list.push(a);
  sim.dispense.tickArrow(sim.dispense, a, sim.dispense.arrowCtx(sim.dispense));
   assert.equal(vg.playerReputation("Bob"), -1);
  assert.equal(vg.playerReputation("Alex"), 0);
});

function shoot(sim, shooter, v, extra = {}) {
  const arrows = sim.dispense.arrows;
  const a = arrows.make({ x: v.x, y: 10.9, z: v.z - 1.5, mx: 0, my: 0, mz: 1, yaw: 0, pitch: 0 }, arrows.rng(), { shooter: "player", pickup: 1, owner: shooter, ownerName: shooter.name, ...extra });
  arrows.list.push(a);
  sim.dispense.tickArrow(sim.dispense, a, sim.dispense.arrowCtx(sim.dispense));
  return a;
}
test("credit104: the villager's death by an arrow costs the shooter -2 more, and the AI's view is put back afterwards", () => {
  const { sim, ps: [alex, bob] } = server(["Alex", "Bob"]);
  const { v, vg } = village(sim);
  const view = sim.mobs.views.get(alex.id).view;
  sim.mobs.use(sim.mobs.views.get(alex.id));
  v.health = 0.5;
  shoot(sim, bob, v);
  assert.equal(vg.playerReputation("Bob"), -3, "-1 for the hit, -2 for the kill");
  assert.equal(vg.playerReputation("Alex"), 0);
  assert.equal(sim.mobs.mobs.ai.player, view, "the view the last mob used is back");
});
test("credit104: an arrow of a dead body (respawned shooter) still names the shooter", () => {
  const { sim, ps: [alex, bob] } = server(["Alex", "Bob"]);
  const { v, vg } = village(sim);
  sim.mobs.use(sim.mobs.views.get(alex.id));
  shoot(sim, bob, v, { ownerBody: sim.serverSurvival.deadBody(bob) });
  assert.equal(vg.playerReputation("Bob"), -1);
  assert.equal(vg.playerReputation("Alex"), 0);
  assert.equal(vg.playerReputation("Player"), 0);
});

// ---- sleeping players are 0.2 x 0.2 projectile targets ----
test("credit104 (yz.a(III) setSize(0.2, 0.2)): arrows and balls pass over the empty air above a lying player", () => {
  const { sim, ps: [sleeper] } = server(["Sleeper"]);
  sim.time = 14000;
  sim.world.put(64, 10, 64, BED, 0, false); sim.world.put(64, 10, 65, BED, 8, false);
  sleeper.position.copy({ x: 64.5, y: 10, z: 63.5 }); sleeper.previous.copy(sleeper.position);
  assert.equal(sim.sleep.use(sleeper, 64, 10, 65), true);
  assert.ok(sleeper.sleeping);
  const t = sim.dispense.targets(sim.dispense).find(x => x.ref === sleeper);
  assert.ok(Math.abs(t.box[3] - t.box[0] - 0.2) < 1e-6, "0.2 wide");
  assert.ok(Math.abs(t.box[4] - t.box[1] - 0.2) < 1e-6, "0.2 high");
  assert.equal(t.box[1], sleeper.position.y);
});
test("credit104: a standing player keeps the 0.6 x 1.8 target", () => {
  const { sim, ps: [p] } = server(["Stander"]);
  const t = sim.dispense.targets(sim.dispense).find(x => x.ref === p);
  assert.ok(Math.abs(t.box[3] - t.box[0] - 0.6) < 1e-6);
  assert.ok(Math.abs(t.box[4] - t.box[1] - 1.8) < 1e-6);
});
test("credit104: a snow golem's ball target for a lying player is the 0.2 x 0.2 box too", () => {
  const { sim, ps: [sleeper] } = server(["Sleeper"]);
  sim.time = 14000;
  sim.world.put(64, 10, 64, BED, 0, false); sim.world.put(64, 10, 65, BED, 8, false);
  sleeper.position.copy({ x: 64.5, y: 10, z: 63.5 }); sleeper.previous.copy(sleeper.position);
  assert.equal(sim.sleep.use(sleeper, 64, 10, 65), true);
  sim.tick();
  const t = sim.mobs.mobs.golemBalls.playerTargets().find(x => x.ref === sleeper);
  assert.ok(t && Math.abs(t.box[4] - t.box[1] - 0.2) < 1e-6 && Math.abs(t.box[3] - t.box[0] - 0.2) < 1e-6);
});

// ---- ender dragon: a part's hit is EntityLivingBase.attackEntityFrom (xa.a(wy, ro, F) -> xa.e -> sv.a(ro, F)) ----
function dragonWorld() {
  const cells = new Map();
  const world = { numericSeed: 1, solid: () => false, surface: () => 0, spawn: () => ({ x: 0, y: 64, z: 0 }), get: (x, y, z) => cells.get(x + "," + y + "," + z) ?? 0, getMeta: () => 0, set(x, y, z, id) { cells.set(x + "," + y + "," + z, id); return true; }, inside: () => true, streaming: true, isTicking: () => true, height: 256 };
  const w = new EntityWorld(world, [], () => 0.5), d = spawnDragonIfAbsent(world, w), deaths = [], od = w.onDeath;
  w.onDeath = function (e, src) { deaths.push([e.type, !!src.player, e.recentlyHit]); return od.call(this, e, src); };
  return { w, d, deaths };
}
const hit = (w, d, n) => w.attackEntityFrom(d, n, { player: true, name: "player", from: { x: 0, z: 0 } });
test("credit104 (single player): the blow that takes the dragon's last health runs onDeath with the recentlyHit already set", () => {
  const { w, d, deaths } = dragonWorld();
  hit(w, d, 10);
  assert.deepEqual(deaths, []);
  d.hurtResist = 0; d.health = 1;
  hit(w, d, 5);
  assert.deepEqual(deaths, [["ender_dragon", true, 100]]);
  hit(w, d, 5);
  assert.equal(deaths.length, 1, "a dead dragon is not killed twice");
});
test("credit104 (sv.a(ro, F)): a player hit the hurt-resistance test refuses does not renew recentlyHit", () => {
  const { w, d } = dragonWorld();
  hit(w, d, 10);
  d.recentlyHit = 0;
  hit(w, d, 5);
  assert.equal(d.health, 190);
  assert.equal(d.recentlyHit, 0);
});
