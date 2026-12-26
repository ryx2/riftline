import { Vector3, MathUtils } from 'three'
const { clamp, smoothstep } = MathUtils
const up = new Vector3(0, 1, 0)
const tau = Math.PI * 2

// Integrate stance in the root's moving coordinate system. A planted sole
// counters both network interpolation and a turning torso until toe-off.
export function footwork() {
  const feet = [0, 1].map(() => ({ anchor: new Vector3(), locked: false }))
  let previousYaw = 0,
    heading = 0
  function orient(yaw, vx, vz, dt, reset) {
    const delta = reset ? 0 : previousYaw - yaw
    previousYaw = yaw
    for (const foot of feet) {
      if (reset) foot.locked = false
      const { x, z } = foot.anchor
      foot.anchor.x = x * Math.cos(delta) + z * Math.sin(delta)
      foot.anchor.z = z * Math.cos(delta) - x * Math.sin(delta)
    }
    // When backing up, keep the knees oriented toward the aiming direction.
    const speed = Math.hypot(vx, vz)
    const forward =
      vz < -0.32 ? 1 : vz > 0.32 ? -1 : Math.abs(heading) > 0.45 ? -Math.sign(heading * vx) || 1 : 1
    const angle = clamp(Math.atan2(-forward * vx, Math.abs(vz)), -1.02, 1.02) * smoothstep(speed, 0.4, 3)
    heading = reset ? 0 : heading + (angle - heading) * (1 - Math.exp(-12 * dt))
    return heading
  }
  function solve(i, target, pole, rot, euler, hips, step) {
    const { phase, stride, run, cadence, contact, vx, vz, dx, dz, slump } = step
    const sign = i ? 1 : -1
    const t = (phase / tau + i * 0.5) % 1
    const swing = clamp((t - contact) / (1 - contact), 0, 1)
    const lift = Math.sin(swing * Math.PI)
    const progress = t < contact ? 0.5 - t / contact : smoothstep(swing, 0, 1) - 0.5
    const scale = (progress * stride * tau * contact) / cadence
    const width = sign * (0.173 - 0.034 * stride)
    // Resting feet are staggered. Rotate the base toward the movement
    // direction to give the trailing foot room to pass in a strafe.
    const x = width * Math.cos(heading) + vx * scale
    const z = 0.028 - width * Math.sin(heading) + sign * 0.096 * (1 - stride) + vz * scale
    const foot = feet[i]
    const anchor = foot.anchor
    const plant = t < contact && stride > 0.54 && slump === 0
    if (foot.locked) {
      anchor.x -= dx
      anchor.z -= dz
      const correction = plant ? 0 : Math.max(0.18, smoothstep(swing, 0, 0.23))
      anchor.x += (x - anchor.x) * correction
      anchor.z += (z - anchor.z) * correction
      if (Math.hypot(x - anchor.x, z - anchor.z) > 0.18) anchor.set(x, 0, z)
    } else anchor.set(x, 0, z)
    foot.locked = plant || (foot.locked && swing > 0 && swing < 0.23)
    const pitch = lift * stride * (-0.33 - 0.34 * Math.cos(swing * Math.PI)) - 0.96 * slump
    target.set(
      anchor.x - hips.position.x,
      0.109 + (0.127 + 0.106 * run) * lift * stride - hips.position.y,
      anchor.z + slump * 0.32,
    )
    target.applyAxisAngle(up, -heading)
    pole.set(sign * 0.22, 0, -1)
    rot.setFromEuler(euler.set(pitch, -sign * 0.11, 0, 'YXZ'))
  }
  return { orient, solve }
}
