// Both yard ramps meet the mail floor. Keep the asymmetric doors and
// sorting windows in one frame shared by the shell and the walkable deck.
export const car = {
  x: 8.85,
  half: 6.6,
  depth: 1.5,
  floor: 1.23,
  ceiling: 3.9,
  door: 3.6,
  opening: 2.7,
  ramp: 3.25,
  sill: 2.46,
  lintel: 3.46,
}
export function mailPlan(box, blocks) {
  const { x, half, depth, floor, ceiling, door, opening, ramp, sill, lintel } = car
  function part(u, z, w, d, h, type, base = 0, grade = 0) {
    box(x + u, z, w, d, h, type)
    const o = blocks.at(-1)
    o.mail = true
    if (base) o.base = base
    if (type === 'deck' || grade) Object.assign(o, { gx: 0, gz: grade, alongX: false })
  }
  part(0, 0, half * 2, depth * 2, floor, 'deck')
  part(0, 0, half * 2, depth * 2, ceiling + 0.46, 'mailRoof', ceiling)
  for (const s of [-1, 1]) {
    const grade = (-s * floor) / ramp
    part(door * s, s * (depth + ramp / 2), opening, ramp, floor / 2, 'deck', 0, grade)
    for (const t of [-1, 1]) {
      part(
        door * s + t * (opening / 2 - 0.08),
        s * (depth + ramp / 2),
        0.16,
        ramp,
        floor / 2 + 0.52,
        'rampEdge',
        0,
        grade,
      )
    }
    // The end windows watch the main crossing and the pier approach.
    const end = s * (half - 0.12)
    for (const t of [-1, 1]) part(end, t * 1.07, 0.24, 0.86, ceiling, 'carEnd')
    part(end, 0, 0.24, 1.28, sill, 'carSill')
    part(end, 0, 0.24, 1.28, ceiling, 'carHeader', lintel)
    const bay = (a, b, type = 'carWall', h = ceiling, base = 0, thick = 0.22) =>
      part((s * (a + b)) / 2, s * (depth - thick / 2), b - a, thick, h, type, base)
    const near = door - opening / 2,
      far = door + opening / 2
    bay(-half + 0.24, -5.82)
    bay(-3.94, -3.43)
    for (const a of [-5.82, -3.43]) {
      bay(a, a + 1.88, 'carSill', sill)
      bay(a, a + 1.88, 'carHeader', ceiling, lintel)
    }
    bay(-1.55, -0.6)
    bay(-0.6, near, 'sorter', ceiling, 0, 0.47)
    bay(near, far, 'doorHeader', ceiling, 3.61)
    bay(far, half - 0.24)
  }
}
