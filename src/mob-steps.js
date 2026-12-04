// Mob footsteps: the tail of Entity.moveEntity (distanceWalkedOnStepModified / nextStepDistance) and the
// per-class func_145780_a overrides. Notes and limits in public/research/mob-steps.md.
//
// moveEntity: while canTriggerWalking and not riding, distanceWalkedOnStepModified grows by
// sqrt(dx^2 + dy^2 + dz^2) * 0.6 (float32; dy counts only on a ladder). When it passes nextStepDistance
// (starts at 1) and the cell at floor(y - 0.2 - yOffset) is not air, nextStepDistance becomes
// (int)distance + 1 and the entity plays either its swim sound (in water) or func_145780_a.
//   Zombie (and pig zombie)    mob.zombie.step     0.15  1.0
//   Skeleton                   mob.skeleton.step   0.15  1.0
//   Spider (and cave spider)   mob.spider.step     0.15  1.0
//   Pig / Cow / Sheep / Chicken mob.<name>.step    0.15  1.0
//   Iron golem                 mob.irongolem.walk  1.0   1.0
//   Silverfish                 canTriggerWalking() is false: silent
//   Horse                      mob.horse.soft / wood / gallop (horseStep)
//   Creeper, villager, witch   no override: Entity.func_145780_a, the block's SoundType (block-sounds.js)
import { footstepSound } from "./block-sounds.js";
import { stepBlock, stepBlockInto } from "./step-block.js"; // b71 steps71
import { noSteps } from "./mpperf82-fast.js"; // b82 mpperf82
import { fast108, fail108 } from "./mpperf108-fast.js"; // b108 mpperf108

const f = Math.fround;
const own = (name, volume) => ({ name, volume: f(volume), pitch: 1 });
export const MOB_STEP_SOUNDS = {
  zombie: own("mob.zombie.step", 0.15),
  pigman: own("mob.zombie.step", 0.15), // EntityPigZombie extends EntityZombie
  skeleton: own("mob.skeleton.step", 0.15),
  wither_skeleton: own("mob.skeleton.step", 0.15), // EntitySkeleton type 1
  spider: own("mob.spider.step", 0.15),
  cave_spider: own("mob.spider.step", 0.15),
  pig: own("mob.pig.step", 0.15),
  cow: own("mob.cow.step", 0.15),
  mooshroom: own("mob.cow.step", 0.15),
  sheep: own("mob.sheep.step", 0.15),
  chicken: own("mob.chicken.step", 0.15),
  wolf: own("mob.wolf.step", 0.15),
  iron_golem: own("mob.irongolem.walk", 1),
};
// EntityMob subclasses (sa.H swim sound "game.hostile.swim", EntityLivingBase.func_146067_o "game.hostile.hurt.fall.*").
// Slime, magma cube, ghast, golems and animals are not EntityMobs, whatever their sound category.
const ENTITY_MOBS = new Set(["zombie", "pigman", "skeleton", "wither_skeleton", "spider", "cave_spider", "creeper", "enderman", "silverfish", "witch", "blaze", "wither", "giant"]);
export const isEntityMob = (type) => ENTITY_MOBS.has(type);
// Entity.canTriggerWalking: only the silverfish turns it off among the mobs here.
export const canTriggerWalking = (type) => type !== "silverfish" && type !== "squid" && type !== "bat" && type !== "ender_crystal"; // EntitySquid/EntityBat (squid-bat.js) override it to false

// EntityHorse.func_145780_a: the block's SoundType (the snow type under a snow layer, nothing over liquids) picks the clip.
// A ridden horse, zombie horse or skeleton horse (types 0, 3, 4; not donkey or mule) counts its steps in `gallopSteps`
// (field_110285_bP, not saved): steps 1-5 play mob.horse.wood, then every third step (6, 9, ...) mob.horse.gallop and the
// others stay silent. Otherwise a wood block gives mob.horse.wood and everything else mob.horse.soft. Volume and pitch are
// the SoundType's (volume x 0.15, frequency).
function horseStep(e, block, above) {
  // EntityHorse checks the stepped block's own material for liquid (Entity's version tests the snow layer instead).
  if (!footstepSound(block, 0)) return null;
  const s = footstepSound(block, above);
  const clip = (name) => ({ name, volume: s.volume, pitch: s.pitch });
  const type = e.horse?.type ?? 0;
  if ((e.rider || e.riddenBy) && type !== 1 && type !== 2) { // b109 (wi.a(III, aji) bytecode-read: `riddenByEntity != null` at offset 51, any entity, not only a player; executed b97mr-rider109-zombie-10961)
    e.gallopSteps = (e.gallopSteps || 0) + 1;
    if (e.gallopSteps > 5 && e.gallopSteps % 3 === 0) return clip("mob.horse.gallop");
    return e.gallopSteps <= 5 ? clip("mob.horse.wood") : null;
  }
  return clip(s.name === "step.wood" ? "mob.horse.wood" : "mob.horse.soft");
}

// The sound of one step of `type` on the block `block` (internal id) with `above` in the cell over it, or null. `e` is
// the entity (the horse needs its type, rider and step counter).
export function mobStepSound(type, block, above = 0, e = {}) {
  if (type === "horse") return horseStep(e, block, above);
  return MOB_STEP_SOUNDS[type] ?? footstepSound(block, above);
}

// Advances `e.stepDistance` / `e.nextStep` for a move from `from` ({x, y, z}) to the entity's position and returns the
// sound events it makes (zero or one). `hostile` picks game.hostile.swim over game.neutral.swim; `random` is the entity's
// Random (drawn twice, only for the swim sound). `e.inWater` is the entity's own flag.
const STEP_SCRATCH = { x: 0, y: 0, z: 0, id: 0, replaced: false, ladder: false }; // b84 mpperf84
export function mobStepEvents(world, e, from, { hostile = false, random, onWalk, nextInt } = {}) {
  if (!canTriggerWalking(e.type) || e.riding || e.ridingEntity) return noSteps(); /* b109: Entity.moveEntity (sa.d offsets 1526-1541, bytecode-read) adds distance only while canTriggerWalking() and ridingEntity == null: a mob thrown off a horse starts its step count at the throw (executed b97mr-rider109-zombie-10961) */ // b82 mpperf82: one frozen empty answer (MC_MPPERF82=off: a fresh [])
  const ex = e.x, ey = e.y, ez = e.z, dx = ex - from.x, dz = ez - from.z; // b82 mpperf82: each field read once
  const sb = stepBlockInto(world, ex, ey, ez, STEP_SCRATCH), dy = sb.ladder ? e.y - from.y : 0; // b71: the fence-replaced block, ladders only (b84 mpperf84: in a scratch, read at once)
  let sd; // b108 mpperf108: stepDistance is a late-added double field (a boxed copy per read at a megamorphic site): read once, the new value kept in a local
  if (fast108.mode === "off") e.stepDistance = f((e.stepDistance || 0) + f(Math.sqrt(dx * dx + dy * dy + dz * dz) * 0.6));
  else { sd = f((e.stepDistance || 0) + f(Math.sqrt(dx * dx + dy * dy + dz * dz) * 0.6)); e.stepDistance = sd; }
  const { x, y, z, id: block } = sb, replaced = sb.replaced;
  if (fast108.mode === "off") { if (!(e.stepDistance > (e.nextStep ?? 1)) || !block) return noSteps(); e.nextStep = Math.floor(e.stepDistance) + 1; }
  else {
    if (fast108.mode === "verify" && !Object.is(sd, e.stepDistance)) fail108("stepDistance");
    if (!(sd > (e.nextStep ?? 1)) || !block) return noSteps();
    e.nextStep = Math.floor(sd) + 1;
  }
  const position = { x: e.x, y: e.y, z: e.z }, events = [];
  // Entity.moveEntity plays the swim sound when isInWater() and then func_145780_a regardless (the step is silent over liquids).
  if (e.inWater) {
    const [mx, my, mz] = e.moveMotion ?? [e.vx, e.vy, e.vz];
    const volume = Math.min(1, f(f(Math.sqrt(mx * mx * 0.20000000298023224 + my * my + mz * mz * 0.20000000298023224)) * f(0.35))); // doubles, sqrt_double returns a float
    const pitch = f(1 + f(f(random() - random()) * f(0.4))); // b109: Entity.moveEntity (bytecode-read) multiplies the float difference by the float 0.4F
    events.push({ sound: hostile ? "game.hostile.swim" : "game.neutral.swim", volume, pitch, position });
  }
  const s = mobStepSound(e.type, block, world.get(x, y + 1, z), e);
  if (s) events.push({ sound: s.name, volume: s.volume, pitch: s.pitch, position });
  // EntityHorse.func_145780_a: a gallop step of a horse (type 0) then draws nextInt(10) on Entity.rand and on 0 breathes at 0.6 x the block's volume (b47h records: executed).
  if (s?.name === "mob.horse.gallop" && (e.horse?.type ?? 0) === 0 && nextInt && nextInt(10) === 0) events.push({ sound: "mob.horse.breathe", volume: f(f(s.volume / f(0.15)) * f(0.6)), pitch: s.pitch, position });
  if (!replaced) onWalk?.(x, y, z); // Block.onEntityWalking right after the step sound (BlockRedstoneOre lights up)
  return events;
}
