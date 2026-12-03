import { pickupSize } from "./sleeper-eye.js"; // b105 credit105
// Browser-independent ordering for the living mob/player-XP part of the live
// movement tick. Simulation mutations are synchronous; callers own presentation.

/** One queued mob explosion event run through `explode(x, y, z, size, options, event)`; a walked entity's explosion runs in its own update (entity-simulation.js). */
export function explodeEvent(event, explode) {
  const e = event.explode;
  explode(e.x, e.y, e.z, e.size, { exploder: e.source, attacker: e.source, smoking: e.smoking ?? true, flaming: e.flaming ?? false, blue: !!e.blue }, event);
}

/** The drops and experience a mob's death queued, spawned at once (EntityWorld.flushLoot): the same two lines drainMobEvents runs, for a walk in progress. */
export function spawnLoot({ xpOrbs, items }, events) {
  for (const event of events) {
    if (event.xp) xpOrbs.spawn(event.xp, event.position, event.xpWhole);
    if (event.drop) items.dropMob(event.drop, event.count, event.position, event.damage, event);
  }
}

/**
 * Route queued mob events in their live order. Each event is consumed in the
 * order sound, death XP spawn, explosion, item drop, then eat-grass observer.
 * XP created here is intentionally spawned after the XP-orb update/pickup when
 * called by tickLivingSimulation, so newly created death orbs wait until the
 * next player tick before moving or being collected.
 *
 * @param {{mobs: object, xpOrbs: object, items: object}} systems
 * @param {{sound?: Function, explode?: Function, eatGrass?: Function}} hooks
 */
export function drainMobEvents({ mobs, xpOrbs, items }, hooks = {}) {
  const {
    sound = () => {},
    explode = () => {},
    eatGrass = () => {},
    doorUpdate = () => {},
    blockEdit = () => {},
    push = () => {},
    knock = () => {},
  } = hooks;
  const events = mobs.drain();
  for (const e of mobs.drainClientSounds?.() ?? []) sound({ sound: e.sound, position: e.position, volume: e.volume ?? 0.6, pitch: e.pitch }, e);
  for (const event of events) {
    if (event.sound) sound({
      sound: event.sound,
      position: event.position,
      volume: event.volume ?? 0.6,
      pitch: event.pitch,
    }, event);
    if (event.xp) xpOrbs.spawn(event.xp, event.position, event.xpWhole);
    if (event.explode) explodeEvent(event, explode);
    if (event.drop) items.dropMob(event.drop, event.count, event.position, event.damage, event);
    if (event.eatGrass) eatGrass(event.eatGrass, event);
    // A villager's EntityAIOpenDoor swung a door: its two cells need redrawing.
    if (event.doorUpdate) doorUpdate(event.doorUpdate, event);
    // A silverfish hid in or woke a monster egg: its cells need redrawing (blockBreak: break sound and particles).
    if (event.blockEdit) blockEdit(event.blockEdit, event);
    // EntityDragon.collideWithEntities: the wing sweep's addVelocity on the player (dragon-mobs.js).
    if (event.dragonPush) {
      push(event.dragonPush, event);
      // The server copy is the entity the dragon's sweep really pushes (EntityDragon.collideWithEntities runs server-side): its motion takes the same addVelocity.
      const copy = mobs.ai?.player?.left ? null : mobs.ai?.player?.motion, v = event.dragonPush;
      if (copy) { copy.x += v.x; copy.y += v.y; copy.z += v.z; }
    }
  }
  return events;
}

/**
 * Run the authoritative inhabited-time, mob, and XP portion of a player tick.
 *
 * `state` contains `{world, position, survival, inhabited, mobs, xpOrbs,
 * experience, items, playerTicks, width, height}`. `playerTicks` is updated in
 * place and also returned. Hooks are synchronous: `heldItem`, `levelUpSound`,
 * `experienceCollected`, `orbSound`, and the `drainMobEvents` hooks
 * `sound`, `explode`, `eatGrass`.
 */
export function tickLivingSimulation(state, hooks = {}) {
  const {
    world, position, survival, inhabited, mobs, xpOrbs, experience, items,
    width, height,
  } = state;
  const {
    heldItem = () => null,
    levelUpSound = () => {},
    experienceCollected = () => {},
    orbSound = () => {},
    sound = () => {},
    explode = () => {},
    eatGrass = () => {},
    doorUpdate = () => {},
    blockEdit = () => {},
    push = () => {},
    knock = () => {},
  } = hooks;

  inhabited.tick(survival.time);
  if (mobs.ai?.player) { mobs.ai.player.sneaking = !!state.sneaking; if (state.onGround !== undefined && !mobs.ai.player.left && mobs.ai.player.hasMoved !== false) mobs.ai.player.onGround = !!state.onGround; mobs.ai.player.flying = !!state.flying; mobs.ai.player.riding = !!state.rider?.vehicle; if (state.sleeping !== undefined) mobs.ai.player.sleeping = !!state.sleeping; if (state.packetGround !== undefined) { mobs.ai.player.packetGround = !!state.packetGround; mobs.ai.player.sprinting = !!state.sprinting; mobs.ai.player.yaw = state.yaw ?? 0; } } // b83 attack83: processPlayer's packet onGround and the sprint flag, for the jump rule (entities.js serverPlayerUpdate) // World.getClosestVulnerablePlayer shrinks the range of a sneaking player
  mobs.lootItems = items; // equipment mobs with canPickUpLoot pick items up (mob-equipment.md)
  mobs.tick(position, survival, heldItem());
  state.playerTicks++;
  if (!mobs.walks?.has("orb")) xpOrbs.tick(world, position); // walked: the orbs updated in mobs.tick's list walk (entity-simulation.js entityWalkers)
  if (state.orbPass) xpOrbs.coolDown(); // b74 order74: the orbs are taken in finishEntitySimulation's pickup pass (list order with the items); the cooldown still counts down here
  else if (survival.health > 0) {
    const oldLevel = experience.level;
    const size = pickupSize(state.sleeping, width, height), amount = xpOrbs.collect(position, size.width, size.height); // b105 credit105: a sleeper's 0.2 box
    if (amount) {
      experience.add(amount);
      const volume = experience.levelUp(oldLevel, state.playerTicks);
      if (volume) levelUpSound(volume);
      experienceCollected(amount, volume);
    }
  }
  for (const event of xpOrbs.sounds.splice(0)) orbSound(event);
  // EntityItem in lava and fire/rain (item-entities.js) queues random.fizz the same way an orb does; it was never drained.
  for (const event of items?.sounds?.splice(0) ?? []) orbSound(event);
  drainMobEvents({ mobs, xpOrbs, items }, { sound, explode, eatGrass, doorUpdate, blockEdit, push });
  // Player knockback queued by this tick's hits (survival.damage with a source entity; arrows and fireballs tick earlier or later).
  knock(survival);
  return state.playerTicks;
}
