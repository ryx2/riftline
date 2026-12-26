import { embankment } from './elevation.mjs'

export function alpinePlan(index, box, blocks) {
  const cliff = (x, z, w, d, h = 2.74) => box(x, z, w, d, h, 'red')
  const lodge = (x, z, w, d) => box(x, z, w, d, 5.15, 'station')
  const fir = (x, z, h = 13) => box(x, z, 1.15, 1.15, h, 'tower')
  const cases = (x, z, w = 1.85, d = 1.78) => box(x, z, w, d, 1.15)
  function over(x, z, w, d, base, h, type) {
    box(x, z, w, d, h, type)
    blocks.at(-1).base = base
  }
  if (index === 1) {
    // Cross the chiller plant beneath the pipes or take either service yard.
    for (const s of [-1, 1]) {
      box(5.4 * s, 0, 4.8, 4.8, 6.4, 'tower')
      lodge(14.6 * s, -8.7 * s, 6.45, 5.35)
      cliff(11.8 * s, 6 * s, 2.82, 6.5)
      cases(15.7 * s, 0.5 * s)
      cases(4 * s, 7.8 * s, 2.4)
      cliff(5.4 * s, -11.3 * s, 6.9, 2.95)
      cases(17.65 * s, 11 * s)
      box(-1.55 * s, 5 * s, 2.12, 1.05, 1.12, 'barrier')
    }
    over(0, 0, 6.38, 1.87, 3.68, 4.7, 'duct')
  }
  if (index === 2) {
    // Sheltered inner road with open bays onto the two outer passes.
    over(0, 0, 8, 17.4, 4.45, 5.16, 'tunnel')
    for (const s of [-1, 1]) {
      for (const z of [-8, -2.8, 2.8, 8]) box(3.58 * s, z, 0.84, 0.98, 4.45, 'buttress')
      box(3.58 * s, 5.4 * s, 0.84, 4.26, 1.12, 'barrier')
      box(3.58 * s, -5.4 * s, 0.84, 4.26, 4.45, 'buttress')
      cases(1.8 * s, -3.3 * s)
      lodge(13 * s, -8.8 * s, 6.44, 5.4)
      cliff(11.1 * s, 4.6 * s, 6.3, 3.48, 3.4)
      cliff(17.7 * s, -0.5 * s, 2.3, 4.55)
      fir(14.25 * s, 10.25 * s)
      cases(7.5 * s, 11.6 * s)
      cases(7.5 * s, -2.6 * s)
    }
  }
  if (index === 3) {
    // A slalom course overlooks the service switchbacks. Two timing gates
    // flank the crest. The west and east mouths can be approached from behind.
    embankment(box, blocks, 0, 6, true, 4.25, 11, 8.5, 2.85)
    for (const s of [-1, 1]) {
      over(5.35 * s, 6, 0.46, 4.29, 5.54, 6.16, 'gate')
      for (const v of [-1, 1]) box(s * 5.35, 6 + v * 1.94, 0.39, 0.28, 5.54, 'pole')
      lodge(s * 13, -10, 5.65, 5.56)
      cliff(s * 8, -1.2, 2.78, 6, 2.16)
      cases(17.7 * s, 1.2)
      cases(s * 8.35, 12.5, 2.45)
      cases(3 * s, s > 0 ? -11.1 : 12.5, 1.5)
    }
    cliff(-1, -4.8, 6.65, 2.18)
    box(-2.1, 1.1, 3.4, 1.15, 1.12, 'barrier')
    cliff(17, 11.3, 3.33, 4.53)
    cliff(-17, 9.9, 3.26, 4.75)
  }
  if (index === 4) {
    // Stalled groomer at the rescue yard. The low blade leaves a firing slit.
    box(0, -1, 4.05, 5.34, 2.96, 'cat')
    box(0, 2.38, 5.04, 1.43, 1.17, 'blade')
    lodge(12.3, -8.1, 7, 5.54)
    lodge(-13.2, 9, 6.2, 5.87)
    cliff(-10, -6, 3.42, 8.1)
    cliff(-16, -12.1, 5, 2.96)
    cliff(10.4, 7, 3.1, 7.4)
    cliff(16.5, 5, 2.95, 3.2)
    cases(6, 1.9)
    cases(-6.48, -9.8)
    cases(-16.5, 0.53)
    cases(15, 11.14)
    cases(3, -10.1, 3)
    for (const s of [-1, 1]) {
      box(4 * s, 8.7 * s, 3.5, 1, 1.08, 'barrier')
      fir(18 * s, -4.6 * s, 10.5)
    }
  }
  if (index === 5) {
    // Tracking station. Slip through the illuminated module connector
    // or use the fir grove as a screen against the south flank.
    box(-7.5, -2.5, 6.65, 6.65, 8.3, 'tower')
    lodge(7.8, -2.5, 6.8, 5.24)
    over(0, -2.5, 10.24, 4.26, 3.38, 5.97, 'labLink')
    for (const s of [-1, 1]) {
      box(s * 3.25, -2.5 + s * 1.77, 0.7, 0.7, 3.38, 'buttress')
      cases(2.42 * s, -2.5 - s * 1.77)
      cliff(15.2 * s, 7.5 * s, 4.39, 3.72)
      cases(-7 * s, -10.4 * s)
      cliff(1 * s, 10.74 * s, 3, 2.5, 1.87)
    }
    for (const [x, z] of [
      [-16, 1.8],
      [-11, 6.2],
      [-16.3, 12],
      [-4.6, 6.25],
      [5.3, 6.8],
      [12, 11.6],
      [16.15, -1.76],
      [13.8, -8],
      [6, -12],
    ])
      fir(x, z)
    cases(16.8, -11.4)
    cases(-17, 8.4)
  }
}
