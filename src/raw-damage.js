// b108 entnbt108: what a stack with a native Damage the browser has no variant for (`rawDamage` on the item at damage 0, region-import.js itemFromOriginalRaw)
// draws, is named and places as. Executed on the 1.7.10 classes (tools/probes/Entnbt108RawProbe.java -> public/research/entnbt108-raw-reference.jsonl):
//  - ItemCloth / ItemColored (wool 35, stained glass 95, pane 160, clay 159, carpet 171): the item and the block read the colour as `damage & 15`
//    (wool 20 is "Yellow Wool", draws yellow, places metadata 20 which the chunk nibble stores as 4, and breaks into wool 4; 16 and 32767 read 0 and 15).
//  - ItemDye: getIconFromDamage / getUnlocalizedName clamp the damage to 0..15, so dye 16 and 20 draw and read as Bone Meal (damage 15).
//  - ItemMultiTexture log (17, 162): getMetadata is the damage, BlockLog.onBlockPlaced keeps `damage & 3` plus the axis, so log 5 places spruce; its name falls back to
//    the first variant (the port's damage 0) and the 3D icon is getIcon(side, damage & 15).
//  - ItemMultiTexture planks (5): getMetadata is the damage (stored & 15), BlockWood.getIcon past its 6 woods is oak, damageDropped is the whole metadata.
// No imports (original-items.js sits in an import cycle with population-content.js, which uses this module); the table below is checked against ORIGINAL_ITEMS in the test.
export const RAW_FAMILY_ITEMS = Object.freeze({ 35: 19, 95: 1140, 160: 1141, 159: 58, 171: 1142, 351: 351, 17: 4, 162: 70, 5: 7 }); // original id -> browser item id
const ORIGINAL_OF = new Map(Object.entries(RAW_FAMILY_ITEMS).map(([o, live]) => [live, Number(o)]));
const COLORED = new Set([35, 95, 160, 159, 171]), LOGS = new Set([17, 162]), PLANKS = 5, DYE = 351;
const raw = (stack) => (Number.isInteger(stack?.rawDamage) && stack.rawDamage > 0 && stack.rawDamage <= 32767 ? stack.rawDamage : 0);
const originalOf = (stack) => ORIGINAL_OF.get(stack.id);

/** The port damage the item's name is read from, or undefined when the stack's own damage already is it. */
export function rawNameDamage(stack) {
  const r = raw(stack);
  if (!r) return undefined;
  const o = originalOf(stack);
  if (COLORED.has(o)) return r & 15;
  if (o === DYE) return Math.min(r, 15);
  return undefined;
}

/** The damage (the metadata for a block cube) the inventory icon is drawn from, or undefined for the stack's own. */
export function rawIconDamage(stack) {
  const r = raw(stack);
  if (!r) return undefined;
  const o = originalOf(stack);
  if (COLORED.has(o)) return r & 15;
  if (o === DYE) return Math.min(r, 15);
  if (LOGS.has(o)) return r & 15; // BlockRotatedPillar.getIcon(side, meta): meta & 3 the wood, meta & 12 the axis
  return undefined;
}

/** The damage ItemBlock.getMetadata hands to onBlockPlaced (the block code masks it as native), or undefined for the stack's own. */
export function rawPlacedDamage(stack) {
  const r = raw(stack);
  if (!r) return undefined;
  const o = originalOf(stack);
  if (COLORED.has(o) || o === PLANKS) return r & 15; // the chunk nibble keeps the low 4 bits
  if (LOGS.has(o)) return r;
  return undefined;
}

/** BlockWood.damageDropped is the whole metadata: the planks stack a placed block of metadata `meta` drops ({ damage, tags? }). */
export const planksDropDamage = (meta, variants = 6) => ((meta &= 15) < variants ? { damage: meta } : { damage: 0, tags: { rawDamage: meta } });
