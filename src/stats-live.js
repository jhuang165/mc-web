// Where the game awards statistics (the StatList call sites of 1.7.10 read from the unchanged client; see public/research/stats.md).
// Small observers that main.js wires in: the per-tick movement stats, mob kills and hits, hurt/death/jump on Survival, drops, crafting,
// block harvests and fishing. The stat table, formats and file shape live in stats.js; every award is `stats.increment`.
import { STAT } from "./stats.js";
import { ITEMS } from "./survival.js";
import { WEB } from "./world.js";
import { toOriginal } from "./block-registry.js";
import { originalOfLive } from "./item-names.js";
import { KillCredit } from "./multiplayer/server-combat-tracker.js"; // b106 credit106: the executed CombatTracker kill-credit port (pure module, no node imports)
import { movementStat, mountedCentimetres, TELEPORT_SQUARED } from "./movement-stat.js";

const f32 = Math.fround;
// 1.7.10 ids of this build's item and block ids (null when the port has no original: no stat).
export const originalItem = (id) => originalOfLive(id)?.id ?? null;
export const originalBlock = (id, meta = 0) => toOriginal(id, meta)?.[0] ?? null;
// ItemSword / ItemTool.hitEntity and onBlockDestroyed return true, so ItemStack awards the use stat; ItemShears only on plants and webs.
const TOOL_KINDS = new Set(["sword", "axe", "pickaxe", "shovel"]);
const SHEAR_BLOCKS = new Set([5, 71, 39, WEB]);
export const toolUses = (tool) => TOOL_KINDS.has(ITEMS[tool]?.kind);
// ItemStack.tryPlaceItemIntoWorld returned true: the branches of player-edit-simulation.js that place or apply the held item.
export const USE_BRANCHES = new Set(["place-block", "plant-crop", "plant-nether-wart", "use-flint-and-steel", "use-fire-charge", "use-spawn-egg", "use-bone-meal"]);
// EntityPlayer.addMovementStat/addMountedMovementStat: the branch table and the centimetre rounding are movement-stat.js (shared with the exhaustion).
const round = (v) => Math.floor(v + 0.5);
export { TELEPORT_SQUARED };

// EntityPlayer.addMovementStat (yz.k): called after each player move with the delta and the state the move left.
//   dive: head in water, swim: in water, ladder: on a ladder, ground: onGround, else the airborne fly stat.
// Returns the exhaustion the same call hands EntityPlayer.addExhaustion (b81 exhaust81; player-environment.js charges it).
export function addMovementStat(stats, move) {
  const m = movementStat(move);
  if (m.stat) stats.increment(STAT[m.stat], m.amount); // a climb of under half a cm is addStat(climb, 0): Stats.increment drops it
  return m.exhaustion;
}
// EntityPlayer.addMountedMovementStat (yz.l): the whole 3D distance by the class of the vehicle.
export function addMountedMovementStat(stats, { dx, dy, dz, kind }) {
  const i = mountedCentimetres(dx, dy, dz);
  if (i > 0 && STAT[kind]) stats.increment(STAT[kind], i);
}
// The vehicle a rider.vehicle record is: a boat, a pig or horse steed, else a minecart.
export function vehicleKind(vehicle) {
  if (!vehicle) return null;
  if (vehicle.boat) return "boat";
  const type = vehicle.entity?.type;
  if (type === "pig") return "pig";
  if (vehicle.horse || type === "horse") return "horse";
  return "minecart";
}
// EntityPlayer.fall (yz.b): a landing of 2 or more blocks outside Creative flight adds round(distance * 100).
export function addFallStat(stats, distance, creative) {
  if (!creative && distance >= 2) stats.increment(STAT.fall, round(f32(distance) * 100));
}
// EntityPlayer.attackEntityFrom adds round(amount * 10) damage taken before the invulnerability frames reject it.
export const damageTenths = (amount) => round(f32(amount) * 10);

// The live observer for one world: owns the previous-position state and the last mob that hurt the player.
export class StatsLive {
  constructor(stats) {
    this.stats = stats;
    this.ticks = 0;
    this.attacker = null; // { type, tick } of the last mob hit on the player (CombatTracker.func_94550_c)
  }
  // Once per game tick after the player moved (EntityPlayer.onUpdate: minutesPlayed; nh.processPlayer: the movement stat).
  tick({ oldPosition, position, vehicle = null, eyeInWater = false, inWater = false, onLadder = false, grounded = false }) {
    this.ticks++;
    const { stats } = this;
    stats.increment(STAT.playOneMinute);
    const dx = position.x - oldPosition.x, dy = position.y - oldPosition.y, dz = position.z - oldPosition.z;
    if (dx * dx + dy * dy + dz * dz > TELEPORT_SQUARED) return;
    const kind = vehicleKind(vehicle);
    if (kind) addMountedMovementStat(stats, { dx, dy, dz, kind });
    else addMovementStat(stats, { dx, dy, dz, dive: eyeInWater, swim: inWater, ladder: onLadder, ground: grounded });
  }
  // EntityPlayerMP.onDeath (mw.a(ro), bytecode-read): deaths, then the killed-by stat of aX() (sv.func_94060_bK: the CombatTracker's fighter, else attackingPlayer, else the revenge target; sg.a(entity) has no
  // egg for a player, so only a mob counts). b108 credit108 (Bytecode-read mw.a(ro) 104-155; the credit window is the Credit108Probe one: hit + 100 or 101 ticks): `fighter` is `survival.combat.fighter()` (null
  // for none); the old "last mob attacker within 300 ticks" named a mob that aX() had long dropped. Called with no argument (a removed body's Thorns kill, `dieGone`) it keeps the recorded attacker.
  death(fighter) {
    this.stats.increment(STAT.deaths);
    if (fighter !== undefined) { if (fighter && !fighter.player && fighter.raw?.type) this.stats.killedBy(fighter.raw.type); }
    else if (this.attacker && this.ticks - this.attacker.tick <= 300) this.stats.killedBy(this.attacker.type);
    this.attacker = null;
  }
  hurtBy(type) { this.attacker = { type, tick: this.ticks }; }
  // Survival hooks: jump (EntityPlayer.jump) and damage taken.
  bind(survival) {
    survival.onJump = () => this.stats.increment(STAT.jump);
    survival.onDamageTaken = (amount) => this.stats.increment(STAT.damageTaken, damageTenths(amount));
  }
  drop() { this.stats.increment(STAT.drop); }
  leaveGame() { this.stats.increment(STAT.leaveGame); }
  // EntityFishHook: `events` of fishing-simulation.js carry the stat id of each catch.
  fishing(fishing) { for (const e of fishing.events.splice(0)) this.stats.increment(e.stat); }
  // ItemStack.onBlockDestroyed (use) and Block.harvestBlock (mineBlock) after a Survival break; the tool's wear comes after both.
  harvested({ block, meta = 0, tool = 0, harvest = false }) {
    const kind = ITEMS[tool]?.kind;
    if (toolUses(tool) || (kind === "shears" && SHEAR_BLOCKS.has(block))) this.stats.use(originalItem(tool));
    if (harvest) this.stats.mineBlock(originalBlock(block, meta));
  }
  // EntityLivingBase.renderBrokenItemStack: the stack's item ran out (ItemStack.damageItem: breakItem).
  broken(id) { if (id) this.stats.breakItem(originalItem(id)); }
  crafted(stack, amount) { if (stack?.id) this.stats.craft(originalItem(stack.id), amount ?? stack.count ?? 1); }
  // ItemStack.tryPlaceItemIntoWorld through the player edit dispatcher.
  placed(acted, heldTool) { if (acted && USE_BRANCHES.has(acted.branch) && heldTool) this.stats.use(originalItem(heldTool)); }
}

// Wraps mob events on an EntityWorld instance (the same seam achievements-live.js watchMobs uses): kills credited to the player
// (EntityPlayer.addToPlayerScore + onKillEntity), damage dealt by the player's melee hits, breeding by the player's feeding and
// the mob hits on the player (for killedBy). `ctx.live` is the StatsLive.
export function watchMobStats(mobs, { live }) {
  const { stats } = live, death = mobs.onDeath, attack = mobs.attack, baby = mobs.spawnBaby, hit = mobs.hitPlayer;
  // b106 credit106 (bytecode-read sv.a(ro), rn, sv.aX; the tracker is the one executed against the real classes in combat-best-reference.json): onDeath calls addToPlayerScore on aX(), the CombatTracker's
  // best attacker, else attackingPlayer (aR, while it stands), else the revenge target, for ANY death (fire, lava, a fall, drowning, a cactus, the void): the lethal hit empties the tracker first
  // (its entry is the only one left), so those deaths fall back to aR, then to the revenge target. mobKills (and totalKillCount through the scoreboard hook) go to that player; the kill-by-type
  // stat (Entity.onKillEntity) and the killEnemy achievement go to ro.j() only, so to a hit the player dealt itself.
  const states = new WeakMap(), damageEntity = mobs.damageEntity, tick = mobs.tick, player = { isPlayer: true, living: true, alive: () => live.playerAlive?.() !== false };
  const who = (e, source) => {
    if (source?.player) return player;
    const by = source?.shooter ?? source?.attacker;
    return by && by !== e ? { isPlayer: false, living: true, tamedWolf: by.type === "wolf" && (by.tamed === true || !!by.owner), alive: () => !by.dead && !(by.health <= 0) } : null;
  };
  const stateOf = (e) => { let st = states.get(e); if (!st) states.set(e, st = new KillCredit()); return st; };
  if (typeof damageEntity === "function") mobs.damageEntity = function (e, amount, name, source, ...rest) {
    this.lastDealt = 0;
    const result = damageEntity.call(this, e, amount, name, source, ...rest);
    stateOf(e).hit(who(e, source), this.lastDealt, e.age | 0, e.health > 0); // amount after armour (entities.js damageEntity sets lastDealt)
    return result;
  };
  mobs.noteHit = function (e, dealt, source) { stateOf(e).hit(who(e, source), dealt, e.age | 0, e.health > 0); }; // dragon-mobs.js: its own hurt is not a damageEntity call
  if (typeof tick === "function") mobs.tick = function (...a) { const list = this.entities; for (let k = 0; k < list.length; k++) states.get(list[k])?.tick(list[k].age | 0); return tick.apply(this, a); }; // sv.C drops a dead or 100-tick-old revenge target in the victim's own update
  mobs.onDeath = function (e, source = {}) {
    const result = death.call(this, e, source), st = states.get(e);
    states.delete(e);
    // A kill the player dealt is always credited (its lethal entry is the tracker's only one); else the tracker's credit, only when it names the player.
    const credited = !!source.player || (st ? !!st.killer(e.age | 0, e.recentlyHit, e.health > 0, undefined, e.attackingPlayer != null)?.isPlayer : false);
    if (credited) stats.increment(STAT.mobKills);
    if (source.player) stats.kill(e.type);
    else if (!st && e.type === "ender_dragon" && e.attackingPlayer != null) stats.increment(STAT.mobKills); // b105 credit105: a crystal-heal kill with no recorded hit still credits the last player to hit (aR)
    return result;
  };
  mobs.attack = function (e, tool, ...rest) {
    const landed = attack.call(this, e, tool, ...rest);
    if (landed) stats.increment(STAT.damageDealt, round(f32(this.lastAttackDamage * 10))); // b64: EntityPlayer.attackTargetEntityWithCurrentItem addStat(damageDealt, round(f * 10)), f the pre-armour damage of a landed hit (bytecode-read), not the health lost
    if (landed && toolUses(tool)) stats.use(originalItem(tool)); // ItemStack.hitEntity
    return landed;
  };
  mobs.spawnBaby = function (a, b) {
    const born = baby.call(this, a, b);
    if (born) stats.increment(STAT.animalsBred);
    return born;
  };
  if (typeof hit === "function") {
    mobs.hitPlayer = function (e, survival) {
      const result = hit.call(this, e, survival);
      if (result) live.hurtBy(e.type);
      return result;
    };
  }
}

// EntityPlayer.dropPlayerItem: one drop per thrown stack (also the death scatter).
export function watchDrops(items, live) {
  const drop = items.dropPlayer;
  items.dropPlayer = function (...args) {
    live.drop();
    return drop.apply(this, args);
  };
}
