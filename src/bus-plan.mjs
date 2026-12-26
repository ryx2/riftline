// Opposite doors open onto two different streets. Each turn through an
// aisle is mirrored by the other vehicle across the junction.
export const buses = [
  { x: -5, z: -4.5, route: 'Central bus' },
  { x: 5, z: 4.5, route: 'Harbour bus' },
]
export const coach = {
  half: 1.27,
  end: 5.3,
  cabin: 3.16,
  aisle: 0.77,
  door: 1.5,
  opening: 1.84,
  floor: 0.16,
  ramp: 0.72,
  ceiling: 2.47,
  sill: 1.48,
}

export function busPlan(box, blocks) {
  const { half, end, cabin, aisle, door, opening, floor, ramp, ceiling, sill } = coach
  for (const { x, z } of buses) {
    function segment(u, v, w, d, h, type, base = 0) {
      box(x + u, z + v, w, d, h, type)
      const b = blocks.at(-1)
      if (base) b.base = base
      if (type === 'deck')
        Object.assign(b, { gx: u ? (-Math.sign(u) * floor) / ramp : 0, gz: 0, alongX: true })
    }
    segment(0, 0, 2 * half, 2 * end, 3.08, 'bus', ceiling)
    segment(0, 0, 2 * aisle, 2 * cabin, floor, 'deck')
    for (const s of [-1, 1]) {
      segment(0, (s * (end + cabin)) / 2, 2 * half, end - cabin, ceiling, 'busEnd')
      segment(s * (aisle + ramp / 2), s * door, ramp, opening, floor / 2, 'deck')
      // Seats back onto the open windows. Their collision extends inward
      // as far as the cushion so a crouching player can hold the aisle.
      const offset = (s * (half + aisle)) / 2
      segment(offset, -s * door, half - aisle, opening, sill, 'busSeat')
      segment(offset, 0, half - aisle, 2 * door - opening, ceiling, 'busPanel')
      const jamb = door + opening / 2
      for (const side of [-1, 1])
        segment(offset, (side * (jamb + cabin)) / 2, half - aisle, cabin - jamb, ceiling, 'busPanel')
    }
  }
}
