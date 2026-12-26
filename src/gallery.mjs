import * as T from 'three'
import { finishTile } from './finishes.mjs'

const pi = Math.PI,
  sides = [-1, 1],
  sandstone = 0xc28e60,
  trim = 0xe3c197,
  beam = 0x59301c,
  brass = 0xbf843f
// A shared extrusion across all twelve openings. Keep the texture projection
// in world space by baking the side-facing orientation into the geometry.
function extrude(shape) {
  return new T.ExtrudeGeometry(shape, { bevelEnabled: false, depth: 1, curveSegments: 16 }).translate(
    0,
    0,
    -0.5,
  )
}
const profile = new T.Shape()
profile.absarc(0, 0, 1, 0, pi, false)
profile.lineTo(-1, 1)
profile.lineTo(1, 1)
const head = extrude(profile)
const sideHead = head.clone().rotateY(pi / 2)
const count = 17,
  angle = pi / count
const block = new T.Shape()
for (const [i, r] of [
  [-1, 1],
  [1, 1],
  [1, 1.185],
  [-1, 1.185],
]) {
  const a = i * angle * 0.485
  const points = [Math.sin(a) * r, Math.cos(a) * r]
  if (i < 0 && r === 1) block.moveTo(...points)
  else block.lineTo(...points)
}
const wedge = extrude(block)
const sideWedge = wedge.clone().rotateY(pi / 2)
function turned(points, n = 24) {
  return new T.LatheGeometry(
    points.map(([r, y]) => new T.Vector2(r, y)),
    n,
  )
}
const dome = turned(
  [
    [0.98, 0],
    [1, 0.08],
    [0.99, 0.19],
    [0.94, 0.36],
    [0.82, 0.54],
    [0.61, 0.71],
    [0.36, 0.84],
    [0.13, 0.94],
    [0, 1],
  ],
  36,
)
const lantern = turned(
  [
    [0, -0.28],
    [0.14, -0.16],
    [0.18, 0.08],
    [0.12, 0.21],
    [0, 0.26],
  ],
  8,
)
const cap = turned(
  [
    [0.18, 0],
    [0.2, 0.035],
    [0.07, 0.18],
    [0.06, 0.23],
    [0, 0.23],
  ],
  8,
)

export function doorway(o, wall) {
  const along = o.vault || o.w > o.d,
    r = (along ? o.w : o.d) / 2,
    depth = along ? o.d : o.w
  const { x, z, base, h } = o
  const geo = along ? head : sideHead
  wall(x, base, z, along ? r : depth, r, along ? depth : r, sandstone, geo)
  // Solid backing from the crown to the roof. The arch profile ends at r.
  const gap = h - base - r
  wall(x, h - gap / 2, z, o.w, gap, o.d, sandstone)
  for (const sign of sides) {
    for (let i = 0; i < count; i++) {
      const center = i === 8
      const tint = center ? trim : [0xc59870, 0xe0b78b, 0xd2a779, 0xe5c599, 0xd6a676][i % 5]
      const v = sign * (depth / 2 + 0.024)
      const thickness = center ? 0.15 : 0.095
      const turn = (i - 8) * angle
      wall(
        x + (along ? 0 : v),
        base,
        z + (along ? v : 0),
        along ? r : thickness,
        center ? r * 1.05 : r,
        along ? thickness : r,
        tint,
        along ? wedge : sideWedge,
        along ? 0 : turn,
        0,
        along ? turn : 0,
      )
    }
  }
}

// Knotted diamond motifs, contrasting selvedges and wear. The folds and
// loose hem are real geometry, with one small mipmapped textile per court.
function hanging(root, x, z, tint, wood, mobile) {
  const size = 256,
    pixels = new Uint8Array(size * size * 4)
  const palette = [tint, 0xffcb7c, 0x38262b, 0xefe0b6, 0x247472].map((c) =>
    new T.Color(c).convertLinearToSRGB(),
  )
  const { data: weave, width } = finishTile().image
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const u = Math.abs(i - 127.5),
        v = Math.abs(j - 127.5)
      const edge = Math.min(128 - u, (128 - v) * 2)
      const diamond = u + Math.abs(((v + 74) % 148) - 74) * 1.12
      let band = 0
      if (edge < 5) band = 2
      else if (edge < 9 || (edge > 24 && edge < 28)) band = 1
      else if (edge <= 24)
        band = Math.abs(edge - 16) + Math.abs(((edge === 128 - u ? j * 2 : i) % 18) - 9) < 7 ? 3 : 2
      else if (diamond < 79) band = [1, 2, 3, 4, 2, 1, 0, 2, 0, 1, 2, 3, 2][Math.floor(diamond / 6)] ?? 1
      else if (Math.abs(u - 79) + Math.abs((v % 74) - 37) * 2 < 13) band = 1
      const offset = (j * size + i) * 4,
        k = (j * 2 * width + i) * 4
      const gain = 0.6 + weave[k + 2] / 800 + weave[k + 3] / 1150 + (j % 2) * 0.05
      const c = palette[band]
      pixels.set(
        [
          Math.min(255, 255 * c.r * gain),
          Math.min(255, 255 * c.g * gain),
          Math.min(255, 255 * c.b * gain),
          255,
        ],
        offset,
      )
    }
  const map = new T.DataTexture(pixels, size, size)
  map.colorSpace = T.SRGBColorSpace
  map.generateMipmaps = true
  map.minFilter = T.LinearMipMapLinearFilter
  map.magFilter = T.LinearFilter
  map.needsUpdate = true
  const geom = new T.PlaneGeometry(0.66, 2.42, mobile ? 16 : 32, 9)
  const p = geom.attributes.position
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i),
      v = 1.21 - p.getY(i)
    p.setXYZ(
      i,
      u + 0.017 * v * Math.sin(4 * v),
      p.getY(i) + 0.055 * u * Math.sin(v * 3),
      0.043 * Math.cos(u * 29 + v) + 0.03 * Math.sin(u * 13 - v * 2) + 0.04 * v,
    )
  }
  geom.computeVertexNormals()
  const material = new T.MeshStandardMaterial({ map, roughness: 0.99, side: T.DoubleSide })
  for (const s of sides) {
    const mesh = new T.Mesh(geom, material)
    mesh.rotation.y = s < 0 ? pi : 0
    mesh.position.set(x, 3.35, z + s * 2.88)
    mesh.castShadow = mesh.receiveShadow = true
    root.add(mesh)
    wood(x, 4.56, z + s * 2.89, 1, 0.08, 0.085, beam)
    for (const end of sides) wood(x + end * 0.43, 4.56, z + s * 2.66, 0.062, 0.08, 0.56, beam)
  }
}

function pave(x, z, wall, place, mobile) {
  // Broken edges disappear into the sand. Keep the surface within a few
  // centimetres of ground level so foot planting and shot marks line up.
  let seed = x > 0 ? 411 : 821
  const noise = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let j = -6; j <= 6; j++) {
    for (let i = -7; i <= 7; i++) {
      const u = (i + (j % 2) * 0.5) * 0.61,
        v = j * 0.46
      const edge = Math.min(4.42 - Math.abs(u), 2.99 - Math.abs(v))
      if (edge < noise() * 0.52) continue
      const height = 0.018 + noise() * 0.012 - 0.029 * Math.max(0, 1 - edge * 1.6)
      const dist = Math.hypot(
        Math.max(0, Math.min(Math.abs(u) - 0.35, Math.abs(Math.abs(u) - 3.575) - 0.425)),
        Math.max(0, Math.abs(Math.abs(v) - 1.95) - 0.55),
      )
      const color = new T.Color(0xa67c59).multiplyScalar(
        (0.8 + 0.46 * noise()) * (1 - 0.61 * Math.exp(-dist * 3)),
      )
      wall(
        x + u,
        height - 0.04,
        z + v,
        0.58 + noise() * 0.023,
        0.08,
        0.44 + noise() * 0.011,
        color,
        undefined,
        0,
        (noise() - 0.5) * 0.025,
      )
    }
  }
  for (const s of sides) {
    for (const end of sides) {
      const u = x + s * 4.17,
        v = z + end * 2.36
      if (mobile && s !== end) continue
      if (!mobile) place('namaqualand_stones_01', u, -0.025, v, 1.13, 0.19, 0.72, noise() * 6)
      place('grass_medium_01', u, -0.026, v, 0.64 + noise() * 0.42, 0.38 + noise() * 0.36, 0.69, noise() * 6)
    }
  }
}

export function gallery(root, o, blocks, wall, wood, metal, pipe, mobile, place) {
  const { x, z, w, d, h, base } = o
  pave(x, z, wall, place, mobile)
  const patina = x < 0 ? 0x307679 : 0x995137
  for (const b of blocks) {
    if (Math.abs(b.x - x) > w / 2 || Math.abs(b.z - z) > d / 2) continue
    if (b.type === 'arch') doorway(b, wall)
    if (b.type !== 'pier') continue
    wall(b.x, b.h / 2, b.z, b.w, b.h, b.d, sandstone)
    // Layered plinth, glazed lower courses, stone impost and capital.
    for (const [y, height, lip, tint] of [
      [0.16, 0.32, 0.065, 0x86664b],
      [0.37, 0.1, 0.085, trim],
      [0.73, 0.62, 0.018, patina],
      [1.065, 0.058, 0.025, trim],
      [1.84, 0.15, 0.04, 0x9c704e],
      [1.96, 0.12, 0.1, trim],
    ]) {
      wall(b.x, y, b.z, b.w + lip * 2, height, b.d + lip * 2, tint)
    }
  }
  wall(x, (base + h) / 2, z, w, h - base, d, sandstone)
  for (const [y, height, lip, tint] of [
    [3.84, 0.094, 0.06, trim],
    [4.03, 0.27, 0.025, patina],
    [4.23, 0.13, 0.15, trim],
    [4.36, 0.14, 0.26, 0x966740],
    [4.45, 0.06, 0.29, trim],
  ]) {
    wall(x, y, z, w + lip * 2, height, d + lip * 2, tint)
  }
  for (const s of sides) {
    for (const along of [true, false]) {
      const n = along ? 23 : 15
      for (let i = 0; i < n; i++) {
        const u = ((i + 0.5) / n - 0.5) * (along ? w : d),
          v = s * ((along ? d : w) / 2 + 0.045)
        wall(
          x + (along ? u : v),
          4.03,
          z + (along ? v : u),
          0.128,
          0.128,
          0.056,
          i % 2 ? 0xe4b269 : trim,
          undefined,
          0,
          along ? 0 : pi / 2,
          pi / 4,
        )
      }
    }
    wood(x + s * 2.97, 3.62, z, 0.23, 0.36, 3, beam)
    wood(x, 3.62, z + s * 1.23, 6, 0.36, 0.23, beam)
    for (let i = -6; i <= 6; i++) wood(x + i * 0.6, 4.259, z + s * 2.61, 0.12, 0.147, 0.56, beam)
    // Two pierced brass pendants with static light baked into the play area.
    const lx = x + s * 1.75
    metal(lx, 3.31, z, 0.026, 0.9, 0.026, brass, pipe)
    metal(lx, 2.79, z, 1, 1, 1, 0xffd68b, lantern, 0, 0, 0, false)
    for (const end of sides) metal(lx, 2.79 + end * 0.13, z, 1, 1, 1, brass, cap, end < 0 ? pi : 0)
    for (let i = 0; i < 8; i++) {
      const a = (i * pi) / 4
      metal(lx + Math.cos(a) * 0.165, 2.79, z + Math.sin(a) * 0.165, 0.021, 0.29, 0.021, beam)
    }
    root.userData.lamps?.push([lx, 2.79, z, 0xffaf56, 1.05, 4.5])
  }
  for (let i = -6; i <= 6; i++) wood(x + i * 0.44, 3.72, z, 0.14, 0.2, 2.8, 0x976949)
  const cx = x + Math.sign(x) * 1.57
  wall(cx, 4.72, z, 3.42, 0.68, 3.42, trim, pipe)
  metal(cx, 5, z, 3.57, 0.13, 3.57, brass, pipe)
  metal(cx, 5.06, z, 1.8, 1.94, 1.8, patina, dome)
  metal(cx, 7.13, z, 0.078, 0.62, 0.078, brass, pipe)
  for (const y of [7, 7.25]) metal(cx, y, z, 0.67, 0.57, 0.67, brass, lantern)
  hanging(root, x, z, x < 0 ? 0xb5301f : 0x155368, wood, mobile)
}
