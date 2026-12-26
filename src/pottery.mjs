import { causeway } from './quay.mjs'
const dark = 0x3b3028,
  plaster = 0xd9b481,
  brass = 0xcb8533,
  glaze = 0x216668,
  brick = 0x9d4f32
const half = Math.PI / 2
export function pottery({ wall, wood, metal, pipe, accent }) {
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
    } else if (type === 'tower' && w < 1) {
      drum(h / 2, h, w, plaster)
      for (const y of [0.22, 3.61]) drum(y, 0.47, 1.02, glaze)
      for (const y of [0.5, 0.67, 3.19, 3.35]) drum(y, 0.109, 0.96, brass)
    } else return type === 'tower' // Kilns and courtyard centerpieces have separate batches.
    return true
  }
}
