// b109 console109 (bytecode-read mw.h, mn.a(mw, apx), my.b(mw); the same reads as console107 / console108): a respawned player's new EntityPlayerMP is added to the tracker while every column of its
// view is still in loadedChunks, so my.b(mw) finds an entity in an unsent column not watched; the entity is sent ONCE, by func_85172_a, in the update that sends its column's S26. An entity that is
// created (or moves in) during the stream in a column the stream has not reached yet must therefore cost nothing at its own join: the step that takes its column counts it (respawnRows), and an
// entity that dies before that step was never sent, so natively no S13 follows. The port's real view already holds the column, so its own tracker joins at once; this module holds those packets
// back from the /netstat count (nothing on the wire changes) and lets each entity be counted by exactly one of its join and the step.
// `stream` is startRespawnStream's object (server-respawn-chunks.js); its `hold` is { seen, held } (keys already counted for the new player; keys whose join was held back).

/** The local "x,z" keys of the columns the stream has not taken yet (null once the queue is empty: the stream no longer holds anything back). */
export function unreached(stream) {
  const q = stream?.watch?.queue;
  return q?.length ? new Set(q.map((c) => stream.views.local(stream.world, c).join(','))) : null;
}
const state = (stream) => (stream.hold ??= { seen: new Set(), held: new Set() });
const colKey = (x, z) => `${Math.floor(x / 16)},${Math.floor(z / 16)}`;

/** Whether a packet of entity `key` is counted at its own join: a spawn in an unreached column is held (and the entity's later packets with it), a destroy of a held entity is dropped. */
function passes(stream, closed, key, type, at) {
  const st = state(stream);
  if (type === 'destroy') { if (st.held.delete(key)) return false; st.seen.delete(key); return true; }
  if (type === 'spawn') {
    if (st.seen.has(key)) return true;
    if (at && closed.has(colKey(at.x, at.z))) { st.held.add(key); return false; }
    st.seen.add(key); return true;
  }
  return !st.held.has(key);
}
const kindOf = (p) => p?.type ?? p?.k;

/** The packets of a `mobs` message that count at their own join; `mobAt(i)` gives the live mob ({ x, z }) or undefined. */
export function holdMobPackets(stream, packets, mobAt) {
  const closed = unreached(stream);
  if (!closed || !Array.isArray(packets)) return packets;
  return packets.filter((p) => passes(stream, closed, `m${p?.i}`, kindOf(p), kindOf(p) === 'spawn' ? mobAt?.(p.i) : null));
}
/** The rows `{ i, k, p: [packets] }` (`trk` of dispEnts, `itrack` of tick) with the packets that count at their own join; a spawn packet's x / z are in 1/32 blocks. */
export function holdRows(stream, rows) {
  const closed = unreached(stream);
  if (!closed || !Array.isArray(rows) || !rows.length) return rows;
  const out = [];
  for (const r of rows) {
    const key = `o${r?.k}:${r?.i}`;
    const p = (Array.isArray(r?.p) ? r.p : []).filter((q) => passes(stream, closed, key, kindOf(q), kindOf(q) === 'spawn' ? { x: q.x / 32, z: q.z / 32 } : null));
    if (p.length) out.push(p.length === r.p.length ? r : { ...r, p }); else if (!r?.p?.length) out.push(r);
  }
  return out;
}
/** `message` with the packets the stream holds back removed (the same object when nothing is held or the type is not a tracker lane). */
export function holdMessage(stream, message, mobAt) {
  if (!stream || !message || !unreached(stream)) return message;
  if (message.type === 'mobs') return { ...message, packets: holdMobPackets(stream, message.packets, mobAt) };
  if (message.type === 'dispEnts' && message.trk?.length) return { ...message, trk: holdRows(stream, message.trk) };
  if (message.type === 'tick' && message.itrack?.length) return { ...message, itrack: holdRows(stream, message.itrack) };
  return message;
}

/**
 * The rows of one step (respawnSpawnRows) without what was already counted at an entity's own join (`seen`); each kept entity becomes seen and leaves `held`. `hang` is the connection's set of
 * hanging keys already counted (a join in a reached column added it): such a record is not counted again.
 */
export function stepRows(stream, rows, hang = null) {
  if (!stream) return rows;
  const st = state(stream), keep = (key) => { if (st.seen.has(key)) return false; st.seen.add(key); st.held.delete(key); return true; };
  const mobs = [], skip = new Set();
  for (const p of rows.mobs) {
    const key = `m${p.i}`;
    if (p.type === 'spawn') { if (!keep(key)) skip.add(key); }
    if (!skip.has(key)) mobs.push(p);
  }
  return { ...rows, mobs, objs: rows.objs.filter((r) => keep(`o${r.k}:${r.i}`)), veh: hang ? { ...rows.veh, hset: rows.veh.hset.filter((r) => !hang.has(r.k)) } : rows.veh };
}
