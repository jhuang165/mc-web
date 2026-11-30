// b104 horse104: Entity.mountEntity only links (Executed: public/research/horse104-reference.json, tools/probes/Horse104Probe.java): the rider is seated by the mount's
// World.updateEntity pass, and EntityHorse.mountTo copies the horse's yaw/pitch into the rider before the S08 (bytecode-read wi.i, Executed handshake record).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { makeSide, spawn, serverClick } from "../tools/sweep-use75.mjs";
import { mountLook } from "./horse-live.js";

const ref = JSON.parse(readFileSync(new URL("../public/research/horse104-reference.json", import.meta.url)));

test("reference: a horse S08 carries the horse's look, pig/boat/cart carry the player's own; the rider is unmoved at the click", () => {
  for (const r of ref.rows.filter((x) => x.case === "handshake")) {
    const s08 = r.packets.find((q) => q.S08).S08;
    assert.equal(r.packets[0], "hx");
    assert.deepEqual(s08.slice(0, 3), r.before.pos);
    assert.deepEqual(r.after.pos, r.before.pos);
    const own = r.kind === "horse" ? [r.before.mountYaw, r.before.mountPitch] : [r.before.yaw, r.before.pitch];
    assert.deepEqual(s08.slice(3), own, r.kind);
  }
});

test("a cart rider is not seated at the click, only by the tick's pass", () => {
  const { s, p } = makeSide();
  const cart = s.vehicles.spawnVehicle("minecart", p.position.x + 1, p.position.y, p.position.z);
  s.tick();
  const before = { ...p.position };
  assert.ok(s.vehicles.act(p, { v: `c${cart.id}`, hit: false }));
  assert.ok(p.mount);
  assert.deepEqual({ ...p.position }, before, "mountEntity moves nothing");
  s.tick();
  assert.ok(Math.hypot(p.position.x - cart.x, p.position.z - cart.z) < 0.6, "seated after the pass");
});

test("a horse mount copies the horse's look to the player and the S08 carries it; the seat follows the tick", () => {
  const side = makeSide(), { s, p } = side;
  const e = spawn(side, "horse"); e.horse.tame = true; e.horse.saddled = true; e.health = 30; e.growingAge = 0; e.onGround = true;
  e.rotationYaw = 123; e.rotationPitch = 17;
  p.survival.inventory.main[0] = null; p.dimOut = null;
  const before = { ...p.position };
  serverClick(side, e);
  assert.ok(p.mount?.mob === e);
  assert.deepEqual({ ...p.position }, before);
  const m = p.dimOut.find((q) => q.type === "posLook");
  assert.ok(Math.abs(m.yaw - (180 - 123) * Math.PI / 180) < 1e-9);
  assert.ok(Math.abs(m.pitch + 17 * Math.PI / 180) < 1e-9);
  assert.equal(p.yaw, m.yaw);
  p.s08 = null; s.tick();
  assert.ok(Math.hypot(p.position.x - e.x, p.position.z - e.z) < 0.6);
});

test("mountLook converts native degrees to the port look and clamps the pitch", () => {
  const l = mountLook({ rotationYaw: 90, rotationPitch: 200 });
  assert.ok(Math.abs(l.yaw - Math.PI / 2) < 1e-9);
  assert.equal(l.pitch, -Math.PI / 2);
});
