import * as T from 'three'
import { siding } from './panels.mjs'

// The same flared footing fits across or along the lane. Extrude along local
// X so the unscaled shape occupies exactly the collision box, from y=0 to 1.
const edge = [
  [0.5, 0],
  [0.5, 0.17],
  [0.475, 0.2],
  [0.33, 0.48],
  [0.32, 0.54],
  [0.32, 0.94],
  [0.265, 1],
]
const section = new T.Shape(
  [
    ...edge,
    ...edge
      .slice()
      .reverse()
      .map(([d, y]) => [-d, y]),
  ].map(([d, y]) => new T.Vector2(d, y)),
)
const casting = new T.ExtrudeGeometry(section, { depth: 1, bevelEnabled: false })
  .translate(0, 0, -0.5)
  .rotateY(Math.PI / 2)

export function roadblock({ x, z, w, h, d }, { wall, steel, paint, tube, cap, marks }) {
  const wide = w > d
  const len = Math.max(w, d),
    depth = Math.min(w, d)
  const yaw = wide ? 0 : Math.PI / 2
  const at = (u, y, v) => (wide ? [x + u, y, z + v] : [x + v, y, z - u])
  wall(x, 0, z, len, h, depth, 0x999d99, casting, 0, yaw)
  cap(x, h - 0.01, z, wide ? len : depth * 0.63, wide ? depth * 0.63 : len, 0.114)
  // Long roadblocks use a pair of individual reflector plates on each side.
  const n = len > 3 ? 2 : 1,
    span = len / n
  for (const side of [-1, 1]) {
    const surface = side * depth * 0.32,
      y = h * 0.748
    for (let i = 0; i < n; i++) {
      const u = (i + 0.5) * span - len / 2
      steel(...at(u, y, surface), span - 0.15, 0.317, 0.047, 0x313639, undefined, 0, yaw)
      marks(2, ...at(u, y, surface + side * 0.026), span - 0.19, 0.27, yaw + (side < 0 ? Math.PI : 0))
      for (const sign of [-1, 1]) {
        const dx = u + sign * (span * 0.5 - 0.204)
        steel(...at(dx, 0.124, side * depth * 0.5), 0.21, 0.133, 0.019, 0x343837, undefined, 0, yaw)
        steel(
          ...at(dx, y, surface + side * 0.03),
          0.043,
          0.031,
          0.043,
          0x878987,
          tube,
          wide ? Math.PI / 2 : 0,
          0,
          wide ? 0 : Math.PI / 2,
        )
      }
    }
    for (const s of [-1, 1]) {
      const u = side * (len * 0.5 - 0.035)
      steel(...at(u, 0.823, s * 0.197 * depth), 0.084, 0.278, 0.104, 0x33383a, undefined, 0, yaw)
      paint(
        ...at(u + side * 0.044, 0.835, s * 0.197 * depth),
        0.011,
        0.182,
        0.068,
        0xffb441,
        undefined,
        0,
        yaw,
      )
    }
  }
}

// Four weathered enamel labels share one draw and one mip chain. The same
// chiller letter and color are visible from both approaches.
export function markings(root, texture) {
  const map = texture(512, 512, (ctx) => {
    const rect = (c, ...args) => {
      ctx.fillStyle = c
      ctx.fillRect(...args)
    }
    const text = (c, s, size, x, y, width) => {
      ctx.fillStyle = c
      ctx.font = '900 ' + size + 'px Arial, sans-serif'
      ctx.fillText(s, x, y, width)
    }
    const ivory = '#f3eed9',
      carbon = '#1e2629'
    rect(carbon, 0, 0, 512, 512)
    for (let i = 0; i < 2; i++) {
      const y = i * 128
      rect(i ? '#155474' : '#a82916', 9, y + 7, 494, 114)
      rect(ivory, 15, y + 12, 109, 104)
      text(carbon, i ? 'B' : 'A', 122, 25, y + 108, 87)
      text(ivory, 'CHILLER', 62, 143, y + 71, 282)
      rect(ivory, 146, y + 80, 273, 3)
      text(ivory, i ? '02   /   RETURN' : '01   /   SUPPLY', 24, 148, y + 108, 255)
      for (let j = 0; j < 3; j++) rect(ivory, 440 + 17 * j, y + 25, 9, 77)
    }
    rect('#e7e3d5', 5, 260, 502, 119)
    for (let i = 0; i < 8; i++) {
      ctx.save()
      ctx.translate(13 + 61 * i, 262)
      ctx.transform(1, 0, 0.245, 1, 0, 0)
      rect('#b7351c', 0, 0, 31, 115)
      ctx.restore()
    }
    rect('#dda126', 6, 390, 500, 116)
    text(carbon, 'HIGH PRESSURE', 49, 25, 447, 463)
    rect(carbon, 25, 458, 461, 3)
    text(carbon, 'NH₃    /    REFRIGERANT', 31, 25, 494, 451)
    let seed = 4261
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let j = 0; j < 14000; j++) {
      const stain = j % 21 === 0
      rect(
        j % 3 ? '#251c1638' : '#fff9ed45',
        random() * 512,
        random() * 512,
        random() * 4,
        stain ? random() * 43 : random() * 3,
      )
    }
  })
  return siding(root, map, 1, 4, 0.18)
}
