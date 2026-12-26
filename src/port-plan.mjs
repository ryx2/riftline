import { mailPlan } from './mail-plan.mjs'
import { embankment } from './elevation.mjs'

export function portPlan(index, box, blocks) {
  const cargo = (x, z, w, d) => box(x, z, w, d, 2.6, 'blue')
  const stores = (x, z, w, d) => box(x, z, w, d, 4.7, 'station')
  const goods = (x, z, w = 1.85, d = 1.85) => box(x, z, w, d, 1.17)
  if (index === 22) {
    // Separate the two halves of the train to make a central cut-through.
    box(-8.25, 0, 12, 3.04, 3.78, 'engine')
    box(-5.1, 0, 3.9, 3.04, 4.55, 'cabRoof')
    blocks.at(-1).base = 3.78
    mailPlan(box, blocks)
    for (const s of [-1, 1]) {
      stores(-14.2 * s, -10.9 * s, 9.3, 4.3)
      cargo(-3.2 * s, -10 * s, 2.4, 7.2)
      if (s === 1) cargo(11.7, -7.14, 7.4, 2.4)
      else cargo(-10.4, 6.8, 8.5, 2.4)
      goods(15.8 * s, -11.5 * s)
      goods(1.4 * s, -6.3 * s, 2.5)
      if (s === 1) goods(-11.2, -5.4)
      else goods(8.4, 6.6)
      goods(-18 * s, 3.6 * s)
      // Stacked cargo bridges the outside lane, leaving shelter underneath.
      box(2.55 * s, -10 * s, 13.4, 2.41, 5.1, 'span')
      blocks.at(-1).base = 2.6
      cargo(8.1 * s, -10 * s, 2.4, 2.4)
    }
  }
  if (index === 24) {
    // Sheltered ferry terminal. Cross the central ticket hall, slip
    // between counters or go around the exposed outside of the pier.
    box(0, 0, 18, 10.4, 5.52, 'terminal')
    blocks.at(-1).base = 4.88
    for (const s of [-1, 1]) {
      for (const v of [-1, 1]) {
        box(s * 8.45, v * 4.68, 0.74, 0.74, 4.88, 'column')
        box(s * 3.7, v * 4.68, 0.62, 0.62, 4.88, 'column')
      }
      box(6.1 * s, 4.68 * s, 4.2, 0.79, 1.13, 'kiosk')
      box(6.1 * s, 4.68 * s, 4.2, 0.79, 4.88, 'sign')
      blocks.at(-1).base = 2.24
      box(3.35 * s, 1.05 * s, 1.35, 3.75, 1.13, 'kiosk')
      stores(-14.8 * s, 9.7 * s, 7.6, 5.1)
      cargo(15.8 * s, 4.5 * s, 2.5, 7.3)
      cargo(4.7 * s, -11.2 * s, 7.5, 2.5)
      goods(-4 * s, -9.8 * s, 2.4, 1.8)
      goods(-12 * s, -2.4 * s)
      goods(-18 * s, -11 * s)
    }
  }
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
