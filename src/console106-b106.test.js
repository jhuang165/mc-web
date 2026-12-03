// Batch 106 console106: the respawner's tracker spawn counts (dry-run startPackets), an effect added and removed in one tick, the client's experience at the death message.
import test from "node:test";
import assert from "node:assert/strict";
import { World } from "./world.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { IDLE_INPUT } from "./multiplayer/protocol.js";
import { writePackets } from "./multiplayer/net-packet-ids.js";
import { respawnSpawnRows } from "./multiplayer/server-respawn-spawns.js";

const key = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
function fixture() {
  const world = new World("b106-console");
  for (let x = 0; x <= 200; x++) for (let z = 40; z <= 90; z++) for (let y = 9; y <= 24; y++) world.put(x, y, z, y === 9 ? 1 : 0, 0, false);
  world.spawn = () => ({ x: 10.5, y: 10, z: 64.5 });
  const s = new DedicatedSimulation({}, { world, gameMode: "creative", mobs: true });
  s.mobs.spawning = false; s.mobs.mobs.entities.length = 0;
  const p = s.addPlayer("a", "ax", key(1)); p.position.copy({ x: 10.5, y: 10, z: 64.5 }); p.previous.copy(p.position);
  const input = () => s.input("a", { type: "input", controls: { ...IDLE_INPUT }, yaw: 0, pitch: 0, current: 0, hotbar: Array(9).fill(null) });
  input();
  const mob = s.mobs.mobs.create("zombie", 14.5, 10, 64.5); mob.equipment = [{ id: 276, count: 1, damage: 0 }, null, null, null, null];
  mob.effects = [{ id: 1, amplifier: 0, duration: 600 }];
  s.mobs.mobs.entities.push(mob);
  const orb = { i: 77, x: 12.5, y: 10.25, z: 64.5, v: 3, c: 0, vx: 0, vy: 0, vz: 0 };
  for (let i = 0; i < 4; i++) { s.tick(); input(); s.objectTracker.messageFor(p.id, { type: "tick", xp: [orb] }, 0, { type: "tick", xp: [orb], n: i }); }
  return { s, p, mob, input, orb };
}
const ids = (r) => r.map(([i]) => i);

test("a respawner's mob and orb spawns are built by a dry startPackets: counted, never queued, state kept", () => {
  const { s, p, mob } = fixture();
  const en = s.mobs.tracker.entries.get(mob).entry, keep = JSON.stringify([en.lastVX, en.lastHead, en.lastHang, en.lastLeash, en.lastMeta]), queued = en.packets.length;
  assert.ok(en.set.size, "the zombie is tracked");
  const rows = respawnSpawnRows(s, p.id);
  const mobIds = ids(writePackets({ type: "mobs", packets: rows.mobs }, {}));
  assert.equal(mobIds[0], 15, "S0F first");
  for (const id of [28, 4, 29]) assert.ok(mobIds.includes(id), `packet ${id}: ${mobIds}`);
  assert.ok(mobIds.indexOf(28) < mobIds.indexOf(4) && mobIds.indexOf(4) < mobIds.indexOf(29), "S1C, S04, S1D order");
  const objIds = ids(writePackets({ type: "dispEnts", trk: rows.objs }, {}));
  assert.ok(objIds.includes(17), `the orb's S11: ${objIds}`);
  assert.equal(en.packets.length, queued, "nothing queued");
  assert.equal(JSON.stringify([en.lastVX, en.lastHead, en.lastHang, en.lastLeash, en.lastMeta]), keep, "last-sent fields kept");
  p.mobPackets = null; s.tick();
  assert.ok(!(p.mobPackets ?? []).some((x) => x.type === "spawn"), "no duplicate spawn is sent");
});

test("a mob out of the respawn point's range is not counted", () => {
  const { s, p } = fixture();
  p.position.copy({ x: 190.5, y: 10, z: 64.5 });
  assert.deepEqual(respawnSpawnRows(s, p.id).mobs, []);
});

test("an effect added and removed inside one tick sends S1D then S1E (mw.a(rw), mw.b(rw))", () => {
  const { s, p } = fixture();
  const ss = s.serverSurvival, fx = p.survival.effects;
  ss.outgoing(p); // the logs exist from here on
  fx.add({ id: 1, amplifier: 1, duration: 100 }); fx.remove(1);
  assert.deepEqual(ss.outgoing(p).map((m) => m.type + ":" + m.id), ["healthEffect:1", "healthEffectEnd:1"]);
  assert.deepEqual(ss.outgoing(p), [], "nothing left over");
  fx.add({ id: 2, amplifier: 0, duration: 100 }); // a sent effect removed and re-added and removed again in one tick
  ss.outgoing(p);
  fx.remove(2); fx.add({ id: 2, amplifier: 0, duration: 50 }); fx.remove(2);
  assert.deepEqual(ss.outgoing(p).map((m) => m.type + ":" + m.id), ["healthEffectEnd:2", "healthEffect:2", "healthEffectEnd:2"]);
  fx.add({ id: 3, amplifier: 0, duration: 100 }); // a plain add is still one S1D
  assert.deepEqual(ss.outgoing(p).map((m) => m.type + ":" + m.id), ["healthEffect:3"]);
});

test("the client keeps its experience at the death message (it empties at the respawn)", async () => {
  const { applyHurtMessage } = await import("./multiplayer/client-health.js");
  const { Survival } = await import("./survival.js"), { Experience } = await import("./experience.js");
  const c = new Survival({}, "survival"), xp = new Experience(); xp.add(500);
  applyHurtMessage(c, xp, { die: true, keep: false });
  assert.equal(xp.total, 500);
  assert.equal(c.xpLostAtDeath, true);
  const k = new Survival({}, "survival"); applyHurtMessage(k, xp, { die: true, keep: true });
  assert.notEqual(k.xpLostAtDeath, true);
});
