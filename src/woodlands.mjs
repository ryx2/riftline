import { lookoutArt } from './lookout.mjs'
import { rangerPosts } from './ranger.mjs'
import { logYard } from './log-yard.mjs'
import { mill } from './mill.mjs'
import { lumberMaterial, coverPile } from './sawyer.mjs'
import * as T from 'three'
import { props } from './props.mjs'
import { siding } from './panels.mjs'
import { courtyard } from './redoubt.mjs'
import { firs, grass } from './firs.mjs'

const log = new T.CylinderGeometry(0.5, 0.5, 1, 10)
// A tapered, uneven cross section. Keep each cap and its side wall
// coincident even at the duplicate vertices along the UV seam.
const trunk = new T.CylinderGeometry(0.483, 0.51, 1, 12)
const ring = trunk.attributes.position
for (let i = 0; i < ring.count; i++) {
  const a = Math.atan2(ring.getZ(i), ring.getX(i))
  const r = 1 + 0.035 * Math.sin(3 * a) + 0.018 * Math.cos(5 * a)
  ring.setXYZ(i, ring.getX(i) * r, ring.getY(i), ring.getZ(i) * r)
}
trunk.computeVertexNormals()
const cobble = new T.IcosahedronGeometry(0.56, 0)
const sides = [-1, 1],
  half = Math.PI / 2
const bark = 0x492f20,
  pine = 0xa07854,
  iron = 0x393630,
  cream = 0xc6b493

export function woodlands(root, index, blocks, surfaces, pack, mobile, place = props(root), texture) {
  courtyard(root, blocks, surfaces.floor, pack, false)
  const wood = pack(root, true, surfaces.wood)
  const steel = pack(root, true, surfaces.steel)
  const wall = pack(root, true, surfaces.wall)
  const loose = pack(root, false)
  const panel = siding(root, 'lodge.webp', 3, 3, 0)
  const timber = lumberMaterial(panel.map)
  root.userData.surfaces.push(timber)
  const rounds = pack(root, true, timber)
  const patch = grass(root, mobile, index * 234)
  const tree = firs(root, panel.map, mobile, 732 * index)
  let seed = index * 81337
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const accent = [0x467472, 0xa6401c, 0x80602b, 0x3e504a, 0xb88736][index - 16]
  // Cabin roofs project beyond the eaves. Keep the door, sill and awning
  // in relief and give both storeys real shadows.
  function cabin({ x, z, w, d, h, type }, n) {
    const loft = type === 'loftRoof'
    const lookout = type === 'relay'
    const stories = lookout ? 1 : 2
    const floor = (h - 0.22) / stories
    const ridge = lookout ? 0.54 : 0.88 + (n % 3) * 0.19
    const pitch = Math.atan2(ridge, w / 2)
    const roofRun = w / 2 + 0.37,
      roofHeight = roofRun / Math.cos(pitch)
    const windowTile = (n + index) % 2 ? 1 : 4
    if (!loft) wall(x, 0.14, z, w + 0.08, 0.28, d + 0.08, 0x675f54)
    if (!loft) wood(x, h / 2, z, w - 0.028, h, d - 0.028, bark)
    for (const s of sides) {
      const faceZ = z + (s * d) / 2,
        faceX = x + (s * w) / 2
      const angle = s === 1 ? 0 : Math.PI
      for (let level = 0; !loft && level < stories; level++) {
        const y = 0.22 + (level + 0.5) * floor
        const tile = level ? windowTile : s === (n % 2 ? 1 : -1) ? 0 : 2
        panel(tile, x, y, faceZ, w, floor, angle, { brightness: 1.14 })
        panel(level ? windowTile : 3, faceX, y, z, d, floor, s * half)
        if (level) {
          wood(x, y - floor * 0.2, faceZ + s * 0.076, w * 0.79, 0.085, 0.155, cream)
          wood(faceX + s * 0.076, y - floor * 0.2, z, 0.155, 0.085, d * 0.79, cream)
        }
        wood(x, y - floor / 2, faceZ, w + 0.1, 0.127, 0.15, bark)
        wood(faceX, y - floor / 2, z, 0.15, 0.127, d + 0.1, bark)
      }
      for (const t of sides) wood(x + (w / 2) * t, h / 2, faceZ, 0.164, h, 0.164, bark)
      // Gable boarding and overhanging corrugated metal roof.
      for (let k = -6; k <= 6; k++) {
        const height = ridge * (1 - Math.abs(k) / 6.5)
        wood(x + (k * w) / 13, h + height / 2, faceZ, w / 13, height + 0.09, 0.12, k % 2 ? pine : bark)
      }
      wood(x, h, faceZ, w + 0.29, 0.22, 0.29, bark)
      const rx = x + (s * roofRun) / 2,
        ry = h + ridge - (Math.tan(pitch) * roofRun) / 2
      wood(rx, ry, z, roofHeight, 0.127, d + 0.72, iron, undefined, 0, 0, -s * pitch)
      panel(5, rx, ry + 0.082, z, d + 0.71, roofHeight, s * half, {
        tilt: pitch - half,
        tint: lookout ? 0xffceaf : 0xc7cecd,
      })
      for (const t of sides)
        wood(rx, ry, z + t * (d / 2 + 0.37), roofHeight, 0.18, 0.082, bark, undefined, 0, 0, -s * pitch)
      for (let j = -3; j <= 3; j++)
        wood(
          x + s * (w / 2 + 0.09),
          h - 0.13,
          z + j * d * 0.15,
          0.56,
          0.123,
          0.092,
          pine,
          undefined,
          0,
          0,
          -s * pitch,
        )
      if (loft) continue
      const depth = lookout ? 0.76 : 0.51
      const y = floor + 0.15
      wood(x, y, faceZ + (s * depth) / 2, w * 0.81, 0.139, depth, bark)
      for (const t of sides)
        wood(x + t * w * 0.32, y - 0.16, faceZ + s * 0.18, 0.09, 0.56, 0.084, pine, undefined, s * 0.86)
      wall(x, 0.081, faceZ + s * 0.17, w * 0.67, 0.17, 0.34, 0x786e5e)
      const lx = x + w * 0.356
      steel(lx, 2.25, faceZ + s * 0.089, 0.11, 0.42, 0.21, iron)
      steel(lx, 2.18, faceZ + s * 0.2, 0.135, 0.227, 0.135, 0xffdb90, log, 0, 0, 0, false)
      steel(lx, 2.3, faceZ + s * 0.2, 0.26, 0.071, 0.26, iron, log)
      if (!lookout && (n + index) % 2 === 0) {
        for (const t of sides) wood(x + t * w * 0.42, y + 0.37, faceZ + s * 0.66, 0.085, 0.97, 0.085, bark)
        for (let k = -4; k <= 4; k++)
          wood(x + k * w * 0.084, y + 0.36, faceZ + s * 0.66, 0.043, 0.71, 0.043, pine)
        wood(x, y, faceZ + s * 0.36, w * 0.89, 0.13, 0.75, bark)
        wood(x, y + 0.76, faceZ + s * 0.66, w * 0.88, 0.084, 0.11, bark)
      }
      if (lookout) {
        for (const t of sides) {
          wood(x + t * w * 0.37, h + 0.21, faceZ + s * 0.33, 0.092, 0.72, 0.092, bark)
          wood(x + t * w * 0.34, h - 0.07, faceZ + s * 0.39, 0.093, 0.085, 0.96, bark)
        }
        wood(x, h + 0.43, faceZ + s * 0.33, w * 0.8, 0.089, 0.095, pine)
      }
    }
    steel(x, h + ridge + 0.105, z, 0.132, 0.13, d + 0.79, iron)
    const px = x + w * 0.26
    steel(px, h + ridge, z - 0.46, 0.28, 2.3, 0.28, iron, log)
    steel(px, h + ridge + 1.16, z - 0.46, 0.43, 0.14, 0.43, iron, log)
    if (lookout) {
      steel(x - 0.5, h + 1.77, z, 0.057, 3.79, 0.057, iron, log)
      for (let k = 0; k < 4; k++) steel(x - 0.5, h + 3.5 - k * 0.31, z, 0.87 - k * 0.08, 0.033, 0.033, iron)
    }
  }
  function logs({ x, z, w, d, h }, n) {
    const long = w > d,
      length = Math.max(w, d),
      width = Math.min(w, d)
    const yaw = long ? 0 : half
    const box = (u, y, v, a, b, c, color) =>
      wood(x + (long ? u : v), y, z + (long ? v : -u), a, b, c, color, undefined, 0, yaw)
    const covered = (n + index) % 2 === 0
    const buckle = (u, y, v, a, b, c, color) =>
      steel(x + (long ? u : v), y, z + (long ? v : -u), a, b, c, color, undefined, 0, yaw)
    // Carry each painted strap down from the exact edge of the drape
    // to a skid under the bottom row. Hardware shares the steel batch.
    if (covered)
      coverPile(root, x, z, length, width, yaw, h, n % 3 ? accent : 0x716449, n, (u, y, v) => {
        buckle(u, y / 2, v, 0.085, y, 0.017, 0x665b3d)
        buckle(u, y, v, 0.131, 0.076, 0.051, 0xb8a98d)
        buckle(u, y - 0.062, v, 0.123, 0.083, 0.035, iron)
        buckle(u, y - 0.081, v, 0.1, 0.024, 0.057, 0xb8a98d)
      })
    for (const s of sides) box(s * 0.34375 * (length + 0.08), 0.055, 0, 0.178, 0.14, width + 0.39, pine)
    const cols = 9,
      rows = 7
    // Cut ends project to different depths. Interleaved rows sit in the
    // hollows of the row below, with a sub-surface core for contact shade.
    const radius = length / (cols * 2)
    box(0, h * 0.41, 0, length - 0.35, h * 0.79, width - 0.38, bark)
    for (let row = 0; row < rows; row++) {
      const count = cols - (row % 2)
      for (let i = 0; i < count; i++) {
        const skew = Math.sin(i * 73.4 + row * 22.6 + n)
        const u = (i + 0.5 - count * 0.5) * (radius * 2) + skew * 0.028
        const y = 0.304 + row * 0.343 + 0.021 * Math.sin(i * 2 + row + n) + row * 0.006 * skew
        const len = width - 0.19 + random() * 0.28
        const shift = (random() - 0.5) * (covered ? 0.185 : 0.35)
        const diameter = radius * (1.86 + 0.35 * random())
        const tone = [0xf9eacd, 0xcca882, 0xe4c5a9, 0xfff3de][Math.floor(random() * 4)]
        const px = x + (long ? u : shift),
          pz = z + (long ? shift : -u)
        if (!covered && row === rows - 1 && (i === 0 || i === count - 1)) continue
        rounds(
          px,
          y,
          pz,
          diameter,
          len,
          diameter,
          tone,
          trunk,
          long ? half : 3 * skew,
          long ? 3 * skew : 0.014 * skew,
          long ? 0.017 * skew : half + 0.023 * skew,
        )
      }
    }
    for (const s of sides) {
      for (const t of sides) box(t * length * 0.508, 1.24, s * width * 0.32, 0.121, 2.57, 0.112, bark)
      box(s * length * 0.518, 1.22, 0, 0.064, 0.15, width + 0.08, accent)
    }
  }
  function understory(x, z, scale) {
    tree.fern(x, z, scale)
  }
  const feature = mill({
    wood,
    steel,
    wall,
    log,
    accent,
    yard: () => logYard(root, pack, surfaces, timber, trunk, wood, steel, log),
  })
  const station = index === 17 && lookoutArt({ root, wood, steel, wall, log, boards: panel, texture })
  const post = index === 18 && rangerPosts({ root, wood, steel, wall, log, texture, boards: panel })
  blocks.slice(4).forEach((o, n) => {
    const { x, z, w, d, h, type } = o
    if (station && station.piece(o)) return
    if (post && post.piece(o)) return
    if (post && post.crossing(o)) {
      if (type === 'loftRoof') cabin({ ...o, h: o.base + 0.16 }, n)
      return
    }
    if (feature(o)) return
    if (type === 'tower') {
      tree(x, z, w / 2, h, true, index === 18 && Math.abs(z) < 8 ? 5.68 : 0)
      for (let j = 0; j < 5; j++) {
        const a = j * 1.256
        wood(
          x + Math.sin(a) * w * 0.41,
          0.16,
          z + Math.cos(a) * w * 0.41,
          0.32,
          1.16,
          0.28,
          bark,
          log,
          Math.cos(a) * -0.99,
          0,
          Math.sin(a) * 0.99,
        )
      }
      understory(x + 0.39, z - 0.32, 1.08)
    } else if (type === 'station' || type === 'relay') cabin(o, n)
    else if (type === 'crate' && n % 2 === 1)
      place('wooden_military_crate', x, -0.018, z, w, h, d, 0.023, true)
    else if (type === 'crate' || (n + index) % 3 === 0) {
      place(
        'namaqualand_boulder_04',
        x,
        -0.24,
        z,
        w * 1.08,
        h + 0.29,
        d * 1.08,
        Math.PI * (n % 2) + random() * 0.19,
        true,
      )
      understory(x + w * 0.4, z - d * 0.44, 1.22)
    } else logs(o, n)
    for (const s of sides) {
      const px = x + s * (w * 0.45),
        pz = z + (random() - 0.5) * d
      tree.fern(px + s * 0.17, pz, 0.68 + random() * 0.51)
      patch(x + s * w * 0.5, pz, 0.77, 0.49)
      patch(x, z + s * d * 0.52, 0.91, 0.35)
      tree.fern(x + (random() - 0.5) * w, z + s * (d / 2 + 0.14), 0.43 + random() * 0.58)
      const turn = random() * 6
      if (!mobile) place('grass_medium_01', px, -0.06, pz, 1.18, 0.63, 0.97, turn)
      if (!mobile) place('namaqualand_stones_01', px, -0.038, pz, 1.48, 0.21, 1.17, turn)
      for (let j = 0; j < 10; j++) {
        const size = 0.04 + 0.124 * random()
        loose(
          px + random() - 0.5,
          0.013,
          pz + random() - 0.5,
          size,
          size * 0.59,
          size * 0.86,
          j % 2 ? 0x685746 : 0x484638,
          cobble,
          random(),
          random(),
          random(),
        )
      }
    }
  })
  const tower = index === 20 ? [-12.6, -20.9, 10.6] : null
  for (const s of sides)
    for (const along of [true, false]) {
      const span = along ? 44 : 34,
        edge = along ? 17 : 22
      const yaw = along ? (s === 1 ? Math.PI : 0) : -s * half
      const at = (u, y, v) => (along ? [u, y, s * (edge + v)] : [s * (edge + v), y, u])
      const sections = along ? 12 : 9
      const step = span / sections
      for (let i = 0; i < sections; i++) {
        const u = (i + 0.5) * step - span / 2
        const top = 1.54 + random() * 0.56
        wall(...at(u, top * 0.5, 0.31), step, top, 0.56, 0x69604f, undefined, 0, yaw)
        panel(8, ...at(u, top * 0.5, 0), step, top, yaw)
        for (const v of [0, 0.39])
          wood(...at(u, top + 0.17 + v, 0.17), step + 0.04, 0.156, 0.16, bark, undefined, 0, yaw)
        for (const t of [-0.5, 0]) wood(...at(u + t * step, top + 0.3, 0.06), 0.185, 1.31, 0.184, pine)
        understory(along ? u : edge * s, along ? edge * s : u, 1.45 + random() * 0.47)
        tree.fern(along ? u + 1 : edge * s, along ? edge * s : u + 1, 1.33)
        tree.fern(along ? u : edge * s, along ? edge * s : u, 0.79)
        patch(along ? u : edge * s, along ? edge * s : u, 1.63, 0.53)
        for (let j = 0; j < 2; j++) {
          const [x, , z] = at(u + random() * step - step * 0.5, 0, 1.5 + random() * 5 + j * 7)
          // Clear the lookout deck and its approach without shifting the tree line.
          const distance = tower ? Math.hypot(tower[0] - x, tower[1] - z) : Infinity
          const offset = distance < 6.7 ? 8 : 0
          tree(
            x + (along ? 0 : offset * s),
            z + (along ? offset * s : 0),
            0.29 + random() * 0.47,
            11 + random() * 12,
          )
        }
        if (i % 3 === 1) place('namaqualand_cliff_01', ...at(u, -4, 11), 13, 8 + random() * 4, 9, yaw)
      }
    }
  // Distant silhouette behind the cistern on Lookout.
  function watch(x, z, rise) {
    const run = 3.8
    for (const s of sides) {
      for (const t of sides) {
        wood(x + (s * run) / 2, rise / 2, z + (t * run) / 2, 0.32, rise, 0.32, bark)
        for (let level = 0; level < 2; level++) {
          const y = rise * (0.25 + level * 0.5)
          const diagonal = Math.hypot(run, rise / 2),
            tilt = Math.atan2(run, rise / 2)
          wood(x, y, z + (s * run) / 2, 0.13, diagonal, 0.14, pine, undefined, 0, 0, t * tilt)
          wood(x + (s * run) / 2, y, z, 0.14, diagonal, 0.13, pine, undefined, t * tilt)
        }
      }
      for (let j = -4; j <= 4; j++) {
        wood(x + j * 0.75, rise + 0.5, z + s * 3, 0.067, 1, 0.067, iron)
        wood(x + s * 3, rise + 0.5, z + j * 0.75, 0.067, 1, 0.067, iron)
      }
      wood(x, rise + 1, z + s * 3, 6.1, 0.105, 0.11, iron)
      wood(x + s * 3, rise + 1, z, 0.11, 0.105, 6.1, iron)
      panel(4, x, rise + 1.36, z + s * 2, 4, 2.72, s > 0 ? 0 : Math.PI)
      panel(4, x + s * 2, rise + 1.36, z, 4, 2.72, s * half)
      wood(x, rise + 2.97, z + s * 1.25, 5.13, 0.19, 2.72, accent, undefined, s * 0.4)
    }
    wood(x, rise * 0.5, z, 4.1, 0.24, 4.1, bark)
    wood(x, rise, z, 6.23, 0.28, 6.23, pine)
    wood(x, rise + 1.29, z, 3.96, 2.7, 3.96, iron)
    steel(x, rise + 4.25, z, 0.084, 5, 0.084, iron)
    steel(x, rise + 6.8, z, 0.17, 0.22, 0.17, 0xff5723, log, 0, 0, 0, false)
  }
  if (tower) watch(...tower)
  if (station) station.finish()
  if (post) post.finish()
  patch.finish()
  tree.finish()
  panel.finish()
  for (const batch of [wood, wall, steel, loose, rounds]) batch.end()
  root.userData.ready = Promise.all([root.userData.ready, place.finish()])
}
