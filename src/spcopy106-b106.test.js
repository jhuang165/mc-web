// b106 spcopy106: the player dies and respawns in the Overworld while a Nether/End stash holds his primed TNT. Natively that TNT's placer stays the old EntityPlayerMP (b105),
// so giveStashDeathBody (main.js giveDeathBody calls it) tags the stash records with the dead body; the later blast then uses the b104 rules.
import { test } from "node:test";
import assert from "node:assert/strict";
import { giveStashDeathBody, saveTntPlacer, loadTntPlacer } from "./projectiles.js";
import { applyExplosion } from "./explosion-simulation.js";
import { EntityWorld } from "./entities.js";
import { World } from "./world.js";
import { Survival } from "./survival.js";
import { JavaRandom } from "./java-random.js";
import { langReady } from "./chat-component.js";

await langReady;
const body = { corpseOf: "player", dead: true, position: { x: 12.5, y: 64, z: -3.5 }, survival: { creative: true, held: null, health: 0 } };
const tnt = (extra = {}) => ({ x: 1, y: 2, z: 3, vx: 0, vy: 0, vz: 0, fuse: 40, ...extra });
const root = () => ({ dimensions: {
  [-1]: { state: { tnt: [tnt({ placer: "player" }), tnt(), tnt({ placer: "player", placerBody: { position: { x: 1, y: 1, z: 1 }, survival: { creative: false, held: null, health: 0 } } })] }, tiles: {} },
  1: { state: { tnt: [tnt({ placer: "player" })] }, tiles: {} },
  [2]: { state: {}, tiles: {} } } });

test("spcopy106: stashed TNT lit by the player gets the dead body, others stay", () => {
  const r = root();
  assert.equal(giveStashDeathBody(r, body), 2);
  const n = r.dimensions[-1].state.tnt;
  assert.deepEqual(n[0].placerBody.position, { x: 12.5, y: 64, z: -3.5 });
  assert.equal(n[0].placerBody.survival.creative, true);
  assert.equal(n[1].placerBody, undefined, "a placer-less TNT is untouched");
  assert.deepEqual(n[2].placerBody.position, { x: 1, y: 1, z: 1 }, "an existing body is kept");
  assert.ok(r.dimensions[1].state.tnt[0].placerBody);
  assert.equal(giveStashDeathBody({}, body), 0);
  assert.equal(giveStashDeathBody(r, null), 0);
});

test("spcopy106: the tagged record loads as the dead body and the blast credits it", () => {
  const r = root();
  giveStashDeathBody(r, body);
  const rec = r.dimensions[-1].state.tnt[0];
  const loaded = loadTntPlacer(rec, true);
  assert.equal(loaded.placer, "player");
  assert.equal(loaded.placerBody.dead, true);
  assert.deepEqual(saveTntPlacer(loaded).placerBody.position, { x: 12.5, y: 64, z: -3.5 });
  const world = new World("b106-spcopy", "meadow");
  for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) { world.put(x, 60, z, 1, 0, false); for (let y = 61; y < 72; y++) world.put(x, y, z, 0, 0, false); }
  const w = new EntityWorld(world, []), s = new Survival(); s.health = 20;
  const state = { world, random: new JavaRandom(1), weather: { random: new JavaRandom(1) }, mobs: w, items: { spawn() {}, items: [] }, xpOrbs: { spawn() {}, orbs: [] }, arrows: [], projectiles: [], primed: [], survival: s, position: { x: 8.5, y: 61, z: 9.5 }, velocity: { x: 0, y: 0, z: 0 }, farming: { observe() {} } };
  const z = w.create("zombie", 8.5, 61, 7.5); w.entities.push(z);
  const seen = [];
  const orig = w.damage.bind(w); w.damage = (...a) => { seen.push(a); return orig(...a); };
  applyExplosion(state, { x: 8.5, y: 61.5, z: 6.5, size: 4, exploder: null, attacker: "player", placerBody: loaded.placerBody });
  assert.ok(seen.length, "the zombie was hit");
  assert.deepEqual([seen[0][2], seen[0][3]], [12.5, -3.5]);
  assert.equal(seen[0][6].deadAttacker, true);
});
