import { causeway } from './quay.mjs'
const dark = 0x3b3028,
  plaster = 0xd9b481,
  brass = 0xcb8533,
  glaze = 0x216668,
  brick = 0x9d4f32
const half = Math.PI / 2
export function pottery(root, index, { wall, wood, metal, pipe, accent }) {
  return (o) => {
    const { type, x, z, w, d, h, base } = o
    const drum = (y, t, r, color, batch = wall) => batch(x, y, z, r, t, r, color, pipe)
    if (type === 'deck' || type === 'bulwark') causeway(o, { wall, steel: metal }, 0xfdb640, 0xb68152)
    else if (type === 'seat' || type === 'upright') {
      wall(x, h * 0.5, z, w, h, d, plaster)
      wall(x, h - 0.12, z, w + 0.084, 0.24, d + 0.084, accent)
      wall(x, 0.14, z, w + 0.13, 0.28, d + 0.13, brick)
      for (const u of [-1, 1]) wall(x, h - 0.34, z + u * d * 0.5, w, 0.08, 0.06, glaze)
    } else if (type === 'flue') {
      for (const s of [-1, 1]) {
        metal(x, base + 0.37, z + s * 0.5, 0.74, w, 0.74, dark, pipe, 0, 0, half)
        for (let j = -2; j <= 2; j++)
          metal(x + j, base + 0.37, z + s * 0.5, 0.81, 0.15, 0.81, brass, pipe, 0, 0, half)
      }
    } else if (type === 'portico' || type === 'stand') {
      wall(x, h - 0.15, z, w, 0.3, d, plaster)
      for (const s of [-1, 1]) {
        wood(x, base + 0.14, z + s * (d / 2 - 0.44), w, 0.28, 0.34, dark)
        wall(x, h - 0.26, z + (s * d) / 2, w, 0.19, 0.065, accent)
      }
      for (let j = -Math.floor(w); j <= Math.floor(w); j++)
        wood(x + j * 0.48, h - 0.34, z, 0.18, 0.17, d + 0.58, 0x7e4e2b)
      for (let j = 0; j < 4; j++) wall(x + ((j - 1.5) * w) / 4, h + 0.09, z, w / 4 - 0.06, 0.19, 0.18, brick)
    } else if (type === 'tower' && index === 7) {
      // Bottle kilns with iron tension bands, firebrick courses and hot grates.
      drum(1.95, 3.9, w, brick)
      for (let j = 0; j < 10; j++) {
        const width = w - 0.31 * j
        drum(3.95 + j * 0.23, 0.24, width, j % 2 ? brick : 0xab6137)
      }
      drum(7.24, 2.52, 1.68, brick)
      for (const y of [0.23, 2.67, 3.72, 6.33, 8.32]) drum(y, 0.19, y > 5 ? 1.87 : w + 0.16, dark, metal)
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8
        const face = (u, y, v, b, t, l, c) =>
          metal(
            x + Math.sin(a) * v + Math.cos(a) * u,
            y,
            z + Math.cos(a) * v - Math.sin(a) * u,
            b,
            t,
            l,
            c,
            undefined,
            0,
            a,
          )
        if (i % 4 === 0) {
          face(0, 1.34, 2.25, 1.35, 1.78, 0.21, dark)
          face(0, 1.32, 2.38, 1.11, 1.5, 0.085, 0xff7322)
          for (let k = -2; k <= 2; k++) face(k * 0.22, 1.32, 2.45, 0.069, 1.62, 0.096, dark)
          for (const s of [-1, 1]) face(0, 1.32 + s * 0.37, 2.49, 1.23, 0.094, 0.073, dark)
          root.userData.lamps?.push([
            x + Math.sin(a) * 2.88,
            1.27,
            z + Math.cos(a) * 2.88,
            0xff6214,
            1.58,
            4.55,
          ])
        } else if (i % 2 === 0) face(0, 1.98, 2.31, 0.093, 3.62, 0.105, dark)
      }
    } else if (type === 'tower' && index === 9 && w < 1) {
      drum(h / 2, h, w, plaster)
      for (const y of [0.22, 3.61]) drum(y, 0.47, 1.02, glaze)
      for (const y of [0.5, 0.67, 3.19, 3.35]) drum(y, 0.109, 0.96, brass)
    } else if (type === 'tower' && index === 9) {
      // Brass astrolabe on a glazed stone pedestal. The meridian and dial are tilted independently.
      drum(1.58, 3.16, w, plaster)
      for (const y of [0.22, 2.48, 2.97]) drum(y, 0.38, w + 0.18, glaze)
      for (const y of [0.46, 2.24, 2.73]) drum(y, 0.079, w + 0.23, brass, metal)
      drum(3.31, 0.46, 2.15, dark)
      for (const [yaw, tilt] of [
        [0, 0.26],
        [1.31, -0.55],
        [2.94, 1.34],
      ]) {
        const r = 1.54
        for (let j = 0; j < 32; j++) {
          const a = (j * Math.PI) / 16
          const u = Math.cos(a) * r,
            v = Math.sin(a) * r
          const px = x + u * Math.cos(yaw) + v * Math.sin(tilt) * Math.sin(yaw)
          const pz = z - u * Math.sin(yaw) + v * Math.sin(tilt) * Math.cos(yaw)
          // Unit tangent of the inclined circle in world coordinates.
          const dx = -Math.sin(a) * Math.cos(yaw) + Math.cos(a) * Math.sin(tilt) * Math.sin(yaw)
          const dz = Math.sin(a) * Math.sin(yaw) + Math.cos(a) * Math.sin(tilt) * Math.cos(yaw)
          metal(
            px,
            4.9 + v * Math.cos(tilt),
            pz,
            0.335,
            0.118,
            0.12,
            j % 4 ? brass : dark,
            undefined,
            0,
            Math.atan2(-dz, dx),
            Math.asin(Math.cos(a) * Math.cos(tilt)),
          )
        }
      }
      metal(x, 4.9, z, 0.103, 4.58, 0.103, dark, pipe, 0.54, 0, 0.85)
      for (let j = -4; j <= 4; j++) drum(4.9 + j * 0.105, 0.11, Math.sqrt(1 - (j / 5) ** 2), brass, metal)
    } else if (type === 'tower' && index === 10) {
      // Sunken fountain with a tiled rim and alternating stone coping.
      drum(0.49, 0.98, w, plaster)
      drum(0.91, 0.19, w + 0.1, glaze)
      drum(1.01, 0.04, w - 0.17, 0x438581, metal)
      for (let i = 0; i < 24; i++) {
        const a = (i * Math.PI) / 12
        wall(
          x + Math.sin(a) * 1.66,
          1.085,
          z + Math.cos(a) * 1.66,
          0.434,
          0.19,
          0.27,
          i % 2 ? glaze : plaster,
          undefined,
          0,
          a,
        )
      }
    } else return false
    return true
  }
}
