// Metres along the broken hull. The open ends and cargo doors use the same
// stations in the simulation, render mesh, tactical map and navigation grid.
export const hold = { left: -6.2, right: 9.4, door: 1.6, radius: 2.65, sill: 2.42 }
export function airstrip(box, blocks) {
  const { left, right, door, radius, sill } = hold
  const roof = (x, z, w, d, y, h, type) => {
    box(x, z, w, d, h, type)
    blocks.at(-1).base = y
  }
  roof((left + right) / 2, 0, right - left, 2 * radius, sill, 3.65, 'cabin')
  box(-11.74, 0, 4.68, 5.17, 3.63, 'flightdeck')
  box(-15.19, 0, 2.22, 4.19, 3.04, 'canopy')
  box(-17.11, 0, 1.62, 2.82, 1.93, 'nose')
  box(14.04, 0, 3.48, 4.92, 3.64, 'stern')
  box(16.88, 0, 2.2, 3.21, 3.83, 'cone')
  box(18.49, 0, 1.02, 1.87, 3.29, 'nozzle')
  roof(16, 0, 4.43, 0.42, 3.83, 9.74, 'fin')
  for (const s of [-1, 1]) {
    const far = s < 0 ? left : right
    for (const side of [-1, 1])
      box((far + s * door) / 2, side * (radius - 0.18), Math.abs(far) - door, 0.36, sill, 'hull')
    roof(5.02, 3.96 * s, 4.12, 4.52, 3.04, 3.54, 'wing')
    roof(5.96, 8.81 * s, 3.15, 5.18, 3.04, 3.54, 'wing')
    roof(17.49, 2.7 * s, 2.48, 5.4, 3.16, 4.13, 'stabilizer')
    box(s * 3.92, s * 1.65, 2.48, 1.25, 1.13, 'load')
    box(s * 15.15, -s * 9.72, 6.4, 5.1, 4.35, 'shed')
    box(s * 11.85, s * 10.35, 5.27, 1.36, 1.22, 'load')
    box(s * 4.55, -s * 12.93, 3.2, 2.28, 2.12, 'load')
    box(s * 18.11, s * 6.41, 2.5, 1.74, 1.25, 'load')
    box(s > 0 ? 7.93 : -5.23, -s * 6.22, 2.07, 2.05, 1.21, 'load')
    box(-s * 2.15, s * 6.63, 2.08, 1.69, 1.18, 'load')
  }
  box(3.58, 8.87, 4.6, 3.24, 2.94, 'fan')
  box(-5.08, -9.22, 4.6, 3.24, 2.94, 'fan')
}
