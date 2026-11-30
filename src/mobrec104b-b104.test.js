// Batch 104 mobrec104: replays public/research/mobrec104-hurt-order-reference.json (tools/probes/Mobrec104Probe.java, tools/verify-mobrec104.mjs): a real EntityPlayerMP hit by a mob, by a
// PvP attacker (EntityPlayer.r) and by its own landing (handleFalling -> EntityLivingBase.fall) in scripted orders against the hurt countdown. The port side runs the dedicated server's own paths:
// ServerPvp.attack (queued C02), the host's damagePlayer for the mob hit, finishPlayerMovement for the landing and a simulation tick for the countdown.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { World } from "./world.js";
import { makeStack } from "./inventory.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { finishPlayerMovement } from "./player-environment.js";
import { langReady } from "./chat-component.js";

await langReady;
const reference = JSON.parse(readFileSync(new URL("../public/research/mobrec104-hurt-order-reference.json", import.meta.url)));
const f = Math.fround, key = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const PORT = { 268: 112, 276: 115, 267: 114 }; // the probe's vanilla ids -> this port's ids

function joined() {
  const world = new World("b104-mobrec-replay");
  for (let x = 56; x <= 74; x++) for (let z = 58; z <= 70; z++) for (let y = 9; y <= 20; y++) world.put(x, y, z, y === 9 ? 3 : 0, 0, false);
  world.spawn = () => ({ x: 64.5, y: 10, z: 64.5 });
  const s = new DedicatedSimulation({}, { world, gameMode: "survival", mobs: true });
  s.mobs.mobs.entities.length = 0; s.mobs.spawning = false; // natural spawns (Math.random) would hurt or move the players
  const ps = [];
  for (let i = 0; i < 2; i++) {
    const p = s.addPlayer("p" + i, i ? "Victim" : "Attacker", key(i + 1));
    p.position.copy({ x: 64.5 + i, y: 10, z: 64.5 }); p.previous.copy(p.position); ps.push(p);
  }
  for (let i = 0; i < 3; i++) s.tick();
  for (const p of ps) { p.survival.protection = 0; p.survival.hurtTicks = 0; p.survival.hurtTime = 0; }
  return { s, ps };
}
const resistMatches = (p, resist) => (p.hurtTicks > 0 ? p.hurtTicks + 10 === resist : resist <= 10);

function replay(r) {
  const { s, ps: [a, v] } = joined(), vs = v.survival;
  if (r.material >= 0) for (let i = 0; i < 4; i++) vs.inventory.setStack(36 + i, makeStack(408 + i, 1, 0)); // iron armour (the probe's material 1)
  if (r.startHealth !== 20) vs.health = r.startHealth;
  const out = [];
  r.rows.forEach((row, i) => {
    const [op, arg] = row.op.split(":"), before = vs.health, at = `${r.case} op ${i} ${row.op}`;
    if (op === "T") { s.tick(); }
    else if (op === "mob") s.damagePlayer(v, f(+arg), { name: "a zombie", from: { x: 67.5, y: 10, z: 64.5, type: "zombie" }, call: () => vs.scaledDamage(f(+arg), "a zombie") });
    else if (op === "fall") { v.grounded = true; v.landedFall = f(+arg); finishPlayerMovement(v, { inWater: false, inLavaNow: false, oldPosition: { ...v.position }, eyeInWater: false, onLadder: false }); }
    else if (op === "pvp") { const id = +arg; a.survival.inventory.main[0] = id ? makeStack(PORT[id], 1, 0) : null; a.survival.inventory.current = 0; s.pvpRules.attack(a, "p1"); }
    assert.equal(f(before - vs.health), f(row.lost), `${at} lost`);
    assert.equal(vs.health, f(row.health), `${at} health`);
    assert.ok(resistMatches(vs, row.resist), `${at} resist ${vs.hurtTicks} vs ${row.resist}`);
    if (op !== "T") assert.equal(vs.hurtAmount, f(row.last), `${at} last`);
    out.push(row.op);
  });
  return out.length;
}

test("the reference was recorded from the unchanged 1.7.10 client", () => {
  assert.equal(reference.clientSha1, "e80d9b3bf5085002218d4be59e668bac718abbc6");
  assert.equal(reference.tag, "b104mobrec");
  assert.ok(reference.records.length >= 150);
});

for (const [title, match] of [
  ["a landing on the tick of a mob hit, either order", /^(land-mob|mob-land)-/],
  ["a landing k ticks after or before a mob hit", /^(mob-then-fall|fall-then-mob)-/],
  ["PvP hits against the countdown, every window age", /^pvp-pvp-/],
  ["mob, PvP and landing hits mixed across the window", /^(mob-then-pvp|pvp-then-mob|pvp-then-fall|fall-then-pvp)-/],
  ["all three in one tick, then the window counting out", /^triple-/],
  ["armour and lethal chains", /^(armor-|lethal-)/],
]) test(`mobrec104 replay: ${title}`, () => {
  const rows = reference.records.filter((r) => match.test(r.case));
  assert.ok(rows.length > 0);
  for (const r of rows) replay(r);
});
