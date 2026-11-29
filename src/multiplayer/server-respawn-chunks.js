// b103 console103 (bytecode-read oi.a(mw, int, boolean), mq.a(mw)): a same-dimension respawn builds a new EntityPlayerMP, whose PlayerManager entry queues the whole view square again and sends it
// as S26 bulks of five columns (gz.c) from its updates. The port's client keeps its world, so nothing is sent; this stream only feeds /netstat. While it runs the real stream's
// chunkBulk / chunkUnload messages of the connection are not counted (the new player's own square stands for them).
import { ChunkWatch } from './server-chunk-view.js';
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
