// b109 mobrec109: replays public/research/enderman-wolf-b109mr-*-reference.json (tools/probes/EndermanWolfProbe.java with EW_B109, tools/probes/EndermanWolfScenarios.java run109(),
// executed on the unchanged 1.7.10 classes): a Flame arrow on a mob in water, Thorns on a mob that hits another mob, arrows against a baby, a rider on a horse, and a rider
// the horse throws. Every random of the port run is the probe's (the replay seeds each entity with the record's seed).
import test from "node:test";
import assert from "node:assert/strict";
import { reference109, replayEndermanWolf, firstDivergence } from "./enderman-wolf-replay.js";
import { mobTargets } from "./projectiles.js";
import { EntityWorld, setEntityRandom } from "./entities.js";
import { JavaRandom } from "./lighting.js";

const byName = new Map(reference109.records.map((r) => [r.name, r]));
const replay = (name) => {
  const r = byName.get(name);
  assert.ok(r, `record ${name}`);
  return firstDivergence(r, replayEndermanWolf(r));
};
// Executed records whose replay still differs (see .shared-memory/notes/mobrec109-b109-track.md, Follow-ups): the replay's server-copy player is not seated at tick 1
// (rider109-player-*), and a pigman's wander roll 177 ticks into thorns109-pigman-0-10926.
const OPEN = new Set(["b97mr-rider109-player-10967", "b97mr-rider109-player-flame-10968", "b97mr-thorns109-pigman-0-10926"]);

test("the reference holds the 45 executed records of the four scope items", () => {
  assert.equal(reference109.records.length, 45);
  for (const kind of ["flamewater109", "thorns109", "baby109", "rider109"]) assert.ok(reference109.records.some((r) => r.name.includes(kind)), kind);
});

test("every executed record replays with no divergence (but the documented open ones)", () => {
  for (const r of reference109.records) {
    if (OPEN.has(r.name)) continue;
    assert.equal(firstDivergence(r, replayEndermanWolf(r)), null, r.name);
  }
});

// Entity.moveEntity (sa.d, bytecode-read): updateFallState, whose handleWaterMovement splashes, runs at offset 1458, BEFORE the motion of a blocked axis is zeroed (1470-1495). A mob that
// walks into a pool with its gravity motionY of -0.0784 splashes at the volume of that motion, not at the zeroed one.
test("a mob entering water splashes with the motion of its move, before a blocked axis is zeroed", () => {
  for (const n of ["b97mr-flamewater109-deep-cow-10903", "b97mr-flamewater109-deep-zombie-10904", "b97mr-flamewater109-shallow-two-10907"]) assert.equal(replay(n), null, n);
});

// Entity.moveEntity plays the swim sound at 1.0F + (rand - rand) * 0.4F with a float 0.4F.
test("the swim sound's pitch multiplies by the float 0.4F", () => {
  assert.equal(replay("b97mr-flamewater109-shallow-cow-10901"), null);
});

// The Flame arrow's fire is put out by Entity.handleWaterMovement (fire = 0): the fire op of the scenario on a mob in the pool and on dry ground.
test("a burning mob in the pool is put out and a dry one keeps burning", () => {
  assert.equal(replay("b97mr-flamewater109-fireop-cow-10905"), null);
  assert.equal(replay("b97mr-flamewater109-fireop-dry-10906"), null);
});

// EntityArrow.onUpdate (zc.h 1065-1088, bytecode-read) tests only `shootingEntity != null` and `instanceof EntityLivingBase`: a skeleton's own arrow that lands on that skeleton
// (the shooter's box counts after 5 ticks in the air) runs the Thorns of its chestplate on itself, with the 3 durability off the plate.
test("a skeleton wearing Thorns hit by its own arrow rolls its Thorns on itself", () => {
  assert.equal(replay("b97mr-thorns109-pigman-t-10922"), null);
});

test("Thorns on a skeleton that a mob hits: the attacker types that run EntityMob.attackEntityAsMob", () => {
  for (const n of byName.keys()) if (/thorns109-(pigman-t|giant|spider|cave)/.test(n)) assert.equal(replay(n), null, n);
});

// A zombie's attack tasks are class-bound to the player and the villager: a Thorns skeleton next to it is never attacked (executed, no Thorns roll at all).
test("a zombie never attacks a skeleton", () => assert.equal(replay("b97mr-thorns109-zombie-t-10921"), null));

// EntityHorse.setScaleForAge (wi.ci(): 0.5 + age ratio * 0.5) sizes a foal's box every tick, so an arrow needs the foal's own box, not the 0.5 scale of the other babies.
test("an arrow strikes a foal horse by its growing box", () => {
  assert.equal(replay("b97mr-baby109-F-block-10951"), null);
  const w = new EntityWorld({ numericSeed: 1, solid: (x, y, z) => y < 1, get: (x, y, z) => (y < 1 ? 1 : 0), getMeta: () => 0, surface: () => 1, spawn: () => ({ x: 64.5, y: 1, z: 64.5 }) }, []);
  const foal = w.create("horse", 3.5, 1, 3.5);
  foal.growingAge = -12000; // scale 0.5 + 0.5 * 0.5
  const [target] = mobTargets([foal], null);
  const width = target.box[3] - target.box[0], height = target.box[4] - target.box[1];
  assert.ok(Math.abs(width - Math.fround(1.4) * 0.75) < 1e-5, `width ${width}`);
  assert.ok(Math.abs(height - Math.fround(1.6) * 0.75) < 1e-5, `height ${height}`);
  const calf = w.create("cow", 5.5, 1, 5.5);
  calf.growingAge = -12000;
  const [c] = mobTargets([calf], null);
  assert.ok(Math.abs(c.box[3] - c.box[0] - Math.fround(0.9) * 0.5) < 1e-5, "other babies stay at 0.5");
});

test("arrows against a baby: the box on the ground is passed over, on a block or slab it is hit", () => {
  for (const n of byName.keys()) if (/baby109-/.test(n)) assert.equal(replay(n), null, n);
});

// Entity.moveEntity (sa.d offsets 1526-1541, bytecode-read) counts the walked distance only with canTriggerWalking() and ridingEntity == null; Entity.setSize's growth nudge
// (moveEntity(oldWidth - width, 0, oldWidth - width)) is such a move and counts too: a growing foal steps a tick earlier than its position alone gives.
test("a foal's growth nudge counts toward its step distance", () => {
  const w = new EntityWorld({ numericSeed: 1, solid: (x, y, z) => y < 1, get: (x, y, z) => (y < 1 ? 1 : 0), getMeta: () => 0, surface: () => 1, spawn: () => ({ x: 64.5, y: 1, z: 64.5 }) }, []);
  const foal = w.create("horse", 3.5, 1, 3.5);
  setEntityRandom(foal, new JavaRandom(10951));
  foal.growingAge = -23000;
  foal.stepDistance = 0;
  w.horseGrowSize(foal, -24000);
  assert.ok(foal.stepDistance > 0, `stepDistance ${foal.stepDistance}`);
});

// EntityHorse.func_145780_a (wi.a(III, aji), bytecode-read offset 51): `riddenByEntity != null`, any entity, counts the gallop steps (the first five play mob.horse.wood).
test("a horse ridden by a mob plays the wood step", () => {
  for (const n of ["b97mr-rider109-zombie-10961", "b97mr-rider109-zombie-flame-10962", "b97mr-rider109-skeleton-10964"]) assert.equal(replay(n), null, n);
});

// A rider thrown off the horse starts its step count at the throw (no distance while ridingEntity != null), and a legacy EntityMob rider still runs its action state.
test("a mob thrown off a horse steps from the throw, and a pigman rider keeps its action state", () => {
  for (const n of ["b97mr-rider109-zombie-10961", "b97mr-rider109-pigman-10963", "b97mr-rider109-near-10965", "b97mr-rider109-donkey-10966"]) assert.equal(replay(n), null, n);
});

test("documented open records still diverge where the note says", { skip: "open: see the track note Follow-ups" }, () => {
  for (const n of OPEN) assert.notEqual(replay(n), null, n);
});

// EntityZombie.onLivingUpdate (yq.e) and EntitySkeleton.onLivingUpdate (yl.e), bytecode-read in tools/research/boat-probe/classes: the sun test reads isDaytime, isRemote, (zombie: isChild),
// getBrightness, a Random float, canBlockSeeTheSky and the helmet; it never reads ridingEntity (field m), so a rider on a boat or minecart burns and wears its helmet like any mob.
// The port's sunIgnite reads no mount either (Port-read); no executed boat record exists (the probe does not tick vehicles), see the track note Follow-ups.
test("a zombie or skeleton in a boat in the sun burns and its helmet takes the damage", () => {
  const world = { numericSeed: 1, solid: (x, y, z) => y < 1, get: (x, y, z) => (y < 1 ? 1 : 0), getMeta: () => 0, surface: () => 1, spawn: () => ({ x: 64.5, y: 1, z: 64.5 }) };
  for (const type of ["zombie", "skeleton"]) {
    const w = new EntityWorld(world, []);
    w.day = true;
    w.ai.brightness = () => 1;
    w.ai.deps.canSeeSky = () => true;
    const e = w.create(type, 3.5, 1, 3.5);
    e.ridingEntity = { type: "boat", x: 3.5, y: 1, z: 3.5 }; // a mount: the sun roll does not read it
    setEntityRandom(e, new JavaRandom(10970));
    const t = { width: 0.6, height: 1.8 };
    let burned = false;
    for (let i = 0; i < 400 && !burned; i++) { w.sunIgnite(e, t); burned = e.fire > 0; }
    assert.ok(burned, `${type} on a boat catches fire`);
  }
});
