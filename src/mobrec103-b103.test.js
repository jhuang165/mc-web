// Batch 103 mobrec103: the dedicated server's player tick runs the hurt-window countdown at the player's turn in the world walk (EntityPlayerMP.onUpdate, mw.h), as the single-player
// loop does since b102 (Survival.deferCounters); the effects / movement part (onUpdateEntity, mw.i) is the network phase after it. Bytecode-read in mobrec102 (mw.h holds --bU and
// --hurtResistantTime; mw.i runs from nh.a(jd) after the worlds in MinecraftServer.v), so a poison hit of tick n is counted down by the walk of tick n: a mob there sees 19, not 20.
import test from "node:test";
import assert from "node:assert/strict";
import { World } from "./world.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { langReady } from "./chat-component.js";

await langReady;
const key = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;

function server(count = 1) {
  const world = new World("b103-mobrec");
  for (let x = 30; x <= 100; x++) for (let z = 30; z <= 100; z++) for (let y = 9; y <= 30; y++) world.put(x, y, z, y === 9 ? 3 : 0, 0, false);
  world.spawn = () => ({ x: 64.5, y: 10, z: 64.5 });
  const sim = new DedicatedSimulation({}, { world, mobs: true, gameMode: "survival" });
  sim.mobs.mobs.entities.length = 0;
  sim.mobs.spawning = false; // natural spawns (Math.random) would add mobs that may hurt the player or stand earlier in the list
  const ps = [];
  for (let i = 0; i < count; i++) { const p = sim.addPlayer("p" + i, "P" + i, key(i + 1)); p.position.copy({ x: 64.5 + i * 2, y: 10, z: 64.5 }); p.previous.copy(p.position); ps.push(p); }
  for (let i = 0; i < 3; i++) sim.tick();
  for (const p of ps) { p.survival.protection = 0; p.survival.hurtTicks = 0; p.survival.hurtTime = 0; }
  return { sim, ps };
}
// Stand in for the mob's turn: the hurt window as the first mob of the walk sees it.
function watchMob(sim, p) {
  const ew = sim.mobs.mobs, seen = [];
  const zombie = Object.assign(ew.create("zombie", 90.5, 10, 90.5), { growingAge: 0 });
  ew.entities.push(zombie);
  const before = ew.beforeMob; ew.beforeMob = (e) => { if (e === zombie) seen.push(p.survival.hurtTicks); return before?.(e); };
  return seen;
}
// A network-phase hit (poison, the effect tick): taken inside Survival.tick, as the effects are.
function hitInTick(p) {
  const s = p.survival, tick = s.tick.bind(s);
  s.tick = (...a) => { const r = tick(...a); s.damage(1, "magic"); return r; };
}

test("mobrec103: the dedicated server marks its players' survivals to defer the countdown", () => {
  const { sim, ps: [p] } = server();
  sim.tick();
  assert.equal(p.survival.deferCounters, true);
});

test("mobrec103: a hit of the player's network-phase tick is counted down once by the walk of the same tick: the mob sees hurtResistantTime 19, not 20", () => {
  const { sim, ps: [p] } = server();
  const seen = watchMob(sim, p);
  hitInTick(p);
  sim.tick();
  assert.equal(seen[0], 9); // the port's hurtTicks is the part of hurtResistantTime above 10 (20 after a hit -> 10; 19 -> 9)
  assert.equal(p.survival.hurtTicks, 9);
  assert.equal(p.survival.countersOwed, false);
});

test("mobrec103: the window counts down exactly once per tick (no double decrement from the view or the survival tick)", () => {
  const { sim, ps: [p] } = server();
  p.survival.hurtTicks = 20; p.survival.hurtTime = 20; p.survival.protection = 20;
  sim.tick(); sim.tick(); sim.tick();
  assert.equal(p.survival.hurtTicks, 17);
  assert.equal(p.survival.hurtTime, 17);
  assert.equal(p.survival.protection, 17);
});

test("mobrec103: every player of the world counts down in the walk", () => {
  const { sim, ps } = server(2);
  for (const p of ps) p.survival.hurtTicks = 20;
  sim.tick();
  assert.deepEqual(ps.map((p) => p.survival.hurtTicks), [19, 19]);
  assert.deepEqual(ps.map((p) => p.survival.countersOwed), [false, false]);
});

