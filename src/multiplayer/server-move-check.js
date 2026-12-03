// b105 horse105: the three re-teleports of NetHandlerPlayServer.processPlayer's walking branch (nh.a(jd), Bytecode-read; src/server-process-player.js has the offsets and the single-player port):
//   "moved too quickly!"  d25 = sum of min(|packet - accepted|, |motion|)^2 > 100 and not the integrated server's owner (a dedicated server has none);
//   "moved wrongly!"      the copy, moved by the packet's delta from the accepted spot (jump rule first), ends more than 0.0625 (squared, dy within 0.5 counted 0) from the packet, not creative / sleeping;
//   newly colliding       the copy's box (shrunk 0.0625) was free at the accepted spot and collides at the packet's spot.
// Each answers setPlayerLocation(accepted spot): an S08 through the S08/C06 gate (server-pos-look.js), counted in /netstat like every other S08, and the entity goes back to the accepted spot.
// The port's dedicated server has no client position packet: the client sends controls and the server's own movePlayer is "the packet" (server-copy-step.js, b82), so the packet is the
// position movePlayer produced and the copy is the server copy (EntityPlayerMP's own motion). Default OFF behind MC_MOVECHECK105=on: the browser client has no physics of its own in
// multiplayer (it takes the server's row each tick), so nothing here can be measured against a real client; src/horse105-b105.test.js measures false corrections of the server's own moves.
import { moveEntity, serverCollisionBoxes } from '../entities.js';
import { movedTooQuickly, movedWrongly, needsCorrection, shrunkBox } from '../server-process-player.js';
import { JUMP_MOTION, sprintJumpPush } from '../player-movement.js';
import { sendPosLook, awaitingPosLook } from './server-pos-look.js';

export const moveCheckOn = () => typeof process !== 'undefined' && process.env?.MC_MOVECHECK105 === 'on';
const W = Math.fround(0.6), H = Math.fround(1.8);

/** Runs after movePlayer (p.position = the packet's spot) and before serverCopyAfter. `from` is the accepted spot, `world` the player's world. Returns 'quickly' | 'wrongly' | 'blocked' or null. */
export function checkReportedMove(sim, p, from, world) {
  const c = p.serverCopy;
  if (!c || c.dead || p.dead || p.mount || p.sleeping || awaitingPosLook(sim, p) || !(p.survival?.health > 0)) return null;
  const to = { x: p.position.x, y: p.position.y, z: p.position.z }, m = c.motion;
  const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
  const answer = (kind) => { // setPlayerLocation(o, p, q): the entity goes back and the S08 follows
    p.position.copy(from); p.previous.copy(from);
    sendPosLook(sim, p);
    p.corrections = (p.corrections ?? 0) + 1;
    return kind;
  };
  if (movedTooQuickly({ x: dx, y: dy, z: dz }, m, { owner: false })) return answer('quickly');
  const clearBefore = !serverCollisionBoxes(world, shrunkBox(from, W, H), c).length;
  const grounded = !!p.grounded; // the packet's onGround
  let vx = m.x, vy = m.y, vz = m.z;
  if (c.onGround && !grounded && dy > 0) { // the jump rule: mw.D && !jd.i() && d15 > 0 -> mw.bj()
    vy = JUMP_MOTION + (p.survival?.effects?.jumpBoost?.() ?? 0);
    if (p.motion?.sprinting) { const push = sprintJumpPush(p.yaw ?? 0); vx += push.x; vz += push.z; }
  }
  const sc = { x: from.x, y: from.y, z: from.z, vx, vy, vz, onGround: c.onGround, inWeb: !!c.inWeb, sneaking: !!c.sneaking, player: true, living: true, fallDistance: 0, stepHeight: 0, moveStrafing: 0, aiMoveSpeed: 0, rotationYaw: 0 };
  if (dx || dy || dz) moveEntity(world, sc, W, H, dx, dy, dz, 0); // mw.d(d13, d15, d17), stepHeight 0
  const wrongly = movedWrongly(to, sc, { sleeping: false, creative: !!p.survival?.creative });
  const clearAfter = !serverCollisionBoxes(world, shrunkBox(to, W, H), sc).length;
  if (needsCorrection({ clearBefore, wrongly, clearAfter, sleeping: false })) return answer(wrongly ? 'wrongly' : 'blocked');
  return null;
}
