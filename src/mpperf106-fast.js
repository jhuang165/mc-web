// Batch 106 mpperf106: movePlayer allocation (results unchanged). MC_MPPERF106=on (default) | off (the b105 code) | verify (both, throws on a difference); tests set `fast106.mode`.
// Imports nothing. Browser: no `process`, so the default applies.
// Scratch objects are module level and read inside one movePlayer call only: movePlayer is never re-entered (moveEntity, pushOutOfBlocks, waterAcceleration, inLava and
// liquidInBox destructure or read a box and keep none), and the objects that outlive the call (the result, oldPosition, the moveEntity body) stay fresh.
export const fast106 = { mode: (typeof process !== "undefined" && process.env?.MC_MPPERF106) || "on" };
export const fail106 = (what) => { throw new Error(`mpperf106 ${what} mismatch`); };
export const AXES106 = Object.freeze(["x", "y", "z"]);
export const BOX106 = [0, 0, 0, 0, 0, 0]; // the player box, then the stepped-out copy
export const WATER106 = [0, 0, 0, 0, 0, 0]; // Entity.handleWaterMovement's shrunk box
export const PUSHED106 = { x: 0, y: 0, z: 0, vx: 0, vz: 0 };
export const KEYS106 = { forward: 0, strafe: 0, sneak: false };
export const ENV106 = { onGround: false, collidedH: false, canSprint: false, usingItem: false, sprintKey: false };
// The player's box at dy, with the b105 arithmetic order: [x - r, y + dy, z - r, x + r, y + dy + height, z + r].
export function fillBox106(out, x, y, z, r, height, dy) {
  out[0] = x - r; out[1] = y + dy; out[2] = z - r; out[3] = x + r; out[4] = y + dy + height; out[5] = z + r;
  return out;
}
// entityWaterBox of [x - r, y, z - r, x + r, y + height, z + r].
export function fillWaterBox106(out, x, y, z, r, height) {
  out[0] = (x - r) + 0.001; out[1] = y + 0.4000000059604645 + 0.001; out[2] = (z - r) + 0.001;
  out[3] = (x + r) - 0.001; out[4] = (y + height) - 0.4000000059604645 - 0.001; out[5] = (z + r) - 0.001;
  return out;
}
