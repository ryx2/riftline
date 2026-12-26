import { causeway } from './quay.mjs'
const dark = 0x3b3028,
  plaster = 0xd9b481,
  brass = 0xcb8533,
  glaze = 0x216668,
  brick = 0x9d4f32
const half = Math.PI / 2
export function pottery(index, { wall, wood, metal, pipe, accent }) {
  return (o) => {
    const { type, x, z, w, d, h, base } = o
    const drum = (y, t, r, color, batch = wall) => batch(x, y, z, r, t, r, color, pipe)
    if (type === 'deck' || type === 'bulwark') causeway(o, { wall, steel: metal }, 0xfdb640, 0xb68152)
    else if (type === 'seat' || type === 'upright') {
      wall(x, (h - 0.24) * 0.5, z, w, h - 0.24, d, plaster)
      wall(x, h - 0.12, z, w + 0.084, 0.24, d + 0.084, accent)
      wall(x, 0.14, z, w + 0.13, 0.28, d + 0.13, brick)
      for (const u of [-1, 1]) wall(x, h - 0.34, z + u * d * 0.5, w, 0.08, 0.06, glaze)
    } else if (type === 'flue') {
      for (const s of [-1, 1]) {
        metal(x, base + 0.37, z + s * 0.5, 0.74, w, 0.74, dark, pipe, 0, 0, half)
        for (let j = -2; j <= 2; j++) {
          metal(x + j, base + 0.37, z + s * 0.5, 0.82, 0.13, 0.82, 0x7a5032, pipe, 0, 0, half)
          for (const side of [-1, 1])
            metal(
              x + j + side * 0.062,
              base + 0.37,
              z + s * 0.5,
              0.89,
              0.035,
              0.89,
              0x5a4739,
              pipe,
              0,
              0,
              half,
            )
          for (let k = 0; k < 6; k++) {
            const a = ((k + 0.5) * Math.PI) / 3
            metal(
              x + j,
              base + 0.37 + Math.cos(a) * 0.416,
              z + s * 0.5 + 0.416 * Math.sin(a),
              0.065,
              0.205,
              0.065,
              0x89776b,
              pipe,
              0,
              0,
              half,
            )
          }
        }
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
      // Both furnaces share one masonry batch in kilns().
      return true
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
