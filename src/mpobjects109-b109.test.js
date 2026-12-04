// b109 mpobjects109: boats and carts update at their place in the dedicated server's entity walk (World.updateEntities walks ONE loadedEntityList), a rider right after its mount.
// Reference: public/research/mpobjects109-order-reference.json (Executed: the real ahb.h, tools/probes/MpObjects109Probe.java).
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { World } from "./world.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { IDLE_INPUT } from "./multiplayer/protocol.js";
import { mountMobOnVehicle } from "./vehicle-riders.js";
import { JavaRandom } from "./java-random.js";
import { setEntityRandom } from "./entities.js";

const REF = JSON.parse(readFileSync(new URL("../public/research/mpobjects109-order-reference.json", import.meta.url), "utf8")).cases;
const key = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;

function fixture(withPlayer = true) {
  const world = new World("b109-walk");
  for (let x = 0; x <= 200; x++) for (let z = 40; z <= 90; z++) for (let y = 9; y <= 24; y++) world.put(x, y, z, y === 9 ? 1 : 0, 0, false);
  world.spawn = () => ({ x: 10.5, y: 10, z: 64.5 });
  const s = new DedicatedSimulation({}, { world, gameMode: "creative", mobs: true });
  s.mobs.spawning = false; s.mobs.mobs.entities.length = 0;
  let p = null, input = () => {};
  if (withPlayer) {
    p = s.addPlayer("a", "ax", key(1)); p.position.copy({ x: 10.5, y: 10, z: 64.5 }); p.previous.copy(p.position);
    input = () => s.input("a", { type: "input", controls: { ...IDLE_INPUT }, yaw: 0, pitch: 0, current: 0, hotbar: Array(9).fill(null) });
    input();
  }
  return { s, p, input, names: new Map(), log: [] };
}
// logs the mobs' turns (beforeMob runs at the entity's own place in the walk) and each vehicle's update, by name
function hook(f) {
  const { s, names, log } = f, m = s.mobs.mobs, v = s.vehicles, orig = m.beforeMob;
  m.beforeMob = (e, prev) => { orig(e, prev); if (names.has(e) && m.entities.includes(e)) log.push(names.get(e)); };
  for (const sys of [v.carts, v.boats]) { const one = sys.tickOne.bind(sys); sys.tickOne = (w, c, ...rest) => { if (!c.dead && names.has(c)) log.push(names.get(c)); return one(w, c, ...rest); }; }
}
// the specs of a probe case: "kind:name[:rides=name][:join=tick]"; each is made, then the world ticks once so it takes its place in the list
function build(f, specs) {
  const { s, names } = f, m = s.mobs.mobs, by = new Map(), rides = [];
  let z = 44.5;
  for (const spec of specs) {
    const [kind, name, ...opt] = spec.split(":"); z += 2;
    const x = 14.5;
    let e;
    if (kind === "cow") { e = m.create("cow", x, 10, z); m.entities.push(e); setEntityRandom(e, new JavaRandom(7)); }
    else if (kind === "boat") e = s.vehicles.boats.spawnBoat({ x, y: 10, z, yaw: 0 });
    else e = s.vehicles.carts.spawnCart(0, { x, y: 10, z, items: [] }, { born: true });
    names.set(e, name); by.set(name, e);
    for (const o of opt) if (o.startsWith("rides=")) rides.push([e, o.slice(6)]);
    s.tick(); f.input();
  }
  for (const [r, mount] of rides) assert.ok(mountMobOnVehicle(by.get(mount), r, () => 0), "mounted " + mount);
}
function rows(f, ticks) {
  const out = [];
  for (let i = 0; i < ticks; i++) { f.log.length = 0; f.s.tick(); f.input(); out.push([...f.log]); }
  return out;
}

for (const name of ["mixed-join-order", "cart-before-boat", "rider-before-boat", "rider-after-boat", "rider-before-cart", "rider-two-boats"]) {
  test(`the server's walk updates boats, carts and riders in the order the real World.updateEntities does: ${name}`, () => {
    const c = REF.find((x) => x.name === name), f = fixture();
    build(f, c.specs); hook(f);
    const got = rows(f, 2);
    assert.deepEqual(got, c.ticks.slice(0, 2), name);
  });
}

test("a vehicle in a world with no player still updates once a tick (the walk does not run without a player)", () => {
  const f = fixture(false);
  const boat = f.s.vehicles.boats.spawnBoat({ x: 14.5, y: 12, z: 60.5, yaw: 0 });
  f.names.set(boat, "B"); hook(f);
  const y0 = boat.posY ?? boat.y;
  for (let i = 0; i < 3; i++) f.s.tick();
  assert.deepEqual(f.log, ["B", "B", "B"], "once per tick");
  assert.notEqual(boat.posY ?? boat.y, y0, "it fell");
});
