// b108 mobrec108 / b109 inhabit109: the dedicated server's World.func_147462_b (local difficulty) for natural spawns, eggs and spawners, and the chunk InhabitedTime it reads.
//
// b109: the time is kept by the real PlayerManager / PlayerInstance port (player-chunks.js, executed in chunk-provider-reference.json; bytecode-read again this batch,
// mq.b and mr): a PlayerInstance remembers the world's total time when its first watcher arrives (mr.a(mw)), `mq.b()` (updatePlayerInstances) walks every instance
// when `totalTime - h > 8000` (h = totalTime, then mr.a() adds `totalTime - previousWorldTime` to the chunk and stores the time), and the last watcher leaving adds it
// once more (mr.b(mw), before the instance is dropped). The watched square is the view distance clamped to 3..20 around the chunk of `(int) posX >> 4`, and a
// moving player's square shifts only after 8 blocks of movement (mq.d(mw)). `h` is not saved: it is 0 when a server starts, and the walk clock runs on in a loaded
// dimension even with nobody in it (mt.b always calls mq.b), so a dimension the port does not tick while empty catches the clock up on its next tick.
//
// Chunk.InhabitedTime is saved with the chunk (AnvilChunkLoader writes the long `InhabitedTime`, bytecode-read) and read back with it; the server saves the flushed value of
// every chunk that has one. Time still pending in a watching instance is not written: a native autosave or /save-all writes the chunk as it is, and the stop sequence
// kicks players without playerLoggedOut (b78), so no instance is flushed before the worlds save.
//
// Chunks are keyed by NATIVE chunk coordinates (local block + the world's origin, as the End's window), so a chunk that straddles a window with an odd origin keeps its own value.
import { localDifficulty } from '../difficulty.js';
import { PlayerManager } from '../player-chunks.js';
import { chunkKey } from '../chunk-store.js';

const WALK = 8000;
const toInt = (d) => (d >= 2147483647 ? 2147483647 : d <= -2147483648 ? -2147483648 : Math.trunc(d) | 0);
const isCount = (v) => Number.isFinite(v) && v > 0;

// The part of ChunkProviderServer PlayerManager uses: chunks are plain records here, kept for good (an unloaded native chunk is saved with its InhabitedTime).
class ChunkRecords {
  constructor(world) { this.world = world; this.chunks = new Map(); }
  chunk(x, z) {
    const key = chunkKey(x, z);
    let c = this.chunks.get(key);
    if (!c) this.chunks.set(key, c = { x, z, inhabitedTime: 0, isReadyToSend: () => true });
    return c;
  }
  loadChunk(x, z) { this.chunk(x, z); }
  provideChunk(x, z) { return this.chunk(x, z); }
  unloadChunksIfNotNearSpawn() {}
  unloadAllChunks() {}
}

export class ServerInhabited {
  // `saved`: the save's `[cx, cz, inhabitedTime]` rows. `anchor`: the world's total time when the server started ticking (PlayerManager.h starts at 0 and the first
  // pass runs on that first tick when the world is older than 8000 ticks). `origin()` is [originX, originZ] of the world (native = local + origin).
  constructor({ saved = null, anchor = 0, origin = () => [0, 0] } = {}) {
    this.world = { totalTime: 0, canRespawnHere: true };
    this.provider = new ChunkRecords(this.world);
    this.manager = new PlayerManager(this.provider, 10);
    this.manager.previousTotalWorldTime = anchor > WALK ? anchor : 0;
    this.origin = origin;
    this.viewers = new Map();
    if (Array.isArray(saved)) for (const row of saved) {
      if (!Array.isArray(row) || !Number.isInteger(row[0]) || !Number.isInteger(row[1]) || !isCount(row[2]) || Math.abs(row[0]) >= 2097152 || Math.abs(row[1]) >= 2097152) continue;
      this.provider.chunk(row[0], row[1]).inhabitedTime = Math.floor(row[2]);
    }
  }
  // One world tick: `players` are { id, x, z } (local block coordinates of every player of this dimension), `radius` the server's view distance.
  tick(now, players, radius) {
    const m = this.manager, w = this.world;
    w.totalTime = now;
    // The walk clock of a dimension nobody was in (not ticked meanwhile): the passes it ran natively found no instance and only moved `h`, every 8001 ticks.
    if (!m.players.length && now - m.previousTotalWorldTime > WALK) m.previousTotalWorldTime += (WALK + 1) * Math.floor((now - m.previousTotalWorldTime) / (WALK + 1));
    m.setViewDistance(Number.isFinite(radius) ? radius : 10);
    const [ox, oz] = this.origin(), here = new Set();
    for (const { id, x, z } of players) {
      here.add(id);
      let v = this.viewers.get(id);
      if (!v) {
        v = { posX: x + ox, posZ: z + oz, managedPosX: x + ox, managedPosZ: z + oz, loadedChunks: [] };
        this.viewers.set(id, v);
        m.addPlayer(v);
      } else {
        v.posX = x + ox; v.posZ = z + oz;
        m.updatePlayerPertinentChunks(v);
      }
      v.loadedChunks.length = 0; // the send queue is the network's; only the watching matters here
    }
    for (const id of [...this.viewers.keys()]) if (!here.has(id)) this.leave(id, now);
    m.updatePlayerInstances();
  }
  // A player left this dimension (logout, portal, death): removePlayer adds the pending time of each chunk it was the last watcher of.
  leave(id, now) {
    const v = this.viewers.get(id);
    if (!v) return;
    this.world.totalTime = now;
    this.viewers.delete(id);
    this.manager.removePlayer(v);
  }
  // Nobody is in the dimension.
  clear(now) { for (const id of [...this.viewers.keys()]) this.leave(id, now); }
  // Chunk.inhabitedTime of the chunk holding local block (x, z), as World.func_147462_b reads it (the flushed value only).
  value(x, z) {
    const [ox, oz] = this.origin(), cx = Math.floor((Math.floor(x) + ox) / 16), cz = Math.floor((Math.floor(z) + oz) / 16);
    if (!(Math.abs(cx) < 2097152 && Math.abs(cz) < 2097152)) return 0;
    return this.provider.chunks.get(chunkKey(cx, cz))?.inhabitedTime ?? 0;
  }
  // Rows `[cx, cz, inhabitedTime]` of the chunks that hold time, in chunk order.
  save() {
    const rows = [];
    for (const c of this.provider.chunks.values()) if (c.inhabitedTime > 0) rows.push([c.x, c.z, c.inhabitedTime]);
    return rows.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  }
}

// World.func_147462_b(x, y, z) for a ServerMobs: difficulty, the overworld's world time (a Nether host reads the same WorldInfo), the chunk's inhabited time.
// World.blockExists (ahb.d(III)) is `y >= 0 && y < 256` and the chunk loaded, in every dimension (bytecode-read): the world's own height (128 in a short window) is not the limit.
export function serverLocalDifficulty(difficulty, worldTime, inhabited, height, x, y, z) {
  return localDifficulty(difficulty, worldTime, inhabited.value(x, z), y >= 0 && y < 256);
}
