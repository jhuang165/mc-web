// b108 mobrec108 (Port-read; difficulty.js InhabitedTime and player-chunks.js PlayerInstance are the executed rules): the server's World.func_147462_b
// (local difficulty) for natural spawns, eggs and spawners. The single-player build hooks `mobs.localDifficulty` in main.js; the multiplayer server never did,
// so every spawn rolled gear and the Hard spider effect with a local difficulty of 0.
//
// Chunk.inhabitedTime of a server chunk grows with the world ticks a player watched it: a PlayerInstance remembers the total world time when its first
// watcher arrives; PlayerManager.updatePlayerInstances adds `now - previous` to every watched chunk when more than 8000 ticks passed since its last pass,
// and the last watcher leaving adds it once more. The value the spawn roll reads is only the flushed one.
import { localDifficulty } from '../difficulty.js';

const key = (cx, cz) => cx * 4194304 + cz;

export class ServerInhabited {
  constructor() { this.values = new Map(); this.since = new Map(); this.pass = 0; this.sig = ''; }
  // `players` are the chunk coordinates [cx, cz] of this dimension's players, `radius` the view distance in chunks.
  tick(now, players, radius) {
    const sig = players.map(p => p[0] + ',' + p[1]).join(';') + '/' + radius;
    if (sig !== this.sig) {
      this.sig = sig;
      const watched = new Set();
      for (const [cx, cz] of players) for (let x = cx - radius; x <= cx + radius; x++) for (let z = cz - radius; z <= cz + radius; z++) watched.add(key(x, z));
      for (const [k, t] of this.since) if (!watched.has(k)) { this.values.set(k, (this.values.get(k) ?? 0) + now - t); this.since.delete(k); }
      for (const k of watched) if (!this.since.has(k)) this.since.set(k, now);
    }
    if (now - this.pass > 8000) {
      this.pass = now;
      for (const [k, t] of this.since) { this.values.set(k, (this.values.get(k) ?? 0) + now - t); this.since.set(k, now); }
    }
  }
  // Nobody is in the dimension: every PlayerInstance was removed and flushed.
  clear(now) {
    for (const [k, t] of this.since) this.values.set(k, (this.values.get(k) ?? 0) + now - t);
    this.since.clear(); this.sig = '';
  }
  value(x, z) { return this.values.get(key(Math.floor(x) >> 4, Math.floor(z) >> 4)) ?? 0; }
}

// World.func_147462_b(x, y, z) for a ServerMobs: difficulty, the overworld's world time (a Nether host reads the same WorldInfo), the chunk's inhabited time.
export function serverLocalDifficulty(difficulty, worldTime, inhabited, height, x, y, z) {
  return localDifficulty(difficulty, worldTime, inhabited.value(x, z), y >= 0 && y < height);
}
