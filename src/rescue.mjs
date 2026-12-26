import * as T from 'three'
import { target, zoneColor, PERIOD } from './relay.mjs'
import { shell, section, stations } from './slipway.mjs'

const sides = [-1, 1],
  half = Math.PI / 2
const black = 0x182027,
  iron = 0x394149,
  zinc = 0x919791,
  cream = 0xe0dcca,
  yellow = 0xf0aa24,
  orange = 0xe84a16,
  glass = 0x214453
const paint = {
  brass: 0xf4b75b,
  bronze: 0xbd873c,
  oxide: 0x9b372a,
  blue: 0x144865,
  stripe: cream,
  steel: iron,
}

// Two unused cells on the local dockyard atlas. Layer exhaust stains,
// paint chips and welding seams under the shipyard lettering.
export function yardPaint(image) {
  const canvas = document.createElement('canvas')
  canvas.width = image.width
  canvas.height = image.height
  const ctx = canvas.getContext('2d')
  ctx.drawImage(image, 0, 0)
  ctx.scale(image.width / 1536, image.height / 1024)
  ctx.translate(0, 2048 / 3)
  ctx.fillStyle = '#eae9e2'
  ctx.fillRect(0, 0, 512, 342)
  ctx.fillStyle = '#143e53'
  ctx.fillRect(512, 0, 512, 342)
  ctx.fillStyle = '#e44b18'
  ctx.beginPath()
  ctx.moveTo(535, 342)
  ctx.lineTo(608, 0)
  ctx.lineTo(686, 0)
  ctx.lineTo(613, 342)
  ctx.fill()
  ctx.fillStyle = '#ece4cd'
  ctx.save()
  ctx.transform(1, 0, -0.215, 1, 0, 0)
  ctx.fillRect(692, 0, 21, 342)
  ctx.restore()
  ctx.textAlign = 'center'
  ctx.font = '900 144px Arial'
  ctx.fillText('R 07', 832, 195, 278)
  ctx.font = 'bold 43px Arial'
  ctx.fillText('SEA RESCUE', 832, 262, 283)
  let seed = 105
  const noise = () => (seed = (16807 * seed) % 2147483647) / 2147483647
  for (let i = 0; i < 18000; i++) {
    const x = noise() * 1024,
      y = noise() * 342
    ctx.fillStyle = i % 2 ? '#542818' : '#fff'
    ctx.globalAlpha = noise() * 0.21
    ctx.fillRect(x, y, noise() * 3, noise() * 6)
    if (i % 150) continue
    for (let j = 0; j < 15; j++) {
      ctx.globalAlpha = 0.021
      ctx.fillStyle = '#501807'
      ctx.fillRect(x + noise() * 9, y - 10, noise() * 5, noise() ** 3 * 220)
    }
  }
  // Abrasion along the lower plates, with oxidized seams.
  for (let n = 0; n < 3000; n++) {
    const x = noise() * 512,
      y = 325 - noise() ** 2 * 84
    ctx.globalAlpha = noise() * 0.38
    ctx.fillStyle = n % 2 ? '#884125' : '#3c241d'
    ctx.fillRect(x, y, noise() * 19, noise() * 6)
  }
  ctx.globalAlpha = 0.18
  ctx.fillStyle = '#221f1f'
  for (let j = 0; j < 2; j++) {
    ctx.fillRect(512 * j + 8, 0, 2, 341)
    for (let y = 8; y < 341; y += 18) ctx.fillRect(512 * j + 15, y, 3, 3)
    ctx.fillRect(512 * j, 330, 512, 2)
  }
  return canvas
}

export function rescue(scene, blocks, steel, far, pipe, panel, mobile) {
  // Reuse packed unlit instances for the countdown strips. They change
  // only at five-second boundaries and when control of the keel changes.
  let sweep, reader, previous
  const lamps = []
  const bind = (step) => (mesh, i) => {
    reader = mesh
    lamps.push([step, i])
  }
  const mat = new T.Matrix4(),
    scale = new T.Vector3(2.69, 0.22, 0.21),
    color = new T.Color()
  scene.userData.cutter = (time, relay, team) => {
    if (sweep) {
      const { mesh, i } = sweep
      mat
        .makeRotationY(time * 1.7)
        .scale(scale)
        .setPosition(-0.8, 10.47, 0)
      mesh.setMatrixAt(i, mat)
      mesh.instanceMatrix.clearUpdateRanges()
      mesh.instanceMatrix.addUpdateRange(i * 16, 16)
      mesh.instanceMatrix.needsUpdate = true
    }
    if (!reader) return
    const zone = relay && target(relay)
    const active = zone && !zone.x && !zone.z
    const count = active ? Math.ceil((relay.remaining * 6) / PERIOD) : 0
    const tint = active ? zoneColor(relay.owner, team) : 0
    const key = tint + '/' + count
    if (previous === key) return
    previous = key
    for (const [step, i] of lamps) reader.setColorAt(i, color.set(step < count ? tint : 0x392b1e))
    reader.instanceColor.needsUpdate = true
  }
  const plate = (a, b, c, d, color) => panel.plate(6, [a, b, c, d], color)
  shell((a, b, c, d, paintId) => plate(a, b, c, d, paint[paintId]))
  // Use oriented straps between points for grab rails, braces and tie-downs.
  function bar([x, y, z], [u, v, w], width, h, tint, draw = steel) {
    const run = Math.hypot(x - u, z - w)
    draw(
      (u + x) / 2,
      (v + y) / 2,
      (w + z) / 2,
      Math.hypot(run, y - v),
      h,
      width,
      tint,
      undefined,
      0,
      Math.atan2(z - w, u - x),
      Math.atan2(v - y, run),
    )
  }
  function lamp(x, y, z, w, h, d, tint, power = 0) {
    far(x, y, z, w, h, d, tint, undefined, 0, 0, 0, false)
    if (power) scene.userData.lamps?.push([x, y - 0.12, z, tint, power, 4.5])
  }
  // Tubular bow fender, foredeck winch and a metal lip along the stem.
  steel(-6.21, 5.79, 0, 0.76, 1.64, 0.76, iron, pipe, half)
  for (const s of sides) {
    const z = s * 0.81
    steel(-6.21, 5.79, z, 0.98, 0.108, 0.98, black, pipe, half)
    steel(-6.21, 5.79, z + s * 0.06, 0.54, 0.115, 0.54, zinc, pipe, half)
    const base = section(0, 0, s),
      top = section(0, 1, s)
    bar(base, top, 0.08, 0.064, iron)
    for (let i = 0; i < 7; i++) {
      const [x, y, z] = section(1, 0.59 + i * 0.048, s)
      bar([x - 0.019, y, z + 0.028 * s], [x + 0.12, y, z + 0.137 * s], 0.024, 0.034, cream, far)
    }
    // Scuppers and sacrificial anodes along the turn of the bilge.
    for (const x of [-2.05, -0.56, 1, 2.5, 3.24]) {
      steel(x, 5.262, s * 2.75, 0.204, 0.085, 0.054, black)
      steel(x, 3.39, s * 2.151, 0.37, 0.093, 0.058, zinc, undefined, -s * 0.64)
    }
    for (let j = 0; j < 4; j++) {
      const [x, y, z] = section(0, 0.62 + j * 0.108, s)
      steel(x, y, z, 0.292, 0.331, 0.292, black, pipe, half)
    }
  }
  // The towing bitt, aft rail, draft marks and recovery ladder wrap
  // around the transom. The two screws are pitched in opposite directions.
  for (const y of [5.46, 5.64, 6.08, 6.44])
    steel(7.35, y, 0, 0.1, y < 6 ? 0.17 : 0.061, 4.09, y < 6 ? black : cream)
  panel(7, 7.36, 4.85, 0, 3.21, 0.95, half)
  for (const s of sides) {
    steel(7.4, 6, 0.85 * s, 0.055, 0.88, 0.055, zinc)
    steel(5.2, 5.91, 0.51 * s, 0.41, 0.88, 0.41, black, pipe)
    steel(5.2, 6.36, 0.51 * s, 0.58, 0.1, 0.58, iron, pipe)
    for (let i = 0; i < 7; i++) {
      const y = 4.39 + i * 0.126
      steel(7.36, y, s * 1.81, 0.036, 0.041, i % 2 ? 0.11 : 0.22, cream)
    }
    for (let j = 0; j < 6; j++) steel(7.51, 4.44 + j * 0.317, s * 1.48, 0.278, 0.041, 0.4, zinc)
    for (const t of sides) steel(7.64, 5.24, s * 1.48 + t * 0.19, 0.045, 1.89, 0.051, zinc)
    const shaft = s * 1.03
    steel(6.95, 3.17, shaft, 0.37, 0.63, 0.37, 0xab702f, pipe, 0, 0, half)
    steel(7.27, 3.17, shaft, 0.225, 0.09, 0.225, 0xe1a54b, pipe, 0, 0, half)
    const a = s > 0 ? 0 : Math.PI
    panel(7, 0.5, 4.82, 2.738 * s, 4.2, 1.02, a)
    for (let i = 1; i < stations.length; i++) {
      const point = (j, h) => {
        const [x, y, z] = section(j, 1, s)
        return [x, y + h, z]
      }
      bar(point(i - 1, -0.025), point(i, -0.025), 0.19, 0.22, black)
      bar(point(i - 1, 0.15), point(i, 0.15), 0.095, 0.23, orange)
      bar(point(i - 1, 0.96), point(i, 0.96), 0.06, 0.07, cream, far)
      bar(point(i - 1, 0.61), point(i, 0.61), 0.045, 0.044, zinc, far)
      const [x, y, z] = point(i, 0.57)
      const count = Math.ceil((x - stations[i - 1][0]) / 1.7)
      for (let n = 0; n < count; n++) {
        const [u, , v] = point(i - 1, 0.57)
        far(x + ((u - x) * n) / count, y, z + ((v - z) * n) / count, 0.058, 0.8, 0.059, cream)
      }
    }
    // Paired six-section signal boards, visible from either shed.
    steel(0.38, 5.78, s * 2.72, 3.74, 0.342, 0.16, black)
    for (let j = 0; j < 6; j++) {
      const x = 0.38 + s * (j - 2.5) * 0.59
      far(x, 5.78, s * 2.813, 0.53, 0.195, 0.054, black, undefined, 0, 0, 0, false, bind(j))
    }
    // Mooring fenders hung over the rubbing strake.
    for (const x of [-3.54, 3.65, 5.68]) {
      const z = (x < 0 ? 2.77 : x > 5 ? 2.74 : 2.87) * s
      for (const t of sides)
        bar([x + t * 0.31, 5.31, z], [x + t * 0.11, 5.83, z - 0.14 * s], 0.035, 0.052, black, far)
      const count = mobile ? 14 : 22
      for (let j = 0; j < count; j++) {
        const b = (j * Math.PI * 2) / count
        const u = x + Math.cos(b) * 0.48,
          v = 4.98 + Math.sin(b) * 0.48
        steel(u, v, z, 1.23 * Math.sin(Math.PI / count), 0.296, 0.304, black, undefined, 0, 0, b + half)
        if (!mobile) steel(u, v, z + 0.15 * s, 0.156, 0.205, 0.042, 0x2a3034, undefined, 0, 0, b + half)
      }
    }
    // Bridge with raked glass, framing, window seals and roof overhang.
    steel(-1.2, 6.18, 0, 4.93, 1.41, 3.62, orange)
    steel(-1.2, 7.5, 0, 4.68, 1.23, 3.37, black)
    steel(-1.2, 8.15, 0, 5.6, 0.23, 4.17, cream)
    steel(-1.2, 8.3, 0, 5.39, 0.096, 4.1, orange)
    for (const front of [true, false]) {
      const n = front ? 4 : 5
      for (let i = 0; i <= n; i++) {
        const u = (i / n - 0.5) * (front ? 3.68 : 4.96)
        const p = (front ? 2.49 : 1.84) * s
        const px = front ? -1.2 + p : -1.2 + u
        const pz = front ? u : p
        steel(
          px,
          7.42,
          pz,
          0.088,
          1.27,
          0.091,
          cream,
          undefined,
          front ? 0 : s * 0.13,
          0,
          front ? -s * 0.13 : 0,
        )
        if (i === n) continue
        const w = (front ? 3.68 : 4.96) / n
        const window = (h, y, c, delta) =>
          steel(
            front ? px + delta * s : px + w * 0.5,
            y,
            front ? pz + w * 0.5 : pz + delta * s,
            front ? 0.051 : w - 0.07,
            h,
            front ? w - 0.07 : 0.051,
            c,
            undefined,
            front ? 0 : s * 0.13,
            0,
            front ? -s * 0.13 : 0,
          )
        window(1.14, 7.42, glass, 0)
        window(0.14, 7.8, 0x6490a1, 0.078)
      }
    }
    // The twin stacks have contrasting heat shields and angled outlets.
    const z = s * 1.5
    steel(2.16, 6.85, z, 0.69, 2.69, 0.69, iron, pipe)
    steel(2.16, 7.85, z, 0.72, 0.48, 0.72, cream, pipe)
    steel(2.26, 8.34, z, 0.54, 0.76, 0.54, black, pipe, 0, 0, -0.36)
    steel(2.41, 8.71, z, 0.61, 0.08, 0.61, zinc, pipe, 0, 0, -0.36)
    for (const h of [5.87, 6.03, 6.19, 6.35, 6.51]) steel(-0.8, h, s * 1.87, 1.52, 0.091, 0.126, iron)
    lamp(-1.15, 8.46, s * 1.92, 0.275, 0.208, 0.215, s > 0 ? 0xff4b20 : 0x35f398)
    for (const x of [-3.45, 1.03]) steel(x, 8.56, s * 1.81, 0.29, 0.43, 0.29, cream, pipe)
    // Port and starboard rudders stop entirely above head level.
    steel(6.21, 2.84, s * 0.97, 0.64, 1.16, 0.105, paint.oxide)
    steel(6.68, 3.2, s * 0.97, 0.24, 1.48, 0.24, iron, pipe)
    steel(6.11, 3.46, s * 0.97, 0.36, 1.89, 0.36, iron, pipe, 0, 0, half)
    // A row of downlights and recessed servicing pipes along the keel.
    steel(0.05, 2.42, s * 0.64, 0.108, 11.1, 0.108, iron, pipe, 0, 0, half)
    for (const x of [-4.42, -1.47, 1.47, 4.42]) {
      steel(x, 2.39, s * 0.85, 1.36, 0.135, 0.29, black)
      lamp(x, 2.312, s * 0.85, 1.19, 0.035, 0.178, s < 0 ? 0x95dfff : 0xffdb98, 1.48)
    }
  }
  steel(-0.8, 9.82, 0, 0.18, 3.05, 0.18, cream, pipe)
  for (const s of sides) bar([-0.8, 8.3, s * 0.8], [-0.8, 9.97, 0], 0.077, 0.09, iron)
  steel(-0.8, 9.43, 0, 0.24, 0.11, 2.7, cream)
  for (const s of sides) far(-0.8, 10.21, s * 1.21, 0.038, 1.64, 0.038, black)
  steel(-0.8, 10.15, 0, 0.49, 0.34, 0.49, zinc, pipe)
  far(-0.8, 10.47, 0, 2.69, 0.22, 0.21, cream, undefined, 0, 0.78, 0, true, (mesh, i) => {
    sweep = { mesh, i }
  })
  lamp(-0.8, 11.39, 0, 0.145, 0.169, 0.145, 0xff4424)

  for (const { x, z, w, h, d, type } of blocks) {
    if (type === 'trestle') {
      steel(x, 0.14, z, w, 0.28, d, iron)
      // A solid cable reel cabinet fits the collider, with an extendible
      // hydraulic saddle pressing against the chine.
      steel(x, 1.21, z, 1.22, 1.91, 1.01, iron)
      steel(x, 1.31, z, 1.19, 1.92, 1.05, yellow)
      for (const side of sides) {
        steel(x + 0.603 * side, 1.31, z, 0.055, 1.66, 0.84, yellow)
        for (const t of sides) steel(x + t * 0.511, 1.25, z + side * 0.508, 0.108, 1.86, 0.081, black)
        for (let j = 0; j < 5; j++) steel(x, 1.51 + j * 0.094, z + side * 0.54, 0.66, 0.047, 0.062, iron)
        for (let j = 0; j < 6; j++) {
          const offset = (j - 2.5) * 0.18
          far(
            x + side * 0.642,
            1.01 + offset,
            z,
            0.043,
            0.124,
            0.7,
            black,
            undefined,
            0,
            0,
            0,
            false,
            bind(5 - j),
          )
        }
      }
      steel(x, 2.25, z, 1.248, 0.26, 1.046, iron)
      steel(x, 2.48, z, 0.74, 0.68, 0.73, yellow)
      for (const side of sides) {
        steel(x, 1.16, z + side * 0.544, 0.89, 0.144, 0.043, iron)
        for (const t of sides) steel(x + side * 0.49, 0.304, z + t * 0.38, 0.115, 0.07, 0.115, zinc, pipe)
      }
      steel(x, 2.58, z, 0.775, 0.127, 0.78, black)
      steel(x, 2.38, z, 1.18, 0.174, 0.94, iron)
      steel(x, 2.48, z, 1.07, 0.105, 0.72, 0x986639)
    }
    if (type === 'toolbox') {
      steel(x, h * 0.5, z, w, h, d, orange)
      for (const s of sides) {
        for (let j = 0; j < 5; j++) {
          const y = 0.26 + j * 0.2
          steel(x, y, z + s * d * 0.5, w - 0.146, 0.189, 0.038, 0x99311d)
          steel(x, y + 0.049, z + s * (d * 0.5 + 0.013), w - 0.25, 0.03, 0.051, zinc)
        }
      }
      for (const y of [0.087, h - 0.039]) steel(x, y, z, w + 0.017, 0.108, d + 0.017, iron)
    }
  }
}
