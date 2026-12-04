// Batch 109 mpperf109: fewer iterator results on the server's hot paths (results unchanged). MC_MPPERF109=on (default) | off (the b108 code) | verify (both, throws on a difference); tests set `fast109.mode`.
// Imports nothing. Browser: no `process`, so the default applies.
// Finding (b109 heap profile, travel): `next` (the array iterator's result objects, 4.5% of the heap) is spread over about 40 callers; the ones that name a fixed array
// (a 6-number box handed to a function, a [x, y, z] row of an explosion list, a spread of a typed array into fromCharCode) cost an iterator and a result per use. Indexed reads give the same values.
export const fast109 = { mode: (typeof process !== "undefined" && process.env?.MC_MPPERF109) || "on" };
export const fail109 = (what) => { throw new Error(`mpperf109 ${what} mismatch`); };
