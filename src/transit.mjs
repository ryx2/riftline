import { soundStage, bandLight } from './afterglow.mjs'
import { coach } from './bus-plan.mjs'
import * as T from 'three'

const iron = 0x425161,
  tar = 0x15202b,
  ivory = 0xddd7bc,
  steel = 0x96a2a8
const shade = (tint) => new T.Color(tint).multiplyScalar(3)

// The city uses the existing street materials, instancing pools and mirror
// proxies so a bus or an entire hall adds no new draw pass.
export function landmarkRenderer({
  arena,
  metal,
  walls,
  detail,
  black,
  luminous,
  sign,
  haze,
  glow,
  pipe,
  accent,
  mobile,
}) {
  const lamp = (x, y, z, color, power = 2.1, r = 5) => {
    arena.userData.lamps?.push([x, y, z, color, power, r])
    glow(x, z, r, '#' + color.toString(16).padStart(6, '0'))
    haze(x, y, z, 2.3, color, 0.26)
  }
  const bar = (x, y, z, w, h, d, tint) => luminous(x, y, z, w, h, d, shade(tint))
  const each = [-1, 1]
  function entry(b) {
    const { x, z, w, d, h, gx } = b
    if (!gx) {
      metal(x, h / 2, z, w, h, d, 0x959a93)
      for (const s of each) {
        detail(x + s * 0.67, h + 0.002, z, 0.039, 0.005, d, 0xffbf3c)
        detail(x + s * 0.63, h + 0.002, z, 0.011, 0.005, d, tar)
      }
      return
    }
    // Pitch the top face, matching the plane used by movement and hitscan.
    const angle = Math.atan(gx),
      length = w / Math.cos(angle)
    metal(
      x + 0.035 * Math.sin(angle),
      h - 0.035 * Math.cos(angle),
      z,
      length,
      0.07,
      d,
      0x5b6367,
      undefined,
      0,
      0,
      angle,
    )
    for (const side of each)
      detail(x, h + 0.005, z + side * (d / 2 - 0.05), length, 0.01, 0.068, 0xffbe2a, undefined, 0, 0, angle)
    for (let i = -3; i <= 3; i++)
      detail(
        x + 0.095 * i,
        h + gx * 0.095 * i + 0.006,
        z,
        0.026,
        0.011,
        d - 0.21,
        iron,
        undefined,
        0,
        0,
        angle,
      )
  }
  function bus({ x, z, w, d, base }) {
    const paint = x > 0 ? 0xc43619 : 0x128997
    const front = x > 0 ? -1 : 1
    const shell = (u, y, v, a, b, c, t) => metal(x + u, y, z + v, a, b, c, t)
    const { aisle, door, opening, cabin, end, sill, half } = coach
    const warm = 0xffcb75,
      rail = 0xf3ad36
    const line = x > 0 ? 3 : 2
    black(x, base + 0.2, z, w, 0.4, d, ivory)
    shell(0, (2.94 + base) / 2, 0, w, 2.94 - base, d, ivory)
    shell(0, base + 0.011, 0, 2.23, 0.052, 2 * cabin, 0x596574)
    for (let i = -2; i <= 2; i++) {
      const v = i * 1.24
      shell(0, 2.397, v, 0.59, 0.115, 1.16, tar)
      bar(x, 2.33, z + v, 0.42, 0.027, 1.04, 0xfff3de)
      if (i % 2 === 0) arena.userData.lamps?.push([x, 2.21, z + v, 0xffedd4, 2.5, 4.1])
    }
    for (const s of each) {
      const mid = (s * (cabin + end)) / 2,
        length = end - cabin
      black(x, 1.24, z + mid, w, 2.48, length, ivory)
      shell(0, 0.42, mid, w - 0.45, 0.43, length - 0.22, tar)
      shell(0, 0.52, mid, w - 0.1, 0.18, length, iron)
      shell(0, 0.37, mid, w - 0.22, 0.15, length - 0.16, tar)
      shell(0, 1.04, mid, w, 0.91, length, paint)
      shell(0, 1.995, mid, w - 0.04, 1.05, length, 0x122638)
      // Recessed end partition, illuminated stop board and hand rails.
      const edge = s * cabin
      shell(0, 1.32, edge, 2.21, 2.29, 0.046, 0x68757b)
      shell(0, 1.6, edge - s * 0.045, 1.66, 0.55, 0.064, tar)
      sign.strip(line, x, 1.6, z + edge - s * 0.084, 1.56, 0.46, s > 0 ? Math.PI : 0, 0.64)
      for (let k = -2; k <= 2; k++) shell(0, 0.55 + k * 0.077, edge - s * 0.038, 0.89, 0.038, 0.036, tar)
      detail(x, 0.98, z + edge - s * 0.093, 0.05, 1.62, 0.05, rail, pipe, 0, 0, Math.PI / 2)
      arena.userData.lamps?.push([x, 1.91, z + edge - s * 0.39, 0xffd5a6, 1.1, 2.7])
      shell(0, 2.16, edge - s * 0.057, 1.84, 0.37, 0.078, tar)
      sign.wide(line, x, 2.16, z + edge - s * 0.102, 1.71, 0.29, s > 0 ? Math.PI : 0, 1.75)
      for (const q of each) {
        shell(q * 0.61, 0.64, edge - s * 0.044, 0.093, 1.11, 0.083, iron)
        shell(q * 0.6, 0.83, edge - s * 0.1, 0.124, 0.052, 0.13, rail)
      }
      const u = s * half,
        seat = -s * door
      const post = (v, width) => {
        shell(u - s * 0.25, 1.29, v, 0.5, 2.39, width, 0x324452)
        black(x + u - s * 0.25, 1.29, z + v, 0.5, 2.39, width, ivory)
        shell(u, 0.91, v, 0.027, 1.14, width, paint)
        shell(u, 0.96, v, 0.042, 0.15, width, ivory)
        shell(u - s * 0.506, 1.47, v, 0.022, 1.79, width - 0.05, 0x9a9d90)
        shell(u - s * 0.526, 1.49, v, 0.034, 0.62, width - 0.16, tar)
        if (v === 0)
          sign.strip(
            s * front > 0 ? 0 : 1,
            x + u - s * 0.549,
            1.49,
            z + v,
            width - 0.21,
            0.52,
            (-s * Math.PI) / 2,
            0.83,
          )
        else {
          shell(u - s * 0.545, 1.49, v, 0.018, 0.53, width - 0.21, paint)
          for (let i = 0; i < 4; i++)
            shell(u - s * 0.558, 1.62 - i * 0.065, v, 0.015, 0.03, 0.32 - i * 0.023, ivory)
          shell(u - s * 0.557, 1.33, v, 0.014, 0.055, 0.16, rail)
        }
      }
      post(0, 2 * door - opening)
      const jamb = door + opening / 2
      for (const q of each) post((q * (cabin + jamb)) / 2, cabin - jamb)
      // The bench and outer skin share a solid sill. Keep the opening
      // above it clear on both the visible mesh and the reflection proxy.
      black(x + (s * (half + aisle)) / 2, sill / 2, z + seat, half - aisle, sill, opening, ivory)
      shell(u - s * 0.08, 0.8, seat, 0.16, 1.33, opening, paint)
      shell(u, 0.96, seat, 0.042, 0.15, opening, ivory)
      shell(u - s * 0.12, sill - 0.046, seat, 0.27, 0.092, opening, tar)
      shell(u - s * 0.29, 0.38, seat, 0.39, 0.44, opening, iron)
      for (let j = -1; j <= 1; j++) {
        const v = seat + j * 0.599
        shell(u - s * 0.29, 0.639, v, 0.42, 0.147, 0.56, 0x365570)
        shell(u - s * 0.214, 1.021, v, 0.115, 0.69, 0.56, 0x497fa0)
        shell(u - s * 0.214, 1.34, v, 0.133, 0.104, 0.49, paint)
        for (const q of each) {
          shell(u - s * 0.278, 1.014, v + q * 0.225, 0.044, 0.57, 0.057, 0x264b6a)
          shell(u - s * 0.3, 0.707, v + q * 0.26, 0.32, 0.032, 0.046, iron)
        }
        shell(u - s * 0.283, 1.19, v, 0.015, 0.06, 0.23, 0x82afbf)
      }
      // Door edge beacons face the pavement. Vertical rails nest against
      // the return panels so they don't encroach on the ramp.
      for (const q of each) {
        const v = s * door + q * (opening / 2 + 0.044)
        shell(u, 1.29, v, 0.08, 2.37, 0.088, tar)
        bar(x + u + s * 0.043, 1.2, z + v, 0.023, 1.84, 0.03, 0x79ffbd)
        detail(x + s * (aisle + 0.013), 1.3, z + v, 0.048, 2.39, 0.048, rail, pipe)
        shell(u, 1.98, seat + q * (opening / 2 + 0.026), 0.08, 0.98, 0.074, steel)
      }
      shell(u, 2.56, s * door, 0.084, 0.18, opening + 0.17, tar)
      bar(x + u + s * 0.052, 2.56, z + s * door, 0.026, 0.075, opening - 0.2, warm)
      arena.userData.lamps?.push([x + s * 1.21, 2.24, z + s * door, 0x71ffe7, 1.18, 3.75])
      glow(x + s * 1.58, z + s * door, 2.08, '#62ffd6')
      detail(x + s * 0.64, 2.18, z, 0.048, cabin * 2, 0.048, rail, pipe, Math.PI / 2)
      for (let j = -2; j <= 2; j++) {
        shell(s * 0.64, 2.34, j * 1.14, 0.044, 0.33, 0.05, steel)
        if (!mobile || j % 2 === 0) {
          shell(s * 0.64, 2.081, j * 1.14, 0.036, 0.17, 0.044, tar)
          shell(s * 0.64, 1.99, j * 1.14, 0.046, 0.049, 0.155, rail)
        }
      }
    }
    shell(0, 2.975, -0.9, 1.64, 0.2, 4.33, steel)
    for (let k = 0; k < 8; k++) shell(0, 3.08, k * 0.45 - 2.5, 1.31, 0.03, 0.18, iron)
    for (const s of each) {
      const u = s * w * 0.5
      shell(u, 2.734, 0, 0.035, 0.093, d, paint)
      for (const q of each) {
        const v = q * 2.8
        shell(u + s * 0.014, 0.55, v, 0.042, 0.6, 0.71, iron)
        for (let k = -2; k <= 2; k++) shell(u + s * 0.038, 0.56 + k * 0.076, v, 0.03, 0.036, 0.51, tar)
      }
      shell(u, 1.77, 0, 0.078, 0.62, 1.08, tar)
      sign.wide(line, x + u + s * 0.045, 1.77, z, 1.05, 0.35, (s * Math.PI) / 2, 1.6)
      for (const q of each) shell(u + s * 0.034, 0.66, q * 0.44, 0.023, 0.41, 0.028, steel)

      for (const e of each) {
        const v = e * 3.76
        shell(u, 0.97, (e * (cabin + end)) / 2, 0.033, 0.16, end - cabin, ivory)
        shell(u, 1.498, (e * (cabin + end)) / 2, 0.046, 0.093, end - cabin, tar)
        sign.wide(1, x + u, 1.992, z + e * 4.21, 1.87, 0.9, (s * Math.PI) / 2, 0.58)
        shell(u, 2, e * 4.24, 0.046, 1.05, 0.053, iron)
        for (const [offset, r, t] of [
          [-0.18, 0.93, 0x171c20],
          [0.016, 0.57, steel],
          [0.033, 0.34, 0x253442],
          [0.053, 0.19, 0x899592],
        ])
          detail(x + u + s * offset, 0.46, z + v, r, offset < 0 ? 0.38 : 0.027, r, t, pipe, 0, 0, Math.PI / 2)
        // Inset hub, stud circle and a segmented rolled fender lip.
        for (let k = -4; k <= 4; k++) {
          const a = (k * Math.PI) / 8
          detail(
            x + u + s * 0.016,
            0.46 + 0.518 * Math.cos(a),
            z + v + 0.518 * Math.sin(a),
            0.087,
            0.072,
            0.204,
            iron,
            undefined,
            a,
          )
          if (k < 4)
            detail(
              x + u + s * 0.041,
              0.46 + 0.213 * Math.cos(a * 2),
              z + v + 0.213 * Math.sin(a * 2),
              0.022,
              0.065,
              0.058,
              tar,
              undefined,
              2 * a,
            )
        }
        shell(u, 1.06, v, 0.05, 0.062, 1.13, tar)
        for (const j of [-1, 1]) shell(u + s * 0.014, 0.337, v + j * 0.519, 0.06, 0.24, 0.066, tar)
        bar(x + u, 0.83, z + e * 4.8, 0.044, 0.072, 0.16, 0xff8518)
        shell(u, 2.1, e * 5.17, 0.12, 1.12, 0.16, paint)
      }
      const v = s * d * 0.5
      shell(0, 0.48, v, w - 0.07, 0.22, 0.13, iron)
      shell(0, 0.34, v, w - 0.17, 0.079, 0.165, tar)
      for (const j of each) {
        shell(j * 1.19, 0.51, v, 0.14, 0.21, 0.17, tar)
        shell(j * 0.82, 0.478, v + s * 0.07, 0.36, 0.042, 0.03, steel)
      }
      shell(0, 1.32, v, w, 0.09, 0.068, ivory)
      shell(0, 2.61, v, 2.24, 0.35, 0.14, tar)
      if (s === front) {
        shell(0, 2, v, 0.05, 1.16, 0.09, iron)
        sign.wide(x > 0 ? 3 : 2, x, 2.61, z + v + s * 0.083, 2.16, 0.32, s > 0 ? 0 : Math.PI, 2.45)
        sign.wide(0, x, 1.93, z + v + s * 0.002, 2.36, 1, s > 0 ? 0 : Math.PI, 0.7)
        for (const j of each) {
          shell(j * 1.19, 2, v, 0.11, 1.21, 0.098, paint)
          bar(x + j * 0.95, 0.77, z + v + s * 0.069, 0.18, 0.061, 0.025, 0xff8822)
        }
        for (let j = 0; j < 5; j++) shell(0, 0.72 + j * 0.08, v, 1.19, 0.043, 0.09, tar)
        shell(0, 0.47, v + s * 0.08, 0.64, 0.185, 0.024, ivory)
        for (const j of each) {
          shell(j * 1.34, 2.52, front * 5.1, 0.48, 0.062, 0.072, tar)
          shell(j * 1.51, 2.28, front * 5.1, 0.15, 0.43, 0.16, tar)
        }
      } else {
        for (let i = 0; i < 5; i++) shell(0, 0.68 + i * 0.09, v, 1.29, 0.043, 0.076, tar)
      }
      for (const e of each) {
        shell(e * 0.95, 0.88, v, 0.5, 0.34, 0.095, tar)
        const tint = s === front ? 0xffefd2 : 0xff3519
        bar(x + e * 0.95, 0.94, z + v + s * 0.069, 0.34, 0.084, 0.024, tint)
        lamp(x + e * 0.95, 0.94, z + v + s * 0.19, tint, 0.72, 3.3)
      }
    }
  }
  function line({ x, z, w, d, h, base }) {
    walls(x, (h + base) / 2, z, w, h - base, d, 0x626976)
    black(x, (h + base) / 2, z, w, h - base, d, ivory)
    for (const s of each) {
      metal(x, base - 0.085, z + s * 2.28, w, 0.23, 0.28, iron)
      metal(x, h + 0.17, z + s * 1.01, w, 0.28, 0.12, iron)
      bar(x, base + 0.49, z + s * 2.47, w, 0.088, 0.049, 0x55dfff)
    }
    for (let i = -19; i <= 19; i += 2) {
      metal(i, base - 0.16, z, 0.16, 0.33, d - 0.19, iron)
      if (i % 4 === 1 || i % 4 === -3) {
        bar(i, base - 0.35, z, 0.22, 0.08, 2.39, 0xffda9c)
        lamp(i, base - 0.41, z, 0xffbc66, 2, 6)
      }
    }
    // Recesses hide the ends of the moving train and the shop windows
    // behind it. Amber edge markers are visible beneath the far roofline.
    for (const s of each) {
      const end = 21.72 * s
      metal(end, 8, 0, 0.17, 4.8, 4.25, tar)
      black(end, 8, 0, 0.17, 4.8, 4.25, ivory)
      for (const t of each) {
        walls(end, 7.91, t * 2.17, 1.46, 4.55, 0.51, steel)
        metal(21 * s, 7.91, t * 2.17, 0.11, 4.55, 0.55, iron)
        for (let j = 0; j < 5; j++) bar(20.93 * s, 6.43 + j * 0.66, t * 2.17, 0.06, 0.23, 0.13, 0xffb243)
      }
      walls(end, 10.16, 0, 1.46, 0.69, 4.89, iron)
      bar(20.95 * s, 9.86, 0, 0.04, 0.082, 4.51, 0x91eaff)
    }
  }
  function ceiling({ x, z, w, d, h, base, type }) {
    const club = type === 'disco',
      office = type === 'hall'
    const color = club ? 0xff287d : office ? 0x51dfff : 0xe6ffd8
    metal(x, (h + base) / 2, z, w, h - base, d, tar)
    black(x, (h + base) / 2, z, w, h - base, d, ivory)
    // Fascia, crossmembers and open channels under the canopy.
    for (const s of each) {
      bar(x, base + 0.06, z + (d / 2 + 0.015) * s, w, 0.092, 0.05, color)
      bar(x + (w / 2 + 0.015) * s, base + 0.06, z, 0.05, 0.092, d, color)
      metal(x, base - 0.06, z + s * d * 0.42, w, 0.18, 0.135, iron)
      metal(x + s * w * 0.42, base - 0.06, z, 0.135, 0.18, d, iron)
    }
    for (let i = -Math.floor(w / 2); i <= Math.floor(w / 2); i++) {
      metal(x + i, base - 0.04, z, 0.062, 0.12, d, iron)
      if (i % 3 === 0) {
        for (const s of each) bar(x + i, base - 0.135, z + s * d * 0.28, 0.095, 0.064, d * 0.29, color)
        lamp(x + i, base - 0.21, z, color, 2.4, 6)
      }
    }
    if (club) {
      soundStage({ arena, metal, detail, luminous, pipe, haze, lamp, sign })
      // Three suspended bands, each assembled from straight light strips.
      for (const [y, r, row] of [
        [3.89, 3.2, 0],
        [3.59, 2.6, 1],
        [3.32, 2, 2],
      ]) {
        for (let j = 0; j < 32; j++) {
          const a = (Math.PI * j) / 16,
            u = x + r * Math.sin(a),
            v = z + r * Math.cos(a)
          metal(u, y + 0.08, v, r * 0.205, 0.17, 0.136, iron, undefined, 0, a)
          luminous(u, y - 0.03, v, r * 0.202, 0.068, 0.135, bandLight(row), undefined, 0, a)
          if (j % 8 === 0) detail(u, (base + y) / 2, v, 0.03, base - y, 0.03, steel)
        }
      }
      for (const s of each) lamp(s * 2, 3.21, 0, 0xff256d, 3.8, 5.2)
    }
    if (office) {
      for (const s of each) {
        metal(x, base - 0.26, z + s * 2.73, w, 0.19, 0.49, steel)
        for (let i = -8; i <= 8; i += 2) metal(x + i, base - 0.23, z + s * 2.73, 0.088, 0.31, 0.52, tar)
      }
    }
  }
  function rack({ x, z, w, d, h }) {
    const long = w > d,
      side = long ? w : d,
      depth = long ? d : w
    const count = Math.round(side / 0.87)
    const width = side / count
    metal(x, h / 2, z, w, h, d, tar)
    black(x, h / 2, z, w, h, d, ivory)
    for (const s of each) {
      const part = (batch, u, y, v, a, b, c, t) =>
        batch(x + (long ? u : v * s), y, z + (long ? v * s : u), long ? a : c, b, long ? c : a, t)
      const face = depth / 2
      for (let i = 0; i < count; i++) {
        const u = (i + 0.5) * width - side / 2
        part(metal, u - width * 0.46, h / 2, face, 0.068, h, 0.054, iron)
        part(metal, u, h - 0.18, face, 0.63, 0.26, 0.032, steel)
        const c = (i + x + z) % 3 > 1 ? 0xff8d27 : 0x18dcff
        part(luminous, u, h - 0.18, face + 0.043, 0.43, 0.041, 0.03, shade(c))
        if (h > 3)
          sign.wide(
            i % 4,
            x + (long ? u : (face + 0.05) * s),
            2.83,
            z + (long ? (face + 0.05) * s : u),
            width * 0.87,
            1.08,
            long ? (s > 0 ? 0 : Math.PI) : (s * Math.PI) / 2,
            0.92,
          )
        for (let k = 0; k < 10; k++) {
          const y = 0.23 + k * 0.214
          part(detail, u, y, face, width * 0.83, 0.13, 0.055, k % 3 ? 0x34414a : 0x202c38)
          if ((k + i) % 3 === 0)
            part(luminous, u - 0.23, y, face + 0.039, 0.064, 0.026, 0.02, shade(k % 2 ? 0xaaff66 : c))
          if (!mobile) part(detail, u + 0.08, y, face + 0.03, 0.37, 0.064, 0.013, tar)
        }
      }
      part(luminous, 0, 0.08, face + 0.035, side, 0.046, 0.033, shade(0x58dfff))
    }
    lamp(x, 1.9, z + Math.sign(-z) * (0.28 + d / 2), 0x2ebefa, 1.15, 3)
  }
  return (b) => {
    // The stage model supplies the desk hardware and projecting cabinets.
    if (b.type === 'speaker') return
    if (b.type === 'console') b = { ...b, type: 'counter', h: 1.08 }
    const { type, x, z, w, h, d, base = 0 } = b
    const y = (h + base) / 2
    if (type === 'header') {
      metal(x, y, z, w, h - base, d, iron)
      black(x, y, z, w, h - base, d, ivory)
      for (const s of each) {
        const face = z + s * (d / 2 + 0.025)
        sign.ticket(x, y, face, s)
        metal(x, h - 0.055, face, w + 0.06, 0.11, 0.21, steel)
        bar(x, base + 0.079, face, w - 0.18, 0.041, 0.075, 0x75e5ff)
        lamp(x, base + 0.017, face + 0.14 * s, 0x78ddff, 1.36, 3.65)
      }
      return
    }
    if (type === 'bus') return bus(b)
    if (type === 'deck') return entry(b)
    // The parent shell above draws the corresponding compound colliders.
    if (type === 'busPanel' || type === 'busSeat' || type === 'busEnd') return
    if (type === 'viaduct') return line(b)
    if (type === 'server') return rack(b)
    if (['shelter', 'disco', 'hall'].includes(type)) return ceiling(b)
    const column = type === 'pylon'
    const panel = type === 'billboard'
    const cabinet = type === 'counter'
    const tint = column ? 0x9da4a6 : panel ? tar : cabinet ? 0x425660 : 0x412339
    walls(x, y, z, w, h - base, d, tint)
    black(x, y, z, w, h - base, d, ivory)
    for (const s of each) {
      if (type === 'club' && (w > d || (d > 3 && Math.sign(x) === s))) {
        const long = w > d
        const yaw = long ? (s > 0 ? 0 : Math.PI) : (s * Math.PI) / 2
        sign.wide(
          long ? (s > 0 ? 1 : 0) : 2,
          x + (long ? 0 : s * (w * 0.5 + 0.048)),
          base ? y : 2.13,
          z + (long ? s * (d * 0.5 + 0.048) : 0),
          Math.max(w, d) * 0.92,
          base ? 1.76 : 1.72,
          yaw,
          1.38,
        )
      }
      if (panel) {
        sign(s > 0 ? 2 : 5, x + s * 0.25, y, z, d * 0.48, h * 0.89, s * Math.PI * 0.5, 1.85)
        lamp(x + s * 0.42, y, z, 0x95d8ff)
      }
      if (column) {
        for (let i = 0; i < 3; i++)
          metal(x, 0.38 + i * 0.33, z, w + 0.024, 0.155, d + 0.024, i % 2 ? tar : 0xe48e2d)
        if (w > 1) {
          sign(s > 0 ? 7 : 9, x, 2.66, z + (d * 0.5 + 0.01) * s, 1.1, 2.17, s > 0 ? 0 : Math.PI, 1.42)
          bar(x, 3.9, z + (d * 0.5 + 0.04) * s, 1.28, 0.085, 0.084, accent)
        }
      }
    }
    if (!panel && !column) {
      metal(x, h - 0.07, z, w + 0.12, 0.14, d + 0.12, iron)
      bar(x, base + 0.13, z, w + 0.052, 0.047, d + 0.055, accent)
      const n = Math.floor(Math.max(w, d) / 0.24)
      for (let k = 1; k < n; k++) {
        const t = k / n - 0.5
        detail(
          x + (w > d ? w * t : 0),
          y,
          z + (w > d ? 0 : d * t),
          w > d ? 0.04 : w + 0.07,
          h - base - 0.37,
          w > d ? d + 0.07 : 0.04,
          tar,
        )
      }
    }
  }
}
