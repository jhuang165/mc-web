// b106 console106: what the respawned player's new EntityPlayerMP is sent for the tracked mobs, items and orbs around it. ServerConfigurationManager.respawnPlayer adds the new player to the
// EntityTracker, and every tracked entity in range sends it its spawn packets (my.b(mw): S0F / S0E / S11, S1C, S20, S12, S1B, S04, S1D; bytecode-read). The port keeps its tracker
// watcher across a respawn and its client keeps its entity copies, so nothing is re-sent: these rows are built by the entries' own startPackets (TrackerEntry.dryStart) for /netstat only.
// The other players are counted by net-packet-ids.js (`rs` rows, b101); carts, boats and paintings keep their own messages.
export function respawnSpawnRows(sim, id) {
  const p = sim.players.get(id);
  if (!p || (p.dimension | 0) !== 0) return { mobs: [], objs: [] };
  return { mobs: sim.mobs.respawnPackets(id, p.position), objs: sim.objectTracker.respawnRows(id, 0, p.position) };
}
