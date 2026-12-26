import { column, plume } from './exhaust.mjs'
import { markings } from './chiller.mjs'
import { patrol } from './ski-patrol.mjs'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { props } from './props.mjs'
import { siding } from './panels.mjs'
import { firs } from './firs.mjs'
import { observatory } from './observatory.mjs'
import { gondola } from './gondola.mjs'
import { snow } from './snow.mjs'

const round = new RoundedBoxGeometry(1, 1, 1, 1, 0.145)
const tube = new T.CylinderGeometry(0.5, 0.5, 1, 12)
const post = new T.CylinderGeometry(0.5, 0.5, 1, 32)
const white = 0xeaf4ff,
  slate = 0x36383a,
  dark = 0x262529,
  zinc = 0x878f94,
  pine = 0x69422e
const half = Math.PI / 2,
  sides = [-1, 1]

// Ski patrol bases, lift machinery and the original Summit observatory use
// the same cover footprints as navigation, aiming and the minimap.
export function alpine(root, index, blocks, surfaces, pack, mobile, place = props(root, true), texture) {
  const wood = pack(root, true, surfaces.wood)
  const steel = pack(root, true, surfaces.steel)
  const wall = pack(root, true, surfaces.wall)
  const paint = pack(root, true)
  const far = pack(root, false)
  const panel = siding(root, 'rescue.webp', 3, 3, 0.04)
  const tree = firs(root, panel.map, mobile, 4937 + index, true)
  const accent = [0xd65223, 0xc63021, 0x146483, 0xd0501a, 0xab231b, 0xdf711e][index]
  let seed = 183284 + index * 923
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const cap = (x, y, z, w, d, h = 0.18) => paint(x, y, z, w, h, d, white, round)
  snow(root, blocks, index, surfaces, pack, mobile)
  if (index === 0) observatory(root, pack, texture, { steel }, place, blocks)
  else if (index !== 5) gondola(root, pack, steel, accent, [-1, -10, -4.5, 3, 10][index])

  function refuge({ x, z, w, d, h }, n, remote = false) {
    const garage = (n + index) % 2 === 0
    const ridge = garage ? 0.78 : 1.22,
      eaves = 0.44
    const pitch = Math.atan2(ridge, w / 2),
      length = (w / 2 + eaves) / Math.cos(pitch)
    const lower = h * 0.51
    const body = remote ? far : wood
    body(x, h / 2, z, w - 0.025, h, d - 0.025, pine)
    wall(x, 0.24, z, w + 0.063, 0.49, d + 0.063, slate)
    for (const s of sides) {
      const yaw = s === 1 ? 0 : Math.PI,
        xs = x + (s * w) / 2,
        zs = z + (s * d) / 2
      panel(garage ? 3 : s === 1 ? 0 : 2, x, lower * 0.5 + 0.08, zs, w, lower - 0.16, yaw)
      panel(garage ? (s > 0 ? 5 : 4) : s > 0 ? 0 : 2, xs, lower * 0.5 + 0.08, z, d, lower - 0.16, s * half)
      panel(1, x, (lower + h) / 2, zs, w, h - lower, yaw)
      panel(1, xs, (lower + h) / 2, z, d, h - lower, s * half)
      for (const t of sides) body(xs, h / 2, z + t * d * 0.5, 0.15, h, 0.15, dark)
      body(x, lower, zs, w + 0.24, 0.19, 0.25, dark)
      body(xs, lower, z, 0.25, 0.19, d + 0.24, dark)
      body(x, h, zs, w + 0.12, 0.16, 0.22, slate)
      for (let k = -7; k <= 7; k++) {
        const height = ridge * (1 - Math.abs(k) / 7.5)
        body(
          x + (k * w) / 15,
          h + height * 0.5,
          zs,
          w / 15,
          height + 0.06,
          0.116,
          k % 3 === 0 ? 0x55382a : pine,
        )
      }
      const rx = x + s * (w / 2 + eaves) * 0.5,
        ry = h + ridge - 0.5 * Math.sin(pitch) * length
      body(rx, ry, z, length, 0.19, d + 0.92, dark, undefined, 0, 0, -s * pitch)
      paint(rx, ry + 0.17, z, length + 0.1, 0.29, d + 1.02, white, round, 0, 0, -s * pitch)
      if (remote) continue
      for (const t of sides) {
        wood(rx, ry, z + t * (d / 2 + 0.45), length, 0.23, 0.14, pine, undefined, 0, 0, -s * pitch)
        wood(x + t * w * 0.39, lower - 0.23, zs + s * 0.24, 0.107, 0.73, 0.13, pine, undefined, s * 0.78)
      }
      wood(x, lower, zs + s * 0.36, w * 0.94, 0.17, 0.86, garage ? slate : pine)
      wood(xs + s * 0.048, lower + 0.56, z, 0.17, 0.108, d * 0.96, pine)
      cap(xs + s * 0.073, lower + 0.65, z, 0.21, d * 0.96, 0.093)
      for (const t of sides) {
        wood(xs + s * 0.069, lower + 0.11, z + d * t * 0.393, 0.21, 0.33, 0.12, slate)
        const off = z + t * d * 0.46
        steel(xs + s * 0.114, h * 0.5, off, 0.09, h - 0.12, 0.09, zinc, tube)
        for (let k = 1; k <= 3; k++) steel(xs + s * 0.11, k * h * 0.246, off, 0.14, 0.052, 0.14, slate, tube)
      }
      cap(x, lower + 0.123, zs + s * 0.36, w * 0.96, 0.9, 0.13)
      // Upper timber balcony and rail under the eave.
      if (!garage || s === -1) {
        for (let k = -5; k <= 5; k++)
          wood(x + k * w * 0.084, lower + 0.52, zs + s * 0.73, 0.057, 0.91, 0.067, pine)
        wood(x, lower + 1, zs + s * 0.73, w * 0.93, 0.128, 0.13, dark)
        cap(x, lower + 1.073, zs + s * 0.73, w * 0.95, 0.14, 0.07)
      }
      for (let j = -3; j <= 3; j++) {
        const y = h - 0.22 - Math.sin(pitch) * eaves
        wood(
          x + s * (w / 2 + 0.19),
          y,
          z + j * d * 0.154,
          0.55,
          0.105,
          0.11,
          pine,
          undefined,
          0,
          0,
          -s * pitch,
        )
      }
      steel(x, lower - 0.15, zs + s * 0.44, 1.34, 0.115, 0.13, zinc)
      paint(x, lower - 0.21, zs + s * 0.44, 1.22, 0.058, 0.104, 0xffda8c, undefined, 0, 0, 0, false)
      if (!garage) wall(x, 0.125, zs + s * 0.16, w * 0.6, 0.25, 0.38, slate)
    }
    if (!remote) {
      const px = x + w * 0.24
      steel(px, h + ridge, z - 0.55, 0.34, 2.2, 0.34, zinc, tube)
      steel(px, h + ridge + 1.13, z - 0.55, 0.54, 0.18, 0.54, slate, tube)
      cap(px, h + ridge + 1.26, z - 0.55, 0.51, 0.51, 0.12)
    }
  }

  function equipment({ x, z, w, d, h }, n) {
    const yaw = w > d ? 0 : half
    const length = Math.max(w, d),
      width = Math.min(w, d)
    const sx = Math.sin(yaw),
      sz = Math.cos(yaw)
    const point = (u, y, v) => [x + sz * u + sx * v, y, z - sx * u + sz * v]
    const box = (u, y, v, a, b, c, color) => steel(...point(u, y, v), a, b, c, color, undefined, 0, yaw)
    const main = h < 2 ? 6 : n % 3 === 0 ? 3 : n % 2 === 0 ? 4 : 6
    const plates = Math.ceil(length / 3.75)
    box(0, h * 0.5, 0, length - 0.025, h, width - 0.026, slate)
    for (const s of sides) {
      const a = yaw + (s < 0 ? Math.PI : 0)
      for (let j = 0; j < plates; j++) {
        const pos = ((j + 0.5) / plates - 0.5) * length
        panel(
          plates > 1 && j === 1 ? 4 : main,
          ...point(pos, h / 2, s * width * 0.5),
          length / plates,
          h,
          a,
          { brightness: 1.09 },
        )
      }
      panel(main === 3 ? 5 : 6, ...point(s * length * 0.5, h / 2, 0), width, h, a + half)
      for (const t of sides)
        box(s * (length / 2 - 0.03), h / 2, t * (width / 2 - 0.03), 0.132, h, 0.139, slate)
      for (const y of [0.138, h - 0.11]) box(0, y, (s * width) / 2, length, 0.119, 0.112, zinc)
      if (h > 2) {
        for (let k = 0; k < 6; k++)
          box(s * (length / 2 + 0.053), 0.39 + k * 0.303, 0, 0.085, 0.041, 0.52, zinc)
        for (const t of sides)
          box(s * (length / 2 + 0.068), h * 0.458, t * 0.263, 0.063, h * 0.81, 0.054, slate)
        box(0, h - 0.073, s * (width / 2 + 0.03), length * 0.83, 0.093, 0.062, accent)
      }
    }
    cap(x, h + 0.04, z, w + 0.13, d + 0.13, 0.189)
  }
  function cylinder({ x, z, w, d, h }) {
    const wide = w > d
    for (const s of sides) {
      const px = x + (wide ? w * s * 0.235 : 0),
        pz = z + (wide ? 0 : d * s * 0.235)
      const dia = Math.min(w, d, Math.max(w, d) * 0.476)
      steel(px, h * 0.48, pz, dia, h * 0.91, dia, 0x8a9196, post)
      for (const y of [0.19, h * 0.58, h * 0.8, h * 0.91])
        steel(px, y, pz, dia + 0.067, 0.075, dia + 0.067, slate, post)
      steel(px, h * 0.689, pz, dia + 0.04, h * 0.18, dia + 0.04, accent, post)
      paint(px, h * 0.956, pz, dia + 0.1, 0.16, dia + 0.1, white, post)
      steel(px, h + 0.142, pz, 0.09, 0.38, 0.09, slate, tube)
    }
    steel(x, h + 0.32, z, wide ? w * 0.48 : 0.09, 0.094, wide ? 0.09 : d * 0.48, zinc)
    wall(x, 0.116, z, w + 0.08, 0.232, d + 0.08, slate)
  }
  function beacon({ x, z, w, d, h }) {
    equipment({ x, z, w, d, h }, 3)
    for (const s of sides) steel(x + s * 0.53, h + 2.12, z, 0.098, 4.33, 0.098, zinc, tube)
    for (let i = 0; i < 5; i++)
      steel(
        x,
        h + 0.44 + i * 0.84,
        z,
        0.085,
        1.38,
        0.081,
        i % 2 ? accent : zinc,
        undefined,
        0,
        0,
        i % 2 ? 0.9 : -0.9,
      )
    steel(x, h + 4.35, z, 1.25, 0.097, 0.114, slate)
    steel(x, h + 5.32, z, 0.077, 1.95, 0.077, dark, tube)
    paint(x, h + 6.31, z, 0.17, 0.191, 0.17, 0xff4210, tube, 0, 0, 0, false)
  }
  function rock({ x, z, w, d, h }) {
    const pieces = Math.ceil(Math.max(w, d) / 3.78)
    for (let k = 0; k < pieces; k++) {
      const t = (k + 0.5) / pieces - 0.5
      place(
        'namaqualand_boulder_04',
        x + (w > d ? w * t : 0),
        -0.23,
        z + (d > w ? d * t : 0),
        (w * 1.08) / (w > d ? pieces : 1),
        h + 0.29,
        (d * 1.08) / (d > w ? pieces : 1),
        random() * 0.26 + k * Math.PI,
        true,
      )
    }
  }
  if (index === 1) {
    const clock = (root.userData.sceneryTime = { value: 0 })
    const steam = plume(clock, 0xd0dce8)
    root.userData.surfaces.push(steam)
    const exhaust = pack(root, false, steam)
    for (const o of blocks)
      if (o.type === 'tower' && o.w > 3) exhaust(o.x, o.h + 0.53, o.z, 1, 1, 1, 0xffffff, column)
    exhaust.end()
  }
  const marks = blocks.some((o) => o.type === 'barrier') ? markings(root, texture) : null
  const detail = patrol(root, index, { steel, wall, paint, panel, cap, tube, round, accent, marks })
  for (const [n, o] of blocks.slice(4).entries()) {
    const { x, z, w, h, d, type } = o
    if (o.lab || detail(o)) continue
    if (type === 'station' || type === 'relay') {
      if (index !== 0) (type === 'station' ? refuge : beacon)(o, n)
    } else if (type === 'tower') tree(x, z, w / 2, h, true)
    else if (type === 'crate') {
      if (n % 4 === 0) {
        place('wooden_military_crate', x, -0.04, z, w, h, d, 0, true)
        cap(x, h - 0.012, z, w * 0.98, d * 0.96, 0.135)
      } else if (n % 4 === 1) equipment(o, n)
      else rock(o)
    } else if (type === 'red' || (n + index) % 4 === 0) rock(o)
    else if (n % 4 === 1) cylinder(o)
    else equipment(o, n)
  }
  for (const s of sides)
    for (const across of [false, true]) {
      const edge = across ? 17 : 22,
        span = across ? 44 : 34,
        count = across ? 14 : 11
      const step = span / count
      const yaw = across ? (s === 1 ? Math.PI : 0) : -s * half
      const at = (u, y, v) => (across ? [u, y, s * (edge + v)] : [s * (edge + v), y, u])
      for (let j = 0; j < count; j++) {
        const u = step * (j + 0.5) - span / 2
        const height = 1.08 + random() * 0.55
        wall(...at(u, height / 2, 0.29), step, height, 0.52, slate, undefined, 0, yaw)
        panel(8, ...at(u, height / 2, 0), step, height, yaw)
        paint(...at(u, height + 0.049, 0.22), step + 0.04, 0.18, 0.59, white, round, 0, yaw)
        steel(...at(u - step / 2, 1.18, 0.23), 0.137, 2.4, 0.137, slate)
        for (const y of [1.74, 2.12]) steel(...at(u, y, 0.25), step, 0.063, 0.068, accent, undefined, 0, yaw)
        if (j % 3 === 0) steel(...at(u - step / 2, 2.45, 0.23), 0.14, 0.35, 0.14, accent)
        if (index === 0 && (across ? u * s < -6 : u * s < 3)) continue
        if (index !== 5 && (j + index) % 4 === 0) continue
        const [px, , pz] = at(u, 0, 3.9 + random() * 5)
        tree(px, pz, 0.29 + random() * 0.39, 5.4 + random() * 8.3)
        if (j % 4 === 1) {
          place('namaqualand_cliff_01', ...at(u, -3.5, 12), 15, 7.7 + random() * 5, 11, yaw)
        }
      }
    }
  if (index !== 0)
    for (const s of sides) {
      refuge({ x: s * 12, z: s * 24, w: 7, d: 5.8, h: 6.3 }, index, true)
    }
  tree.finish()
  marks?.finish()
  panel.finish()
  for (const batch of [wood, wall, steel, paint, far]) batch.end()
  root.userData.ready = Promise.all([root.userData.ready, place.finish()])
}
