// Batch 107 mpperf107: moveWith / moveEntityBody allocation (results unchanged). MC_MPPERF107=on (default) | off (the b106 code) | verify (both, throws on a difference); tests set `fast107.mode`.
// Imports nothing. Browser: no `process`, so the default applies.
export const fast107 = { mode: (typeof process !== "undefined" && process.env?.MC_MPPERF107) || "on" };
export const fail107 = (what) => { throw new Error(`mpperf107 ${what} mismatch`); };
