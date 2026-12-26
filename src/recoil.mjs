import { MathUtils, Vector3 } from 'three'

// Art direction in viewmodel space. Separate the short action cycle from the
// slower wrist/shoulder response. Time values are seconds at any frame rate.
//                  lift    travel   recovery   mechanism   roll    flash
const response = {
  SMG: [0.044, 0.034, 0.118, 0.051, 0.015, 0.28],
  Rifle: [0.071, 0.052, 0.177, 0.074, 0.024, 0.39],
  LMG: [0.062, 0.049, 0.212, 0.079, 0.029, 0.42],
  Pistol: [0.178, 0.061, 0.22, 0.091, 0.043, 0.29],
  Shotgun: [0.142, 0.084, 0.316, 0.155, 0.049, 0.53],
  DMR: [0.093, 0.064, 0.243, 0.101, 0.032, 0.43],
  Sniper: [0.128, 0.083, 0.354, 0.15, 0.045, 0.54],
}
const limit = MathUtils.clamp
const ease = MathUtils.smoothstep

// A fast rise and a damped return with a small undershoot. Sample by age
// instead of integrating a spring at render speed on the phone.
function impulse(t) {
  if (t >= 1) return 0
  return 1.78 * Math.sin(6.35 * t) * Math.exp(-4.58 * t) * (1 - ease(t, 0.79, 1))
}
export function recoil() {
  const shots = Array.from({ length: 6 }, () => ({ age: 1 }))
  const result = {}
  let cursor = 0
  function clear() {
    for (const shot of shots) shot.age = 1
  }
  function fire(gun, serial) {
    const s = shots[cursor++ % shots.length]
    s.age = 0.006
    s.fresh = true
    s.side = Math.sin(2.39996 * serial + gun.len * 13)
    s.power = limit(0.85 + 0.0052 * gun.dmg + 0.092 * Math.cos(serial * 4.126), 0.84, 1.28)
  }
  function step(gun, dt) {
    const [angle, travel, period, cycle, twist, flash] = response[gun.type]
    let pitch = 0,
      back = 0,
      roll = 0,
      side = 0,
      brace = 0,
      newest = 1
    for (const s of shots) {
      if (s.age >= 1) continue
      if (!s.fresh) s.age += dt
      s.fresh = false
      const t = s.age / period
      if (t * 0.67 >= 1) {
        s.age = 1
        continue
      }
      newest = Math.min(newest, s.age)
      const up = impulse(t) * s.power
      pitch += up
      roll += impulse(t * 0.86) * s.power * (0.62 + 0.55 * s.side)
      side += up * s.side
      back += impulse(t * 1.65) * s.power
      brace += impulse(t * 0.67) * s.power
    }
    result.pitch = angle * limit(pitch, -0.25, 1.45)
    result.back = travel * limit(back, -0.18, 1.25)
    result.yaw = angle * 0.21 * limit(side, -1, 1)
    result.roll = twist * limit(roll, -0.36, 1.34)
    result.brace = limit(brace, -0.17, 1.25)
    const phase = newest / Math.min(cycle, gun.rate * 0.98)
    result.action = ease(phase, 0, 0.28) - ease(phase, 0.32, 1)
    result.trigger = 1 - ease(phase, 0.44, 1.18)
    result.light = 1 - ease(newest, 0.006, 0.044)
    result.flash = flash
    return result
  }
  return { fire, step, clear }
}

const pivot = new Vector3(),
  rest = new Vector3()
// Rotate about the actual optic dot when shouldered. Its position stays on
// the shot axis even with the smaller pistol sight or a high-power scope.
export function applyRecoil(model, motion, zoom) {
  const { g, dotPosition } = model
  const hip = 1 - zoom
  rest.copy(dotPosition).applyQuaternion(g.quaternion)
  const magnified = model.scope
  g.rotation.x += motion.pitch * (1 - zoom * (magnified ? 0.88 : 0.74))
  g.rotation.y += motion.yaw * (1 - zoom * 0.75)
  g.rotation.z -= motion.roll
  g.position.z += motion.back * (1 - (magnified ? 0.88 : 0.77) * zoom)
  g.position.y += hip * 0.009 * motion.brace
  g.position.x += hip * 0.21 * motion.yaw
  if (zoom > 0) {
    pivot.copy(dotPosition).applyQuaternion(g.quaternion)
    g.position.x += zoom * (rest.x - pivot.x)
    g.position.y += zoom * (rest.y - pivot.y)
  }
}
