// A steep east-west approach crosses the forest trail. Keep the lower
// passage independent of the window piers and instrument on the upper deck.
export const lookout = { edge: 3.2, run: 9.6, rise: 4.32, width: 3.6, roof: 7.18 }
export function lookoutPlan(box, blocks) {
  const { edge, run, rise, width, roof } = lookout
  function piece(x, z, w, d, h, type, options) {
    box(x, z, w, d, h, type)
    Object.assign(blocks.at(-1), { lookout: true }, options)
  }
  const level = { alongX: true, gx: 0, gz: 0 }
  const upper = { base: rise, railing: true }
  piece(0, 0, 2 * edge, 2 * edge, rise, 'deck', {
    ...level,
    base: 4.05,
    crossing: true,
    access: { offset: 0, width },
  })
  piece(0, 0, 2 * edge, 2 * edge, roof + 0.19, 'watchRoof', { base: roof })
  piece(0, 0, 1.38, 1.38, rise + 1.12, 'fireFinder', upper)
  for (const s of [-1, 1]) {
    const slope = { ...level, gx: (-s * rise) / run }
    const u = s * (edge + run / 2)
    piece(u, 0, run, width, rise / 2, 'deck', slope)
    piece(2.66 * s, 0, 1.08, width, 4.05, 'abutment')
    piece(1.9 * s, 0, 0.44, 3.4, 1.16, 'palisade', { downstairs: true })
    piece(s * 3.06, 0, 0.28, width, roof, 'lintel', { base: rise + 2.3 })
    piece(0, s * 3.06, 0.26, 0.28, roof, 'pier', upper)
    for (const t of [-1, 1]) {
      piece(u, t * 1.66, run, 0.28, rise / 2 + 0.89, 'bulwark', slope)
      piece(1.9 * s, 1.91 * t, 0.42, 0.42, 4.05, 'timber', { downstairs: true })
      piece(3.06 * s, t * 2.5, 0.28, 1.4, roof, 'pier', upper)
      piece(2.7 * t, 3.06 * s, 0.44, 0.28, roof, 'pier', upper)
      // The broad pair of windows on each face has one low observation sill
      // and a taller one for crouching out of sight during a reload.
      const top = rise + 2.25
      piece(1.305 * t, 3.06 * s, 2.35, 0.28, rise + (s === t ? 1.22 : 0.93), 'highSill', {
        ...upper,
        windowTop: top,
      })
      piece(1.305 * t, 3.06 * s, 2.35, 0.28, roof, 'lintel', { base: top })
    }
  }
}
