// The facets below describe the steel shell for both the renderer and
// upward shots. Coordinates run from the stem to the flat transom.
export const stations = [
  // deck x, half beam, keel x, half bottom width
  [-8.25, 0.09, -6.44, 0.08],
  [-7.4, 1.14, -5.96, 0.36],
  [-6, 2.05, -5.2, 0.83],
  [-4.5, 2.54, -4, 1.25],
  [-2.5, 2.73, -2.5, 1.45],
  [3.9, 2.73, 3.9, 1.45],
  [5.5, 2.63, 5.32, 1.31],
  [6.7, 2.41, 6.24, 1.1],
  [7.35, 2.04, 6.63, 0.94],
]
export const keel = 2.48,
  deck = 5.48
export function section(i, t, s) {
  const [x, w, k, b] = stations[i]
  return [k + (x - k) * t, keel + (deck - keel) * t, s * (b + (w - b) * Math.min(1, t * 1.75))]
}
export function shell(face) {
  for (let i = 1; i < stations.length; i++) {
    for (const s of [-1, 1]) {
      for (const [a, b, paint] of [
        [0, 4 / 7, 'oxide'],
        [4 / 7, 0.62, 'stripe'],
        [0.62, 1, 'blue'],
      ]) {
        const left = s > 0 ? i - 1 : i,
          right = s > 0 ? i : i - 1
        face(section(left, a, s), section(right, a, s), section(right, b, s), section(left, b, s), paint)
      }
    }
    for (const t of [0, 1]) {
      const s = t ? 1 : -1
      face(
        section(i - 1, t, s),
        section(i, t, s),
        section(i, t, -s),
        section(i - 1, t, -s),
        t ? 'steel' : 'oxide',
      )
    }
  }
  for (const s of [-1, 1]) {
    const shaft = s * 1.03
    for (let j = 0; j < 4; j++) {
      const a = (j * Math.PI) / 2 + 0.21
      // Sweep a rounded blade away from the hub and reduce pitch at the tip.
      // Opposite handedness on the two shafts. Close the two skins at the rim.
      function blade(k, u, side) {
        const t = Math.sin((k * Math.PI) / 18)
        const radius = 0.105 + 0.565 * t
        const chord = (0.076 + 0.33 * t) * Math.sqrt(1 - t * t)
        const offset = u * chord + 0.21 * t * t - 0.018
        const pitch = (0.98 - 0.59 * t) * chord
        const x = 7.113 + pitch * u + side * 0.042 * (1 - u * u) * (1 - t * t)
        return [
          x,
          3.17 + radius * Math.sin(a) + offset * Math.cos(a),
          shaft + s * (radius * Math.cos(a) - offset * Math.sin(a)),
        ]
      }
      for (let k = 0; k < 9; k++)
        for (const side of [-1, 1]) {
          const row = -side * s
          for (let l = 0; l < 3; l++) {
            const u = row * (1 - (l * 2) / 3),
              v = row * (1 - ((l + 1) * 2) / 3)
            face(
              blade(k, u, side),
              blade(k, v, side),
              blade(k + 1, v, side),
              blade(k + 1, u, side),
              side === 1 ? 'brass' : 'bronze',
            )
          }
        }
    }
  }
  for (const i of [0, stations.length - 1]) {
    const s = i ? 1 : -1
    for (const [a, b, paint] of [
      [0, 4 / 7, 'oxide'],
      [4 / 7, 0.62, 'stripe'],
      [0.62, 1, 'blue'],
    ])
      face(section(i, a, s), section(i, a, -s), section(i, b, -s), section(i, b, s), paint)
  }
}

// Store outward triangle planes with two barycentric coordinates.
// Horizontal shots at player height have already skipped the entire hull.
const faces = [],
  stern = []
const sub = (a, b) => a.map((v, i) => v - b[i])
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = ([x, y, z], [u, v, w]) => [y * w - z * v, z * u - x * w, x * v - y * u]
function triangle(a, b, c) {
  const ab = sub(b, a),
    ac = sub(c, a),
    n = cross(ab, ac)
  const size = dot(n, n)
  if (size > 1e-16)
    (a[0] > 6.84 && b[0] > 6.84 && c[0] > 6.84 ? stern : faces).push({
      a,
      n,
      u: cross(ac, n),
      v: cross(n, ab),
      size,
    })
}
shell((a, b, c, d) => {
  triangle(a, b, c)
  if (d !== a) triangle(a, c, d)
})
export function hullHit(x, y, z, dx, dy, dz, best, entry, exit) {
  best = intersect(faces, x, y, z, dx, dy, dz, best)
  if (x + dx * (dx > 0 ? Math.min(best, exit) : entry) > 6.84)
    best = intersect(stern, x, y, z, dx, dy, dz, best)
  return best
}
function intersect(list, x, y, z, dx, dy, dz, best) {
  for (const { a, n, u, v, size } of list) {
    const rate = dx * n[0] + dy * n[1] + dz * n[2]
    if (rate >= -1e-10) continue
    const t = ((a[0] - x) * n[0] + (a[1] - y) * n[1] + (a[2] - z) * n[2]) / rate
    if (t < 0 || t >= best) continue
    const px = x + dx * t - a[0],
      py = y + dy * t - a[1],
      pz = z + dz * t - a[2]
    const b = px * u[0] + py * u[1] + pz * u[2],
      c = px * v[0] + py * v[1] + pz * v[2]
    if (b >= -1e-8 && c >= -1e-8 && b + c <= size + 1e-8) best = t
  }
  return best
}
export function slipway(box, blocks) {
  const start = blocks.length
  box(-0.45, 0, 15.6, 5.46, deck, 'rescueHull')
  blocks.at(-1).base = keel
  box(-1.2, 0, 4.9, 3.65, 8.18, 'wheelhouse')
  blocks.at(-1).base = deck
  // Two pairs of stands carry the chines. Keep a straight lane along
  // the keel and a full-width crossing between the pairs.
  for (const s of [-1, 1]) {
    for (const side of [-1, 1]) box(s * 3.55, side * 1.56, 1.28, 1.06, 3.05, 'trestle')
    box(s * 1.55, s * 2.68, 1.68, 0.74, 1.23, 'toolbox')
  }
  for (const block of blocks.slice(start)) block.slipway = true
}
