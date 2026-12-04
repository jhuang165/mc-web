// b108 entnbt108: the 1.7.10 CraftingManager's shaped and shapeless recipes matched on native item ids and Damage, for a grid that holds a stack with a Damage the port has
// no variant for (`rawDamage`). The port's own matchers are id-only for many recipes (a raw-Damage iron ingot crafts an iron block, a raw log crafts oak planks, two raw wool
// craft a carpet); natively ShapedRecipes.checkMatch / ShapelessRecipes.matches compare the Damage exactly unless the ingredient's Damage is 32767 (every recipe whose
// ingredient is a Block wildcards it, every one with an Item compares 0). The table is the executed list (native-recipes-data.js), checked against executed grids in
// entnbt108-b108.test.js. Specials (armor dyeing, maps, book cloning, fireworks) stay with their own port modules.
import { NATIVE_RECIPES } from './native-recipes-data.js';
import { ORIGINAL_ITEMS } from './original-items.js';
import { originalOfLive } from './item-names.js';

const WILD = 32767;
export const hasRawStack = (cells) => cells.some((s) => Number.isInteger(s?.rawDamage) && s.rawDamage > 0 && s.rawDamage <= WILD);

/** [original item id, native Damage] of a browser stack, or null for an item the original game does not have. */
export function nativeOfStack(stack, items) {
  const o = originalOfLive(stack.id);
  if (!o) return null;
  const raw = Number.isInteger(stack.rawDamage) && stack.rawDamage > 0 && stack.rawDamage <= WILD ? stack.rawDamage : 0;
  return [o.id, raw || (o.damage ?? (stack.damage | 0))];
}

const same = (need, have) => !!have && need[0] === have[0] && (need[1] === WILD || need[1] === have[1]);

/** CraftingManager.findMatchingRecipe over `natives` (size * size cells of [id, damage] or null), first match in list order: [id, count, damage] or null. */
export function nativeRecipeResult(natives, size) {
  for (const [w, h, items, out] of NATIVE_RECIPES) {
    if (!w) { // ShapelessRecipes.matches: each grid stack removes the first remaining ingredient it fits
      const left = [...items];
      let ok = true;
      for (const cell of natives) {
        if (!cell) continue;
        const i = left.findIndex((need) => same(need, cell));
        if (i < 0) { ok = false; break; }
        left.splice(i, 1);
      }
      if (ok && !left.length) return out;
      continue;
    }
    if (w > size || h > size) continue;
    for (let ox = 0; ox <= size - w; ox++)
      for (let oy = 0; oy <= size - h; oy++)
        for (const mirror of [false, true]) {
          let ok = true;
          for (let y = 0; y < size && ok; y++)
            for (let x = 0; x < size && ok; x++) {
              const rx = x - ox, ry = y - oy, cell = natives[y * size + x];
              if (rx >= 0 && rx < w && ry >= 0 && ry < h) {
                const need = items[ry * w + (mirror ? w - 1 - rx : rx)];
                if (need ? !same(need, cell) : !!cell) ok = false;
              } else if (cell) ok = false;
            }
          if (ok) return out;
        }
  }
  return null;
}

/** The browser stack fields { id, count, damage, rawDamage? } of a native result, or null when the build has no such item. */
export function stackOfNative([id, count, damage], items) {
  const sub = ORIGINAL_ITEMS[`${id}:${damage}`];
  if (sub !== undefined) return { id: sub, count, damage: 0 };
  const base = ORIGINAL_ITEMS[id];
  if (base === undefined) return null;
  const item = items[base];
  if (!damage) return { id: base, count, damage: 0 };
  if (item?.durability) return damage > item.durability ? { id: base, count, damage: item.durability, rawDamage: damage } : { id: base, count, damage };
  if (item?.variants && damage < item.variants.length) return { id: base, count, damage };
  return { id: base, count, damage: 0, rawDamage: damage };
}

/** CraftingManager.findMatchingRecipe's table part for a grid with a raw-Damage stack: the result stack fields or null. */
export function nativeCraftingResult(cells, size, items) {
  const natives = cells.map((s) => (s ? nativeOfStack(s, items) : null));
  if (natives.some((n, i) => cells[i] && !n)) return null; // an item the original game does not have matches no recipe
  const out = nativeRecipeResult(natives, size);
  return out ? stackOfNative(out, items) : null;
}

// FurnaceRecipes.getSmeltingResult compares the Damage (32767 matches any): every entry is a wildcard except the two raw-fish ones (executed, entnbt108-smelt-reference.jsonl: raw fish
// 349:0 and 349:1 smelt, 349:5 does not; a log 5, sand 5, iron ore 5 and a potato 5 all smelt). A raw-Damage stack of the fish item therefore smelts only at Damage 0 or 1.
const EXACT_SMELT = { 349: new Set([0, 1]) };
export function smeltsNatively(stack) {
  if (!hasRawStack([stack])) return true;
  const [id, damage] = nativeOfStack(stack) ?? [];
  return !EXACT_SMELT[id] || EXACT_SMELT[id].has(damage);
}
