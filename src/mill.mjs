import { causeway } from './quay.mjs'

const sides = [-1, 1],
  bark = 0x53341e,
  pine = 0xb08256,
  stone = 0x83786a,
  iron = 0x383534,
  amber = 0xe59d25
const half = Math.PI / 2
export function mill({ wood, steel, wall, log, accent, watch }) {
  return (o) => {
    const { type, x, z, h, w, d, base } = o
    if (type === 'deck' || type === 'bulwark')
      causeway(o, { steel: wood, wall, planks: true }, 0xe2b069, 0x896441)
    else if (type === 'watch') watch(x, z, h, true)
    else if (type === 'timber') {
      wood(x, h / 2, z, w, h, d, bark)
      wall(x, 0.32, z, w + 0.12, 0.64, d + 0.12, stone)
      for (const y of [0.72, h - 0.2]) steel(x, y, z, w + 0.05, 0.16, d + 0.05, iron)
    } else if (type === 'palisade') {
      for (let i = -2; i <= 2; i++) wood(x, 0.12 + 0.23 * (i + 2), z, w, d, 0.24, pine, log, half)
      for (const s of sides) steel(x, h / 2, z + s * 1.33, 0.43, h, 0.08, iron)
    } else if (type === 'cistern') {
      // Staved cedar tank with a cone roof, iron hoops and an overflow pipe.
      wood(x, 5.64, z, 5.28, 4.02, 5.28, bark, log)
      for (let i = 0; i < 44; i++) {
        const a = (i * Math.PI) / 22
        wood(
          x + 2.63 * Math.sin(a),
          5.64,
          z + 2.63 * Math.cos(a),
          0.376,
          4,
          0.135,
          i % 3 ? pine : 0x956644,
          undefined,
          0,
          a,
        )
      }
      for (let i = 0; i < 6; i++) steel(x, 3.85 + 0.72 * i, z, 5.7, 0.11, 5.7, iron, log)
      for (let i = 0; i < 8; i++)
        steel(x, 7.69 + i * 0.14, z, 5.95 - i * 0.74, 0.16, 5.95 - i * 0.74, accent, log)
      for (const s of sides) {
        wood(x, base + 0.06, z + s * 1.85, 5.72, 0.22, 0.58, bark)
        wood(x + s * 1.85, base + 0.06, z, 0.58, 0.22, 5.72, bark)
        for (let i = 0; i < 14; i++) steel(x + i * 0.29 - 1.9, 4.07, z + s * 2.94, 0.053, 0.88, 0.053, iron)
        steel(x, 4.51, z + s * 2.94, 3.94, 0.063, 0.063, iron)
        steel(x, 3.64, z + s * 2.56, 4, 0.13, 0.95, iron)
      }
      steel(x, base + 0.04, z, 5.4, 0.1, 5.4, bark, log)
    } else if (type === 'rollers') {
      steel(x, 0.46, z, w, 0.92, d, iron)
      for (const s of sides) {
        steel(x, 0.9, z + s * 0.75, w, 0.31, 0.12, amber)
        for (let i = -3; i <= 3; i++) steel(x + i, 0.41, z + s * 0.78, 0.91, 0.74, 0.08, 0x436661)
      }
      for (let i = -12; i <= 12; i++) steel(x + 0.3 * i, 0.99, z, 0.26, 1.44, 0.26, 0xb5bbc1, log, half)
    } else if (['link', 'mill', 'ridge'].includes(type)) {
      // A transverse truss every few metres with a matching corrugated roof.
      const turn = type === 'ridge',
        len = turn ? d : w,
        width = turn ? w : d
      function beam(draw, u, y, v, l, t, b, color, tilt = 0, brace = 0) {
        if (turn) draw(x + v, y, z + u, b, t, l, color, undefined, -brace, 0, -tilt)
        else draw(x + u, y, z + v, l, t, b, color, undefined, tilt, 0, brace)
      }
      const sill = type === 'link' ? base + 1.19 : base + 0.21
      if (type === 'link') beam(wood, 0, base + 0.11, 0, len, 0.22, width, bark)
      const angle = Math.atan2(h - sill, width / 2),
        run = Math.hypot(width / 2, h - sill)
      for (const s of sides) {
        const edge = s * (width / 2 - 0.19)
        beam(steel, 0, (sill + h) / 2, (s * width) / 4, len, 0.14, run + 0.16, accent, s * angle)
        for (let i = 0; i <= Math.round(len * 2); i++)
          beam(
            steel,
            (i * len) / Math.round(len * 2) - len / 2,
            (sill + h) / 2 + 0.08,
            (s * width) / 4,
            0.044,
            0.085,
            run,
            iron,
            s * angle,
          )
        beam(wood, 0, sill, edge, len, 0.31, 0.28, pine)
        for (const u of [-1, 0, 1]) {
          const pos = u * (type === 'mill' ? 6 : len / 2 - 0.4)
          beam(wood, pos, sill, 0, 0.23, 0.25, width, bark)
          beam(wood, pos, sill + 0.41, edge * 0.51, 0.2, 0.2, run, pine, s * angle)
          if (type !== 'link') beam(wood, pos, sill - 0.48, edge - s * 0.58, 0.2, 1.66, 0.19, pine, -s * 0.8)
        }
        if (type === 'link')
          for (let j = -4; j <= 4; j++) {
            beam(wood, j * 0.92, base + 0.65, edge, 0.13, 1.22, 0.14, pine)
            for (const t of sides)
              beam(wood, j * 0.92, base + 0.65, edge, 0.082, 1.36, 0.085, pine, 0, t * 0.76)
          }
      }
      beam(steel, 0, h, 0, len, 0.18, 0.18, iron)
      if (type === 'mill') {
        steel(0, 4.57, 0, 13, 0.29, 0.24, amber)
        steel(-2, 4.3, 0, 1.14, 0.44, 0.72, amber)
        for (const s of sides) steel(-2 + s * 0.31, 3.8, 0, 0.042, 0.86, 0.042, iron)
        steel(-2, 3.42, 0, 0.73, 0.14, 0.27, amber)
      }
    } else return false
    return true
  }
}
