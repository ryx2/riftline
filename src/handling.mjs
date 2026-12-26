import * as T from 'three'
import { guns, reloadTime } from './sim.mjs'

const ease = (a, b, t) => T.MathUtils.smoothstep(t, a, b)
const pulse = (a, b, c, t) => ease(a, b, t) - ease(b, c, t)
export function progress(game, p) {
  return p.reloading && p.hp ? T.MathUtils.clamp(1 - p.reloading / reloadTime(game, p), 0, 1) : 0
}

// Sample the host's reload clock directly so short reloads, late frames and
// interrupted animations all return to the exact same grip without drift.
export function poseWeapon(model, t, kick, ammo, motion) {
  const { g, magazine, action, support, grip, index } = model
  const gun = guns[index],
    pistol = gun.type === 'Pistol',
    tube = gun.type === 'Shotgun',
    box = gun.type === 'LMG'
  const present = ease(0, 0.22, t) - ease(0.78, 1, t)
  const grab = ease(0.03, 0.21, t) - ease(0.73, 0.93, t)
  const release = pulse(0.17, 0.23, 0.31, t)
  const seat = pulse(0.63, 0.695, 0.76, t)
  const rack = pulse(0.75, 0.815, 0.865, t)
  const bend = pulse(0.19, 0.46, 0.72, t)
  const reach = pulse(0.04, 0.13, 0.21, t) + pulse(0.73, 0.82, 0.93, t)
  g.position.x += present * 0.083 + release * 0.014 + seat * 0.025
  g.position.y += present * (pistol ? 0.265 : 0.148) - bend * 0.033 + seat * 0.017
  g.position.z -= present * (pistol ? 0.38 : 0.27) - bend * 0.05 + rack * 0.035
  g.rotation.x += 0.14 * present - 0.056 * bend + 0.04 * seat
  g.rotation.y += 0.51 * present - 0.115 * bend
  g.rotation.z -= (pistol ? 1 : 0.79) * present + 0.12 * bend - 0.055 * release + 0.04 * seat

  // Draw straight down before breaking the wrist. The empty magazine
  // leaves below frame. Bring the replacement up at a different angle
  // and square it up before the seating click.
  const draw = ease(0.208, 0.316, t) - ease(0.577, 0.688, t)
  const swap = ease(0.315, 0.414, t) - ease(0.463, 0.562, t)
  const out = pulse(0.26, 0.35, 0.448, t)
  const incoming = pulse(0.448, 0.537, 0.606, t)
  const pull = (pistol ? 0.31 : 0.185) * draw + 0.53 * swap
  const swing = 0.17 * out + 0.33 * swap + 0.23 * incoming
  const thumb = tube || pistol ? 0 : pulse(0.72, 0.799, 0.905, t)
  const wrap = grab * (1 - thumb)
  const sidearm = pistol ? 1 - grab : 0
  const wide = index === 12 || index === 15 || index === 25 || index === 19
  const tx = wide ? -0.011 : 0.033
  const ty = pistol ? -0.266 : box ? -0.251 : -0.197
  const tz = pistol ? -0.106 : -0.29
  // Rotate the support palm around the current contact point. The fingers
  // follow the fore-end horizontally, then curl around the vertical magazine.
  support.rotation.set(
    (tube ? 0.18 : 1.15) * wrap + 0.72 * sidearm,
    0.45 * wrap + 0.32 * sidearm,
    0.19 * grab - 0.34 * thumb + 0.25 * sidearm,
    'YXZ',
  )
  support.position.set(0, 0, -grip).applyQuaternion(support.quaternion)
  support.position.x += tx * grab - 0.145 * reach - thumb * 0.103 - sidearm * 0.029
  support.position.y += ty * grab - 0.103 * reach + thumb * 0.203 - sidearm * 0.124
  support.position.z += grip + (tz - grip) * grab + thumb * (0.118 + 0.074 * rack) + sidearm * 0.124
  if (tube) {
    // Move the shell into the loading port, then withdraw the hand.
    const count = Math.max(1, gun.clip - ammo)
    const cycle = T.MathUtils.clamp((t - 0.17) / 0.56, 0, 1) * count
    const phase = cycle % 1
    const insert = pulse(0, 0.6, 1, phase)
    magazine.visible = t >= 0.17 && t < 0.73 && phase < 0.69
    magazine.position.set(-0.069 * (1 - insert), -0.173 + 0.099 * insert, -0.18 - 0.117 * insert)
    support.position.y += grab * insert * 0.078
    support.position.z += grab * (0.088 - insert * 0.081)
  } else {
    magazine.userData.showRound?.(ammo > 0 || t >= 0.44)
    magazine.rotation.set(
      0.19 * out - 0.14 * incoming,
      -0.29 * out + 0.32 * incoming,
      0.41 * out - 0.38 * incoming,
    )
    // A shared rotation around the contact patch keeps the glove locked
    // to the magazine while both move in weapon space.
    magazine.position.set(-tx, -ty, -tz).applyQuaternion(magazine.quaternion)
    magazine.position.x += tx - swing
    magazine.position.y += ty - pull
    magazine.position.z += tz + (pistol ? 0 : -0.14) * pull + 0.17 * swing
    // Slide up the short pistol magazine as it clears the grip.
    if (pistol) support.position.y += 0.064 * (ease(0.252, 0.315, t) - ease(0.565, 0.62, t))
    support.position.applyQuaternion(magazine.quaternion).add(magazine.position)
    support.quaternion.premultiply(magazine.quaternion)
  }
  model.articulate(reach, kick, motion?.brace ?? 0)
  action.position.z = (pistol ? 0.069 : 0.088) * Math.max(rack, motion?.action ?? kick)
}

// Enlarge the optic as the eye approaches it. Constrain by the short
// screen dimension to preserve the aperture on narrow portrait displays.
export function viewmodelFov(gun, focus, aspect) {
  const target = gun.type === 'Sniper' ? 19.5 : gun.type === 'DMR' ? 25 : gun.type === 'Pistol' ? 49 : 53
  const angle = (2 * Math.atan(Math.tan((target * Math.PI) / 360) / Math.min(1, aspect)) * 180) / Math.PI
  return 60 + (Math.min(60, angle) - 60) * focus
}

// Keep time linear for reversible input. The stock travels sideways first,
// followed by cheek weld and camera magnification in the last part of the lift.
export function shoulder(time, gun, aim, dt) {
  const duration = {
    Pistol: 0.185,
    SMG: 0.215,
    Rifle: 0.255,
    DMR: 0.29,
    Shotgun: 0.265,
    LMG: 0.34,
    Sniper: 0.375,
  }[gun.type]
  const t = T.MathUtils.clamp(time + ((aim ? 1 : -1.32) * dt) / duration, 0, 1)
  const blend = ease(0, 1, t)
  return {
    time: t,
    blend,
    focus: ease(0.22, 1, t),
    arc: 4 * blend * (1 - blend),
    settle: pulse(0.55, 0.82, 1, t),
  }
}

// Pool camera-space cases. Keep only the brief flight across the view.
export function casings(root) {
  const profile = [
    [0, -0.032],
    [0.012, -0.032],
    [0.012, -0.029],
    [0.01, -0.029],
    [0.01, -0.026],
    [0.012, -0.026],
    [0.011, 0.017],
    [0.008, 0.023],
    [0.008, 0.032],
    [0.006, 0.032],
    [0.006, 0.02],
    [0, 0.019],
  ]
  const shell = new T.LatheGeometry(
    profile.map(([x, y]) => new T.Vector2(x, y)),
    12,
  )
  const short = new T.LatheGeometry(
    [
      [0, -0.01],
      [0.005, -0.01],
      [0.005, -0.009],
      [0.004, -0.009],
      [0.004, -0.008],
      [0.005, -0.007],
      [0.0049, 0.01],
      [0.0043, 0.01],
      [0.0043, -0.006],
      [0, -0.006],
    ].map(([x, y]) => new T.Vector2(x, y)),
    12,
  )
  // Darken the empty mouth and groove without adding a material pass.
  for (const [geo, stride] of [
    [shell, profile.length],
    [short, 10],
  ]) {
    const colors = []
    for (let i = 0; i < geo.attributes.position.count; i++) {
      const j = i % stride
      const tone = j >= stride - 3 ? 0x291f11 : j === 3 || j === 4 ? 0x695133 : 0xcaa762
      colors.push(...new T.Color(tone).toArray())
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
  }
  const brass = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.83, roughness: 0.29 })
  // A spent shotgun hull has a polymer body, brass rim and an open end.
  const hull = new T.LatheGeometry(
    [
      [0, -0.043],
      [0.017, -0.043],
      [0.017, -0.039],
      [0.015, -0.039],
      [0.015, -0.025],
      [0.014, -0.024],
      [0.014, 0.043],
      [0.012, 0.043],
      [0.012, -0.02],
      [0, -0.02],
    ].map(([x, y]) => new T.Vector2(x, y)),
    16,
  )
  const tones = []
  for (let i = 0; i < hull.attributes.position.count; i++) {
    const color = i % 10 < 5 ? 0xd7a457 : i % 10 < 8 ? 0xad210d : 0x260d09
    tones.push(...new T.Color(color).toArray())
  }
  hull.setAttribute('color', new T.Float32BufferAttribute(tones, 3))
  const plastic = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.31, roughness: 0.42 })
  const cases = Array.from({ length: 6 }, () => {
    const mesh = new T.Mesh(shell, brass)
    mesh.visible = false
    root.add(mesh)
    return { mesh, origin: new T.Vector3() }
  })
  let cursor = 0
  return {
    eject(weapon, type) {
      const c = cases[cursor++ % cases.length]
      const tube = type === 'Shotgun'
      const compact = type === 'Pistol' || type === 'SMG'
      const heavy = type === 'Sniper' || type === 'DMR' || type === 'LMG'
      c.mesh.geometry = tube ? hull : compact ? short : shell
      c.mesh.material = tube ? plastic : brass
      c.mesh.visible = false
      c.active = true
      c.origin.set(0.074, 0.038, -0.16).applyQuaternion(weapon.quaternion).add(weapon.position)
      const width = tube ? 0.65 : compact ? 1 : heavy ? 0.5 : 0.4
      const length = tube ? 0.78 : compact ? 1 : heavy ? 0.79 : 0.67
      c.mesh.scale.set(width, length, width)
      c.lift = 1.14 + Math.random() * 0.55
      c.spin = 21 + Math.random() * 22
      c.t = tube ? -0.041 : -0.013
    },
    step(dt, alive) {
      for (const c of cases)
        if (c.active) {
          const { t, mesh, origin } = c
          c.active = alive && t < 0.31
          mesh.visible = c.active && t >= 0
          mesh.position.set(origin.x + t * 2.36, origin.y + c.lift * t - 4.9 * t * t, origin.z + 0.12 * t)
          mesh.rotation.set(Math.PI / 2 + t * c.spin, t * 15, t * 24)
          c.t += dt
        }
    },
  }
}
