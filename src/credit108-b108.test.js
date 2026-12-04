// b108 credit108: fall deaths against the kill credit window, the killed-by stat, and the kill score.
// Executed (tools/probes/Credit108Probe.java, public/research/credit-fall-reference.json; real zombie / EntityPlayerMP classes):
//   - a fall is applied AFTER the victim's attackingPlayer countdown (a mob: moveEntity inside sv.e after sa.h; a player: handleFalling in the network phase after his update), so a fall death is credited
//     through hit age + 100 (hit after the victim's update) / + 99 (before it): one tick less than a burn in sv.C (+101 / +100);
//   - a lethal fall empties the tracker first, so the message is always death.fell.accident.generic and the credit is aX() = attackingPlayer / revenge target (fighter);
//   - aR and the revenge target lapse in the same update (KillCredit's own `<= 100` revenge test is one tick short but can name only a non-player or the player aR already names);
//   - sv.ba (scoreValue) is 0 for every concrete mob class the probe could build (29), and no class in the jar assigns it (Bytecode-read, 1782 classes).
// Bytecode-read: mw.a(ro) 104-155 (the killed-by stat comes from aX(), the same call that credits the score), yz.b(sa, int) (addScore(ba) first), yz.v (addExperience: addScore first), yz.a(yz, boolean) (clone copies Score only for an End return or keepInventory).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { EntityWorld } from "./entities.js";
import { World } from "./world.js";
import { Survival } from "./survival.js";
import { StatsLive, watchMobStats } from "./stats-live.js";
import { Stats, STAT } from "./stats.js";
import { trackerMessage } from "./death-messages.js";
import { langReady } from "./chat-component.js";
import { Experience } from "./experience.js";
import { KillCredit } from "./multiplayer/server-combat-tracker.js";

await langReady;
const ref = JSON.parse(readFileSync(new URL("../public/research/credit-fall-reference.json", import.meta.url)));
const credited = (hit, d) => d <= (hit === "after" ? 100 : 99); // the rule the executed rows follow (deathAge - ageAtHit <= 100 for a fall)

test("credit108: the executed fall rows follow one rule (hit + 100 after the victim's update, + 99 before it)", () => {
  assert.equal(ref.fallMob.length, 28);
  for (const row of ref.fallMob) {
    assert.equal(row.credit, credited(row.hit, row.k), `${row.hit} k=${row.k}`);
    assert.equal(row.key, "death.fell.accident.generic");
    assert.equal(row.aRSet, row.revengeSet, `${row.hit} k=${row.k}: aR and the revenge target lapse in the same update`);
  }
});

function mobFall(after, k) {
  const world = new World("b108-credit", "meadow");
  for (let x = 0; x < 16; x++) for (let z = 0; z < 16; z++) { world.put(x, 60, z, 1, 0, false); for (let y = 61; y < 72; y++) world.put(x, y, z, 0, 0, false); }
  const w = new EntityWorld(world, []); let kills = 0;
  watchMobStats(w, { live: { stats: { increment: (id) => { if (id === STAT.mobKills) kills++; }, kill() {} } } });
  const e = w.create("cow", 8.5, 61, 8.5); w.entities.push(e);
  const hit = () => { e.hurt = 0; w.attackEntityFrom(e, 3, { player: true, name: "player", from: { x: 7, z: 8 } }); e.health = 1; };
  const H = 5, kill = H + k; let diedAt = -1;
  for (let t = 1; t <= kill + 12; t++) {
    if (!after && t === H) hit();
    if (t === kill) { e.hurt = 0; e.health = 1; e.fallDistance = 10; e.y = 62.5; e.onGround = false; } // lands a few ticks later: the real EntityWorld.fall
    e.x = 8.5; e.z = 8.5; e.motionX = e.motionZ = 0;
    if (t < kill) e.y = 61;
    w.tick({ x: 8.5, y: 61, z: 8.5 }, { health: 20 });
    if (after && t === H) hit();
    if (e.health <= 0) { diedAt = t; break; }
  }
  return { age: diedAt - H, kills };
}

test("credit108: a mob that falls to its death is credited through the executed window (the port's fall comes after the countdown)", () => {
  for (const after of [true, false]) for (const k of [1, 50, 94, 95, 96, 97, 98, 99, 100, 101, 102]) {
    const r = mobFall(after, k);
    assert.ok(r.age >= 1);
    assert.equal(r.kills, credited(after ? "after" : "before", r.age) ? 1 : 0, `${after ? "after" : "before"} k=${k} died at hit + ${r.age}`);
  }
});

function playerFall(k) {
  const s = new Survival({}, "survival"); s.deferCounters = false; s.protection = 0;
  const zombie = { type: "zombie", health: 20, x: 1, y: 0, z: 0 };
  const H = 5, kill = H + k; let died = -1;
  for (let t = 1; t <= kill + 1 && died < 0; t++) {
    s.tick({});
    if (t === kill) { s.hurtTicks = 0; s.combatFall = 10; s.damage(5, "a fall"); }
    if (t === H) { s.damage(3, "a zombie", false, "mob", zombie); s.health = 1; }
    if (s.health <= 0) died = t;
  }
  return { died, s, message: trackerMessage(s.combat, "Bob") };
}

test("credit108: a player who falls to his death keeps the fighter through hit + 100 and gets the plain accident text (executed)", () => {
  for (const row of ref.fallPlayer.filter((r) => r.hitter === "zombie")) {
    const r = playerFall(row.k);
    assert.equal(r.died, row.diedAt, `k=${row.k}`);
    assert.equal(r.message, "Bob fell from a high place");
    assert.equal(r.s.combat.fighter() !== null, row.fighter, `k=${row.k}`);
    assert.equal(row.fighter, row.k <= 100);
  }
  for (const row of ref.fallPlayer.filter((r) => r.hitter === "player")) assert.equal(row.fighter, row.k <= 100);
});

test("credit108: the killed-by stat is aX() (the fighter), not the last mob hit within 300 ticks", () => {
  const fresh = () => { const stats = new Stats(), live = new StatsLive(stats); return { stats, live }; };
  // a zombie hit 200 ticks before the fall: aX() is null (the tracker was emptied by the lethal fall, aR and the revenge target lapsed after 100): no killed-by stat
  let a = fresh();
  const late = playerFall(200); a.live.hurtBy("zombie"); a.live.ticks = 200;
  a.live.death(late.s.combat.fighter());
  assert.equal(a.stats.get(STAT.deaths), 1);
  assert.equal(a.stats.mobs().length, 0, "no killed-by stat after the revenge target lapsed");
  // a zombie hit 50 ticks before: aX() is the zombie
  a = fresh();
  const soon = playerFall(50); a.live.death(soon.s.combat.fighter());
  assert.equal(a.stats.mobs().length, 1);
  assert.equal(a.stats.get(a.stats.mobs()[0].killedBy), 1);
  // a player fighter has no egg, and the argument-less call (a removed body's Thorns kill) keeps the recorded attacker
  a = fresh(); a.live.death({ player: true, raw: { type: "player" } }); assert.equal(a.stats.mobs().length, 0);
  a = fresh(); a.live.hurtBy("zombie"); a.live.death(); assert.equal(a.stats.mobs().length, 1);
  a = fresh(); a.live.hurtBy("zombie"); a.live.death(null); assert.equal(a.stats.mobs().length, 0);
});

test("credit108: KillCredit's revenge test can only name a player when attackingPlayer names the same one (so its one-tick-short window changes no score)", () => {
  const player = { isPlayer: true, living: true }, mob = { isPlayer: false, living: true };
  for (let age = 5 + 99; age <= 5 + 103; age++) {
    const d = age - 5, st = new KillCredit(); st.hit(player, 0, 5, true); // no tracker entry: the aR / revenge fallbacks alone
    const named = (aRStands) => st.killer(age, 0, true, undefined, aRStands)?.isPlayer === true;
    // aR stands through hit + 101 (executed rows: a death inside sv.C), the revenge test ends at hit + 100: the player is named whenever either holds, and aR alone covers the whole executed window
    assert.equal(named(d <= 101), d <= 101, `age ${age}`);
    assert.equal(new KillCredit().killer(age, 0, true, undefined, false), null);
  }
  const st = new KillCredit(); st.hit(mob, 0, 5, true);
  for (const age of [105, 106, 110]) assert.equal(st.killer(age, 0, true)?.isPlayer ?? false, false, "a mob revenge target is never a score credit");
});

test("credit108: the kill score is 0 natively (sv.ba is never assigned): experience.score moves only with addExperience and the Score tag", () => {
  assert.equal(ref.scoreValue.built, 29);
  assert.deepEqual(Object.keys(ref.scoreValue.byValue), ["0"]);
  const x = new Experience({ total: 10, score: 7 });
  assert.equal(x.score, 7);
  x.add(5); assert.equal(x.score, 12);
  x.addLevels(3); assert.equal(x.score, 12, "yz.a(int) (addExperienceLevel) does not touch the score");
  assert.equal(x.serialize().score, 12);
  assert.equal(new Experience(x.serialize()).score, 12);
  assert.equal(new Experience({ total: 4, score: -5 }).score, -5, "a raw Score int is kept");
});
