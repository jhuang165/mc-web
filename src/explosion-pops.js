// b109 support109: the stacks that a block popped by an explosion's neighbour cascade drew on the explosion's World.rand (explosion.js supportCascade `pops`), held while the caller
// removes the list's cells so that the world's own support rule (farmNeighbourChange, PopulationBlocks, the server's bushLoss) spawns those stacks instead of rolling Math.random:
// the native drop (BlockCrops, BlockTallGrass, BlockCocoa dropBlockAsItemWithChance) is one entity per item drawn from World.rand, in the same call as the cascade's own draws.
const held = new WeakMap();
/** Hold `pops` (a Map "x,y,z" -> [{id, count, damage}]) for `world` until releaseExplosionPops. */
export function holdExplosionPops(world, pops) { if (pops?.size) held.set(world, pops); }
export function releaseExplosionPops(world) { held.delete(world); }
/** The drawn stacks of the popped block at (x, y, z), once; null when the explosion did not pop it. */
export function takeExplosionPop(world, x, y, z) {
  const m = held.get(world);
  if (!m) return null;
  const k = x + "," + y + "," + z, v = m.get(k);
  if (!v) return null;
  m.delete(k);
  return v;
}
