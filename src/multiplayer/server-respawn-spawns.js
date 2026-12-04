// b106 console106: what the respawned player's new EntityPlayerMP is sent for the tracked mobs, items and orbs around it. ServerConfigurationManager.respawnPlayer adds the new player to the
// EntityTracker, and every tracked entity in range sends it its spawn packets (my.b(mw): S0F / S0E / S11, S1C, S20, S12, S1B, S04, S1D; bytecode-read). The port keeps its tracker
// watcher across a respawn and its client keeps its entity copies, so nothing is re-sent: these rows are built by the entries' own startPackets (TrackerEntry.dryStart) for /netstat only.
// The other players are counted by net-packet-ids.js (`rs` rows, b101); carts, boats and paintings keep their own messages.
// b107 console107 (bytecode-read mw.h, mn.a(mw, apx), my.b(mw)): the new player is added to the tracker while all its chunks are still in loadedChunks, so my.b(mw) finds none watched; each
// tick mw.h sends a bulk of up to five chunks (removing them from loadedChunks) and then calls EntityTracker.func_85172_a for each, which tries every entry whose entity chunk is that one.
// `cols` (local [x, z] of the chunks taken this tick) limits the rows to those entities: the count lands on the tick of the S26, not on the respawn tick.
export function respawnSpawnRows(sim, id, cols = null) {
  const keys = cols ? new Set(cols.map(([x, z]) => `${x},${z}`)) : null;
  const p = sim.players.get(id);
  if (!p || (p.dimension | 0) !== 0) return { mobs: [], objs: [], veh: { set: [], hset: [] }, hdel: [] };
  return { mobs: sim.mobs.respawnPackets(id, p.position, keys), objs: [...sim.objectTracker.respawnRows(id, 0, p.position, keys), ...(sim.dispense?.respawnRows?.(id, p.position, keys) ?? [])], /* b108 console108: thrown entities and falling blocks */ veh: sim.vehicles.respawnRows(p.position, keys) }; // b107 console107: carts and boats (S0E, S1C, S12), paintings (S10), frames (S0E, S1C), knots (S0E)
}
