import { gallery } from './gallery.mjs'
import * as T from 'three'
import { props } from './props.mjs'
import { courtyard, shade } from './redoubt.mjs'
import { siding } from './panels.mjs'

const sides = [-1, 1],
  half = Math.PI / 2
const pipe = new T.CylinderGeometry(0.5, 0.5, 1, 12)
const stone = 0xaf815a,
  bone = 0xd2b48a,
  iron = 0x443b35,
  lumber = 0x674329
const palette = [0x166961, 0xae4125, 0x38556c, 0xd58528, 0x8c3d31]

export function badlands(root, index, blocks, surfaces, pack, mobile, place = props(root)) {
  courtyard(root, blocks, surfaces.floor, pack, false)
  const wall = pack(root, true, surfaces.wall)
  const wood = pack(root, true, surfaces.wood)
  const metal = pack(root, true, surfaces.steel)
  const far = pack(root, false)
  const panel = siding(root, 'kasbah.webp', 3, 3, 0)
  let seed = 213443 + index * 541
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const pick = (a) => a[Math.floor(random() * a.length)]
  const accent = palette[index - 6]
  const windowTiles = [1, 3, 7, 1, 7]
  // Build the walls in local coordinates with +Z facing out into the lane.
  function front(x, z, width, yaw, base, height, tile, near, tint) {
    const sx = Math.sin(yaw),
      sz = Math.cos(yaw)
    const point = (u, y, v) => [x + u * sz + v * sx, base + y, z - u * sx + v * sz]
    const box = (batch, u, y, v, w, h, d, color, tilt = 0) =>
      batch(...point(u, y, v), w, h, d, color, undefined, 0, yaw, tilt)
    panel(tile, ...point(0, height / 2, 0), width, height, yaw, { brightness: 0.9 + random() * 0.27, tint })
    if (!near) return
    const e = width / 2
    if (tile === 1 || tile === 7) {
      box(wall, 0, height * 0.29, 0.055, width * 0.89, 0.084, 0.17, stone)
      if (tile === 7) {
        for (const s of sides)
          box(wood, width * 0.225 * s, height * 0.51, 0.03, 0.05, height * 0.62, 0.07, 0x405555)
      }
    }
    if (tile === 0 || tile === 6 || tile === 2) {
      box(wall, 0, 0.048, 0.081, width * 0.77, 0.095, 0.21, bone)
      const top = height - 0.11
      box(wood, 0, top, 0.09, width * 0.86, 0.14, 0.23, lumber)
      if (tile === 0 || tile === 6) {
        for (let j = -3; j <= 3; j++)
          box(wood, j * width * 0.126, top + 0.074, 0.35, 0.071, 0.082, 0.85, lumber)
        for (let j = 0; j < 8; j++)
          box(wood, 0, top + 0.126, 0.069 + j * 0.095, width * 0.87, 0.055, 0.079, j % 3 ? lumber : stone)
      }
    }
    if (tile === 5 || tile === 4 || tile === 3) {
      const u = (tile === 4 ? -0.39 : 0.41) * width
      metal(...point(u, height * 0.51, 0.07), 0.067, height * 0.98, 0.067, iron, pipe)
      for (const y of [0.27, height - 0.27]) box(metal, u, y, 0.047, 0.14, 0.052, 0.14, iron)
    }
    if (tile === 3 && width > 2) {
      const [px, py, pz] = point(0.15, 1.15, 0.11)
      if (mobile) {
        box(metal, 0.15, 1.48, 0.11, 0.51, 0.66, 0.22, 0x737570)
        box(metal, 0.15, 1.48, 0.23, 0.47, 0.62, 0.031, 0x8f9288)
        for (let j = 0; j < 3; j++) box(metal, 0.15, 1.67 - 0.049 * j, 0.249, 0.29, 0.018, 0.03, iron)
      } else place('power_box_01', px, py, pz, 0.65, 0.78, 0.25, yaw)
    }
    if (tile === 1 && base > 0) {
      // Project a small timber balcony and iron rail beyond the upper storey.
      const span = width * 0.88
      box(wood, 0, 0.15, 0.32, span, 0.13, 0.78, lumber)
      box(metal, 0, 0.96, 0.69, span, 0.042, 0.043, iron)
      for (let i = 0; i <= 10; i++) box(metal, span * (i / 10 - 0.5), 0.56, 0.69, 0.033, 0.8, 0.033, iron)
      for (const s of sides) {
        box(metal, (s * span) / 2, 0.96, 0.35, 0.043, 0.042, 0.68, iron)
        box(wood, s * span * 0.39, 0.02, 0.36, 0.12, 0.18, 0.84, lumber)
      }
    }
    if (base === 0 && tile !== 2 && tile !== 0)
      box(wall, e - 0.065, height * 0.5, 0.026, 0.125, height, 0.115, stone)
  }
  function house(x, z, w, d, h, near, shop) {
    const levels = Math.max(1, Math.round(h / 2.68))
    const tint = pick([0xffffff, 0xffddb9, 0xfff4db, 0xf5e6db])
    const body = near ? wall : far
    body(x, h / 2, z, w - 0.035, h, d - 0.035, stone)
    for (const s of sides) {
      for (const along of [true, false]) {
        const width = along ? w : d
        const count = Math.max(1, Math.round(width / 3.25))
        const span = width / count
        for (let j = 0; j < count; j++) {
          const u = (j + 0.5) * span - width / 2
          for (let level = 0; level < levels; level++) {
            const tile = level
              ? pick(windowTiles)
              : width < 2.4
                ? pick([3, 8])
                : shop && along && j === 0
                  ? 0
                  : pick([2, 3, 4, 5, 6, 1])
            front(
              x + (along ? u : (s * w) / 2),
              z + (along ? (s * d) / 2 : u),
              span,
              along ? (s < 0 ? Math.PI : 0) : s * half,
              (level * h) / levels,
              h / levels,
              tile,
              near,
              tint,
            )
          }
        }
      }
      body(x, h + 0.14, z + s * (d / 2 - 0.07), w, 0.29, 0.14, bone)
      body(x + s * (w / 2 - 0.07), h + 0.14, z, 0.14, 0.29, d, bone)
    }
    body(x, h - 0.04, z, w + 0.18, 0.12, d + 0.18, stone)
    if (!near) {
      if (random() > 0.52) {
        const dx = x + w * 0.16
        far(dx, h + 0.8, z, 1.87, 1.45, 1.84, 0xaa7755)
        far(dx, h + 1.56, z, 2, 0.14, 2, bone)
        far(dx + 0.47, h + 2.41, z, 0.086, 1.86, 0.086, iron)
        far(dx + 0.47, h + 3.26, z, 1.16, 0.043, 0.047, iron)
      }
      return
    }
    if (h < 3) return
    if (random() < 0.54) {
      const px = x + w * 0.14
      metal(px, h + 0.69, z, 1.12, 1.28, 1.12, 0x43565b, pipe)
      for (const y of [0.12, 0.41, 0.69, 1, 1.23]) metal(px, h + y, z, 1.15, 0.044, 1.15, iron, pipe)
      metal(px, h + 1.36, z, 0.48, 0.08, 0.48, iron, pipe)
    } else {
      metal(x, h + 1, z, 0.045, 2.3, 0.045, iron, pipe)
      for (let j = 0; j < 5; j++) metal(x, h + 2.1, z + j * 0.19 - 0.38, 1.37 - j * 0.17, 0.031, 0.035, iron)
      metal(x, h + 2.1, z, 0.037, 0.04, 1.1, iron)
    }
  }
  function cover(o, i) {
    const { x, z, w, d, h } = o
    if (o.type === 'arch' || o.type === 'pier') return
    if (o.type === 'gallery') return gallery(root, o, blocks, wall, wood, metal, pipe, mobile, place)
    if (o.type === 'station' || o.type === 'relay') house(x, z, w, d, h, true, true)
    else if (o.type === 'crate') {
      if (i % 3 === 0) {
        place('wooden_military_crate', x, -0.02, z, w * 0.98, h + 0.02, d, 0.028, true)
      } else if (i % 3 === 1) {
        const count = Math.max(2, Math.round(w / 0.74))
        for (let j = 0; j < count; j++) {
          for (const s of sides)
            place(
              'barrel_03',
              x + w * ((j + 0.5) / count - 0.5),
              -0.01,
              z + s * d * 0.24,
              w / count,
              h * (0.94 + 0.06 * random()),
              d * 0.48,
              random() * 6,
              true,
            )
        }
      } else place('namaqualand_boulder_04', x, -0.17, z, w * 1.07, h + 0.21, d * 1.08, 0.17, true)
    } else if (i % 4 === 0) {
      const n = Math.ceil(Math.max(w, d) / 3.7)
      for (let j = 0; j < n; j++) {
        const t = (j + 0.5) / n - 0.5
        place(
          'namaqualand_boulder_04',
          x + (w > d ? w * t : 0),
          -0.17,
          z + (d > w ? d * t : 0),
          w > d ? (w / n) * 1.13 : w,
          h + 0.27,
          d > w ? (d / n) * 1.13 : d,
          random() * 0.25 + j * Math.PI,
          true,
        )
      }
    } else house(x, z, w, d, h, true, i % 3 === 0)
    for (let j = 0; j < 3; j++) {
      const px = x + (random() - 0.5) * w,
        pz = z + pick(sides) * (d / 2 + random() * 0.3)
      if (!mobile || j === 0) {
        const yaw = random() * 6
        if (!mobile || index !== 6 || i % 2)
          place('namaqualand_stones_01', px, -0.043, pz, 1.28, 0.18, 0.64, yaw)
      }
      if (j === 0) place('grass_medium_01', px, -0.03, pz, 0.84, 0.4, 0.79, random() * 6)
      if (j === 1 && i % 2 === 0) place('shrub_02', px, -0.23, pz, 1.19, 0.98, 0.92, random() * 6)
    }
  }
  blocks.slice(4).forEach(cover)
  for (const s of sides) {
    for (const along of [true, false]) {
      const edge = along ? 17 : 22
      const width = along ? 44 : 34
      const n = along ? 14 : 11
      const span = width / n
      const yaw = along ? (s === 1 ? Math.PI : 0) : -s * half
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) * span - width / 2
        const x = along ? u : edge * s,
          z = along ? edge * s : u
        wall(
          x + (along ? 0 : 0.52 * s),
          1.5,
          z + (along ? 0.52 * s : 0),
          along ? span : 1,
          3,
          along ? 1 : span,
          stone,
        )
        const tile = i % 4 === 0 ? pick([0, 2, 6]) : pick([1, 3, 4, 5, 8])
        front(x, z, span, yaw, 0, 3, tile, true, pick([0xffe4cc, 0xfff8e1, 0xe4cfbb]))
        if (i % 2) place('shrub_02', x, -0.25, z, 1.59, 1.25, 1.22, random() * 6)
        wall(x, 3.04, z, along ? span : 0.45, 0.14, along ? 0.45 : span, bone)
        if (i % 2 === 0) {
          const h = pick([5.8, 6.4, 8.5, 9.6, 11])
          const offset = edge + 4.1 + random() * 4
          house(
            along ? u : offset * s,
            along ? offset * s : u,
            along ? span * 2 : 5,
            along ? 5 : span * 2,
            h,
            false,
            false,
          )
        }
        if (i % 4 === 1)
          place(
            'quiver_tree_01',
            along ? u : (edge + 1.3) * s,
            -0.35,
            along ? (edge + 1.3) * s : u,
            4.5,
            6.8 + random() * 3,
            4.2,
            random() * 6,
          )
      }
    }
    for (const j of [-1, 0, 1])
      place('namaqualand_cliff_01', j * 25, -4, s * 39, 34, 18 + random() * 15, 19, s < 0 ? 0 : Math.PI)
    for (const j of [-1, 1])
      place('namaqualand_cliff_01', s * 42, -4, j * 17, 39, 23 + random() * 12, 21, -s * half)
    const cx = s * [12, 10, 7, 10, 9][index - 6],
      cz = s * [11.6, 6, 7, -8, -5][index - 6]
    // Hang the fabric above the roofline and leave room for its sag.
    const h = Math.max(
      4.6,
      ...blocks
        .filter((o) => Math.abs(cx - o.x) < 4.6 + o.w / 2 && Math.abs(cz - o.z) < 3.1 + o.d / 2)
        .map((o) => o.h + 1.45),
    )
    shade(root, cx, cz, 9, 6, h, s === 1 ? accent : 0xd6985d)
    for (const a of sides)
      for (const b of sides) {
        const height = h + 0.34 * a * b
        const px = cx + a * 4.5,
          pz = cz + b * 3
        wood(px, height / 2, pz, 0.098, height + 0.21, 0.098, lumber, pipe)
        metal(px, height, pz, 0.14, 0.12, 0.14, iron, pipe)
      }
    const line = s * (index === 6 ? 15.3 : 10)
    for (const end of sides) {
      const px = end * 22.5,
        pz = line
      wood(px, 4.28, pz, 0.21, 8.7, 0.21, lumber, pipe)
      for (const y of [7.87, 8.41]) {
        wood(px, y - 0.15, pz, 0.18, 0.16, 1.98, lumber)
        for (const t of [-0.7, 0, 0.7]) metal(px, y, pz + t, 0.16, 0.19, 0.16, iron, pipe)
      }
    }
    for (const offset of [-0.27, 0.27]) {
      for (let i = 0; i < 28; i++) {
        const t = (i + 0.5) / 28
        far(
          (t - 0.5) * 45,
          8.14 - 4.1 * t * (1 - t) + offset,
          line,
          1.64,
          index === 6 ? 0.05 : 0.03,
          index === 6 ? 0.05 : 0.03,
          iron,
          undefined,
          0,
          0,
          (4.1 * (2 * t - 1)) / 45,
        )
      }
    }
  }
  panel.finish()
  for (const batch of [wood, metal, wall, far]) batch.end()
  root.userData.ready = Promise.all([root.userData.ready, place.finish()])
}
