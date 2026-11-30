// b104 spcopy104: single-player TNT lit by the player before death and exploding after the respawn. Natively the TNT's placer (xw.e / agw.c) is the old, dead EntityPlayerMP
// (bytecode-read in b90/b103: the entity field is never re-pointed at the new EntityPlayerMP), so the blast's source entity, knockback origin, Looting level and Creative flag are the
// body's, and a chained TNT block keeps it. The port acted from the new player (main.js giveDeathBody now also tags the primed TNT, explosion-simulation.js reads `placerBody`).
import { test } from "node:test";
import assert from "node:assert/strict";
import { EntityWorld } from "./entities.js";
import { World, TNT } from "./world.js";
import { Survival } from "./survival.js";
import { langReady } from "./chat-component.js";
import { applyExplosion } from "./explosion-simulation.js";
import { tickOneTnt } from "./entity-simulation.js";
import { primeTnt } from "./explosion.js";
import { JavaRandom } from "./java-random.js";

await langReady;
function sp() {
  const world = new World("b104-spcopy", "meadow");
  for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) { world.put(x, 60, z, 1, 0, false); for (let y = 61; y < 72; y++) world.put(x, y, z, 0, 0, false); }
  world.put(8, 61, 6, TNT, 0, false);
  const w = new EntityWorld(world, []), s = new Survival(); s.health = 20; s.protection = 0;
  const primed = [];
  const state = { world, random: new JavaRandom(1), weather: { random: new JavaRandom(1) }, mobs: w, items: { spawn() {}, items: [] }, xpOrbs: { spawn() {}, orbs: [] }, arrows: [], projectiles: [], primed, survival: s, position: { x: 8.5, y: 61, z: 9.5 }, velocity: { x: 0, y: 0, z: 0 }, farming: { observe() {} } };
  return { world, w, s, state, primed };
}
const body = (x, z, creative = false) => ({ corpseOf: "player", dead: true, position: { x, y: 61, z }, survival: { creative, held: null, health: 0 } });

test("spcopy104: a respawned player's TNT blast pushes mobs from the dead body, marks the attacker dead, and the chained TNT keeps the body", () => {
  const { w, state, primed } = sp();
  const z = w.create("zombie", 8.5, 61, 7.5); w.entities.push(z);
  const seen = [];
  for (const k of ["attackEntityFrom", "damage"]) { const orig = w[k].bind(w); w[k] = (...a) => { seen.push([k, a]); return orig(...a); }; }
  const b = body(20.5, 7.5);
  applyExplosion(state, { x: 8.5, y: 61.5, z: 6.5, size: 4, exploder: null, attacker: "player", placerBody: b });
  assert.ok(seen.length > 0, "the zombie was hit");
  const hit = seen.find(([k]) => k === "damage");
  assert.ok(hit, "the zombie took damage()");
  assert.deepEqual([hit[1][2], hit[1][3]], [20.5, 7.5], "knockback origin is the body");
  assert.equal(hit[1][6].deadAttacker, true);
  assert.equal(primed.length, 1);
  assert.equal(primed[0].placer, "player");
  assert.equal(primed[0].placerBody, b, "the chained block keeps the old body");
});

test("spcopy104: without a body the new player is the attacker (unchanged)", () => {
  const { w, state } = sp();
  const z = w.create("zombie", 8.5, 61, 7.5); w.entities.push(z);
  const seen = [];
  const orig = w.damage.bind(w); w.damage = (...a) => { seen.push(a); return orig(...a); };
  applyExplosion(state, { x: 8.5, y: 61.5, z: 6.5, size: 4, exploder: null, attacker: "player" });
  assert.deepEqual([seen[0][2], seen[0][3]], [8.5, 9.5], "origin is the live player");
  assert.ok(!seen[0][6].deadAttacker);
});

test("spcopy104: a Creative dead body's blast still hurts the new Survival player", () => {
  const { s, state } = sp();
  state.position = { x: 8.5, y: 61, z: 7.5 };
  applyExplosion(state, { x: 8.5, y: 61.5, z: 6.5, size: 4, exploder: null, attacker: "player", placerBody: body(30.5, 7.5, true) });
  assert.ok(s.health < 20, "the new Survival player is hurt (the body's Creative flag is not his)");
});

test("spcopy104: tickOneTnt passes the primed TNT's placerBody to the explosion", () => {
  const { world, primed } = sp();
  const b = body(1, 1), e = primeTnt(8.5, 61.5, 6.5, { placer: "player" });
  e.placerBody = b; e.fuse = 1; primed.push(e);
  let ctx = null;
  for (let i = 0; i < 3 && !ctx; i++) tickOneTnt(world, primed, e, { explode: (x, y, z, p, c) => { ctx = c; } });
  assert.ok(ctx, "it exploded");
  assert.equal(ctx.placerBody, b);
  assert.equal(ctx.attacker, "player");
});
