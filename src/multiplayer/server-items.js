import { ITEMS } from '../survival.js';
import { PlayerInventory, copyStack, makeStack, sameStackItem } from '../inventory.js';
import { ExperienceOrbs, Experience } from '../experience.js';
import { isWet } from '../weather.js'; // b83 rain83
import { PHYSICS } from '../world.js';
import { ServerInventory } from './server-inventory.js';
import { pickupSize } from '../sleeper-eye.js'; // b105 credit105
import { pickupPass, playerBox, ridingBoxOf } from './server-pickup-order.js'; // b74 mppickup74

// Items, experience and inventory authority of a Survival dedicated server (batch 59).
//
// Inventory: 1.7.10's server owns the inventory and corrects the client with S2F set slot. Here the client still arranges its inventory (container clicks are not
// connected yet) and sends its 36 main slots with each input (`hotbar` always, `rest` when it changed); the server adopts them. What the server itself changes
// (a placed block spends the stack, a break wears the tool, a /give) is sent back as `slot` corrections numbered by `seq`. The client answers with `ack`, the last
// seq it applied; the server ignores the client's copy of a slot it corrected after that seq, so a slow input cannot undo the correction.
const f = Math.fround;
const MAIN = 36, AUX_RANGE_SQ = 64 * 64, SOUND_RANGE = 16;
const reader = new PlayerInventory(ITEMS);

export const sameSlot = (a, b) => (!a && !b) || (!!a && !!b && a.count === b.count && sameStackItem(a, b));

// Client side: the fields an input message carries. `state` is a plain object kept by the caller ({ ack, lastRest, sentAt }).
export function inventoryFields(inventory, state, tick = 0, authoritative = false) {
  if (authoritative) return { ack: state.ack ?? 0 }; // b61: the server owns a Survival inventory; nothing is mirrored
  const wire = s => (s ? copyStack(s) : null), out = { hotbar: inventory.main.slice(0, 9).map(wire), ack: state.ack ?? 0 };
  const rest = JSON.stringify(inventory.main.slice(9, MAIN).map(wire));
  if (rest !== state.lastRest || tick - (state.sentAt ?? -1e9) >= 200) { out.rest = JSON.parse(rest); state.lastRest = rest; state.sentAt = tick; }
  return out;
}
// Client side: apply an S2F-like `slot` message; returns the seq to acknowledge.
export function applySlots(inventory, message, state) {
  for (const { slot, stack } of message.slots ?? []) if (Number.isInteger(slot) && slot >= 0 && slot < MAIN) inventory.main[slot] = stack ? reader.read(stack) : null;
  if (Number.isInteger(message.seq)) state.ack = Math.max(state.ack ?? 0, message.seq);
  return state.ack;
}
// Client side: how many of `stack` the inventory would take (InventoryPlayer.addItemStackToInventory on a copy), for a partial pickup.
export function pickupFit(inventory, stack) {
  const probe = new PlayerInventory(inventory.items, inventory.main), left = copyStack(stack);
  probe.creative = !!inventory.creative; // b85 pickup85: addItemStackToInventory consumes the whole stack for a Creative player
  probe.add(left);
  return stack.count - left.count;
}

export class ServerItems { // b62: `mirror` (undefined = off) is the legacy Creative hotbar / rest mirror; tests set ServerItems.prototype.mirror
  constructor(sim, saved = {}) {
    this.sim = sim;
    this.survival = sim.gameMode === 'survival';
    this.xp = new ExperienceOrbs(saved.xpOrbs);
    this.xp.wet = (o) => isWet(sim.weather, sim.world, { x: o.x, y: o.posY, z: o.z, inWater: false }, 0.5); // b83 rain83: Entity.isWet for the Overworld's orbs, as main.js (rain only: EntityXPOrb.handleWaterMovement never sets inWater)
    this.taken = []; // S0D collect item of this tick: { i, by }
    this.inv = new ServerInventory(sim); // b60: the player's own inventory window and tool breaks (server-inventory.js)
    sim.items.load(saved.items, s => reader.read(s), 0, { reload: true }); // b95 portals95: server start = world load
  }
  save() { return { items: this.sim.items.serialize(), xpOrbs: this.xp.serialize() }; }

  // ---- world-system drops (leaf decay, plants, rails, torches, doors, beds, falling blocks) ----
  // b84 drops84: every world drops them as entities. 1.7.10 skips drops only for a Creative player's own harvest (ItemInWorldManager.tryHarvestBlock); the earlier
  // Creative-world no-op was the port's convention.
  get stacksDrop() { return (stacks, x, y, z) => this.sim.items.dropBlock(stacks.map(d => makeStack(d.id, d.count, d.damage || 0, undefined, d.rawDamage > 0 ? { rawDamage: d.rawDamage } : undefined)), x, y, z); }
  get fallingDrop() { return (stack, x, posY, z) => this.sim.items.spawn(makeStack(stack.id, stack.count, stack.damage || 0), x, posY, z, { delay: 10 }); }

  // ---- inventory authority ----
  join(p, saved) {
    p.experience = new Experience(saved?.experience);
    p.xpCooldown = 0; p.seq = 0; p.slotSeq = Array(MAIN).fill(0); p.slotsOut = [];
    p.seen = p.survival.inventory.main.map(s => (s ? copyStack(s) : null));
  }
  savedFields(p) { return { experience: p.experience.serialize() }; }
  // The client's slot list -> stacks (full tags through the inventory reader). null: malformed.
  parse(list, size, kept) {
    if (!Array.isArray(list) || list.length !== size) return null;
    const out = [];
    for (let i = 0; i < size; i++) {
      const s = list[i];
      if (s === null) { out.push(null); continue; }
      if (!s || typeof s !== 'object' || !Number.isInteger(s.id) || !ITEMS[s.id] || !Number.isInteger(s.damage ?? 0) || (s.damage ?? 0) < 0 || (s.damage ?? 0) > 32767) return null;
      // No count (an older client): the server's own count of the same item, else a full stack.
      const k = kept[i], count = Number.isInteger(s.count) ? s.count : k && k.id === s.id && (k.damage ?? 0) === (s.damage ?? 0) ? k.count : 64;
      out.push(reader.read({ ...s, count }));
    }
    return out;
  }
  // b61: a Survival player's inventory is the server's alone (clicks, pickups, placing and wear all run here and come back as `slot` / `invSet`), so the client's
  // hotbar / rest fields are ignored for it. Creative keeps the mirror: its screen edits (pick block, the item grid) still reach the server through it beside C10 (`invCreative`).
  authority(p) { return !this.mirror || (this.survival && !p.survival.creative); } // b62: Creative is on C10 too (`invCreative`); the hotbar / rest mirror only runs when a test sets `mirror` (old tests seed a Creative inventory through `input({ hotbar })`)
  // `input`: false when the hotbar is malformed. Slots the server corrected after the client's ack keep the server's value.
  adopt(p, message, force = false) { // `force`: tests seed a Survival inventory through the old mirror path
    if (!force && (this.authority(p) || message.hotbar === undefined)) return true; // b61: no mirror (every player since b62)
    const inv = p.survival.inventory, main = inv.main;
    const hot = this.parse(message.hotbar, 9, main.slice(0, 9));
    if (!hot) return false;
    let rest = null;
    if (message.rest !== undefined) { rest = this.parse(message.rest, MAIN - 9, main.slice(9)); if (!rest) return false; }
    const ack = Number.isInteger(message.ack) ? message.ack : 0, all = rest ? [...hot, ...rest] : hot;
    all.forEach((s, i) => { if (p.slotSeq[i] > ack) return; main[i] = s; p.seen[i] = s ? copyStack(s) : null; });
    return true;
  }
  // End of a tick: every slot the server changed since the client last saw it becomes a correction.
  settle(p) {
    this.inv.settle(p);
    const main = p.survival.inventory.main, changed = [];
    for (let i = 0; i < MAIN; i++) if (!sameSlot(main[i], p.seen[i])) { p.seen[i] = main[i] ? copyStack(main[i]) : null; p.slotSeq[i] = p.seq + 1; changed.push({ slot: i, stack: main[i] ? copyStack(main[i]) : null }); }
    if (p.survival.broken) this.inv.broke(p, p.survival.broken);
    p.survival.broken = 0;
    if (changed.length) (p.itemsOut ??= []).push({ type: 'slot', seq: ++p.seq, slots: changed });
  }

  // ---- break effects ----
  // ItemInWorldManager.tryHarvestBlock plays World.playAuxSFXAtEntity(breaker, 2001, x, y, z, id + (meta << 12)): S28 to every player but the breaker under 64 blocks.
  afterBreak(p, cell, run) {
    const block = this.sim.world.get(...cell), meta = this.sim.world.getMeta(...cell), done = run();
    if (done && block) for (const o of this.sim.players.values()) {
      if (o === p || (o.dimension | 0) !== (p.dimension | 0)) continue; // b61: the same dimension only
      const dx = cell[0] - o.position.x, dy = cell[1] - o.position.y, dz = cell[2] - o.position.z;
      if (dx * dx + dy * dy + dz * dz < AUX_RANGE_SQ) (o.itemsOut ??= []).push({ type: 'aux', events: [{ id: 2001, x: cell[0], y: cell[1], z: cell[2], data: block + (meta << 12) }] });
    }
    return done;
  }

  // ---- pickup ----
  // `fits[i]`: how many of item eids[i] the client's inventory takes (EntityItem.onCollideWithPlayer keeps the rest on the ground). Without it the whole stack goes.
  pickup(p, eids, fits) {
    const sim = this.sim;
    if (!p || p.dead || !Array.isArray(eids) || eids.length > 16) return false;
    const room = new Map(), byStack = new Map(), auth = this.authority(p);
    for (const e of sim.items.items) { const at = eids.indexOf(e.eid); if (at >= 0) { byStack.set(e.stack, e); room.set(e.eid, Number.isInteger(fits?.[at]) ? fits[at] : Infinity); } }
    if (!byStack.size) return false;
    const lane = sim.dispense;
    if (auth && lane?.arrows?.list.some(a => a.inGround)) {
      const was = lane.arrows.list.filter(a => !a.dead);
      if (pickupPass(sim, lane, p, playerBox(p), ridingBoxOf(sim, p), new Set(byStack.values()))) {
        for (const a of was) if (a.dead) (lane.collected ??= []).push({ i: lane.id(a), by: p.id, dim: lane.dim, x: a.x, y: a.y, z: a.z });
        return true;
      }
    } // b74 mppickup74: stuck arrows in reach join the pass (list order)
    const size = pickupSize(!!p.sleeping, PHYSICS.width, PHYSICS.height); // b105 credit105
    sim.items.collect(p.position, size.width, size.height, stack => this.takeItem(p, byStack.get(stack), stack, room.get(byStack.get(stack)?.eid), auth));
    return true;
  }

  // One EntityItem.onCollideWithPlayer for player `p` (b74 mppickup74: shared by the client-driven `pickup` and the mixed item/arrow pass in server-pickup-order.js). `e` is the ItemEntities row
  // of `stack`, `fit` the client's hint (Infinity: all), `auth` whether the server's own inventory takes it. True when something was taken.
  takeItem(p, e, stack, fit, auth = this.authority(p)) {
    const sim = this.sim;
    let n = e ? Math.min(stack.count, fit) : 0;
    if (auth && e) { // b61: EntityItem.onCollideWithPlayer -> InventoryPlayer.addItemStackToInventory on the server's own inventory; the client's fit is only a hint
      const left = copyStack(stack); p.survival.inventory.add(left); n = stack.count - left.count;
      // b74 mppickup74 (executed, PickupOrderProbe / pickup-order-reference.json): a partial take returns false from addItemStackToInventory, so EntityItem.onCollideWithPlayer plays no pop,
      // sends no S0D and awards nothing; the stack just shrinks (the slots follow through `settle`).
      if (n > 0 && left.count > 0) { stack.count -= n; return false; }
    }
    if (!(n > 0)) return false;
    (p.collectedOut ??= []).push(Object.assign(copyStack({ ...stack, count: n }), auth ? { invAdded: true } : {})); // `invAdded`: the slots follow as `slot`; the client must not add it again
    (sim.events ??= []).push({ type: 'pickup', id: p.id, item: stack.id }); // the achievement triggers (server-broadcast.js pickedAchievement)
    sim.achievements.diamondsToYou(p, stack, e); // xk.b_: a diamond thrown by another online player awards the thrower (b60)
    stack.count -= n;
    this.taken.push({ i: e.eid, by: p.id, ...(stack.count > 0 ? { partial: true } : {}) }); // S0D goes out for a partial take too (EntityPlayer.onItemPickup runs after any addItemStackToInventory success)
    // EntityItem.onCollideWithPlayer: random.pop 0.2, pitch ((r - r) * 0.7 + 1) * 2, for everyone in range (the collector's client plays its own).
    sim.soundsOut.push({ name: 'random.pop', x: p.position.x, y: p.position.y, z: p.position.z, volume: f(0.2), pitch: f(f(f(f(sim.soundRand.nextFloat() - sim.soundRand.nextFloat()) * f(0.7)) + 1) * 2), except: p.id });
    return true;
  }

  // ---- experience orbs ----
  // b63 mpnether3: `dim` is the dimension whose orbs `this.xp` holds (the Nether's are swapped in by ServerDimensions.swap); only that dimension's players are targets and collectors.
  tickOrbs(dim = 0) {
    const sim = this.sim, players = [...sim.players.values()].filter(p => (p.dimension | 0) === dim);
    const spots = players.map(p => p.position); // b71: the orb keeps its target player (experience.js `who`); no per-tick nearest pick here
    for (const o of this.xp.orbs) this.xp.tickOne(sim.world, o, null, undefined, spots);
    this.xp.reap();
    for (const p of players) {
      if (p.dead) continue; // a dead player collects nothing (b60)
      this.xp.cooldown = p.xpCooldown;
      const size = pickupSize(!!p.sleeping, PHYSICS.width, PHYSICS.height), v = this.xp.collect(p.position, size.width, size.height); // b105 credit105
      p.xpCooldown = this.xp.cooldown;
      if (v > 0) { p.experience.add(v); (p.itemsOut ??= []).push({ type: 'playerOp', op: 'addExperience', args: [v] }); }
    }
    for (const s of this.xp.sounds.splice(0)) if (s.name === 'random.orb') sim.soundsOut.push({ ...s, except: null, dim });
    sim.items.sounds.length = 0;
  }
  // `xp` rides in a tick while orbs exist, once more (empty) after; `taken` while a pickup happened this tick.
  tickFields() {
    const out = this.xpField();
    if (this.taken.length) out.taken = this.taken.splice(0);
    return out;
  }
  // b63 mpnether3: the orbs of `this.xp` (the current dimension's) for a tick message; what was last sent is kept on the orb set itself, one per dimension.
  xpField() {
    const out = {}, orbs = this.xp.orbs;
    if (orbs.length || this.xp.orbsSent) { this.xp.orbsSent = orbs.length; out.xp = orbs.map(o => ({ i: o.id, x: o.x, y: o.y, z: o.z, v: o.value, c: o.color, vx: o.vx, vy: o.vy, vz: o.vz, ...(o.fire > 0 ? { b: 1 } : {}), ...(o.velocityChanged ? { vc: 1 } : {}) })); } // b82 fireext82: `b` the fire flag (main.js syncMultiplayerOrbs reads it); b83 tracker83: `vc` velocityChanged (EntityXPOrb.attackEntityFrom's setBeenAttacked)
    for (const o of orbs) o.velocityChanged = false; // b83 tracker83: the entry clears it after its S12 (my.a(List) tail)
    return out;
  }
}
