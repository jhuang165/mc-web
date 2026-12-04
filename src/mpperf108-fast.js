// Batch 108 mpperf108: fewer boxed reads of mob number fields (results unchanged). MC_MPPERF108=on (default) | off (the b107 code) | verify (both, throws on a difference); tests set `fast108.mode`.
// Imports nothing. Browser: no `process`, so the default applies.
export const fast108 = { mode: (typeof process !== "undefined" && process.env?.MC_MPPERF108) || "on" };
export const fail108 = (what) => { throw new Error(`mpperf108 ${what} mismatch`); };
// ---- the AI's mob size ----
// entities.js `mobSize`: b82 answered from one reused { width, height } whose double fields are stored on every call and boxed again by every non-inlined `get width`.
// Here one frozen object per (type entry, scale) holds the numbers in "any value" fields (stored once, as a number object): a read hands out that stored number, so a call allocates nothing.
// Callers only read the answer (audited in b82), and a frozen object throws if one wrote it.
const TAG = Object.freeze({});
const sizes = new Map(); // ENTITY_TYPES entry -> Map(scale -> frozen { width, height })
export function sizeObject108(base, scale) {
  if (typeof scale !== "number" || Object.is(scale, -0)) return { width: base.width * scale, height: base.height * scale };
  let m = sizes.get(base);
  if (m === undefined) sizes.set(base, (m = new Map()));
  let o = m.get(scale);
  if (o === undefined) {
    if (m.size >= 256) m.clear(); // a growing foal walks through many scales
    o = { width: TAG, height: TAG };
    o.width = base.width * scale; o.height = base.height * scale;
    m.set(scale, Object.freeze(o));
  }
  return o;
}
export const resetSizes108 = () => sizes.clear();
