import { embankment } from './elevation.mjs'

export function desertPlan(index, box, blocks) {
  const house = (x, z, w, d, h = 5.25) => box(x, z, w, d, h, 'station')
  const low = (x, z, w = 2.1, d = 1.56) => box(x, z, w, d, 1.16)
  const stone = (x, z, w, d, h = 2.68) => box(x, z, w, d, h, 'blue')
  function over(x, z, w, d, base, h, type) {
    box(x, z, w, d, h, type)
    blocks.at(-1).base = base
  }
  if (index === 7) {
    // Facing furnaces flank the central stokehole. The short walls block only crouched shots.
    over(0, 0, 6.5, 2.12, 3.7, 4.45, 'flue')
    for (const s of [-1, 1]) {
      box(s * 5, 0, 4.6, 4.6, 8.5, 'tower')
      house(14.5 * s, -7 * s, 6.3, 4.26)
      stone(13 * s, 0.7 * s, 2.4, 4.6)
      low(s * 8.6, s * 6.4, 4.3)
      low(17 * s, 8 * s)
      stone(6.5 * s, 12.2 * s, 6.8, 2.2)
      box(1.8 * s, 4.85 * s, 3.6, 0.72, 1.13, 'seat')
      low(2 * s, -10.4 * s)
      low(17.6 * s, -1.4 * s)
    }
  }
  if (index === 8) {
    // Stagger the covered shortcuts so each opens onto the other's flank.
    for (const s of [-1, 1]) {
      over(5.4 * s, -4.7 * s, 8, 5, 3.8, 4.36, 'gallery')
      house(14 * s, -10 * s, 5, 5)
      stone(14 * s, -1.24 * s, 4.52, 2.5)
      low(8.6 * s, 1.65 * s)
      low(14 * s, 5.8 * s)
      stone(5.36 * s, 10.9 * s, 2.3, 4.3)
      low(0.6 * s, 10.6 * s)
      low(16.75 * s, 12 * s)
      box(1 * s, 0.9 * s, 2.4, 0.55, 1.08, 'seat')
    }
  }
  if (index === 9) {
    box(0, 0, 4.35, 4.35, 6.48, 'tower')
    for (const s of [-1, 1]) {
      // Two porticos with a broad passage between the rows of columns.
      over(0, s * 7.3, 10, 3.65, 3.88, 4.42, 'portico')
      for (const t of [-1, 1])
        for (const x of [-4.4, 0, 4.4]) box(x, s * 7.3 + t * 1.26, 0.79, 0.79, 3.88, 'tower')
      house(s * 13.8, 7.4 * s, 6.4, 4.9)
      low(s * 7.9, -s * 7.65, 1.72, 3.28)
      stone(s * 12, -s * 0.38, 2.5, 4.3)
      low(17 * s, -6 * s)
      low(5.4 * s, 1.7 * s)
      stone(s * 5.1, s * 12.44, 4.1, 1.75)
      low(16.8 * s, 1.2 * s)
    }
  }
  if (index === 10) {
    embankment(box, blocks, 0, -7, true, 4.8, 10, 8.3, 2.7)
    for (const s of [-1, 1]) {
      stone(6 * s, -13, 6, 2.25)
      low(16.6 * s, -10 * s)
      house(15.6 * s, 0.6, 5.15, 4.48, 4.27)
      box(8.3 * s, 3.1, 1.15, 6.64, 1.17, 'seat')
      over(12 * s, 9.2, 6, 3.4, 3.65, 4.18, 'stand')
      for (const t of [-1, 1]) {
        box(12 * s + t * 2.68, 10.4, 0.5, 0.5, 3.65, 'upright')
        box(12 * s + t * 2.68, 8, 0.5, 0.5, 3.65, 'upright')
      }
      box(12 * s, 10.43, 5, 0.53, 1.1, 'seat')
      low(4.3 * s, -1.25)
      stone(4.3 * s, 10.4, 2.32, 4.5)
    }
    box(0, 4.65, 3.55, 3.55, 1.18, 'tower')
  }
}
