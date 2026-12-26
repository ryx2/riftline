import { rescue, yardPaint } from './rescue.mjs'
import { portLandmarks } from './terminal.mjs'
import { causeway, reservoir, portal, portSigns } from './quay.mjs'
import { dockLoads } from './freight.mjs'
import * as T from 'three'
import { siding } from './panels.mjs'

const iron = 0x414549,
  soot = 0x222932,
  zinc = 0x92948e,
  ivory = 0xd0cbb7,
  oxide = 0xb14d29,
  yellow = 0xd89324
const paint = [0x8f372a, 0x304e70, 0xce8827, 0x387775, 0xb7b4a8]
const colors = [
  [1, 0, 3, 4],
  [0, 2, 1, 3, 4],
  [4, 3, 1],
  [2, 0, 4],
  [1, 4, 0, 2],
]
const slim = new T.CylinderGeometry(0.5, 0.5, 1, 10)
const tank = new T.CylinderGeometry(0.5, 0.5, 1, 24)
const sides = [-1, 1]
const half = Math.PI / 2

// Port buildings and loads share the simulator's footprints. Two texture
// sheets cover everything from shipping seals to the quay retaining wall.
export function harbor(scene, index, blocks, batches, far, mobile, place) {
  const pipe = index === 25 || index === 24 ? tank : slim
  const steel = batches.steel
  const cargo = siding(scene, 'containers.webp', 3, 3, 0.21)
  const panel = siding(
    scene,
    'dockyard.webp',
    3,
    3,
    0.13,
    index !== 21 ? (image) => portSigns(image, index) : yardPaint,
  )
  let seed = index * 713
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const palette = colors[index - 21]
  const pick = () => palette[Math.floor(random() * palette.length)]
  const accent = [oxide, yellow, 0x287076, 0xd2891d, 0x376187][index - 21]
  function load(x, y, z, w, h, d, color, near = false) {
    const length = Math.max(w, d),
      width = Math.min(w, d),
      angle = w > d ? 0 : half
    const draw = near ? steel : far
    const shade = paint[color]
    draw(x, y + h / 2, z, w - 0.025, h - 0.02, d - 0.025, shade)
    const brightness = 1.14 + random() * 0.28
    for (const s of sides) {
      const a = angle + (s < 0 ? Math.PI : 0)
      const sx = Math.sin(a),
        sz = Math.cos(a)
      cargo([0, 1, 2, 6, 7][color], x + (sx * width) / 2, y + h / 2, z + (sz * width) / 2, length, h, a, {
        folds: near ? Math.round(length * (mobile ? 2.25 : 3)) : 0,
        brightness,
      })
      const px = x + (sz * length) / 2,
        pz = z - (sx * length) / 2
      cargo([3, 4, 5, 8, 4][color], px, y + h / 2, pz, width, h, a + half, { brightness })
      if (!near) continue
      for (const t of sides) {
        draw(
          px - sz * 0.05 + sx * t * (width / 2 - 0.023),
          y + h / 2,
          pz + sx * 0.05 + sz * t * (width / 2 - 0.023),
          0.115,
          h,
          0.115,
          shade,
        )
        for (const dy of [0.082, h - 0.082]) {
          draw(
            px + sx * t * (width / 2 - 0.071),
            y + dy,
            pz + sz * t * (width / 2 - 0.071),
            0.156,
            0.145,
            0.157,
            iron,
          )
        }
      }
      // Hinges, locking bars and handles stand proud of the door.
      for (const u of [-0.34, -0.115, 0.115, 0.34]) {
        const bx = px + sz * 0.025 + sx * width * u,
          bz = pz - sx * 0.025 + sz * width * u
        draw(bx, y + h / 2, bz, 0.039, h - 0.18, 0.039, zinc, pipe)
        draw(bx + sx * 0.087, y + h * 0.41, bz + sz * 0.087, 0.25, 0.05, 0.067, iron, undefined, 0, a + half)
      }
    }
    if (near) for (const dy of [0.055, h - 0.055]) draw(x, y + dy, z, w + 0.083, 0.11, d + 0.083, shade)
  }
  const pallet = dockLoads(scene, batches, panel, mobile, place)
  function warehouse({ x, z, w, h, d, type, pitch: roofPitch }) {
    const shed = w > 6,
      tower = type === 'station' && !shed
    const pitch = roofPitch ?? (shed ? 0.18 : 0.07),
      rise = w * 0.5 * Math.tan(pitch)
    batches.wall(x, h / 2, z, w - 0.024, h, d - 0.024, 0x8f8980)
    for (const s of sides) {
      const a = s < 0 ? Math.PI : 0
      const pz = z + (s * d) / 2,
        px = x + (s * w) / 2
      panel(2, x, h / 2, pz, w, h, a, { folds: Math.round(w * 3), rise })
      panel(2, px, h / 2, z, d, h, s * half, { folds: Math.round(d * 3) })
      panel(4, px + s * 0.051, 1.39, z, d - 0.06, 2.78, s * half)
      if (tower || shed) panel(1, px + s * 0.051, h - 0.83, z, d - 0.06, 1.14, s * half)
      if (shed) {
        for (const j of [-1, 0, 1]) {
          const dx = x + (j * w) / 3
          panel(j === 0 ? 0 : s * j < 0 ? 3 : 5, dx, 1.53, pz + s * 0.056, w / 3 - 0.09, 3.06, a)
          panel(1, dx, 3.77, pz + s * 0.053, w / 3 - 0.14, 0.98, a)
        }
        for (const j of [-1, 1]) steel(x + (j * w) / 6, 1.66, pz + s * 0.118, 0.14, 3.32, 0.21, iron)
      } else {
        panel(tower ? 3 : 5, x, 1.46, pz + s * 0.051, w - 0.09, 2.92, a)
        if (tower) {
          panel(1, x, h - 0.83, pz + s * 0.055, w - 0.14, 1.14, a)
          steel(x, h - 1.48, pz + s * 0.15, w + 0.5, 0.125, 0.45, accent)
        }
      }
      for (const t of sides) {
        steel(px, h / 2, z + (t * d) / 2, 0.18, h, 0.19, accent)
        steel(px - s * 0.2, h / 2, z + t * (d / 2 + 0.112), 0.108, h, 0.108, zinc, pipe)
      }
      steel(
        x + s * (w / 4 + 0.1),
        h + rise / 2,
        z,
        (w / 2 + 0.4) / Math.cos(pitch),
        0.135,
        d + 0.66,
        iron,
        undefined,
        0,
        0,
        -s * pitch,
      )
      steel(x, h - 0.156, pz + s * 0.082, w + 0.21, 0.204, 0.17, accent)
      if (shed || tower) {
        steel(x, 3.15, pz + s * 0.22, 2.3, 0.13, 0.53, soot)
        far(x, 3.081, pz + s * 0.37, 1.66, 0.044, 0.098, 0xffeac5, undefined, 0, 0, 0, false)
      }
    }
    steel(x, 0.1, z, w + 0.18, 0.2, d + 0.18, iron)
    if (tower || type === 'relay') {
      const y = h + rise
      for (const s of sides) {
        far(x + s * 0.33, y + 1.45, z, 0.068, 3, 0.068, zinc)
        for (let j = 0; j < 3; j++)
          far(x, y + j + 0.46, z, 0.061, 1.17, 0.061, iron, undefined, 0, 0, s * 0.6)
      }
      far(x, y + 2.95, z, 0.91, 0.24, 0.43, iron)
      far(x, y + 3.82, z, 0.036, 1.52, 0.036, soot)
      far(x, y + 4.62, z, 0.13, 0.18, 0.13, 0xff410f, undefined, 0, 0, 0, false)
    }
  }
  function quay({ x, z, w, h, d }) {
    const a = x ? -Math.sign(x) * half : z > 0 ? Math.PI : 0
    const length = Math.max(w, d),
      count = Math.round(length / 4.4)
    batches.wall(x, h / 2, z, w, h, d, 0x827d71)
    const px = x + Math.sin(a) * 1.016,
      pz = z + Math.cos(a) * 1.016
    for (let j = 0; j < count; j++) {
      const delta = ((j + 0.5) / count - 0.5) * length
      const cx = px + delta * Math.cos(a),
        cz = pz - delta * Math.sin(a)
      panel(j % 5 === 1 ? 5 : j % 5 === 3 ? 0 : 4, cx, h / 2, cz, length / count, h, a, { brightness: 1.25 })
      steel(
        cx - (Math.cos(a) * length) / count / 2,
        h / 2,
        cz + (Math.sin(a) * length) / count / 2,
        0.19,
        h + 0.15,
        0.19,
        iron,
      )
      if (j % 5 === 3) steel(cx, h, cz, 4.7, 0.19, 0.56, accent, undefined, 0, a)
    }
    steel(x, h, z, w + 0.12, 0.17, d + 0.12, iron)
  }
  const landmark = portLandmarks(scene, index, steel, far, pipe, panel, load)
  if (index === 21) rescue(scene, blocks, steel, far, pipe, panel, mobile)
  let n = 0
  for (const o of blocks) {
    if (o.type === 'wall') quay(o)
    else if (o.slipway || o.type === 'catwalk' || landmark(o)) continue
    else if (o.type === 'tower') reservoir(o, steel, pipe, panel)
    else if (o.type === 'portal') portal(o, steel, pipe, panel)
    else if (o.type === 'support' || o.type === 'cab') continue
    else if (o.type === 'deck' || o.type === 'bulwark') causeway(o, batches)
    else if (o.type === 'crate') pallet(o, n++)
    else if (o.type === 'station' || o.type === 'relay') warehouse(o)
    else load(o.x, 0, o.z, o.w, o.h, o.d, pick(), true)
  }
  // A ship-to-shore crane in local boom coordinates. Twin trusses, cables
  // and the counterweight share the same instanced draw as distant fittings.
  function gantry(x, z, angle, height, color, hook) {
    const sn = Math.sin(angle),
      cs = Math.cos(angle)
    function beam(x0, y0, x1, y1, offset, r, depth, tint = color) {
      const u = (x0 + x1) / 2
      far(
        x + u * cs + offset * sn,
        (y0 + y1) / 2,
        z - u * sn + offset * cs,
        Math.hypot(x1 - x0, y1 - y0),
        r,
        depth,
        tint,
        undefined,
        0,
        angle,
        Math.atan2(y1 - y0, x1 - x0),
      )
    }
    const y = height
    for (const s of sides) {
      const u = s * 1.55
      for (const t of sides) {
        beam(t * 5, 0, t * 2.7, y, u, 0.74, 0.58)
        beam(t * 4.4, 3, t * 1.2, y - 1, u, 0.28, 0.34)
        beam(t * 2.7, y, 0.15, y + 8, u, 0.42, 0.43)
        beam(0, y + 7.9, t * 10, y + 1, u, 0.093, 0.092, soot)
      }
      beam(0, y + 7.9, 19, y + 1, u, 0.08, 0.08, soot)
      beam(-11, y, 20, y, u, 0.48, 0.43)
      beam(-11, y + 1, 20, y + 1, u, 0.14, 0.18)
      beam(-11, y + 1.67, 20, y + 1.67, u, 0.046, 0.046, zinc)
      for (let j = 0; j < 31; j++) {
        beam(j - 11, y + (j % 2), j - 10, y + 1 - (j % 2), u, 0.12, 0.15)
        if (j % 2 === 0) beam(j - 11, y + 1, j - 11, y + 1.67, u, 0.052, 0.052, zinc)
      }
      beam(-4.3, y * 0.43, 4.3, y * 0.43, u, 0.55, 0.48)

      if (hook) for (const t of sides) beam(11 + t * 0.84, y, 11 + t * 1.8, y - 5, s, 0.049, 0.048, soot)
    }
    beam(-1.21, y + 7.98, 1.21, y + 7.98, 0, 0.61, 3.72)
    beam(-10.6, y - 0.9, -6, y - 0.9, 0, 2.3, 3.6, ivory)
    beam(-11, y - 2.1, -5, y - 2.1, 0, 0.21, 4, soot)
    for (let i = 0; i < 9; i++) beam(-9 + i * 3.5, y, -8.8 + i * 3.5, y, 0, 0.48, 3.4)
    beam(3, y - 1.7, 5, y - 1.7, 0, 2.2, 2.8, ivory)
    beam(2.94, y - 1.53, 5.11, y - 1.53, 0, 1.1, 2.91, 0x264153)
    for (let i = 0; i < 4; i++) beam(3 + i * 0.63, y - 2.2, 3 + i * 0.63, y - 0.85, 0, 0.068, 2.95, ivory)
    if (hook) {
      beam(8.6, y - 5, 13.4, y - 5, 0, 0.53, 2.36, yellow)
      const across = Math.abs(cs) > 0.5
      load(x + 11 * cs, y - 7.58, z - 11 * sn, across ? 5.6 : 2.4, 2.4, across ? 2.4 : 5.6, pick())
    }
  }
  const mirror = index % 2 ? 1 : -1
  gantry(-10 * mirror, -30, mirror === 1 ? 0 : Math.PI, 16, oxide, true)
  gantry(32, -5, -half, 19, 0xcc6a32, false)
  gantry(8 * mirror, 36, mirror === 1 ? Math.PI : 0, 15, accent, true)
  gantry(-36, 8, half, 18, oxide, false)
  // Stagger the skyline between the cranes. Leave a gap at the berth.
  for (const s of sides) {
    for (let i = -3; i <= 3; i++) {
      const layers = 1 + Math.floor(random() * 3)
      if (i === mirror && s === 1) continue
      for (let j = 0; j < layers; j++) load(i * 6.19, j * 2.52, s * 21, 6.1, 2.51, 2.49, pick())
    }
    for (let i = -2; i <= 2; i++) {
      const layers = 1 + Math.floor(random() * 3)
      for (let j = 0; j < layers; j++) load(s * 25.5, j * 2.52, i * 6.19, 2.49, 2.51, 6.1, pick())
    }
  }
  function vessel(x, z) {
    far(x, 2, z, 43, 5, 8, soot)
    far(x, 4.54, z, 43, 0.39, 8.16, oxide)
    far(x, 8.25, z, 7.7, 7.5, 6.5, ivory)
    for (let j = 0; j < 4; j++) {
      const y = 6 + j * 1.84
      far(x, y, z, 8.12, 0.2, 7, iron)
      for (let k = -2; k <= 2; k++) far(x + k * 1.39, y + 0.64, z, 0.64, 0.62, 6.59, soot)
    }
    far(x, 12, z, 11, 1.6, 7.21, ivory)
    far(x, 12.31, z, 11.12, 0.88, 7.35, 0x293d43)
    for (let i = -5; i <= 5; i++) far(x + i, 12.31, z, 0.11, 0.95, 7.43, ivory)
    far(x, 12.94, z, 11.61, 0.35, 7.8, iron)
    for (const s of sides) {
      far(x + s * 2.6, 14.29, z, 0.094, 3.6, 0.094, zinc)
      steel(x + s * 2.6, 15.57, z, 0.78, 0.67, 0.78, ivory, pipe)
      far(x + s * 2.6, 16.25, z, 1.39, 0.15, 0.17, iron)
    }
    far(x, 16.11, z, 0.18, 6.5, 0.18, ivory)
    for (let i = 0; i < 3; i++) far(x, 15 + i * 1.25, z, 4.35 - i, 0.16, 0.24, ivory)
  }
  vessel(mirror * 6, 28)
  if (index === 25) {
    // Refinery beyond the tank farm. Keep the horizon below the crane booms.
    for (let i = -4; i <= 4; i++) {
      const x = i * 6,
        h = 8 + ((i * i * 5 + 1) % 7),
        z = -34 + Math.cos(i * 5) * 3
      far(x, 4, z, 6, 8, 6, 0x828181)
      steel(x, h / 2, z, 3.6, h, 3.6, 0xbdb9b2, pipe)
      steel(x, h - 0.73, z, 3.7, 0.84, 3.7, oxide, pipe)
      for (let j = 0; j < 3; j++) {
        far(x + j * 0.71, h + 1, z, 0.34, 3 + j, 0.34, iron)
        far(x + j * 0.71, h + 2 + j * 0.5, z, 0.36, 0.4, 0.36, oxide)
      }
      for (let j = 0; j < 3; j++) far(x, 8.35 + j * 0.59, -29, 6.2, 0.24, 0.27, j === 1 ? oxide : iron)
      far(x, 6, -29, 0.33, 8, 0.38, iron)
    }
  }
  for (const x of [-22.6, 22.6])
    for (const z of [-16, 16]) {
      const y = 9 + random() * 2
      steel(x, y / 2, z, 0.14, y, 0.14, zinc, pipe)
      far(x, y, z, 2.26, 0.98, 0.24, soot)
      for (let k = -1; k <= 1; k++)
        for (const s of sides) far(x + k * 0.7, y + 0.226 * s, z, 0.59, 0.36, 0.29, 0xf3e9c7)
    }
  // Flat debris at the edges, below the collision envelope.
  for (const o of blocks.slice(4)) {
    // Scatter once per carriage, not once per frame and shelf.
    if (o.base || (o.mail && (o.type !== 'deck' || o.gz))) continue
    for (let i = 0; i < (mobile && index === 22 ? 5 : 12); i++) {
      const x = o.x + (random() - 0.5) * (o.w + 0.52)
      const z = o.z + (random() < 0.5 ? -1 : 1) * (o.d / 2 + 0.05 + random() ** 2 * 0.72)
      const w = random() ** 3 * 0.141 + 0.026
      far(
        x,
        0.003,
        z,
        w,
        0.008,
        w * 0.62,
        random() < 0.14 ? 0x988d6e : 0x403932,
        undefined,
        0.07,
        random() * 6,
        0.09,
      )
    }
  }
  pallet.finish()
  cargo.finish()
  panel.finish()
}

// Paint into the existing contact layer to keep lane detail off the draw list.
export function apron(ctx, random) {
  ctx.save()
  ctx.fillStyle = '#221e19'
  for (let x = -21; x < 22; x += 4.2) {
    ctx.globalAlpha = 0.53
    ctx.fillRect(x, -18, 0.047, 36)
    for (let z = -18; z <= 18; z += 4.5) {
      ctx.globalAlpha = 0.55
      ctx.fillRect(x, z, 4.2, 0.045)
      ctx.globalAlpha = random() * 0.122
      ctx.fillRect(x, z, 4.2, 4.5)
      if (random() > 0.58) continue
      ctx.globalAlpha = 0.36
      let px = x + random() * 3,
        pz = z
      for (let j = 0; j < 13; j++) {
        px += random() * 0.166 - 0.08
        ctx.fillRect(px, pz, 0.067, 0.113)
        pz += 0.105
      }
    }
  }
  for (const s of sides) {
    ctx.fillStyle = '#0e1213'
    ctx.globalAlpha = 0.68
    ctx.fillRect(s * 16 - 0.16, -17, 0.32, 34)
    ctx.fillStyle = '#99978e'
    for (let j = -17; j < 17; j += 0.125) ctx.fillRect(s * 16 - 0.15, j, 0.3, 0.048)
    ctx.fillStyle = '#ffbb45'
    ctx.globalAlpha = 0.58
    for (let i = -22; i < 22; i += 1.85) ctx.fillRect(i, s * 3.4, 1.11, 0.145)
    for (let j = -16; j < 16; j += 7) {
      ctx.save()
      ctx.translate(s * 18, j)
      ctx.rotate(s * half)
      ctx.font = 'bold 1.36px Arial'
      ctx.fillText('0' + (1 + Math.floor((j + 16) / 7)), -0.86, 0.91)
      ctx.rotate(-0.7)
      for (let i = 0; i < 6; i++) ctx.fillRect(i * 0.46 - 1.4, -2.4 - i * 0.46, 0.19, 1.3)
      ctx.restore()
    }
  }
  // Chips and gaps in the paint expose the original aggregate.
  ctx.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < 3700; i++) {
    ctx.globalAlpha = random() * 0.7
    ctx.fillRect(random() * 44 - 22, random() * 34 - 17, 0.046 + random() * 0.27, 0.09)
  }
  ctx.restore()
}
