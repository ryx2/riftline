// Local +X faces out of the lodge. Mirroring both axes keeps the uphill
// approach beside the ground-floor door, with room for two navigation rows.
export const trestle = { end: 9.7, rise: 3.4, run: 7.6, width: 2.7, offset: 0.85, roof: 6.28 }
export function crossingPlan(box, blocks) {
  const { end, rise, run, width, offset, roof } = trestle
  function part(x, z, w, d, h, type, options = {}) {
    box(x, z, w, d, h, type)
    return Object.assign(blocks.at(-1), { trestle: true }, options)
  }
  const grade = { alongX: true, gx: 0, gz: 0 }
  const deck = part(0, 0, 2 * end, 6, rise, 'deck', {
    ...grade,
    base: 3.15,
    crossing: true,
    access: { offset, width },
  })
  const upper = { base: rise, railing: true }
  part(0, 0, 1.56, 1.32, rise + 1.78, 'cache', upper)
  for (const s of [-1, 1]) {
    // An apron of joists fills the space above the ground floor ceilings.
    part(s * 7, 0, 5.4, 6, deck.base, 'joists', { base: 2.81 })
    part(s * 7, 0, 5.4, 6, roof + 0.2, 'loftRoof', { base: roof })
    const slope = { ...grade, gx: (-s * rise) / run }
    part(s * (end + run / 2), s * offset, run, width, rise / 2, 'deck', slope)
    for (const t of [-1, 1]) {
      part(
        s * (end + run / 2),
        s * (offset + t * (width / 2 - 0.11)),
        run,
        0.22,
        rise / 2 + 0.88,
        'bulwark',
        slope,
      )
      // Two long windows overlook the trails on either side of each loft.
      const z = s * t * 2.86
      const top = rise + 2.13
      part(s * 7, z, 3.12, 0.28, rise + 1.04, 'highSill', { ...upper, windowTop: top })
      part(s * 7, z, 3.12, 0.28, roof, 'lintel', { base: top })
      for (const u of [-1, 1]) part(s * (7 + u * 2.13), z, 1.14, 0.28, roof, 'boardWall', upper)
      part(s * 4.44, s * t * 2.31, 0.28, 1.38, roof, 'boardWall', upper)
      const edge = offset + (t * width) / 2
      part(s * 9.56, (s * (3 * t + edge)) / 2, 0.28, 3 - Math.abs(edge), roof, 'boardWall', upper)
    }
    part(s * 4.44, 0, 0.28, 3.24, roof, 'lintel', { base: rise + 2.32 })
    part(s * 9.56, s * offset, 0.28, width, roof, 'lintel', { base: rise + 2.32 })
    // Opposite ends of each railing provide a protected reload position.
    for (const t of [-1, 1])
      part(t * 2.15, s * 2.88, 4.3, 0.24, rise + (t === s ? 1.29 : 0.73), 'parapet', upper)
  }
}
