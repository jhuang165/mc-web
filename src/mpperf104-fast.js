// Batch 104 mpperf104: server tick allocation (results unchanged). MC_MPPERF104=on (default) | off (the b103 code) | verify (both where a comparison is cheap, throws on a difference); tests set `fast104.mode`.
// Imports nothing.
export const fast104 = { mode: (typeof process !== "undefined" && process.env?.MC_MPPERF104) || "on" };
export const fail104 = (what) => { throw new Error(`mpperf104 ${what} mismatch`); };
// One shared, frozen, empty box list for read-only callers: entities.js collisionBoxes only reads the lists the boat and moving-block providers return (it copies them into its own list),
// so "no boat / no moving tile" no longer costs a fresh [] per provider per call (16 B each, 2 to 4 per mob move, about 60 B of the move's ~200).
export const EMPTY104 = Object.freeze([]);
// Same boxes, in the same order, as out.push(...list) (no spread iteration).
export function pushAll104(out, list) {
  for (let k = 0; k < list.length; k++) out.push(list[k]);
}
// An entity's own box moved in place: the six numbers of `to` written into `box`.
export function setBox104(box, to) {
  box[0] = to[0]; box[1] = to[1]; box[2] = to[2]; box[3] = to[3]; box[4] = to[4]; box[5] = to[5];
  return box;
}
