// b107 credit107: kill credit and death messages around the end of sv.C (the attackingPlayer countdown and the revenge-target clearing).
// Executed (tools/probes/Credit107Probe.java, public/research/credit-timing-reference.json; real zombie / EntityPlayerMP classes, a real sa.C burn in the victim's own update):
//   - a mob a player hit at its ticksExisted H is credited by aX() when it dies in its own update up to H + 101 (the aR countdown and the revenge clearing run AFTER the fire damage), not at H + 102;
//   - a player hit by a zombie at H who burns to death in his own update at H + 101 still gets "death.attack.onFire.player" (whilst fighting), at H + 102 the plain text;
//   - a dead player and a respawned (new) EntityPlayerMP object change nothing: aR is never dropped for a dead player (only the revenge target is), so aX() names the OLD dead object while attackingPlayer lasts.
// Bytecode-read: sv.C 417-439 (aS countdown, `i` clearing) comes after sa.C (fire, lava, void) and the drowning block; mw.a(ro) -> rn.b() and sv.a(ro) -> aX() run inside the killing update;
//   oi.a(yz) keys the StatisticsFile by UUID and yz.b(sa, int) scores the scoreboard by name, so the credit is the same player's whether the old or the new object holds the reference.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { EntityWorld } from "./entities.js";
import { World } from "./world.js";
import { Survival } from "./survival.js";
import { watchMobStats } from "./stats-live.js";
import { STAT } from "./stats.js";
import { trackerMessage } from "./death-messages.js";
import { langReady } from "./chat-component.js";
import { CombatTracker, damageSource } from "./combat-tracker.js";

await langReady;
const ref = JSON.parse(readFileSync(new URL("../public/research/credit-timing-reference.json", import.meta.url)));

function mobRun(after, k, { playerAlive } = {}) {
  const world = new World("b107-credit", "meadow");
  for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) { world.put(x, 60, z, 1, 0, false); for (let y = 61; y < 72; y++) world.put(x, y, z, 0, 0, false); }
  const w = new EntityWorld(world, []); let kills = 0;
  watchMobStats(w, { live: { playerAlive, stats: { increment: (id) => { if (id === STAT.mobKills) kills++; }, kill() {} } } });
  const e = w.create("cow", 8.5, 61, 8.5); w.entities.push(e);
  const hit = () => { e.hurt = 0; w.attackEntityFrom(e, 3, { player: true, name: "player", from: { x: 7, z: 8 } }); e.health = 1; };
  const H = 5, kill = H + k; let diedAt = -1;
  for (let t = 1; t <= kill + 1; t++) {
    if (!after && t === H) hit();
    if (t === kill) { e.fire = 20; e.health = 1; e.hurt = 0; }
    e.x = 8.5; e.z = 8.5; e.y = 61; e.motionX = e.motionZ = 0; // the probe's zombie does not walk
    w.tick({ x: 8.5, y: 61, z: 8.5 }, { health: 20 });
    if (after && t === H) hit();
    if (e.health <= 0) { diedAt = t; break; }
  }
  return { diedAt, kills };
}

test("credit107: a mob the player hit is credited for a fire death in its own update up to hit age + 101 and not after (executed timing table)", () => {
  assert.equal(ref.timing.length, 18);
  for (const row of ref.timing) {
    const r = mobRun(row.hit === "after", row.k);
    assert.equal(r.diedAt, row.diedAt, `${row.hit} k=${row.k}: the burn kills in the same update`);
    assert.equal(r.kills, row.credit ? 1 : 0, `${row.hit} k=${row.k}`);
  }
});

test("credit107: a dead player or a respawned one does not change the credit (executed: aR is not dropped for a dead player)", () => {
  for (const row of ref.respawn) {
    assert.equal(row.oldPlayerIsEntityAlive, false);
    assert.equal(row.creditedIsNewPlayerObject, false, "natively the OLD dead object is credited; stat file (UUID) and scoreboard (name) are the same player's");
    for (const playerAlive of [undefined, () => false, () => true]) {
      const r = mobRun(true, row.k, { playerAlive });
      assert.equal(r.kills, row.credit ? 1 : 0, `k=${row.k}`);
    }
  }
});

function playerBurn(k) {
  const s = new Survival({}, "survival"); s.deferCounters = false; s.protection = 0;
  const zombie = { type: "zombie", health: 20, x: 1, y: 0, z: 0 };
  const H = 5, kill = H + k; let died = -1;
  for (let t = 1; t <= kill + 1 && died < 0; t++) {
    if (t === kill) { s.fire = 20; s.health = 1; s.hurtTicks = 0; }
    s.tick({});
    if (t === H) { s.damage(3, "a zombie", false, "mob", zombie); s.health = 1; }
    if (s.health <= 0) died = t;
  }
  return { died, s, message: trackerMessage(s.combat, "Bob") };
}

test("credit107: a player burnt to death in his own update keeps 'whilst fighting' through hit + 101 (executed record), the plain text after", () => {
  for (const row of ref.playerVictim) {
    const r = playerBurn(row.k), fighting = row.key === "death.attack.onFire.player";
    assert.equal(r.died, row.diedAt, `k=${row.k}`);
    assert.equal(r.message, fighting ? "Bob was burnt to a crisp whilst fighting Zombie" : "Bob burned to death", `k=${row.k}`);
    assert.equal(r.s.combat.fighter() !== null, fighting, `k=${row.k}: the frozen fighter is what aX() returned`);
  }
});

test("credit107: the frozen fighter thaws while the player lives again; a hit that does not kill never freezes", () => {
  const s = new Survival({}, "survival"); s.protection = 0;
  s.damage(3, "a zombie", false, "mob", { type: "zombie", health: 20 });
  assert.equal(s.combat.frozen ?? null, null);
  s.health = 1; s.hurtTicks = 0; s.damage(5, "burning");
  assert.ok(s.health <= 0); assert.ok(s.combat.frozen);
  s.health = 20; s.tick({});
  assert.equal(s.combat.frozen, null);
});

test("credit107: CombatTracker.fighter freezes at the killing hit even when the revenge target lapses afterwards", () => {
  const t = new CombatTracker(), zombie = damageSource("a zombie", "mob", { type: "zombie", health: 20 });
  t.record(zombie, 20, 3, 0, { alive: true }); t.noteAttacker(zombie, 0);
  t.entries.length = 0; // the lethal hit emptied the entries: only the revenge target is left
  t.freeze();
  t.tick(150, () => true);
  assert.equal(t.revenge, null);
  assert.equal(t.fighter()?.raw?.type, "zombie");
  t.thaw();
  assert.equal(t.fighter(), null);
});
