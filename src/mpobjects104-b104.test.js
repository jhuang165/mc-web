// b104 mpobjects104: S19 for a mob that joins a player's view through a re-list in the same pass is never sent to that player (World.setEntityState ran before
// mn.a(), so the player was not yet in trackingPlayers); a player already tracking still gets it, a mob created in the pass keeps its status behind the spawn.
import test from "node:test";
import assert from "node:assert/strict";
import { World } from "./world.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { IDLE_INPUT } from "./multiplayer/protocol.js";

const key = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
function fixture() {
  const world = new World("b104-s19");
  for (let x = 0; x <= 200; x++) for (let z = 40; z <= 90; z++) for (let y = 9; y <= 24; y++) world.put(x, y, z, y === 9 ? 1 : 0, 0, false);
  world.spawn = () => ({ x: 10.5, y: 10, z: 64.5 });
  const s = new DedicatedSimulation({}, { world, gameMode: "creative", mobs: true });
  s.mobs.spawning = false; s.mobs.mobs.entities.length = 0;
  const p = s.addPlayer("a", "ax", key(1)); p.position.copy({ x: 10.5, y: 10, z: 64.5 }); p.previous.copy(p.position);
  const input = () => s.input("a", { type: "input", controls: { ...IDLE_INPUT }, yaw: 0, pitch: 0, current: 0, hotbar: Array(9).fill(null) });
  input();
  const pig = s.mobs.mobs.create("pig", 130.5, 10, 64.5); s.mobs.mobs.entities.push(pig);
  for (let i = 0; i < 4; i++) { s.tick(); input(); }
  return { s, p, pig, input };
}
const kinds = (p) => (p.mobPackets ?? []).map((x) => x.type);

test("S19: a mob that joins the view through the same pass's re-list gets its S0F but no status", () => {
  const f = fixture();
  assert.ok(!f.s.mobs.tracker.entries.get(f.pig).entry.set.size, "the pig is out of range at first");
  f.p.mobPackets = null;
  f.p.position.x = 100.5; f.p.previous.copy(f.p.position); // moved over 4 blocks: the player's entry re-lists in the next pass
  f.s.mobs.mobs.mobStatus?.(f.pig, 18); // World.setEntityState in the loop
  f.s.tick();
  const k = kinds(f.p);
  assert.ok(k.includes("spawn"), "joined: " + k.join());
  assert.ok(!k.includes("mobStatus"), "status not sent to a player not yet in trackingPlayers: " + k.join());
});

test("S19: a player already tracking the mob still gets the status", () => {
  const f = fixture();
  f.p.position.x = 100.5; f.p.previous.copy(f.p.position);
  for (let i = 0; i < 3; i++) { f.s.tick(); f.input(); }
  assert.ok(f.s.mobs.tracker.entries.get(f.pig).entry.set.size, "tracking");
  f.p.mobPackets = null;
  f.s.mobs.mobs.mobStatus?.(f.pig, 18);
  f.s.tick();
  assert.ok(kinds(f.p).includes("mobStatus"), kinds(f.p).join());
});
