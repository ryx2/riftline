// The two wings face the tracking dish. Positive local Z points to the
// courtyard. All three door centres sit on bot navigation grid lines.
export const wings = [1, -1].map((s) => ({ x: s * 13, z: s * 9, front: -s, w: 7, d: 6, h: 5.1 }))
export const ceiling = 2.52,
  sideDoor = 2.18,
  rearDoor = 2.06,
  opening = 3.6,
  sill = 1.4,
  lintel = 2.2
export const inLab = (index, x, z, pad = 0) =>
  index === 0 &&
  wings.some((room) => Math.abs(x - room.x) <= room.w / 2 + pad && Math.abs(z - room.z) <= room.d / 2 + pad)

export function labs(box, blocks) {
  for (const room of wings) {
    const { x, z, front, w, d } = room
    function part(u, v, width, depth, h, type, base = 0) {
      box(x + u, z + front * v, width, depth, h, type)
      const b = blocks.at(-1)
      b.lab = front
      if (base) b.base = base
    }
    for (const s of [-1, 1]) {
      // Solid corner service bays contain the racks and consoles. They
      // leave a straight passage between the two sliding door tracks.
      for (const [sign, gap] of [
        [-1, rearDoor],
        [1, opening],
      ]) {
        const width = (w - gap) / 2,
          depth = (d - sideDoor) / 2
        part(
          (s * (w - width)) / 2,
          (sign * (d - depth)) / 2,
          width,
          depth,
          ceiling,
          sign < 0 ? 'labRack' : 'labConsole',
        )
      }
      part(s * (w / 2 - 0.15), 0, 0.3, sideDoor, ceiling, 'labBeam', lintel)
    }
    part(0, -d / 2 + 0.15, rearDoor, 0.3, ceiling, 'labBeam', lintel)
    part(0, d / 2 - 0.16, opening, 0.32, ceiling, 'labBeam', lintel)
    part(0, d / 2 - 0.34, opening, 0.68, sill, 'labSill')
  }
}
