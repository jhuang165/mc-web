// b103 spcopy103: pressure plates under dying entities and bats, against the executed PlateCorpse103Probe records
// (tools/probes/PlateCorpse103Probe.java, public/research/plates-corpse-reference.json).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { World } from "./world.js";
import { populationBlockMapperReady } from "./population-world.js";
import { restorePopulation } from "./population-runtime.js";
import { createRedstoneRuntime } from "./redstone-runtime.js";

await populationBlockMapperReady;
const reference = JSON.parse(readFileSync(new URL("../public/research/plates-corpse-reference.json", import.meta.url)));
const IDS = { wooden: 72, stone: 70, gold: 147, iron: 148 };

function plates() {
  const world = new World("267", "java", 14), survival = { chests: {}, dispensers: {}, furnaces: {} };
  restorePopulation({}, world, survival, { entities: [], create: (type, x, y, z) => ({ type, x, y, z }) });
  const mobs = { entities: [], size: () => [0.6, 1.8] }, hooks = { player: { position: { x: 0, y: -999, z: 0 }, width: 0.6, height: 1.8, alive: true } };
  const runtime = createRedstoneRuntime({ world, game: { mobs: () => mobs, player: () => hooks.player } });
  const r = runtime.redstone, X = 60, Y = 90, Z = 60;
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) { world.set?.(X + dx, Y - 1, Z + dz, 1); for (let y = Y; y < Y + 3; y++) world.set?.(X + dx, y, Z + dz, 0); }
  return { world, mobs, hooks, runtime, r, X, Y, Z, run: (n) => { for (let i = 0; i < n; i++) runtime.tick(); }, put: (name) => r.setRaw(X, Y, Z, IDS[name], 0), meta: () => r.getBlockMetadata(X, Y, Z) };
}
const at = (g, o) => ({ x: g.X + 0.5, y: g.Y, z: g.Z + 0.5, ...o });

test("the probe records: a dying player or mob keeps every plate pressed, a bat only the weighted ones, and a removed one releases", () => {
  assert.equal(reference.length, 24);
  for (const row of reference) {
    assert.equal(row.whileDying, row.pressed, `${row.entity} ${row.plate}`);
    assert.equal(row.afterRemoval, 0);
    assert.equal(row.pressed > 0, row.entity !== "bat" || row.plate === "gold" || row.plate === "iron", `${row.entity} ${row.plate}`);
  }
});

test("the port matches the probe: a corpse (player, mob) holds each plate, then it releases", () => {
  for (const name of Object.keys(IDS)) {
    for (const kind of ["player", "mob"]) {
      const g = plates();
      g.put(name);
      if (kind === "player") g.hooks.player = { position: { x: g.X + 0.5, y: g.Y, z: g.Z + 0.5 }, width: 0.6, height: 1.8, alive: false, listed: true };
      else g.mobs.entities.push(at(g, { type: "zombie", health: 0, death: 5 }));
      g.run(40);
      const row = reference.find((e) => e.entity === kind && e.plate === name && e.count === 1);
      assert.equal(g.meta(), row.whileDying, `${kind} ${name} pressed while dying`);
      if (kind === "player") g.hooks.player = { ...g.hooks.player, listed: false };
      else g.mobs.entities.length = 0;
      g.run(40);
      assert.equal(g.meta(), row.afterRemoval, `${kind} ${name} released`);
    }
  }
});

test("a bat does not press a wooden or stone plate but counts on the weighted ones", () => {
  for (const name of Object.keys(IDS)) {
    const g = plates();
    g.put(name);
    g.mobs.entities.push(at(g, { type: "bat", health: 6 }));
    g.run(40);
    const row = reference.find((e) => e.entity === "bat" && e.plate === name && e.count === 1);
    assert.equal(g.meta(), row.pressed, `bat ${name}`);
  }
});
