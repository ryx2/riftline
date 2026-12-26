import { embankment } from './elevation.mjs'

export function forestPlan(index, box, blocks) {
  const lodge = (x, z, w, d, high = false) => box(x, z, w, d, high ? 5.4 : 3.35, high ? 'station' : 'relay')
  const fir = (x, z) => box(x, z, 1.25, 1.25, 16, 'tower')
  const pile = (x, z, along = true) =>
    box(x, z, along ? 3.45 : 1.7, along ? 1.7 : 3.45, 2.6, along ? 'blue' : 'red')
  const low = (x, z) => box(x, z, 1.88, 1.82, 1.15)
  function overhead(x, z, w, d, base, h, type) {
    box(x, z, w, d, h, type)
    blocks.at(-1).base = base
  }
  if (index === 16) {
    // The open end of the mill looks across the roller bed. Crouch to break sight.
    overhead(0, 0, 14, 8, 4.5, 6.2, 'mill')
    box(0, 0, 7.6, 1.54, 1.12, 'rollers')
    for (const s of [-1, 1]) {
      for (const x of [-6, 0, 6]) box(x, s * 3.45, 0.42, 0.42, 4.5, 'timber')
      lodge(14.65 * s, 7.1 * s, 6, 5, true)
      pile(10.5 * s, -2.1 * s, false)
      pile(3.8 * s, 10 * s)
      fir(8 * s, 7.4 * s)
      low(16.7 * s, -0.5 * s)
      low(9 * s, -8 * s)
      fir(15.9 * s, -10 * s)
      pile(14 * s, -13 * s)
    }
  }
  if (index === 17) {
    overhead(0, 0, 6.23, 6.23, 4.05, 8.64, 'watch')
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) box(s * 1.9, t * 1.9, 0.42, 0.42, 4.05, 'timber')
      box(s * 1.9, 0, 0.4, 3.4, 1.16, 'palisade')
      pile(5 * s, -5.35 * s)
      low(2 * s, 7 * s)
      lodge(11.5 * s, 3.9 * s, 5.4, 5.2, true)
      pile(16.55 * s, -2 * s, false)
      fir(9 * s, -5.7 * s)
      fir(15 * s, 11.5 * s)
      lodge(6.35 * s, 12 * s, 4.2, 3.2)
      low(14.4 * s, -9.7 * s)
    }
  }
  if (index === 18) {
    overhead(0, 0, 8.6, 3.3, 3.15, 5.1, 'link')
    for (const s of [-1, 1]) {
      overhead(7 * s, 0, 5.4, 6, 2.81, 5.4, 'loft')
      fir(2 * s, 6.6 * s)
      fir(6.1 * s, 10.9 * s)
      fir(16 * s, 1.2 * s)
      pile(13 * s, -6 * s, false)
      pile(15.5 * s, 8 * s)
      low(11.6 * s, 12.3 * s)
      low(6.6 * s, -6.3 * s)
      lodge(1.7 * s, -12 * s, 4, 3.3)
      low(17.6 * s, -11.1 * s)
    }
    // Keep the two upper floors and bridge. The ground floors have two
    // trail doors, a side entrance and an open firing port under the link.
    for (const s of [-1, 1]) {
      function piece(x, z, w, d, h = 2.81, base = 0, type = 'planks') {
        box(s * x, s * z, w, d, h, type)
        if (base) blocks.at(-1).base = base
      }
      for (const end of [-1, 1]) {
        for (const j of [-1, 1]) piece(7 + j * 1.84, end * 2.86, 1.72, 0.28)
        piece(7, end * 2.86, 1.96, 0.28, 2.81, 2.29)
        piece(4.44, end * 2.11, 0.28, 1.22)
      }
      piece(4.44, 0, 0.28, 3, 1.44, 0, 'sill')
      piece(4.44, 0, 0.28, 3, 2.81, 2.2)
      // A 2 m side entrance includes two integer navigation rows at
      // z = -1 and -2 after allowing 49 cm clearance on each side.
      piece(9.56, -2.61, 0.28, 0.22)
      piece(9.56, 1.11, 0.28, 3.22)
      piece(9.56, -1.5, 0.28, 2, 2.81, 2.29)
      piece(9.03, 1.21, 0.78, 2.42, 0.96, 0, 'counter')
    }
  }
  if (index === 19) {
    embankment(box, blocks, 6, 0, false, 4.8, 8, 7.25, 2.64)
    overhead(6, 0, 5.25, 8.5, 6, 7.4, 'ridge')
    for (const s of [-1, 1]) {
      for (const z of [-3.85, 0, 3.85]) box(6 + s * 2.23, z, 0.32, 0.32, 6, 'timber')
      lodge(-10, s * 8.8, 5.6, 4.2, s === 1)
      fir(-16, s * 4.8)
      pile(-1, s * 6.3, false)
      low(1.5, s * 11)
      fir(11, s * 6.8)
    }
    low(-13.2, 0.6)
    pile(-5.6, -0.8)
    lodge(15.9, -4.7, 4.9, 4.5, true)
    pile(15.2, 6)
    low(13, 1)
  }
  if (index === 20) {
    overhead(-3, 1, 5.7, 5.7, 3.55, 8.8, 'cistern')
    for (const s of [-1, 1]) {
      for (const t of [-1, 1]) box(-3 + s * 1.85, 1 + t * 1.85, 0.65, 0.65, 3.55, 'timber')
      pile(3, -s * 5.15, false)
      lodge(14.6 * s, s * 7, 5.55, 5.2, true)
      low(s * 15.2, 0)
      low(9 * s, -8 * s)
      fir(13 * s, -11.4 * s)
      pile(s * 5.6, 12 * s)
      fir(s * 7.2, s * 7.6)
    }
    lodge(-11.4, 1.6, 3.9, 5.4)
    fir(-4, -6)
    pile(9, 1)
    low(-2, 6.9)
  }
}
