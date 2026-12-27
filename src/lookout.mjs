import * as T from 'three'
import { siding } from './panels.mjs'
import { placards } from './ranger.mjs'
import { lookout } from './lookout-plan.mjs'
import { causeway } from './quay.mjs'

const pine = 0xab774c,
  cedar = 0x714328,
  bark = 0x3c251b,
  paint = 0xa6371d,
  cream = 0xe8d3a0
const iron = 0x302e28,
  brass = 0xc08a38,
  slate = 0x4a554e
const sides = [-1, 1],
  half = Math.PI / 2
const { rise: y, roof } = lookout
const ring = new T.TorusGeometry(0.554, 0.024, 6, 48)
const disc = new T.CylinderGeometry(0.5, 0.5, 1, 36)

// Reuse the forest survey chart. The two enamel plates share the rest
// of the sheet with the bearing scale on the instrument table.
function chart(c) {
  placards(c, 'RIDGE 17')
  c.fillStyle = '#163d37'
  c.fillRect(512, 0, 512, 512)
  c.strokeStyle = '#e2cfa4'
  c.lineWidth = 3
  c.textAlign = 'center'
  for (const [i, label] of ['FIRE LOOKOUT', 'RIDGE  17'].entries()) {
    c.save()
    c.translate(512 * i, 384)
    c.fillStyle = i ? '#97391f' : '#163d37'
    c.fillRect(0, 0, 512, 128)
    c.strokeRect(10, 10, 492, 108)
    c.font = 'bold 61px sans-serif'
    c.fillStyle = '#fff3c9'
    c.fillText(label, 256, 86, 450)
    c.restore()
  }
  // The map and the circular azimuth marks are baked together.
  c.save()
  c.translate(256, 192)
  c.scale(1, 0.75)
  for (let i = 0; i < 180; i++) {
    const major = i % 15 === 0
    c.fillStyle = '#392b20'
    c.fillRect(-1.4, -218, 2.8, major ? 19 : i % 5 ? 6 : 11)
    if (major) {
      c.font = 'bold 19px sans-serif'
      c.fillText(['N', 'E', 'S', 'W'][i / 45] ?? String(i * 2), 0, -178)
    }
    c.rotate(Math.PI / 90)
  }
  c.restore()
}

export function lookoutArt({ root, wood, steel, wall, log, boards, texture }) {
  const sign = siding(root, texture(1024, 512, chart), 2, 4, 0)
  const glow = (x, y, z, w, h, d, color) => steel(x, y, z, w, h, d, color, undefined, 0, 0, 0, false)
  const light = (...args) => root.userData.lamps?.push(args)
  function instrument() {
    // The sighting bar sits above the chart on the brass bearing ring.
    wood(0, y + 0.49, 0, 1.28, 0.98, 1.28, slate)
    wood(0, y + 0.99, 0, 1.38, 0.08, 1.38, pine)
    steel(0, y + 1.035, 0, 1.27, 0.018, 1.27, brass, disc)
    sign(0, 0, y + 1.046, 0, 1.2, 1.2, Math.PI, { rowsHigh: 3, tilt: -half, brightness: 0.66 })
    steel(0, y + 1.067, 0, 1, 1, 1, brass, ring, half)
    steel(0, y + 1.081, 0, 1.18, 0.034, 0.066, iron, undefined, 0, 0.56)
    steel(0, y + 1.101, 0, 0.14, 0.044, 0.14, brass, disc)
    for (const s of sides) {
      for (let j = -1; j <= 1; j++) {
        const h = y + 0.49 + j * 0.277
        wood(s * 0.647, h, 0, 0.032, 0.257, 1.134, cedar)
        steel(s * 0.674, h, 0, 0.041, 0.052, 0.25, brass)
        wood(0, h, s * 0.647, 1.135, 0.252, 0.033, slate)
        steel(0, h, s * 0.67, 0.278, 0.08, 0.041, iron)
      }
      for (const t of sides) steel(s * 0.625, y + 0.48, t * 0.625, 0.116, 0.96, 0.116, iron)
    }
  }
  function platform() {
    wood(0, y - 0.145, 0, 6.4, 0.25, 6.4, bark)
    for (let i = -12; i <= 12; i++) wood(i * 0.256, y - 0.012, 0, 0.25, 0.024, 6.375, i % 3 ? pine : 0x905e38)
    for (const s of sides) {
      wood(0, y - 0.137, s * 3.17, 6.49, 0.258, 0.15, cedar)
      // Mark the lower trail with a pair of caged amber work lights.
      steel(0, 3.97, s * 1.71, 1.32, 0.13, 0.23, iron)
      glow(0, 3.866, s * 1.71, 1.18, 0.086, 0.172, 0xffd687)
      light(0, 3.64, s * 1.71, 0xffb65b, 3.82, 4.3)
      for (const t of sides) {
        const x = 2.66 * s,
          z = t * 1.82
        for (let i = 0; i < 15; i++) wood(x, 0.135 + i * 0.27, z, 1.05, 0.255, 0.105, i % 3 ? cedar : pine)
        wood(3.092 * s, 2.03, z, 0.185, 4.06, 0.21, bark)
        steel(3.092 * s, 1.1, z, 0.208, 0.22, 0.237, iron)
        wood(1.97 * s, 3.48, 2.52 * t, 0.21, 1.48, 0.18, cedar, undefined, t * 0.76)
      }
    }
  }
  function canopy() {
    wood(0, roof + 0.085, 0, 6.43, 0.17, 6.43, bark)
    for (let k = -3; k <= 3; k++) wood(k * 0.91, roof - 0.06, 0, 0.142, 0.135, 6.32, pine)
    for (const s of sides) {
      const tilt = 0.274
      steel(0, roof + 0.587, 1.79 * s, 7.54, 0.135, 3.79, iron, undefined, s * tilt)
      boards(5, 0, roof + 0.666, 1.79 * s, 7.54, 3.8, s > 0 ? 0 : Math.PI, {
        tilt: tilt - half,
        folds: 32,
        tint: 0xd1e2d0,
      })
      wood(0, roof + 0.048, 3.56 * s, 7.59, 0.223, 0.134, paint)
      wood(0, roof - 0.066, 3.56 * s, 7.62, 0.058, 0.142, cream)
      for (const t of sides)
        wood(3.687 * t, roof + 0.58, 1.79 * s, 0.128, 0.246, 3.8, paint, undefined, s * tilt)
      for (let k = -10; k <= 10; k++) {
        const h = 1.06 - 0.095 * Math.abs(k)
        wood(3.13 * s, roof + 0.09 + h * 0.5, k * 0.31, 0.139, h, 0.301, cedar)
      }
      steel(3.25 * s, roof - 0.291, 0, 0.116, 0.58, 2.44, iron)
      sign(6, s * 3.317, roof - 0.291, 0, 2.32, 0.556, s * half, { brightness: 1.46 })
      glow(s * 3.28, roof + 0.016, 0, 0.22, 0.058, 1.97, 0xffeaba)
      light(s * 3.56, roof - 0.314, 0, 0xffc574, 2.63, 3.15)
      steel(0, roof - 0.291, s * 3.258, 2.432, 0.576, 0.071, iron)
      sign(7, 0, roof - 0.29, s * 3.298, 2.36, 0.55, s > 0 ? 0 : Math.PI, { brightness: 1.43 })
      glow(0, roof + 0.013, s * 3.322, 1.615, 0.043, 0.178, 0xffca82)
      light(0, roof - 0.298, s * 3.571, 0xffbe70, 1.87, 2.9)
      // A field telephone and a coiled lead flank each stair entrance.
      const x = s * 2.844,
        z = s * 2.16
      steel(x, y + 1.45, z, 0.164, 0.625, 0.44, slate)
      steel(x - s * 0.092, y + 1.498, z, 0.039, 0.434, 0.385, iron)
      glow(x - s * 0.114, y + 1.635, z, 0.007, 0.092, 0.282, 0x82bf88)
      for (let j = -2; j <= 2; j++) steel(x - s * 0.119, y + 1.485 + j * 0.025, z, 0.025, 0.013, 0.25, slate)
      for (const t of sides)
        steel(x - s * 0.128, y + 1.349, z + t * 0.089, 0.07, 0.071, 0.07, cream, log, 0, 0, half)
      steel(x - s * 0.129, y + 1.465, z + s * 0.268, 0.091, 0.461, 0.074, iron, log)
      for (const t of sides)
        steel(x - s * 0.143, y + 1.465 + t * 0.208, z + s * 0.268, 0.12, 0.086, 0.117, iron, log)
      for (let k = 0; k <= 12; k++) {
        const a = (k / 12) * Math.PI
        steel(
          x - s * 0.141,
          y + 1.19 - 0.37 * Math.sin(a),
          z + s * (0.15 + 0.118 * Math.cos(a)),
          0.019,
          0.122,
          0.019,
          iron,
          log,
          Math.atan2(0.118 * Math.sin(a), s * 0.37 * Math.cos(a)),
        )
      }
      // Diagonal braces tie the retaining wall to the ramp supports.
      for (const t of sides) {
        const u = 5.78 * s,
          v = t * 1.852
        wood(u, 1.46, v, 4.87, 0.174, 0.133, cedar, undefined, 0, 0, -s * 0.48)
        for (const a of sides) steel(u + a * 2.07, 1.46 - s * a * 1.07, v, 0.321, 0.322, 0.147, iron)
        steel(3.02 * s, 2.233, t * 1.958, 0.11, 2.7, 0.11, iron, log)
        for (const h of [1.12, 1.56, 3.29]) steel(3.02 * s, h, t * 1.958, 0.15, 0.098, 0.15, 0xb7986c, log)
      }
      // Two runs of amber lamps in the rafters light the survey table.
      steel(s * 1.35, roof - 0.16, 0, 0.289, 0.173, 2.08, iron)
      for (const t of sides) glow(s * 1.35 + t * 0.069, roof - 0.261, 0, 0.075, 0.06, 1.95, 0xffe0a1)
      light(s * 1.35, roof - 0.45, 0, 0xffd29d, 5.9, 4.84)
    }
    steel(0, roof + 1.204, 0, 7.63, 0.17, 0.248, slate)
    // A striped mast and a Yagi aerial break up the ridgeline.
    const top = roof + 1.25
    steel(-1.87, top + 1.56, 0, 0.082, 3.38, 0.082, cream, log)
    for (let k = 0; k < 4; k++) steel(-1.87, top + 0.44 + k * 0.78, 0, 0.089, 0.384, 0.089, paint, log)
    steel(-1.87, top + 2.292, 0, 1.86, 0.058, 0.058, iron)
    for (let i = 0; i < 6; i++) steel(-2.72 + i * 0.343, top + 2.33, 0, 0.048, 0.047, 1.63 - i * 0.131, cream)
    glow(-1.87, top + 3.29, 0, 0.156, 0.196, 0.156, 0xff4b19)
  }
  function sidingPiece({ x, z, w, d, base, h, type }) {
    const height = h - base,
      along = w > d
    wood(x, base + height / 2, z, w, height, d, bark)
    if (type === 'lintel') return
    const count = Math.ceil(height / 0.194)
    for (let k = 0; k < count; k++) {
      const thick = height / count
      wood(
        x,
        base + thick * (k + 0.5),
        z,
        along ? w : 0.31,
        thick - 0.011,
        along ? 0.31 : d,
        k % 4 ? paint : 0x91311c,
      )
    }
    if (type === 'highSill') {
      wood(x, h - 0.042, z, w, 0.09, 0.412, pine)
      wood(x, base + 0.18, z, w, 0.139, 0.33, bark)
    } else {
      const n = Math.ceil(Math.max(w, d) / 0.55)
      for (let i = 0; i <= n; i++) {
        const a = i / n - 0.5
        wood(
          x + (along ? w * a : 0),
          base + height / 2,
          z + (along ? 0 : d * a),
          along ? 0.095 : 0.369,
          height,
          along ? 0.369 : 0.095,
          cedar,
        )
      }
    }
  }
  return {
    piece(o) {
      if (!o.lookout) return false
      if (o.crossing) platform()
      else if (o.type === 'fireFinder') instrument()
      else if (o.type === 'watchRoof') canopy()
      else if (o.type === 'abutment') wall(o.x, o.h / 2, o.z, o.w, o.h, o.d, 0x6a5d50)
      else if (o.type === 'deck' || o.type === 'bulwark')
        causeway(o, { steel: wood, wall, planks: true }, paint, 0x987046)
      else if (o.type === 'timber' || o.type === 'palisade') return false
      else sidingPiece(o)
      return true
    },
    finish: () => sign.finish(),
  }
}
