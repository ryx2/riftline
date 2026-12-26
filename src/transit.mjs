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
  function bus({ x, z, w, h, d }) {
    const paint = x > 0 ? 0xc43619 : 0x128997
    const front = x > 0 ? -1 : 1
    const shell = (u, y, v, a, b, c, t) => metal(x + u, y, z + v, a, b, c, t)
    black(x, h * 0.5, z, w, h, d, ivory)
    shell(0, 0.52, 0, w - 0.19, 0.58, d - 0.21, tar)
    shell(0, 1.12, 0, w, 0.99, d, paint)
    shell(0, 2.01, 0, w - 0.072, 1.28, d - 0.072, 0x122638)
    shell(0, 2.78, 0, w, 0.32, d, ivory)
    shell(0, 2.975, -0.9, 1.64, 0.2, 4.33, steel)
    for (let k = 0; k < 8; k++) shell(0, 3.08, k * 0.45 - 2.5, 1.31, 0.03, 0.18, iron)
    for (const s of each) {
      const u = s * w * 0.5
      shell(u, 0.97, 0, 0.033, 0.16, d, ivory)
      shell(u, 1.505, 0, 0.041, 0.1, d, tar)
      for (let k = -4; k <= 4; k++) {
        shell(u, 2.05, k * 1.15, 0.055, 1.23, 0.098, iron)
        if (k !== 0) sign.wide(1, x + u, 2.03, z + k * 1.15, 0.99, 0.85, (s * Math.PI) / 2, 0.58)
        bar(x + u, 2.49, z + k * 1.15 + 0.54, 0.022, 0.042, 0.82, 0xffdfa9)
        shell(u, 2.33, k * 1.15 + 0.54, 0.043, 0.047, 1.06, tar)
      }
      for (const e of each) {
        const v = e * 3.28
        for (const [offset, r, t] of [
          [-0.18, 0.93, 0x0a1114],
          [0.016, 0.57, steel],
          [0.033, 0.37, iron],
          [0.053, 0.19, steel],
        ])
          detail(x + u + s * offset, 0.46, z + v, r, offset < 0 ? 0.38 : 0.027, r, t, pipe, 0, 0, Math.PI / 2)
        shell(u, 1.03, v, 0.05, 0.08, 1.11, tar)
        bar(x + u, 0.83, z + e * 4.8, 0.044, 0.072, 0.16, 0xff8518)
        shell(u, 2.1, e * 5.17, 0.12, 1.12, 0.16, paint)
      }
      // Exit doors with rubber trim and inset panes.
      for (const k of [-1, 1]) {
        shell(u, 0.97, k * 0.33, 0.09, 1.48, 0.65, tar)
        shell(u + s * 0.05, 1.59, k * 0.33, 0.04, 1.85, 0.51, 0x233d48)
        shell(u + s * 0.07, 1.48, k * 0.33, 0.03, 0.046, 0.52, steel)
      }
      const v = s * d * 0.5
      shell(0, 0.48, v, w - 0.07, 0.22, 0.13, iron)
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
    for (const cx of [-14.35, 0, 14.35]) {
      metal(cx, 6.2, z, 13.6, 0.85, 2.64, tar)
      metal(cx, 7.69, z, 14, 2.72, 2.92, steel)
      metal(cx, 9.05, z, 13.93, 0.24, 2.75, ivory)
      metal(cx, 9.35, z, 6.7, 0.44, 1.84, iron)
      for (const s of each) {
        const side = z + 1.47 * s
        metal(cx, 7.05, side, 14, 0.34, 0.04, 0x147f93)
        metal(cx, 8.22, side, 14, 1.06, 0.04, tar)
        for (let k = -5; k <= 5; k++) {
          if (k % 4 === 0) {
            metal(cx + k * 1.22, 7.63, side + 0.055 * s, 1.19, 2.42, 0.097, 0x166574)
            metal(cx + k * 1.22, 7.63, side + 0.11 * s, 0.047, 2.42, 0.03, tar)
          }
          sign.wide(
            k % 3 ? 0 : 1,
            cx + k * 1.22,
            8.23,
            side + 0.132 * s,
            0.98,
            0.74,
            s > 0 ? 0 : Math.PI,
            k % 3 ? 1.76 : 1.35,
          )
          metal(cx + k * 1.22, 8.23, side + 0.16 * s, 0.045, 0.64, 0.025, iron)
        }
      }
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
      // Three suspended bands, each assembled from straight light strips.
      for (const [y, r, c] of [
        [3.89, 3.2, 0xfd2469],
        [3.59, 2.6, 0xff8b1c],
        [3.32, 2, 0x56efff],
      ]) {
        for (let j = 0; j < 32; j++) {
          const a = (Math.PI * j) / 16,
            u = x + r * Math.sin(a),
            v = z + r * Math.cos(a)
          metal(u, y + 0.08, v, r * 0.205, 0.17, 0.136, iron, undefined, 0, a)
          luminous(u, y - 0.03, v, r * 0.202, 0.068, 0.135, shade(c), undefined, 0, a)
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
    const { type, x, z, w, h, d, base = 0 } = b
    if (type === 'bus') return bus(b)
    if (type === 'viaduct') return line(b)
    if (type === 'server') return rack(b)
    if (['shelter', 'disco', 'hall'].includes(type)) return ceiling(b)
    const y = (h + base) / 2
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
          (long ? 0 : 2) + (s > 0 ? 1 : 0),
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
