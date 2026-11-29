// Batch 103 mpperf103: server tick allocation (results unchanged). MC_MPPERF103=on (default) | off (the b102 code) | verify (both where a comparison is cheap, throws on a difference); tests set `fast103.mode`.
// Imports only the b81 lava scan (and the block id it already reads).
import { lavaIn, fast81 } from "./mpperf81-fast.js";
import { LAVA } from "./world.js";
export const fast103 = { mode: (typeof process !== "undefined" && process.env?.MC_MPPERF103) || "on" };
export const fail103 = (what) => { throw new Error(`mpperf103 ${what} mismatch`); };
// lavaIn(world, x - r, y, z - r, x + r, y + h, z + r) with the six edges made inside the function: as call arguments each computed double is a 16-byte HeapNumber (burn() ran
// 3 MB of them per 150 travel ticks). The same arithmetic in the same order as mpperf81-fast.js lavaIn.
export function lavaAround103(world, x, y, z, r, h) {
  if (fast81.mode === "off") return lavaIn(world, x - r, y, z - r, x + r, y + h, z + r);
  const x0 = x - r + 0.10000000149011612, y0 = y + 0.4000000059604645, z0 = z - r + 0.10000000149011612, x1 = x + r - 0.10000000149011612, y1 = y + h - 0.4000000059604645, z1 = z + r - 0.10000000149011612;
  const ax = Math.floor(x0), bx = Math.floor(x1 + 1), ay = Math.floor(y0), by = Math.floor(y1 + 1), az = Math.floor(z0), bz = Math.floor(z1 + 1);
  let v = false;
  scan: for (let i = ax; i < bx; i++) for (let j = ay; j < by; j++) for (let k = az; k < bz; k++) if (world.get(i, j, k) === LAVA) { v = true; break scan; }
  if (fast103.mode === "verify" && v !== lavaIn(world, x - r, y, z - r, x + r, y + h, z + r)) fail103("lavaAround");
  return v;
}
