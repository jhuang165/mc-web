// b103 console103 (bytecode-read oi.a(mw, int, boolean), mq.a(mw)): a same-dimension respawn builds a new EntityPlayerMP, whose PlayerManager entry queues the whole view square again and sends it
// as S26 bulks of five columns (gz.c) from its updates. The port's client keeps its world, so nothing is sent; this stream only feeds /netstat. While it runs the real stream's
// chunkBulk / chunkUnload messages of the connection are not counted (the new player's own square stands for them).
import { ChunkWatch, chunkOf } from './server-chunk-view.js';
import { encodeColumn } from './protocol.js';

/** Starts the counted stream for player `p` of `simulation` (null when chunk views are off). */
export function startRespawnStream(simulation, p) {
  const views = simulation.chunkViews;
  if (!p || !views || simulation.rules?.chunkView === false) return null;
  const world = views.worldOf(p), [nx, nz] = views.nativePos(world, p), exists = views.existsIn(world);
  return { world, views, watch: new ChunkWatch(views.radius, nx, nz, exists) };
}

/** One update's columns (at most five, encoded) of the stream, or null once it is done. */
export function stepRespawnStream(stream) {
  if (!stream) return null;
  const taken = stream.watch.take();
  stream.took = taken.map((c) => stream.views.local(stream.world, c)); // b107 console107: the local chunks of this step (the tracker tries their entities)
  if (!taken.length) return [];
  return taken.map((c) => encodeColumn(stream.world.chunks.get(stream.views.local(stream.world, c).join(','))));
}

/** The real stream's queue still holds columns (so its messages stay uncounted until it is empty). */
export const realStreamBusy = (stream, playerId) => (stream?.views.watches.get(playerId)?.watch.queue.length ?? 0) > 0;

/** What a `dimRespawn` stands for beyond its own record (oi.b(mw, mt), oi.f(mw)): the destination's rain, the new inventory's S30 slots and one S1D per active effect. */
export function dimNet(simulation, playerId, message) {
  const p = simulation.players.get(playerId), s = p?.survival, inv = s?.inventory;
  return { rain: (message.dimension | 0) === 0 && simulation.weather?.isRaining?.() === true, slots: [null, null, null, null, null, ...(inv?.armor ?? []), ...(inv?.main ?? [])], effects: s?.effects?.ordered ? [...s.effects.ordered()].length : 0 };
}

/**
 * b104 console104 (bytecode-read oi.a(mw, int, boolean) 0..33, mq.c(mw), mr.b(mw)): the old EntityPlayerMP leaves the PlayerManager first. mq.c walks the square around its managed
 * position (mw.d / mw.e, the ChunkWatch's mx / mz) and every PlayerInstance still holding the player (sent or still queued) sends it an S21 (full, mask 0) through the connection the
 * new player inherits. Returns those [x, z] native columns (none when chunk views are off or the player has no view yet).
 */
export function oldViewUnloads(simulation, playerId) {
  const entry = simulation.chunkViews?.watches.get(playerId);
  if (!entry || simulation.rules?.chunkView === false) return [];
  const w = entry.watch, cx = chunkOf(w.mx), cz = chunkOf(w.mz), r = w.radius, out = [];
  for (let i = cx - r; i <= cx + r; i++) for (let j = cz - r; j <= cz + r; j++) if (w.exists(i, j)) out.push([i, j]);
  return out;
}

/**
 * b108 console108 (bytecode-read mw.h, mn.a(mw, apx), my.b(mw)): the chunk test a new row of the `dispEnts` message passes while the respawn stream runs. The message is sent before this tick's
 * `stepRespawnStream`, so a column counts as open when it is not queued beyond the five the coming S26 takes (gz.c). Returns null once the stream's queue is empty.
 */
export function respawnGate(stream) {
  if (!stream || !stream.watch.queue.length) return null;
  const wait = new Set(stream.watch.queue.slice(5).map((c) => stream.views.local(stream.world, c).join(',')));
  return (x, z) => !wait.has(`${Math.floor(x / 16)},${Math.floor(z / 16)}`);
}

/**
 * b108 console108 (bytecode-read my.b(mw): `o.contains` false, then mq.a(mw, ah, aj), PlayerManager.isPlayerWatchingChunk): the chunk test of a NEW `dispEnts` row (primed TNT, fireball, skull,
 * golem ball) outside a respawn stream: the player must hold the entity's column. This covers a dimension change (columnsFor empties the view, the stream sends the columns later). Null without views.
 */
export const rowGate = (simulation, playerId) => {
  const views = simulation.chunkViews;
  return views?.sees && simulation.rules?.chunkView !== false ? (x, z) => views.sees(playerId, Math.floor(x / 16), Math.floor(z / 16)) : null;
};
