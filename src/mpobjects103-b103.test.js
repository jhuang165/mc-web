// b103 mpobjects103: (1) a hanging entity starts tracking only in a column the player was sent (my.b(mw): d(mw) or forceSpawn, which no hanging entity sets),
// (2) its S13 waits one track (EntityPlayerMP.d(sa) -> destroyedItemsNetCache, flushed by the next onUpdate), (3) S19 leaves before the tick's tracker packets.
import test from "node:test";
import assert from "node:assert/strict";
import { World } from "./world.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { FRAME_ITEM } from "./hanging.js";
import { IDLE_INPUT } from "./multiplayer/protocol.js";

const key = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
function fixture() {
  const world = new World("b103-hang");
  for (let x = 40; x <= 90; x++) for (let z = 40; z <= 90; z++) for (let y = 9; y <= 30; y++) world.put(x, y, z, y === 9 ? 3 : 0, 0, false);
  for (let x = 60; x <= 66; x++) for (let y = 10; y <= 14; y++) world.put(x, y, 60, 1, 0, false);
  world.spawn = () => ({ x: 64.5, y: 10, z: 64.5 });
  const sim = new DedicatedSimulation({}, { world, mobs: true, gameMode: "creative" });
  sim.mobs.mobs.entities.length = 0;
  const p = sim.addPlayer("a", "Alex", key(1)); p.position.copy({ x: 64.5, y: 10, z: 64.5 }); p.previous.copy(p.position);
  p.survival.inventory.main.fill(null); p.survival.add(FRAME_ITEM, 1);
  sim.vehicles.hanging.useHeld(p, { block: [61, 11, 60], adjacent: [61, 11, 61] });
  const send = () => { p.vehPackets = null; sim.vehicles.tick(); return p.vehPackets; };
  return { sim, p, send, e: sim.vehicles.hanging.h.entities[0] };
}

test("hanging: a frame in a column the player was not sent is not tracked; the column arriving (re-list) starts it", () => {
  const f = fixture();
  f.sim.chunkViews.tick(); // creates the chunk view entry (every column sent)
  const entry = f.sim.chunkViews.watches.get(f.p.id);
  assert.ok(entry, "the player has a chunk view");
  const col = `${Math.floor(f.e.x / 16)},${Math.floor(f.e.z / 16)}`;
  assert.ok(entry.sent.delete(col), "the frame's column was sent");
  f.p.vehPackets = null;
  assert.equal(f.send()?.hset, undefined, "column not sent: not tracked");
  f.p.position.x += 5; // a re-list without the column: still not tracked
  assert.equal(f.send()?.hset, undefined);
  entry.sent.add(col); entry.fresh.add("hanging"); // PlayerManager sent the column: the tracker re-lists
  assert.equal(f.send().hset.length, 1);
});

test("hanging: a tracked frame stays tracked when its column is unloaded for the player (no re-test removes it)", () => {
  const f = fixture();
  f.sim.chunkViews.tick();
  f.p.vehPackets = null;
  assert.equal(f.send().hset.length, 1);
  const entry = f.sim.chunkViews.watches.get(f.p.id);
  entry.sent.delete(`${Math.floor(f.e.x / 16)},${Math.floor(f.e.z / 16)}`);
  entry.fresh.add("hanging");
  assert.equal(f.send()?.hdel, undefined);
});

test("hanging: the S13 of a broken frame leaves one track after the entity is gone", () => {
  const f = fixture();
  f.sim.chunkViews.tick(); f.p.vehPackets = null;
  assert.equal(f.send().hset.length, 1);
  const key = "h" + f.e.id;
  f.sim.vehicles.hanging.h.attack(f.e, { player: true, creative: true });
  assert.equal(f.send()?.hdel, undefined, "the destroy is queued; the client copy lives this tick");
  assert.deepEqual(f.send().hdel, [key], "flushed by the next update");
  assert.equal(f.send()?.hdel, undefined);
});

test("hanging: a frame that leaves the player's range at a re-list is deleted one track later; one that came back is kept", () => {
  const f = fixture();
  f.sim.chunkViews.tick(); f.p.vehPackets = null;
  f.send();
  f.e.x = f.p.position.x + 200; f.p.position.x += 5; // re-list: out of range
  assert.equal(f.send()?.hdel, undefined);
  assert.deepEqual(f.send().hdel, ["h" + f.e.id]);
  // out and back within one wait
  f.e.x = f.p.position.x + 10; f.p.position.x += 5; f.send();
  f.e.x = f.p.position.x + 200; f.p.position.x += 5; assert.equal(f.send()?.hdel, undefined);
  f.e.x = f.p.position.x + 10; f.p.position.x += 5;
  const out = f.send();
  assert.equal(out?.hdel, undefined, "tracked again meanwhile: no delete");
  assert.equal(out.hset.length, 1);
});

test("S19: a status leads the tick's tracker packets (World.setEntityState is sent at once, mn.a() runs after the entity loop)", () => {
  const world = new World("b103-s19");
  for (let x = 20; x <= 110; x++) for (let z = 20; z <= 110; z++) for (let y = 9; y <= 24; y++) world.put(x, y, z, y === 9 ? 1 : 0, 0, false);
  world.spawn = () => ({ x: 64.5, y: 10, z: 64.5 });
  const s = new DedicatedSimulation({}, { world, gameMode: "creative", mobs: true });
  s.mobs.spawning = false; s.mobs.mobs.entities.length = 0;
  const p = s.addPlayer("a", "ax", key(1)); p.position.copy({ x: 64.5, y: 10, z: 64.5 }); p.previous.copy(p.position);
  s.input("a", { type: "input", controls: { ...IDLE_INPUT }, yaw: 0, pitch: 0, current: 0, hotbar: Array(9).fill(null) });
  const pig = s.mobs.mobs.create("pig", 66.5, 10, 64.5); s.mobs.mobs.entities.push(pig);
  for (let i = 0; i < 4; i++) s.tick();
  p.mobPackets = null;
  const sm = s.mobs;
  sm.mobs.entities.find(e => e === pig).health = 20;
  sm.mobs.mobStatus?.(pig, 18); // queued by World.setEntityState
  pig.vx = 0.4; pig.velocityChanged = true; // a tracker packet in the same tick
  s.tick();
  const kinds = (p.mobPackets ?? []).map(x => x.type);
  const at = kinds.indexOf("mobStatus");
  assert.ok(at >= 0, "status sent: " + kinds.join());
  assert.ok(kinds.slice(0, at).every(k => k === "destroy"), "nothing but the S13 flush before it: " + kinds.join());
  assert.ok(kinds.length > at + 1, "a tracker packet follows: " + kinds.join());
});
