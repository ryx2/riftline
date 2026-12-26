import { embankment } from './elevation.mjs'

export function portPlan(index, box, blocks) {
  const cargo = (x, z, w, d) => box(x, z, w, d, 2.6, 'blue')
  const stores = (x, z, w, d) => box(x, z, w, d, 4.7, 'station')
  const goods = (x, z, w = 1.85, d = 1.85) => box(x, z, w, d, 1.17)
  if (index === 23) {
    // High Tide. Ascend the west seawall, push through customs or
    // weave through the reefer stacks beneath the east crane.
    embankment(box, blocks, -10, 0, false, 4.5, 8, 6.8, 2.46)
    box(-10, 0, 5.44, 3.75, 9, 'portal')
    blocks.at(-1).base = 8.1
    box(-7.14, 0, 1.28, 2.96, 8.76, 'cab')
    blocks.at(-1).base = 6.8
    for (const sign of [-1, 1])
      for (const side of [-1, 1]) box(-10 + sign * 2.08, side * 1.58, 0.31, 0.41, 8.1, 'support')
    stores(-17, -7.1, 4.2, 7.6)
    cargo(-16.3, 6.9, 2.5, 7.2)
    goods(-18.5, 1.7)
    goods(-6, -12.3)
    cargo(-3.6, -5.7, 2.45, 6.3)
    goods(-4.3, 3.8, 2.3)
    cargo(-1.6, 10.6, 7.8, 2.45)
    stores(3, -10.8, 7.5, 3.8)
    goods(3.3, -3, 2.55, 1.8)
    cargo(7.5, 2.5, 2.45, 7.2)
    cargo(14.8, -5, 8.2, 2.45)
    goods(11.9, 3)
    cargo(16.7, 6, 2.45, 8.6)
    stores(10, 10.7, 4.1, 4.2)
    goods(17, -11.5)
    goods(0, 5.6)
  }
  if (index === 25) {
    // Breakwater. A long open causeway overlooks the two fuel tanks
    // and the maintenance lane running along the south wall.
    embankment(box, blocks, 0, 6.5, true, 4.2, 10, 7.5, 2.78)
    for (const s of [-1, 1]) {
      box(6.4 * s, -4 + 2.7 * s, 5.6, 5.6, 6.5, 'tower')
      goods(14.5 * s, 1.8 * s, 2.2, 2.2)
      cargo(16 * s, -8, 2.45, 7.8)
      goods(6 * s, 12.8, 2.6)
    }
    stores(-2, -11.9, 7.4, 3.2)
    cargo(7.7, -10.3, 6.2, 2.45)
    goods(0, -4.5)
    cargo(-13.2, -2.2, 6.6, 2.4)
    stores(16.8, 9.5, 5.3, 6.2)
    cargo(-16.2, 11.4, 6.2, 2.45)
    goods(-5, 1.2)
    goods(0, 11.7)
  }
}
