import * as T from 'three'
import { coverPile } from './sawyer.mjs'
import { trestle } from './trestle-plan.mjs'
import { causeway } from './quay.mjs'

const loop = new T.TorusGeometry(0.242, 0.021, 6, 26),
  bulb = new T.SphereGeometry(0.5, 10, 6)
const sides = [-1, 1],
  half = Math.PI / 2
const pine = 0xb08557,
  cedar = 0x815437,
  bark = 0x40291c,
  paint = [0xae3525, 0x277471]
const steelGrey = 0x424749,
  rubber = 0x1e2122,
  copper = 0xba6737,
  cream = 0xf0deba
const { rise: y, roof } = trestle

// Use the same instanced timber, steel and enamel batches as the cabins.
// All coordinates are absolute so the light bake sees the playable geometry.
export function trestleArt({ root, wood, steel, wall, log, sign, boards }) {
  const glow = (x, y, z, w, h, d, c, geo) => steel(x, y, z, w, h, d, c, geo, 0, 0, 0, false)
  const light = (...args) => root.userData.lamps?.push(args)
  function cable(z) {
    const curve = (x) => y + 2.67 + 0.033 * x * x
    for (let j = -10; j < 10; j++) {
      const a = j * 0.43,
        b = a + 0.43,
        u = curve(a),
        v = curve(b)
      steel(
        (a + b) / 2,
        (u + v) / 2,
        z,
        0.022,
        Math.hypot(0.43, v - u) + 0.004,
        0.022,
        rubber,
        log,
        0,
        0,
        Math.atan2(v - u, 0.43) - half,
      )
      if (j % 3 !== 0) continue
      steel(a, u - 0.061, z, 0.075, 0.127, 0.075, rubber, log)
      glow(a, u - 0.166, z, 0.108, 0.148, 0.108, 0xffce85, bulb)
      if (j % 6 === 0) light(a, u - 0.26, z, 0xffb058, 1.35, 2.7)
    }
  }
  function crossing(o) {
    wood(0, y - 0.134, 0, o.w, 0.222, 6, bark)
    for (let j = -33; j <= 33; j++) {
      const w = o.w / 67
      wood(
        j * w,
        y - 0.012,
        0,
        w - 0.007,
        0.024,
        5.99,
        [0x93643d, 0x966940, 0x996d45, 0xa0714c][Math.abs(j) % 4],
      )
    }
    for (const s of sides) {
      cable(s * 2.66)
      wood(0, y - 0.129, s * 2.91, 8.6, 0.248, 0.19, cedar)
      for (const z of [0.77, 2.66]) {
        steel(0, y - 0.168, s * z, 0.117, 8.6, 0.117, steelGrey, log, 0, 0, half)
        for (let j = -3; j <= 3; j++)
          steel(j * 1.12, y - 0.168, s * z, 0.155, 0.11, 0.155, copper, log, 0, 0, half)
      }
      for (let j = -7; j <= 7; j++) wood(j * 0.54, y + 0.003, s * 2.49, 0.38, 0.006, 0.064, 0xe0b263)
    }
  }
  function cache() {
    // Three stacked weatherproof transport cases, held down to the pallet.
    for (const i of [-1, 0, 1]) wood(0.62 * i, y + 0.07, 0, 0.19, 0.14, 1.32, bark)
    wood(0, y + 0.143, 0, 1.56, 0.061, 1.31, pine)
    for (let j = 0; j < 3; j++) {
      const h = y + 0.443 + j * 0.53
      steel(0, h, 0, 1.49, 0.502, 1.254, j === 1 ? 0xae431d : 0x566052)
      for (const v of [-0.218, 0.104, 0.218])
        steel(0, h + v, 0, 1.526, 0.052, 1.29, v === 0.104 ? rubber : steelGrey)
      for (const s of sides) {
        for (let k = -2; k <= 2; k++) steel(s * 0.747, h - 0.056, k * 0.266, 0.04, 0.26, 0.061, steelGrey)
        for (const v of [-0.4, 0.4]) {
          steel(s * 0.751, h + 0.096, v, 0.053, 0.126, 0.098, cream)
          steel(v, h + 0.096, s * 0.644, 0.109, 0.128, 0.032, cream)
        }
        for (const t of sides) steel(0.718 * s, h, 0.605 * t, 0.105, 0.5, 0.096, rubber)
        steel(s * 0.766, h - 0.04, 0, 0.031, 0.143, 0.363, rubber)
        steel(s * 0.789, h - 0.017, 0, 0.032, 0.041, 0.263, 0x8b8981)
        steel(0, h - 0.037, s * 0.635, 0.37, 0.173, 0.03, cream)
        for (let k = -4; k <= 4; k++)
          steel(k * 0.033, h - 0.027, s * 0.654, k % 3 ? 0.01 : 0.025, 0.093, 0.007, rubber)
      }
    }
    coverPile(root, 0, 0, 1.55, 1.015, 0, y + 1.79, 0x676148, 8, (u, top, z) => {
      steel(u, (top + y) / 2, z, 0.08, top - y, 0.026, 0x756b49)
      steel(u, top, z, 0.133, 0.19, 0.05, rubber)
      steel(u, top - 0.041, z, 0.099, 0.059, 0.067, cream)
    })
  }
  function loft(x) {
    const s = Math.sign(x),
      id = +(s > 0)
    wood(x, roof + 0.09, 0, 5.4, 0.18, 6, bark)
    for (let j = -3; j <= 3; j++) wood(x + j * 0.81, roof - 0.077, 0, 0.136, 0.164, 5.8, cedar)
    for (const t of sides) {
      const z = s * t * 1.45
      steel(x, roof - 0.16, z, 1.72, 0.098, 0.31, rubber)
      for (const i of sides) glow(x, roof - 0.23, z + i * 0.065, 1.47, 0.05, 0.076, id ? 0xffdfa6 : 0xb7efff)
      light(x, roof - 0.47, z, id ? 0xffcd86 : 0xbdeaff, 4.75, 4.9)
      const u = s * (7 + t * 2.7),
        v = t === 1 ? s * trestle.offset : 0
      steel(u + s * t * 0.046, y + 2.598, v, 0.103, 0.464, 1.82, rubber)
      sign(6 + id, u + s * t * 0.106, y + 2.6, v, 1.734, 0.414, s * t * half)
      glow(u + s * t * 0.091, y + 2.848, v, 0.19, 0.039, 1.46, 0xffce89)
      light(u + s * t * 0.45, y + 2.41, v, 0xffbd75, 1.74, 3.25)
      const edge = s * t * 2.86
      for (const a of sides) {
        const b = x + a * 1.59
        wood(b, y + 1.56, edge, 0.113, 1.37, 0.355, bark)
        for (let k = 0; k < 5; k++)
          wood(x + a * (1.77 + k * 0.17), y + 1.57, edge + s * t * 0.179, 0.158, 1.25, 0.072, paint[id])
        for (const v of [1.12, 2.02])
          steel(x + a * 2.11, y + v, edge + s * t * 0.229, 0.845, 0.06, 0.037, steelGrey)
      }
      // Climbing lines hang from a steel peg beside the uphill entrance.
      if (t === -1) {
        const hook = s * 9.39
        steel(hook, y + 2.04, -s * 1.57, 0.043, 0.25, 0.043, steelGrey, log, 0, 0, half)
        for (let j = 0; j < 6; j++)
          steel(
            hook - s * 0.034 * j,
            y + 1.63 - j * 0.022,
            -s * 1.57 + 0.025 * Math.sin(j * 7),
            1,
            1.69 + 0.085 * j,
            1,
            id ? 0xe39a30 : 0xd96824,
            loop,
            0,
            half,
            0,
          )
        steel(hook - s * 0.075, y + 1.49, -s * 1.57, 0.315, 0.115, 0.62, steelGrey)
      }
      // The evacuation map and instructions flank the interior bridge doors.
      sign(id, s * 4.595, y + 1.49, t * 2.15, 0.801, 1.143, s * half, { rowsHigh: 3 })
    }
  }
  function siding(o) {
    const { x, z, w, d, h, base, type } = o,
      along = w > d
    const tint = paint[+(x > 0)],
      height = h - base
    wood(x, base + height / 2, z, w, height, d, type === 'lintel' ? bark : cedar)
    if (type === 'lintel') return
    const strip = (level, thick, depth, color) =>
      wood(x, level, z, along ? w : depth, thick, along ? depth : d, color)
    strip(y + 0.375, 0.72, 0.31, tint)
    strip(y + 0.75, 0.091, 0.337, bark)
    strip(y + 0.099, 0.155, 0.33, bark)
    if (type === 'highSill') {
      strip(h - 0.048, 0.096, 0.388, pine)
      return
    }
    strip(y + 2.29, 0.087, 0.323, bark)
    const yaw = along ? (z > 0 ? 0 : Math.PI) : Math.sign(x) * (Math.abs(x) > 7 ? 1 : -1) * half
    const length = along ? w : d
    for (let j = 0; j < 5; j++)
      boards(
        1,
        x + 0.145 * Math.sin(yaw),
        y + 1.005 + j * 0.417,
        z + 0.145 * Math.cos(yaw),
        length,
        0.417,
        yaw,
        { rowOffset: 0.765, rowsHigh: 0.231, brightness: 1.14 },
      )
    for (const t of sides) {
      const u = t * (length / 2 - 0.065)
      wood(
        x + (along ? u : 0),
        y + height / 2,
        z + (along ? 0 : u),
        along ? 0.13 : 0.34,
        height,
        along ? 0.34 : 0.13,
        bark,
      )
    }
  }
  function rail({ x, z, h, w }) {
    const height = h - y
    wood(x, y + height * 0.5, z, w, height, 0.182, bark)
    for (let j = 0; j < 4; j++)
      wood(x, y + ((j + 0.5) * height) / 4, z, w, height / 4 - 0.012, 0.204, j % 2 ? pine : cedar)
    wood(x, h - 0.048, z, w, 0.096, 0.278, bark)
    for (let j = -1; j <= 1; j++) {
      const u = x + j * 1.974
      steel(u, y + height / 2, z, 0.149, height, 0.256, steelGrey)
      for (const v of [0.127, height - 0.147]) steel(u, y + v, z, 0.17, 0.08, 0.287, 0x8f8572)
    }
  }
  return (o) => {
    if (!o.trestle) return false
    if (o.crossing) crossing(o)
    else if (o.type === 'deck' || o.type === 'bulwark')
      causeway(o, { wall, steel: wood, planks: true }, paint[+(o.x > 0)], 0x906541)
    else if (o.type === 'joists') wood(o.x, (o.h + o.base) / 2, 0, o.w, o.h - o.base, o.d, bark)
    else if (o.type === 'cache') cache()
    else if (o.type === 'loftRoof') loft(o.x)
    else if (o.type === 'parapet') rail(o)
    else siding(o)
    return true
  }
}
