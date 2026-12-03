// b106 credit106: single-player kill credit for indirect deaths (sv.a(ro) credits aX(): the CombatTracker's best attacker, else attackingPlayer, else the revenge target) and the server's attackingPlayer test.
// Bytecode-read (javap -c -p, 1.7.10 jar): sv.a(ro) 0-36: aX() first, then `ba >= 0 && aX != null` -> aX.b(this, ba) (addToPlayerScore, only a yz scores), then ro.j().a(this) (Entity.onKillEntity: kill-by-type stat,
//   killEnemy); rn.g() runs only at 44-48, AFTER aX. rn.a(ro,F,F) calls g() first, so a lethal hit (the victim already dead) empties the entries before its own goes in. rn.g: window 300 when `f` (a living entity
//   hit it) else 100; clears when dead or age - c > window. sv.aX: rn.c(), else aR, else i. sv.C 417-439: `aS > 0 ? aS-- : aR = null` (aR outlives aS == 0 by one tick).
// Executed (public/research/combat-best-reference.json, the real classes): lethal-by-fire-after-player (best alex), -late (best null after 150 ticks), -after-zombie-only (zombie), lethal-by-zombie-after-player (zombie).
import { test } from "node:test";
import assert from "node:assert/strict";
import { EntityWorld } from "./entities.js";
import { World } from "./world.js";
import { watchMobStats } from "./stats-live.js";
import { STAT } from "./stats.js";
import { KillCredit } from "./multiplayer/server-combat-tracker.js";

function setup() {
  const world = new World("b106-credit", "meadow");
  for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) { world.put(x, 60, z, 1, 0, false); for (let y = 61; y < 72; y++) world.put(x, y, z, 0, 0, false); }
  const w = new EntityWorld(world, []);
  const got = { mobKills: 0, kills: 0 };
  watchMobStats(w, { live: { stats: { increment: (id) => { if (id === STAT.mobKills) got.mobKills++; }, kill: () => got.kills++ } } });
  const mob = (type = "cow") => { const e = w.create(type, 8.5, 61, 8.5); w.entities.push(e); return e; };
  const hitByPlayer = (e, n) => { e.hurt = 0; return w.attackEntityFrom(e, n, { player: true, name: "player", from: { x: 7, z: 8 } }); };
  const idle = (n) => { for (let i = 0; i < n; i++) { w.tick({ x: 8.5, y: 61, z: 8.5 }, { health: 20 }); } };
  return { w, got, mob, hitByPlayer, idle };
}
const HAZARDS = ["onFire", "lava", "fall", "drown", "cactus", "inWall", "outOfWorld"];
for (const name of HAZARDS) {
  test(`credit106: a mob the player hit, then killed by ${name} inside the window, scores mobKills but no kill-by-type stat`, () => {
    const { w, got, mob, hitByPlayer } = setup(), e = mob();
    hitByPlayer(e, 1);
    e.hurt = 0; w.attackEntityFrom(e, 100, { name });
    assert.ok(e.health <= 0);
    assert.deepEqual(got, { mobKills: 1, kills: 0 });
  });
}
test("credit106: the player's own lethal hit scores both; a hazard kill with no player hit scores nothing", () => {
  { const { got, mob, hitByPlayer } = setup(); hitByPlayer(mob(), 100); assert.deepEqual(got, { mobKills: 1, kills: 1 }); }
  { const { w, got, mob } = setup(), e = mob(); w.attackEntityFrom(e, 100, { name: "onFire" }); assert.ok(e.health <= 0); assert.deepEqual(got, { mobKills: 0, kills: 0 }); }
});
test("credit106: an expired window scores nothing (recentlyHit and the revenge target run out after 100 ticks)", () => {
  const { w, got, mob, hitByPlayer, idle } = setup(), e = mob();
  hitByPlayer(e, 1);
  idle(101);
  assert.equal(e.recentlyHit, 0);
  w.attackEntityFrom(e, 100, { name: "fall" });
  assert.ok(e.health <= 0); assert.deepEqual(got, { mobKills: 0, kills: 0 });
});
test("credit106: inside the window after some ticks the credit still stands; a mob that dealt the lethal hit takes it (the tracker's own entry wins over aR)", () => {
  { const { w, got, mob, hitByPlayer, idle } = setup(), e = mob(); hitByPlayer(e, 1); idle(60); w.attackEntityFrom(e, 100, { name: "onFire" }); assert.deepEqual(got, { mobKills: 1, kills: 0 }); }
  { const { w, got, mob, hitByPlayer } = setup(), e = mob(); hitByPlayer(e, 1); const zombie = mob("zombie"); e.hurt = 0; w.attackEntityFrom(e, 100, { name: "mob", attacker: zombie }); assert.ok(e.health <= 0); assert.deepEqual(got, { mobKills: 0, kills: 0 }); }
});
test("credit106: a tamed wolf's hit clears attackingPlayer, so a later fire death credits nobody", () => {
  const { w, got, mob, hitByPlayer } = setup(), e = mob(), wolf = mob("wolf"); wolf.tamed = true; wolf.owner = "Player";
  hitByPlayer(e, 1); e.hurt = 0; w.attackEntityFrom(e, 1, { name: "mob", attacker: wolf });
  assert.equal(e.attackingPlayer, null);
  e.hurt = 0; w.attackEntityFrom(e, 100, { name: "onFire" });
  assert.deepEqual(got, { mobKills: 0, kills: 0 });
});
test("credit106: recentlyHit already gives a player-hit hazard kill its experience and player-only drops (single player, entities.js)", () => {
  const { w, mob, hitByPlayer } = setup(), e = mob();
  hitByPlayer(e, 1); e.hurt = 0; w.attackEntityFrom(e, 100, { name: "onFire" });
  assert.ok(e.recentlyHit > 0);
});
test("credit106 (server KillCredit): aR stands while attackingPlayer is set even when recentlyHit just ran out (aS == 0 for one tick)", () => {
  const st = new KillCredit(), player = { isPlayer: true, living: true, p: {} };
  st.hit(player, 1, 0, true); st.tracker.add(null, 5, 101, false);
  assert.equal(st.killer(101, 0, false), null, "the old test: recentlyHit 0 drops it");
  const st2 = new KillCredit(); st2.hit(player, 1, 0, true);
  assert.equal(st2.killer(101, 0, false, undefined, true), player);
  assert.equal(st2.killer(101, 0, false, undefined, false), null);
});
import { ServerStats } from "./multiplayer/server-stats.js";
test("credit106 (server): ServerStats credits aR on the tick aS reached 0 (recentlyHit 0, attackingPlayer still set), not after sv.C cleared it", () => {
  for (const cleared of [false, true]) {
    const { w, mob, hitByPlayer } = setup(), e = mob();
    const a = { id: "a", stats: { n: 0, increment(s) { if (s === STAT.mobKills) this.n++; }, kill() {} } }, sim = { players: new Map([["a", a]]), achievements: { attacker: a } };
    new ServerStats(sim).watchMobs(w);
    hitByPlayer(e, 1);
    e.recentlyHit = 0; e.age += 101; if (cleared) e.attackingPlayer = null; // the revenge target (100 ticks) has expired, so only aR can credit
    e.hurt = 0; w.attackEntityFrom(e, 100, { name: "onFire" });
    assert.equal(a.stats.n, cleared ? 0 : 1);
  }
});
