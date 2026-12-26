import { pace } from './stance.mjs'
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
    const { phase, stride, run, cadence, contact, vx, vz, dx, dz, slump, low, slide } = step
    const sign = i ? 1 : -1
    const t = (phase / tau + i * 0.5) % 1
    const swing = clamp((t - contact) / (1 - contact), 0, 1)
    const lift = Math.sin(swing * Math.PI)
    const progress = t < contact ? 0.5 - t / contact : smoothstep(swing, 0, 1) - 0.5
    // Follow through behind the body at toe-off, then bring the ankle
    // forward under the knee. Ease the arc out of slow and reverse steps.
    const forward = clamp(-vz / Math.max(1, Math.hypot(vx, vz)), 0, 1)
    const drive = run * stride * forward
    const recovery = lift * Math.sin(tau * swing)
    const scale = (progress * stride * tau * contact) / cadence
    const width = sign * (0.173 - 0.034 * stride + 0.048 * low)
    // Resting feet are staggered. Rotate the base toward the movement
    // direction to give the trailing foot room to pass in a strafe.
    const x = width * Math.cos(heading) + vx * scale
    const z =
      0.028 -
      width * Math.sin(heading) +
      sign * (0.096 + 0.16 * low) * (1 - stride) +
      vz * scale +
      drive * 0.28 * recovery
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
    // Flex the ankle while the heel rises. Allow for the length of the
    // outsole when pitching down so the toe clears the floor on push-off.
    const arc = Math.cos(swing * Math.PI)
    const pitch = -lift * (stride * (0.27 + 0.43 * arc) + drive * (0.54 + 0.66 * arc)) - 0.96 * slump
    const clearance = 0.213 * Math.max(0, -Math.sin(pitch)) - 0.095 * (1 - Math.cos(pitch))
    const height = lift * (stride * (0.127 + 0.081 * run) + 0.154 * drive * (1 + arc))

    target.set(
      anchor.x - hips.position.x,
      0.109 + Math.max(height, clearance * (1 - slump)) - hips.position.y,
      anchor.z - hips.position.z + slump * 0.416 + 0.054 * slide,
    )
    // The lead leg extends along the travel direction. Lift its toe and
    // fold the other knee up so both heels can skim along the ground.
    target.applyAxisAngle(up, -hips.rotation.y)
    if (slide) {
      target.x += (sign * 0.168 - target.x) * slide
      target.y += (0.112 - hips.position.y - target.y) * slide
      target.z += ((i ? -0.386 : -0.835) - target.z) * slide
    }
    const { gradeX = 0, gradeZ = 0 } = step
    const soleAngle = heading - sign * 0.11
    const incline = gradeX * Math.sin(soleAngle) + gradeZ * Math.cos(soleAngle)
    const bank = gradeX * Math.cos(soleAngle) - gradeZ * Math.sin(soleAngle)
    target.y += (gradeX * anchor.x + gradeZ * anchor.z) * (1 - slump)
    pole.set(sign * (0.22 + low * 0.29), slide, -1 + slide * 0.72)
    rot.setFromEuler(
      euler.set(
        pitch - Math.atan(incline) + slide * (i ? 0.26 : 1.04),
        soleAngle - hips.rotation.y,
        Math.atan(bank),
        'YXZ',
      ),
    )
  }
  return { orient, solve }
}

// Measure travel instead of key presses. A render frame can span zero or
// several simulation ticks. Integrating distance keeps the camera and soles
// in phase at either extreme and stops footfalls against a solid wall.
export function firstPersonStride() {
  let x,
    z,
    phase = 0,
    side = 0
  return (p, input, dt, reset) => {
    const travel = Math.hypot(p.x - x, p.z - z)
    x = p.x
    z = p.z
    const drive = Math.min(1, Math.hypot(input.a, input.f))
    if (reset || !p.hp || !Number.isFinite(travel) || travel > 1.35) {
      phase = 0
      side = 0
      return { phase, plant: 0, speed: 0 }
    }
    if (p.slide) return { phase, plant: 0, speed: 0 }
    const speed = drive * pace(input)
    const length = 1.21 + 0.105 * speed
    // Limit correction packets to at most one normal stride increment.
    const distance = drive ? Math.min(travel, (Math.max(1, Math.ceil(dt * 60)) / 60) * speed * 1.32) : 0
    phase = (phase + (distance * Math.PI) / length) % tau
    const next = phase >= Math.PI ? 1 : 0
    const plant = next !== side ? speed : 0
    side = next
    return { phase, plant, speed: distance > 0 ? drive : 0 }
  }
}
