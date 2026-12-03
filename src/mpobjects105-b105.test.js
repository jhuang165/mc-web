// b105 mpobjects105: loop-time S19 behind the same mob's S04, network-phase S19 ahead of the S13 flush and split around the crit S0B, `looked` watcher and entity order.
import test from "node:test";
import assert from "node:assert/strict";
import { World } from "./world.js";
import { DedicatedSimulation } from "./multiplayer/simulation.js";
import { IDLE_INPUT } from "./multiplayer/protocol.js";
import { mobsAndCritMessages } from "./multiplayer/server-crit-fx.js";
import { ServerMobs } from "./multiplayer/server-mobs.js";

const key = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;
function fixture() {
  const world = new World("b105-s19");
  for (let x = 0; x <= 200; x++) for (let z = 40; z <= 90; z++) for (let y = 9; y <= 24; y++) world.put(x, y, z, y === 9 ? 1 : 0, 0, false);
  world.spawn = () => ({ x: 10.5, y: 10, z: 64.5 });
  const s = new DedicatedSimulation({}, { world, gameMode: "creative", mobs: true });
  s.mobs.spawning = false; s.mobs.mobs.entities.length = 0;
  const p = s.addPlayer("a", "ax", key(1)); p.position.copy({ x: 10.5, y: 10, z: 64.5 }); p.previous.copy(p.position);
  const input = () => s.input("a", { type: "input", controls: { ...IDLE_INPUT }, yaw: 0, pitch: 0, current: 0, hotbar: Array(9).fill(null) });
  input();
  const mob = s.mobs.mobs.create("zombie", 14.5, 10, 64.5); s.mobs.mobs.entities.push(mob);
  for (let i = 0; i < 4; i++) { s.tick(); input(); }
  return { s, p, mob, input };
}
const kinds = (p) => (p.mobPackets ?? []).map((x) => x.type + (x.status !== undefined ? ":" + x.status : ""));
const inLoop = (f, fn) => { const m = f.s.mobs.mobs, orig = m.tick; m.tick = function (...a) { fn(); return orig.apply(this, a); }; };

test("a loop-time status follows the same mob's S04 of this tick", () => {
  const f = fixture();
  assert.ok(f.s.mobs.tracker.entries.get(f.mob).entry.set.size, "tracking");
  f.p.mobPackets = null;
  f.mob.equipment = [{ id: 276, count: 1, damage: 0 }, null, null, null, null];
  { const m = f.s.mobs.mobs, orig = m.beforeMob; m.beforeMob = (e) => { orig(e); if (e === f.mob) m.mobStatus(f.mob, 18); }; } // b106: setEntityState in the mob's own update (the b105 hook ran before the whole loop)
  f.s.tick();
  const k = kinds(f.p);
  assert.ok(k.includes("equipment") && k.includes("mobStatus:18"), k.join());
  assert.ok(k.indexOf("equipment") < k.indexOf("mobStatus:18"), k.join());
});

test("a network-phase status stays ahead of the S04 (hit before the loop)", () => {
  const f = fixture();
  f.p.mobPackets = null;
  f.mob.equipment = [{ id: 276, count: 1, damage: 0 }, null, null, null, null];
  f.s.mobs.mobs.mobStatus(f.mob, 18); // between ticks: C02 processing
  f.s.tick();
  const k = kinds(f.p);
  assert.ok(k.indexOf("mobStatus:18") >= 0 && k.indexOf("mobStatus:18") < k.indexOf("equipment"), k.join());
  assert.equal(f.p.mobNetLead, 1);
});

test("crit S0B goes between the network-phase S19 and the loop packets", () => {
  const rows = [{ type: "mobStatus" }, { type: "equipment" }, { type: "mobStatus" }];
  const p = { mobPackets: rows, mobNetLead: 1, dispOut: [{ type: "dispFx" }, { type: "pfx73" }] };
  const m = mobsAndCritMessages(p);
  assert.deepEqual(m.map((x) => x.type + (x.packets?.length ?? "")), ["mobs1", "pfx73", "mobs2"]);
  assert.deepEqual(p.dispOut.map((x) => x.type), ["dispFx"]);
  const q = mobsAndCritMessages({ mobPackets: rows, dispOut: [{ type: "pfx73" }] });
  assert.deepEqual(q.map((x) => x.type), ["pfx73", "mobs"], "no network status: the crit leads the whole mobs message");
  assert.deepEqual(mobsAndCritMessages({}), []);
});

test("a looked watcher misses loop statuses of entities updated before it, keeps later ones", () => {
  const w = { seq: 5, looked: 9 };
  const mk = (seqEn) => ({ entry: { set: new Set([w]) }, seq: seqEn });
  const old = {}, young = {};
  const self = { loopFrom: 0, tracker: { tick: 9, entries: new Map([[old, mk(2)], [young, mk(8)]]) }, statuses: [
    { e: old, status: 4, seq: 1, pre: new Set() }, { e: young, status: 4, seq: 2, pre: new Set() }] };
  const num = ServerMobs.prototype.putStatuses; // eslint-disable-line
  const out = [];
  // ids come from num(e); give both a wire id through the prototype's own helper by stubbing
  old.id = 1; young.id = 2;
  try { num.call(self, { watcher: w, player: {} }, out, 0); } catch (e) { assert.fail(String(e)); }
  assert.equal(out.length, 1, JSON.stringify(out));
});
