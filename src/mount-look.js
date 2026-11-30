// b104 horse104: EntityHorse.mountTo (wi.i, bytecode-read) sets the rider's rotationYaw and rotationPitch to the horse's own before mountEntity, so the S08 that follows carries them. Returned in the
// port's player look convention (radians; yaw = (180 - rotationYaw) deg, pitch positive looks up = -rotationPitch), clamped to the +-90 degrees a client holds.
export function mountLook(e) {
  const yawDeg = Number.isFinite(e.rotationYaw) ? e.rotationYaw : (-(e.yaw ?? 0) * 180) / Math.PI, pitchDeg = Number.isFinite(e.rotationPitch) ? e.rotationPitch : 0;
  return { yaw: ((180 - yawDeg) * Math.PI) / 180, pitch: Math.max(-Math.PI / 2, Math.min(Math.PI / 2, (-pitchDeg * Math.PI) / 180)) };
}
