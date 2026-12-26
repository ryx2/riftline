import { embankment } from './elevation.mjs'

// Match the three vaulted north/south passages to the raised east/west
// walkway. The central deck and parapets leave clearance underneath.
export const bridge = {
  z: -7,
  width: 4.8,
  height: 3.65,
  span: 10,
  run: 8.3,
  crown: 3.4,
  radius: 1.2,
  spacing: 3.2,
}
export function aqueduct(box, blocks) {
  const { z, width, height, span, run, crown, radius, spacing } = bridge
  const start = blocks.length
  embankment(box, blocks, 0, z, true, width, span, run, height)
  for (const o of blocks.slice(start)) {
    o.bridge = true
    if (o.gx) continue
    if (o.type === 'deck') {
      o.base = crown
      o.crossing = true
    } else {
      o.base = height
      o.railing = true
    }
  }
  let left = -span / 2
  function pier(right) {
    box((left + right) / 2, z, right - left, width, crown, 'abutment')
  }
  for (const x of [-spacing, 0, spacing]) {
    pier(x - radius)
    box(x, z, 2 * radius, width, crown, 'arch')
    Object.assign(blocks.at(-1), { base: 2, vault: true })
    left = x + radius
  }
  pier(span / 2)
  // Stagger the outer exits. The centre stays a clear run to the point.
  for (const s of [-1, 1]) box(s * 2.68, z + s * 4.18, 2.15, 0.72, 1.28, 'seat')
}
