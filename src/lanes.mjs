// Hand-built Metro districts. Roofs use base to leave a full walkable
// underpass. Counters and upper panels share a footprint around firing ports.
export function cityPlan(index, box, blocks) {
  const cover = (x, z, w = 1.65, d = 1.5, h = 1.17) => box(x, z, w, d, h, 'crate')
  const shop = (x, z, w, d, h = 5.5) => box(x, z, w, d, h, 'station')
  function span(x, z, w, d, base, h, type) {
    box(x, z, w, d, h, type)
    blocks.at(-1).base = base
  }
  if (index === 11) {
    // Skyline. The express runs across the market. One flank passes a
    // pair of ticket windows and the other winds behind the shops.
    span(0, 0, 44, 4.9, 4.75, 5.68, 'viaduct')
    for (const x of [-16, -6, 5, 16]) box(x, 0, 1.45, 2.35, 4.75, 'pylon')
    shop(-14, -9, 8.2, 4.6)
    shop(-7, -12.1, 3, 4.4)
    shop(14, 10.4, 9.4, 5.1)
    shop(7, 7.5, 3.4, 3.3, 6)
    shop(-10, 9.3, 4.4, 8)
    shop(11.7, -10, 4.7, 7.4)
    box(-15, 6, 4, 2, 1.07, 'stall')
    box(5, -8.2, 4.1, 1.85, 1.1, 'stall')
    box(0.5, 5.2, 4, 1, 1.1, 'counter')
    span(0.5, 5.2, 4, 1, 1.98, 3.2, 'header')
    for (const x of [-1.65, 2.65]) box(x, 5.2, 0.32, 1, 3.2, 'pylon')
    cover(-2.8, -5.2, 2.8, 1.6)
    cover(17, -4)
    cover(-18, 11)
    cover(1, 12.5, 2.3)
    cover(-18, -4)
  }
  if (index === 13) {
    // Crosswalk. Staggered buses interrupt the diagonal through the
    // junction. The shelter offers a short escape into the east alley.
    box(-5, -4.5, 2.54, 10.6, 3.08, 'bus')
    box(5, 4.6, 2.54, 10.6, 3.08, 'bus')
    for (const s of [-1, 1]) {
      shop(-14 * s, -10.3 * s, 8.3, 5.15)
      shop(15 * s, -5.9 * s, 6.4, 3.75)
      shop(9 * s, -10.5 * s, 3.6, 6.4)
      box(-14.7 * s, 1.5 * s, 4.1, 1.9, 1.1, 'stall')
      box(-1.3 * s, 7.5 * s, 1.04, 3.8, 1.05, 'counter')
      cover(-10 * s, 4.1 * s, 2.7)
      cover(-2.6 * s, 12.8 * s)
      cover(18 * s, 6 * s)
    }
    span(11.1, 0.2, 3.9, 6.7, 2.98, 3.24, 'shelter')
    for (const z of [-2.75, 3.15]) box(12.45, z, 0.38, 0.46, 3, 'pylon')
    box(12.45, 0.2, 0.46, 3.65, 2.99, 'billboard')
  }
  if (index === 14) {
    // Afterglow. A roofed dance floor, two service corridors, a row of
    // booths and a long diagonal through the two open ends of the hall.
    span(0, 0, 15.6, 10.5, 4.65, 5.1, 'disco')
    for (const s of [-1, 1]) {
      box(7.3 * s, -3.25 * s, 0.85, 4, 4.65, 'club')
      box(7.3 * s, 4 * s, 0.85, 2.5, 4.65, 'club')
      box(4.6 * s, 4.85 * s, 4.8, 0.8, 1.1, 'counter')
      span(4.6 * s, 4.85 * s, 4.8, 0.8, 2.1, 4.65, 'club')
      box(2.2 * s, 4.85 * s, 0.4, 0.8, 4.65, 'club')
      box(-3.4 * s, 1.25 * s, 1.25, 3.7, 1.08, 'counter')
      shop(16.3 * s, -7.2 * s, 5.4, 8.4, 6.1)
      shop(-7 * s, -11.3 * s, 7.7, 4.6)
      box(3.2 * s, -10.6 * s, 4.1, 1.9, 1.16, 'stall')
      cover(-13.3 * s, -1.25 * s, 2.3)
      cover(11 * s, -12.8 * s)
      cover(-17.2 * s, -7 * s, 1.9, 2.3)
    }
  }
  if (index === 15) {
    // The Grid. Peer through the switching hall from the street, circle
    // behind its dual rows of equipment or enter through the loading dock.
    span(-2, 0, 18, 10.8, 3.8, 4.25, 'hall')
    for (const x of [-9.2, -3.5, 3.8]) {
      box(x, -4.9, 3.6, 1, 3.8, 'server')
      box(x + 1.1, 4.9, 3.6, 1, 3.8, 'server')
    }
    box(-10.5, 1.8, 1, 4.6, 3.8, 'server')
    box(6.5, -1.65, 1, 4.5, 3.8, 'server')
    box(-5.5, -0.45, 1.45, 3.2, 2.6, 'server')
    box(0.9, 1.25, 1.45, 3.1, 2.6, 'server')
    for (const s of [-1, 1]) {
      shop(16 * s, 9 * s, 5.7, 8.1)
      shop(7 * s, 11 * s, 6.5, 3.7)
      box(-4 * s, 10 * s, 4.4, 1.9, 1.1, 'stall')
      cover(-11.1 * s, 10.5 * s, 2.1)
      cover(16 * s, -5.4 * s, 2.1)
      cover(-15.9 * s, 2.5 * s)
    }
    box(11, -4, 1.25, 6, 1.2, 'counter')
  }
}
