// Each ramp is a footprint clipped by a plane. Heights are derived from
// the same active layout on both peers, including when scrubbing a replay.
let floors = []
export let crossing
// At a bridge end a ramp may share the facade with a street entrance.
// Only the approach in line with the ramp leads onto the upper deck.
export function below(z, under, x) {
  if (!crossing) return
  if (under || z < crossing.t || z > crossing.b) return true
  const a = crossing.access
  if (a && (x < crossing.l || x > crossing.r)) return Math.abs(z - Math.sign(x) * a.offset) > a.width / 2
  return false
}
export function setFloors(blocks) {
  floors = blocks.filter((o) => o.type === 'deck')
  crossing = floors.find((o) => o.crossing)
}
export const topAt = (o, x, z) => o.h + o.gx * (x - o.x) + o.gz * (z - o.z)
export function ground(x, z, under) {
  const o = floorAt(x, z, under)
  return o ? Math.max(0, topAt(o, x, z)) : 0
}

// The player cannot cross the parapet from either side. Both open ends
// meet grade exactly, so a sprint or slide can continue onto the ramp.
export function embankment(box, blocks, x, z, alongX, width, span, run, height) {
  const put = (u, v, length, breadth, y, slope, type) => {
    if (alongX) box(x + u, z + v, length, breadth, y, type)
    else box(x + v, z + u, breadth, length, y, type)
    Object.assign(blocks.at(-1), { gx: alongX ? slope : 0, gz: alongX ? 0 : slope, alongX })
  }
  for (const end of [0, -1, 1]) {
    const u = (end * (span + run)) / 2
    const y = end ? height / 2 : height
    const grade = (-end * height) / run
    put(u, 0, end ? run : span, width, y, grade, 'deck')
    for (const sign of [-1, 1]) {
      const v = sign * (width / 2 - 0.17)
      if (end) put(u, v, run, 0.34, y + 0.81, grade, 'bulwark')
      else {
        // Opposing high plates allow a crouched reload behind half of each wall.
        for (const half of [-1, 1])
          put((half * span) / 4, v, span / 2, 0.34, y + (half === sign ? 1.14 : 0.66), 0, 'bulwark')
      }
    }
  }
}

// Relay markers need a level disc and enough separation from the ramp toe.
export function flatSite({ x, z }, radius) {
  return !floors.some((o) => x > o.l - radius && x < o.r + radius && z > o.t - radius && z < o.b + radius)
}

export function floorAt(x, z, under) {
  if (under) return
  for (const o of floors) if (x >= o.l && x <= o.r && z >= o.t && z <= o.b) return o
}
