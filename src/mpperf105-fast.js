// Batch 105 mpperf105: server tick allocation (results unchanged). MC_MPPERF105=on (default) | off (the b104 code) | verify (both where a comparison is cheap, throws on a difference); tests set `fast105.mode`.
// Imports nothing.
export const fast105 = { mode: (typeof process !== "undefined" && process.env?.MC_MPPERF105) || "on" };
export const fail105 = (what) => { throw new Error(`mpperf105 ${what} mismatch`); };
// The four horizontal neighbours of server-support-loss.js (a literal built on every block change in the b104 code).
export const LADDER_SIDES105 = Object.freeze([[1, 0], [-1, 0], [0, 1], [0, -1]]);
