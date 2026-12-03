// b105 horse105 item 1: rider steering on the dedicated server.
// Pig (Executed: public/research/pig-saddle-reference.json ride rows, real wo / ub on PigSaddleProbe): the server drives a saddled pig with a carrot on a stick through the same ai.js / pig-saddle.js
// steering as single player; the rider's yaw reaches ub through ServerVehicles.riderInput. Horse (Executed: horse92-reference.json for wi.e(FF); Bytecode-read): the ridden horse copies the rider's yaw,
// pitch * 0.5, strafe * 0.5 and forward * 0.25 when backward.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { World } from "./world.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { IDLE_INPUT } from "./multiplayer/protocol.js";
import { CARROT_ON_A_STICK } from "./pig-saddle.js";

const f = Math.fround;
const ref = JSON.parse(readFileSync(new URL("../public/research/pig-saddle-reference.json", import.meta.url), "utf8"));
const OFF = { x: 64, y: 10, z: 64 };
const key = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
const near = (a, e, at, tol) => assert.ok(Math.abs(a - e) <= tol, `${at}: ${a} vs ${e}`);

function serverWorld(step) {
  const world = new World("mp-horse105");
  for (let x = 20; x <= 110; x++) for (let z = 20; z <= 110; z++) for (let y = 9; y <= 40; y++) {
    const wall = step > 0 && z >= 2 + 64 && y >= OFF.y && y < OFF.y + step;
    world.put(x, y, z, y === 9 || wall ? 1 : 0, 0, false);
  }
  world.spawn = () => ({ x: 64.5, y: 10, z: 64.5 });
  return world;
}
const zAt = (row) => row.z >= 0 ? row.z : row.z + OFF.z; // the flat rows start at z 64.5, the step rows at -6.5 (wall at z >= 2)
function rideInput(row) { return { type: "input", controls: { ...IDLE_INPUT }, yaw: (180 - row.playerYaw) * Math.PI / 180, pitch: 0, current: 0, hotbar: Array(9).fill(null), ride: { s: 0, f: 0, j: false, k: false } }; }

for (const row of ref.ride.filter((r) => r.boostAt < 0 && r.damage === 0 && !r.creative)) {
  test(`pig ${row.name}: the dedicated server's ridden pig follows the executed ub record`, () => {
    const s = new DedicatedSimulation({}, { world: serverWorld(row.step), gameMode: "survival", mobs: true });
    s.mobs.spawning = false; s.mobs.mobs.entities.length = 0;
    const p = s.addPlayer("a", "ax", key(1));
    p.position.copy({ x: 0.5 + OFF.x, y: OFF.y, z: zAt(row) }); p.previous.copy(p.position);
    s.input("a", rideInput(row));
    const e = s.mobs.mobs.create("pig", 0.5 + OFF.x, OFF.y, zAt(row)); e.saddled = true; s.mobs.mobs.entities.push(e);
    p.survival.inventory.main[0] = { id: CARROT_ON_A_STICK, count: 1, damage: 0 }; p.survival.inventory.current = 0;
    Object.assign(e, { rotationYaw: f(row.pigYaw), aiMoveSpeed: f(row.aiMoveSpeed) });
    s.queueAnimUse("a", Number(String(e.id).replace(/^mob-/, "")), false);
    const x = [];
    row.ticks.forEach((want, i) => {
      s.tick();
      if (i === 0) { assert.ok(p.mount?.mob === e, "mounted"); p.s08 = null; }
      s.input("a", rideInput(row));
      x.push([e.x - OFF.x, e.z - (row.z >= 0 ? 0 : OFF.z), e.rotationYaw, want.pig.x, want.pig.z, want.yaw]);
    });
    for (const [i, r] of x.entries()) { near(r[0], r[3], `${row.name} tick ${i} x`, 1e-6); near(r[1], r[4], `${row.name} tick ${i} z`, 1e-6); near(r[2], r[5], `${row.name} tick ${i} yaw`, 1e-3); }
  });
}

// ---- the ridden horse ----
import { makeSide, spawn, serverClick } from "../tools/sweep-use75.mjs";
import { EntityWorld, setEntityRandom } from "./entities.js";
import { JavaRandom } from "./java-random.js";
import { Survival } from "./survival.js";

class NoHit extends JavaRandom { constructor() { super(1); } nextInt(n) { return n > 1 ? n - 1 : 0; } }
const flat = () => { const solid = (x, y, z) => y < 0; return { numericSeed: 1, solid, get: (x, y, z) => (solid(x, y, z) ? 1 : 0), getMeta: () => 0, surface: () => 0, spawn: () => ({ x: 64.5, y: 0, z: 64.5 }) }; };
const horseData = { type: 0, tame: true, saddled: true, owner: "player", speed: f(0.3), jump: f(0.7), maxHealth: 30 };
const script = [
  // [ticks, yaw (rad, the wire's), pitch (rad, up positive), forward, strafe]
  [10, 0, 0, 1, 0], [10, 1.2, 0.6, 1, 0], [10, 1.2, -0.4, -1, 0], [10, 2.5, 0, 0, 1], [10, 2.5, 0.3, 1, -1], [6, 4, 0, 0.98, 0.3],
];
test("horse: the dedicated server's rider yaw, pitch * 0.5, half strafe and quarter backward input equal the single-player ridden horse tick for tick", () => {
  const side = makeSide(), e = spawn(side, "horse");
  Object.assign(e.horse, horseData); e.health = 30; e.growingAge = 0; e.onGround = true;
  side.p.survival.inventory.main[0] = null; serverClick(side, e); side.p.s08 = null;
  assert.ok(side.p.mount?.mob === e, "mounted");
  const w = new EntityWorld(flat(), [{ id: "mob-1", type: "horse", x: e.x, y: 0, z: e.z, health: 30, horse: { ...horseData } }], () => 0.5);
  const h = w.entities[0];
  setEntityRandom(h, new NoHit()); setEntityRandom(e, new NoHit());
  Object.assign(h, { onGround: true, vx: 0, vy: 0, vz: 0, aiMoveSpeed: e.aiMoveSpeed });
  const rider = { player: true, x: e.x, y: 0, z: e.z, yaw: 0, pitch: 0, moveForward: 0, moveStrafing: 0, fallDistance: 0, vehicle: null, height: f(1.8), width: f(0.6) };
  assert.ok(w.horseSeats.mount(h, rider));
  const y0 = e.y, w0 = { x: h.x, z: h.z }, s0 = { x: e.x, z: e.z };
  let n = 0;
  for (const [count, yaw, pitch, fwd, str] of script) for (let i = 0; i < count; i++, n++) {
    side.s.input("a", { type: "input", controls: { forward: 0, strafe: 0, jump: false, sneak: false, sprint: false }, yaw, pitch, current: 0, hotbar: Array(9).fill(null), ride: { s: str, f: fwd, j: false, k: false } });
    side.s.tick();
    const r = side.p.mount.rider;
    // the same rider record on the single-player side: the server's own fields after its network phase
    Object.assign(rider, { yaw: r.yaw, pitch: r.pitch, moveForward: r.moveForward, moveStrafing: r.moveStrafing });
    w.tick({ x: rider.x, y: rider.y, z: rider.z }, new Survival({}));
    w.horseSeats.updateRiderPosition(rider.vehicle);
    const at = `tick ${n}`;
    near(e.x - s0.x, h.x - w0.x, `${at} x`, 1e-9); near(e.z - s0.z, h.z - w0.z, `${at} z`, 1e-9);
    assert.equal(e.rotationYaw, h.rotationYaw, `${at} yaw`); assert.equal(e.rotationPitch, h.rotationPitch, `${at} pitch`);
    // wi.e(FF): rotationYaw = rider yaw, rotationPitch = rider pitch * 0.5
    assert.equal(e.rotationYaw, f(r.yaw % 360), `${at} copies the rider's yaw`);
    assert.equal(e.rotationPitch, f(f(r.pitch * f(0.5)) % 360), `${at} copies half the rider's pitch`);
  }
  assert.ok(Math.hypot(e.x - s0.x, e.z - s0.z) > 3, "the horse walked");
});
