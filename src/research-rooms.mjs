import { wings, ceiling, sideDoor, rearDoor, opening, sill, lintel } from './summit-plan.mjs'
import { consoles } from './research-screens.mjs'

const graphite = 0x202a33,
  mid = 0x909ba3,
  silver = 0x98a8b4,
  enamel = 0xe1e6df,
  ink = 0x101822,
  hazard = 0xf4651e
const sides = [-1, 1]
export function researchRooms(root, blocks, steel, glass, profile, texture) {
  const panel = consoles(root, texture, blocks)
  const lamp = (x, y, z, tint, power, range) => root.userData.lamps?.push([x, y, z, tint, power, range])
  for (const wing of wings) {
    const { x, z, w, d, front: f } = wing
    const accent = f > 0 ? 0x32d9fa : 0xff9a35
    const paint = f > 0 ? 0x126989 : 0xc65019
    const box = (u, y, v, a, b, c, t, lit = true) =>
      steel(x + u, y, z + v * f, a, b, c, t, undefined, 0, 0, 0, lit)
    // Textured anti-slip floor, cut joints, service strips and the edges of
    // the recessed ceiling lights. No step up at the three thresholds.
    box(0, -0.052, 0, w, 0.11, d, 0x8996a0)
    for (let i = -2; i <= 2; i++) box(i * 1.18, 0.004, 0, 0.016, 0.006, d, graphite)
    for (let i = -3; i <= 3; i++) box(0, 0.004, i * 0.81, w, 0.006, 0.017, ink)
    box(0, ceiling + 0.035, 0, w, 0.07, d, 0xabb2b4)
    for (let i = -4; i <= 4; i++) box(i * 0.74, 2.504, 0, 0.024, 0.032, d, mid)
    for (const s of sides) {
      box(0, 2.48, s * 0.82, w, 0.075, 0.28, graphite)
      box(0, 2.454, s * 0.82, w - 0.05, 0.037, 0.211, silver)
      for (let i = -2; i <= 2; i++) box(i * 1.308, 2.43, s * 0.82, 1.19, 0.016, 0.153, 0xf5ffff, false)
      box(0, 0.005, s * 0.89, w, 0.007, 0.069, paint)
      for (const u of [-2.46, -1.77, 1.77, 2.46]) {
        box(u, 0.01, s * 0.88, 0.44, 0.009, 0.028, accent, false)
        if (s < 0 || Math.abs(u) > 2) box(u, 0.21, s * 1.045, 0.52, 0.034, 0.083, accent, false)
      }
      box(0, 0.006, s * 0.823, w, 0.007, 0.021, enamel)
      for (let i = -1; i <= 1; i++) lamp(x + i * 2.28, 2.294, z + s * 0.82, 0xd9f3ff, 2.75, 4.1)
    }
    // A rolled frame wraps each entrance. A recessed sliding leaf and a
    // hazard strip remain visible from inside and outside.
    function portal(nx, nz, span, depth, window = false) {
      const at = (u, y, v, a, b, c, t, lit = true) =>
        box(nx * (depth + v) + nz * u, y, nz * (depth + v) - nx * u, nx ? c : a, b, nx ? a : c, t, lit)
      at(0, (ceiling + lintel) / 2, -0.15, span + 0.24, ceiling - lintel, 0.32, graphite)
      for (const s of sides) {
        const edge = s * (span / 2 + 0.06)
        at(edge, 1.23, -0.114, 0.119, 2.46, 0.39, mid)
        at(edge, 1.25, 0.092, 0.122, 2.5, 0.066, enamel)
        at(edge, 1.23, -0.314, 0.12, 2.46, 0.045, ink)
        for (let j = 0; j < 4; j++)
          at(edge, 0.22 + j * 0.142, 0.131, 0.12, 0.077, 0.018, j % 2 ? hazard : ink)
        at(0, 2.365, s * 0.178 - 0.141, span + 0.28, 0.129, 0.045, paint)
        at(0, 2.345, s * 0.21 - 0.14, span * 0.73, 0.039, 0.026, accent, false)
        if (!window) {
          at(edge, 1.46, s * 0.229 - 0.093, 0.131, 0.287, 0.05, graphite)
          at(edge, 1.53, s * 0.26 - 0.093, 0.095, 0.057, 0.018, 0x6bffb9, false)
        }
      }
      if (!window) {
        for (let i = 0; i < 3; i++) at(0, 0.009, -0.14 + i * 0.06, span, 0.011, 0.032, silver)
        for (let i = -5; i <= 5; i++) at(i * 0.161, 0.01, -0.34, 0.078, 0.01, 0.14, i % 2 ? hazard : enamel)
      }
      lamp(x + nx * (depth + 0.38), 2.15, z + f * nz * (depth + 0.38), accent, 1.26, 3.36)
    }
    for (const s of sides) portal(s, 0, sideDoor, w / 2)
    portal(0, -1, rearDoor, d / 2)
    portal(0, 1, opening, d / 2, true)
    for (const o of blocks) {
      if (o.lab !== f || o.type === 'labBeam') continue
      const u = o.x - x,
        v = (o.z - z) * f
      if (o.type === 'labSill') {
        box(0, sill / 2, v, o.w, sill, o.d, mid)
        box(0, 0.61, v + 0.34, o.w, 1.02, 0.044, enamel)
        box(0, 1.16, v + 0.35, o.w, 0.074, 0.04, paint)
        box(0, sill - 0.061, v, o.w + 0.07, 0.122, o.d + 0.048, graphite)
        box(0, sill - 0.013, v + 0.17, o.w, 0.025, 0.39, 0xf4faff)
        for (let i = -6; i <= 6; i++) box(i * 0.26, 0.71, v - 0.343, 0.205, 1.07, 0.03, graphite)
        continue
      }
      const rack = o.type === 'labRack',
        side = Math.sign(u),
        sign = Math.sign(v)
      const length = o.w,
        near = side * (Math.abs(u) - length / 2)
      // Curved glazing is retained only on the outer faces of equipment
      // banks, clear of all three doors and the observation window.
      glass(o.x, 1.461, o.z, 1, 2.132, 1, 0x7393a7, profile(length - 0.036, o.d - 0.036, 0.272, 1))
      box(u, 0.257, v, length, 0.514, o.d, graphite)
      box(u, 0.532, v, length + 0.02, 0.066, o.d + 0.02, silver)
      box(u, 0.605, v, length + 0.02, 0.08, o.d + 0.02, paint)
      box(u, 2.432, v, length, 0.156, o.d, graphite)
      box(u, 2.34, v, length + 0.02, 0.04, o.d + 0.02, enamel)
      for (const a of [-0.26, 0.26]) {
        box(u + a * length, 1.414, sign * (d / 2 - 0.01), 0.043, 2.05, 0.055, graphite)
        box(side * (w / 2 - 0.008), 1.47, v + a * o.d, 0.049, 1.78, 0.056, graphite)
      }
      for (const t of [-1, 1]) {
        box(u + t * (length / 2 - 0.29), 1.48, sign * (d / 2), 0.097, 1.92, 0.089, enamel)
        box(side * (w / 2), 1.48, v + t * (o.d / 2 - 0.29), 0.096, 1.92, 0.091, enamel)
      }
      // Clad the two inward-facing walls with server cabinets. Keep the
      // fronts flush with the edges of the walkable cross aisle.
      box(near, 1.255, v, 0.042, 2.51, o.d, mid)
      box(near - side * 0.025, 1.56, v, 0.028, 1.27, o.d - 0.23, graphite)
      for (const a of [-1, 0, 1]) {
        const center = v + a * 0.524
        box(near - side * 0.055, 1.48, center, 0.038, 1.54, 0.481, 0x9da8b4)
        box(near - side * 0.079, 1.04, center, 0.015, 0.057, 0.481, paint)
        box(near - side * 0.079, 0.46, center, 0.019, 0.364, 0.481, 0x82939e)
        for (let j = 0; j < 7; j++)
          box(near - side * 0.077, 1.75 + j * 0.051, center, 0.024, 0.024, 0.34, ink)
        box(near - side * 0.087, 1.35, center, 0.048, 0.11, 0.226, graphite)
        box(near - side * 0.113, 1.36, center, 0.016, 0.036, 0.14, silver)
      }
      const wall = (sign * sideDoor) / 2
      const face = (dx, y, offset, width, height, depth, t, lit = true) =>
        box(u + dx, y, wall + offset * sign, width, height, depth, t, lit)
      face(0, 1.25, 0.023, length, 2.5, 0.067, graphite)
      face(0, 0.56, 0.004, length - 0.15, 0.79, 0.049, mid)
      face(0, 0.165, -0.013, length, 0.079, 0.044, paint)
      face(0, 2.26, -0.012, length, 0.164, 0.07, paint)
      const yaw = f * sign > 0 ? Math.PI : 0
      if (rack) {
        for (let i = -1; i <= 1; i++) {
          const dx = i * 0.74
          face(dx, 1.32, -0.012, 0.711, 1.685, 0.076, ink)
          panel(4 + i * side, x + u + dx, 1.32, z + f * (wall - 0.055 * sign), 0.652, 1.585, yaw, 0.84)
          for (const s of sides) face(dx + s * 0.34, 1.32, -0.057, 0.019, 1.68, 0.024, silver)
        }
      } else {
        face(0, 1.61, -0.023, length - 0.17, 1.067, 0.094, ink)
        panel(
          side === f ? 0 : f > 0 ? 1 : 2,
          x + u,
          1.61,
          z + f * (wall - 0.073 * sign),
          length - 0.26,
          0.951,
          yaw,
          1.12,
        )
        face(0, 1.04, -0.047, length - 0.12, 0.061, 0.19, silver)
        for (const a of [-1, 1]) {
          face(a * 0.378, 0.53, -0.023, 0.707, 0.54, 0.03, silver)
          face(a * 0.378, 0.694, -0.049, 0.193, 0.083, 0.027, ink)
          face(a * 0.378, 0.71, -0.063, 0.168, 0.021, 0.035, mid)
          for (let k = 0; k < 4; k++) face(a * 0.378, 0.34 + k * 0.041, -0.044, 0.546, 0.016, 0.025, graphite)
        }
        face(0, 0.931, -0.032, length - 0.23, 0.1, 0.085, graphite)
        face(0, 0.853, -0.073, length - 0.16, 0.039, 0.17, ink)
        for (let j = -4; j <= 4; j++)
          face(j * 0.14, 0.944, -0.079, 0.083, 0.031, 0.019, j % 3 ? accent : 0xffefaa, false)
        lamp(x + u, 1.53, z + f * (wall - 0.21 * sign), accent, 0.97, 2.8)
      }
    }
  }
  panel.finish()
}
