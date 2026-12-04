// b107 tiles107: hopper carts joined with the tile world (a cart pulling from a chest, double chest, furnace, hopper, brewing stand or dispenser above, the powered activator
// rail lock, a hopper block pulling from the cart above it, the chain chest -> cart -> hopper -> chest) and cart window clicks over raw stacks, compared with
// public/research/tiles107-reference.json (tools/probes/Tiles107Probe.java on the unchanged 1.7.10 classes, tools/verify-tiles107.mjs).
import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { hcartScenarios } from "../tools/tiles107-hcart.mjs";
import { replayHopperScenario } from "./hopper-replay.js";
import { cartWindowScript } from "../tools/tiles107-scripts.mjs";
import { replay } from "../tools/inventory-replay.mjs";
import { populationBlockMapperReady } from "./population-world.js";

await populationBlockMapperReady;
const ref = JSON.parse(await readFile(new URL("../public/research/tiles107-reference.json", import.meta.url)));

test("native: record counts", () => assert.deepEqual(ref.counts, { hcart: 32, cartwin: 1698 }));

test("hopper carts and hopper blocks over carts replay the native tile + cart world (32 scenarios, per-tick slots, cooldowns, enabled flag)", () => {
  assert.equal(hcartScenarios.length, ref.hcart.length);
  const bad = [];
  hcartScenarios.forEach((sc, k) => {
    const [name, frames] = ref.hcart[k];
    assert.equal(sc.name, name);
    const got = replayHopperScenario(sc).frames;
    for (let t = 0; t < sc.ticks; t++) {
      const a = JSON.stringify([...frames[t]].sort()), b = JSON.stringify([...got[t]].sort());
      if (a !== b) { bad.push([name, t + 1, frames[t], got[t]]); break; }
    }
  });
  assert.equal(bad.length, 0, `${bad.length} scenarios differ (${bad.map((b) => b[0]).join(", ")}), first: ${bad[0] && JSON.stringify(bad[0]).slice(0, 900)}`);
});

test("the native records exercise what they are named for", () => {
  const frames = (name) => ref.hcart.find((r) => r[0] === name)[1];
  const states = (name, key) => frames(name).flatMap((f, i) => f.filter(([k]) => k === key).map(([, v]) => [i + 1, v]));
  // the activator lock engages (en0) and releases (en1) with the cooldown frozen in between
  const lock = states("activator-lock", "carta").map(([t, v]) => [t, v.split("|")[1], v.split("|")[2]]);
  assert.ok(lock.some(([, , en]) => en === "en0") && lock.at(-1)[2] === "en1");
  // a brewing stand hands over its whole stack (65 bottles -> one 64 stack in the cart, the stand slot empty)
  assert.match(states("above-brewing", "carta")[0][1], /^alive\|cd4\|en1\|373:64:0,/);
  // a closed chest and an empty cell give the cart nothing
  assert.equal(states("above-air-no-pull", "carta").length, 1);
});

test("chest cart and hopper cart windows (left/right, shift, number keys, pickup-all, drag, close) keep raw 65/127/0/-3 counts like the native Container classes (1698 cases)", () => {
  const sparse = (list) => list.flatMap((v, i) => (v === null ? [] : [[i, v]]));
  const got = replay(cartWindowScript().script);
  assert.equal(got.length, ref.cartwin.length);
  const bad = [];
  got.forEach((g, i) => {
    const [name, inv, cursor, slots, results, drops] = ref.cartwin[i];
    const mine = [g.case, sparse(g.inventory), g.cursor, sparse(g.slots), g.results, g.drops];
    if (JSON.stringify(mine) !== JSON.stringify([name, inv, cursor, slots, results, drops])) bad.push(name);
  });
  assert.equal(bad.length, 0, `${bad.length} cases differ, first: ${bad.slice(0, 5).join(", ")}`);
});
