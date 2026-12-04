// Batch 107 mpperf107: moveWith / moveEntityBody allocation (results unchanged). MC_MPPERF107=on (default) | off (the b106 code) | verify (both, throws on a difference); tests set `fast107.mode`.
// Imports nothing. Browser: no `process`, so the default applies.
export const fast107 = { mode: (typeof process !== "undefined" && process.env?.MC_MPPERF107) || "on" };
export const fail107 = (what) => { throw new Error(`mpperf107 ${what} mismatch`); };
export const ONE107 = [null]; // the one-entity list tickMobs' sections() hands to trackSections (read inside that call only, cleared after)
// saved-order.js trackSections: the "cx,cz" key of the last chunk asked for (consecutive entities of one tick mostly share it); the string is the same value the template makes.
let lastCx = NaN, lastCz = NaN, lastKey = "";
export function chunkKey107(cx, cz) {
  if (cx === lastCx && cz === lastCz) return lastKey;
  lastCx = cx; lastCz = cz; lastKey = `${cx},${cz}`;
  return lastKey;
}
