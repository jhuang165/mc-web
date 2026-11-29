// b103 horse103: mw.a(sa) mountEntity(vehicle) sends S1B then S08 (bytecode-read: hx(0, player, vehicle), nh.a(DDDFF)); mw.b(int) sends S08(100, 50, 0, 0, 0) for a trip 0 -> 1 only
// (bytecode-read), then oi.a(mw, int) its own S08, so the End entry expects two C06; the credits trip (1 -> 1) sends no S08.
import test from "node:test";
import assert from "node:assert/strict";
import { makeSide } from "../tools/sweep-use75.mjs";
import { ackPosLook, awaitingPosLook } from "./multiplayer/server-pos-look.js";

test("mounting a cart sends one S08 at the pre-seat pose and expects one C06", () => {
  const { s, p } = makeSide();
  const cart = s.vehicles.spawnVehicle("minecart", p.position.x, p.position.y, p.position.z);
  s.tick(); p.dimOut = null; p.s08 = null;
  s.vehicles.queue("a", { v: `c${cart.id}`, hit: false }); s.tick();
  assert.ok(p.mount, "mounted");
  const m = (p.dimOut ?? []).filter((q) => q.type === "posLook");
  assert.equal(m.length, 1);
  assert.equal(p.s08.n, 1);
  assert.ok(awaitingPosLook(s, p));
  ackPosLook(p);
  assert.ok(!awaitingPosLook(s, p));
});

test("a trip from the Overworld to the End sends two S08 and expects two C06; other trips one", () => {
  const { s, p } = makeSide();
  const dims = s.dimensions;
  assert.ok(dims, "dimensions system");
  p.dimOut = null; p.s08 = null;
  dims.arrive(p, 1);
  const out = (p.dimOut ?? []);
  const i = out.findIndex((q) => q.type === "posLook"), j = out.findIndex((q) => q.type === "dimRespawn");
  assert.ok(i >= 0 && j > i, "S08 before the S07 transfer");
  assert.deepEqual([out[i].x, out[i].y, out[i].z, out[i].yaw, out[i].pitch], [100, 50, 0, 0, 0]);
  assert.equal(p.s08.n, 2);
  p.dimOut = null; p.s08 = null;
  dims.arrive(p, 0);
  assert.equal((p.dimOut ?? []).filter((q) => q.type === "posLook").length, 0);
  assert.equal(p.s08.n, 1);
});
