// Batch 108 mpperf108: entity field stores that would write the value the field already holds are skipped (results unchanged). MC_MPPERF108=on (default) | off (the b107 code) | verify (both, throws on a difference); tests set `fast108.mode`.
// Why: mob number fields are "any value" fields (mpperf88), so every double store allocates a 16 B HeapNumber, even when the value is unchanged (a mob at rest stores the same x, y, z, px, ... every tick).
// A skipped store is `Object.is(old, new)`, so -0, NaN and undefined fields store exactly as before. Imports nothing. Browser: no `process`, so the default applies.
export const fast108 = { mode: (typeof process !== "undefined" && process.env?.MC_MPPERF108) || "on" };
export const fail108 = (what) => { throw new Error(`mpperf108 ${what} mismatch`); };
