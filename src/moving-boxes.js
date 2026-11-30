// BlockPistonMoving.getCollisionBoundingBoxFromPool in World.getCollidingBoundingBoxes (Minecraft Java 1.7.10): every
// Entity.moveEntity caller sees the moving blocks' boxes, whatever entity system runs it. redstone-runtime.js installs the
// provider (piston-live.js collisionBoxes); entities.js (player, mobs, orbs, falling blocks, TNT), item-entities.js and
// minecarts.js / boats.js read it.
import { fast104 } from "./mpperf104-fast.js"; // b104 mpperf104
let provider = null;
export const setMovingBoxes = (fn) => { provider = fn; };
// The moving-block boxes meeting `box` ([minX, minY, minZ, maxX, maxY, maxZ]); [] without pistons.
// b67 pistons4: a dedicated server runs several worlds (Overworld, Nether, End), each with its own moving blocks, so a per-world provider (keyed by the
// World the caller passes) takes precedence over the single global one. Single player never registers one.
const byWorld = new WeakMap();
// b104 mpperf104: `readOnly` (optional) is the same provider answering the shared empty list when nothing moves; movingBoxesRO is for callers that only read the result.
const byWorldRO = new WeakMap();
export const setWorldMovingBoxes = (world, fn, readOnly = null) => { if (fn) { byWorld.set(world, fn); if (readOnly) byWorldRO.set(world, readOnly); else byWorldRO.delete(world); } else { byWorld.delete(world); byWorldRO.delete(world); } };
export const movingBoxesRO = (box, world) => { const ro = world && fast104.mode !== "off" && byWorldRO.get(world); return ro ? ro(box) : movingBoxes(box, world); };
export const movingBoxes = (box, world) => { const own = world && byWorld.get(world); return own ? own(box) : provider ? provider(box) : []; };
