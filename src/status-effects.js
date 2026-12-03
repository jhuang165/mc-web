// 1.7.10 Potion (rv), PotionEffect (rw) and ItemFood (acx) on the local player. All 23 potion ids (potions.js) are held, ticked and saved;
// the food-borne Hunger and Poison use the same ids. Attribute modifiers come from potions.js (evidence: potions-reference.json).
import { POTION_TYPES, POTION as PT, modifierAmount } from "./potions.js";
import { PUFFERFISH } from "./fishing-content.js";
import { GOLDEN_APPLE, goldenAppleEffects } from "./food-items.js";
export const HUNGER = 17, POISON = 19;
const FOOD_EFFECTS = {
  326: { id: POISON, duration: 100, chance: 1 },
  318: { id: HUNGER, duration: 600, chance: 0.3 },
  206: { id: HUNGER, duration: 600, chance: 0.8 },
  325: { id: POISON, duration: 100, chance: 0.6 },
  // ItemFishFood.onFoodEaten (act.c) for a pufferfish: Poison IV 60 s, Hunger III 15 s, Nausea II 15 s, always
  // (fishing-reference.json "effects"). Nausea (9) is held and ticked like the other 22 potions.
  [GOLDEN_APPLE]: goldenAppleEffects, // (damage) => the effect list of ItemAppleGold.onFoodEaten (food-items.js)
  [PUFFERFISH]: [{ id: POISON, duration: 1200, amplifier: 3, chance: 1 }, { id: HUNGER, duration: 300, amplifier: 2, chance: 1 }, { id: 9, duration: 300, amplifier: 1, chance: 1 }],
};

// EntityLivingBase.activePotionsMap is a HashMap<Integer, PotionEffect>: getActivePotionEffects(), updatePotionEffects, the inventory list, the S1D burst at login and the
// saved ActiveEffects all walk it in bucket order. Choice (b60): the Java 8 HashMap, the one the executed probes (mob-effects b54order) ran on. For ids 1..15 Java 6/7 give the
// same order; they differ for ids 16..23 (their spread folds h>>>4, so 16<->17, 18<->19, 20<->21, 22<->23 swap buckets) and a new key joins the FRONT of a chain there.
// The table is 16 buckets (id & 15), 32 once a 13th entry went in (never shrinks); a chain keeps insertion order (Java 8 appends and splits without reordering).
export function effectsMapOrder(list, wide = false) {
  const mask = wide || list.length > 12 ? 31 : 15;
  return list.map((x, i) => [x, i]).sort((a, b) => (a[0].id & mask) - (b[0].id & mask) || a[1] - b[1]).map((x) => x[0]);
}

export class Effects {
  constructor(saved) {
    this.active = new Map();
    if (Array.isArray(saved)) for (const effect of saved) this.add(effect);
  }
  has(id) { return this.active.has(id); }
  // The active effects in HashMap iteration order (see effectsMapOrder); `wide` remembers the table having grown past 12 entries.
  ordered() { if (this.active.size > 12) this.wide = true; return effectsMapOrder([...this.active.values()], this.wide); }
  get(id) { return this.active.get(id); }
  add(effect) {
    if (this.active.size > 12) this.wide = true;
    if (!effect || !POTION_TYPES[effect.id] || !Number.isFinite(effect.duration) || effect.duration < 1) return false;
    const next = {
      id: effect.id,
      duration: Math.min(2147483647, Math.floor(effect.duration)),
      amplifier: Number.isFinite(effect.amplifier) ? Math.max(0, Math.min(255, Math.floor(effect.amplifier))) : 0,
      ...(effect.ambient === true ? { ambient: true } : {}),
      ...(effect.bare === true ? { bare: true } : {}), // b96 entnbt96: read from NBT without its attribute modifiers (the server never applied them; the S1D packet does not either), so Speed, Slowness, Strength, Weakness and Health Boost change nothing until re-added
    }, old = this.active.get(next.id);
    if (!old) {
      this.active.set(next.id, next);
      this.added?.push({ ...next }); // b106 console106: the dedicated server's log of new effects (onNewPotionEffect: S1D), drained by ServerSurvival.outgoing
      if (next.id === PT.ABSORPTION && this.player) this.player.absorption = Math.fround((this.player.absorption || 0) + 4 * (next.amplifier + 1)); // Potion.applyAttributesModifiersToEntity
    } else {
      delete old.bare; // addPotionEffect -> onChangedPotionEffect(effect, true) applies the modifiers (executed, entnbt96)
      // PotionEffect.combine (rw.a(rw), executed through EntityLivingBase.addPotionEffect, b55comb): a stronger amplifier replaces amplifier and duration (the ambient flag stays the
      // old one's); an equal amplifier takes a longer duration; in every other case (weaker, or equal and not longer) a non-ambient effect clears the old one's ambient flag.
      if (next.amplifier > old.amplifier) { old.amplifier = next.amplifier; old.duration = next.duration; }
      else if (next.amplifier === old.amplifier && old.duration < next.duration) old.duration = next.duration;
      else if (!next.ambient && old.ambient) delete old.ambient;
      // addPotionEffect then runs onChangedPotionEffect(effect, true): the Absorption modifier of the combined effect comes off (the amount floors at 0) and goes on again, so an
      // unchanged re-add refills a spent shield to the full amount.
      if (next.id === PT.ABSORPTION && this.player) { const k = 4 * (old.amplifier + 1); this.player.absorption = Math.fround(Math.max(0, Math.fround((this.player.absorption || 0) - k)) + k); }
    }
    return true;
  }
  food(id, random = Math.random, damage = 0) {
    const table = FOOD_EFFECTS[id];
    for (const effect of [].concat(typeof table === "function" ? table(damage) : table ?? []))
      if (effect.chance === undefined || Math.fround(random()) < Math.fround(effect.chance)) this.add(effect);
  }
  // PotionEffect.onUpdate for every effect (EntityLivingBase.updatePotionEffects): performEffect on the ticks Potion.isReady allows, then the
  // duration counts down and a finished effect is removed (Absorption takes its amount back, Health Boost caps the health).
  tick(player) {
    this.player = player;
    for (const effect of this.ordered()) {
      const amp = effect.amplifier;
      switch (effect.id) {
        case PT.HUNGER: player.exhaust(Math.fround(Math.fround(0.025) * (amp + 1))); break;
        case PT.POISON: { const interval = 25 >> amp; if ((interval <= 0 || effect.duration % interval === 0) && player.health > 1) player.damage(1, "poison"); break; }
        case PT.WITHER: { const interval = 40 >> amp; if (interval <= 0 || effect.duration % interval === 0) player.damage(1, "wither"); break; }
        case PT.REGENERATION: { const interval = 50 >> amp; if ((interval <= 0 || effect.duration % interval === 0) && player.health < player.maxHealth) player.heal(1); break; }
        case PT.INSTANT_HEALTH: player.heal(Math.max(4 << amp, 0)); break; // Potion.performEffect (the player is not undead)
        case PT.INSTANT_DAMAGE: player.damage(6 << amp, "magic"); break;
        case PT.SATURATION: if (!player.creative) { player.food = Math.min(20, player.food + amp + 1); player.saturation = Math.min(player.food, Math.fround(player.saturation + Math.fround(Math.fround((amp + 1) * 2) * 1))); } break; // FoodStats.addStats(amp + 1, 1.0F)
        default: break;
      }
      if (--effect.duration <= 0) this.remove(effect.id);
    }
  }
  remove(id) {
    const old = this.active.get(id);
    if (!old) return;
    this.active.delete(id);
    this.removed?.push(id); // b105 console105: the dedicated server's log of removals (onFinishedPotionEffect: one S1E each), drained by ServerSurvival.outgoing
    const p = this.player;
    if (id === PT.ABSORPTION && p) p.absorption = Math.max(0, Math.fround((p.absorption || 0) - 4 * (old.amplifier + 1))); // Potion.removeAttributesModifiersFromEntity
    if (id === PT.HEALTH_BOOST && p && p.health > p.maxHealth) p.health = p.maxHealth;
  }
  // generic.movementSpeed: the potion modifiers (operation 2) multiply the value: Speed +20% and Slowness -15% per level.
  moveSpeedMultiplier() {
    let m = 1;
    for (const id of [PT.SPEED, PT.SLOWNESS]) { const e = this.active.get(id); if (e && !e.bare) m *= 1 + modifierAmount(POTION_TYPES[id], e.amplifier); }
    return Math.max(0, m); // RangedAttribute(movementSpeed) clamps the attribute value at 0 (probe: Slowness 8 and up)
  }
  // EntityLivingBase.jump: Jump Boost adds 0.1 per level to the upward motion.
  jumpBoost() { const e = this.active.get(PT.JUMP_BOOST); return e ? Math.fround((e.amplifier + 1) * Math.fround(0.1)) : 0; }
  // EntityPlayer.getBreakSpeed: the Haste and Mining Fatigue amplifiers (-1 when absent); mining.js miningState applies them in order to the
  // break speed (1 + 0.2 per level, then 1 - 0.2 per level: 1.7.10, not the later 0.3^n).
  digAmplifiers() {
    return { haste: this.active.get(PT.HASTE)?.amplifier ?? -1, fatigue: this.active.get(PT.MINING_FATIGUE)?.amplifier ?? -1 };
  }
  // generic.attackDamage: Weakness adds -0.5 per level (operation 0) to the item damage, Strength then multiplies the total by 1 + 1.3 per level (operation 2).
  attackDamage(base) {
    let d = base;
    const w = this.active.get(PT.WEAKNESS), st = this.active.get(PT.STRENGTH);
    if (w && !w.bare) d += modifierAmount(POTION_TYPES[PT.WEAKNESS], w.amplifier);
    if (st && !st.bare) d *= 1 + modifierAmount(POTION_TYPES[PT.STRENGTH], st.amplifier);
    return Math.max(0, d); // RangedAttribute(attackDamage) has minimum 0 (probe: Weakness II or more on an empty hand is 0, not negative)
  }
  clear() { for (const e of this.ordered()) this.remove(e.id); } // b105 console105 (bytecode-read sv.aP clearActivePotions): each effect goes through onFinishedPotionEffect (attribute modifiers come off, one S1E each), in HashMap order
  serialize() { return Array.from(this.ordered(), (effect) => ({ ...effect })); }
}
