import * as T from 'three'
import { finishTile } from './finishes.mjs'
import { assetURL } from './materials.mjs'

// Landmarks in the original 4 × 3 class portrait sheet. The front of the
// sculpt has independent UVs at brow, eyes, nose, lips and chin. Side panels,
// neck wrap, headgear and fittings are fully modeled around the head joint.
//             eyes x/y, spacing, nose, mouth, chin, uniform, cap, scarf
const kits = [
  [180, 127, 85, 178, 207, 250, 0xa99269, 0x786446, 0x574939],
  [184, 134, 80, 176, 209, 252, 0x505b73, 0x273449, 0x2c3239],
  [182, 136, 85, 178, 202, 251, 0x657048, 0x465336, 0x5b6442],
  [180, 123, 83, 161, 202, 245, 0x4b5359, 0x323638, 0x222326],
  [180, 144, 82, 185, 214, 253, 0xad9d8b, 0xccc6b4, 0x873e30],
  [179, 92, 84, 134, 165, 211, 0x7e765f, 0x363330, 0x4a473e],
  [181, 147, 88, 183, 214, 257, 0x3c5f56, 0x2e4943, 0x31413c],
  [186, 110, 84, 157, 186, 233, 0x838569, 0x6c694d, 0x6b6856],
  [179, 102, 78, 146, 173, 214, 0x9e865e, 0x94785a, 0x5e5846],
  [183, 114, 81, 160, 193, 236, 0x776957, 0x503f31, 0x655749],
  [181, 150, 86, 186, 216, 262, 0x536049, 0x343d30, 0x252a29],
  [197, 159, 77, 204, 234, 271, 0xe3e8ed, 0xd5deed, 0xc1ced9],
]
export function dye(index) {
  return kits[index][6]
}
const models = []
let sheet
export function portraits() {
  if (!sheet)
    sheet = new T.TextureLoader()
      .loadAsync(assetURL('operators.webp'))
      .then((map) => {
        map.colorSpace = T.SRGBColorSpace
        map.anisotropy = 4
        return map
      })
      .catch(() => null)
  return sheet
}
const tau = 2 * Math.PI
const black = 0x191b1e,
  strap = 0x353431,
  steel = 0x777369
const pos = (x, y, z) => new T.Vector3(x, y, z)

export function headGeometry(index) {
  if (models[index]) return models[index]
  const [cx, eye, spacing, nose, lip, chin, , cap, scarf] = kits[index]
  const xyz = [],
    color = [],
    uv = [],
    faces = []
  const tint = new T.Color()
  const width = [1, 0.92, 0.99, 1.03, 0.91, 1.03, 0.99, 1, 0.92, 1.04, 1, 0.91][index]
  function vertex(x, y, z, c, value = 1, u = -1, v = -1) {
    xyz.push(x * 0.001, (y - 1550) * 0.001, z * 0.001)
    color.push(...tint.setHex(c).multiplyScalar(value).toArray())
    uv.push(u, v)
    return xyz.length / 3 - 1
  }
  function quad(i, j, k, l) {
    faces.push(i, k, j, j, k, l)
  }
  function add(g, c) {
    const p = g.attributes.position
    const start = xyz.length / 3
    for (let i = 0; i < p.count; i++) vertex(p.getX(i), p.getY(i), p.getZ(i), c)
    for (const i of g.index.array) faces.push(i + start)
    g.dispose()
  }
  function block(x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0) {
    add(new T.BoxGeometry(w, h, d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z), c)
  }
  function disc(x, y, z, w, h, d, c) {
    add(
      new T.CylinderGeometry(1, 1, h, 14)
        .scale(w * 0.5, 1, d * 0.5)
        .rotateX(Math.PI / 2)
        .translate(x, y, z),
      c,
    )
  }
  function seam(points, r, c) {
    add(
      new T.TubeGeometry(
        new T.CatmullRomCurve3(points.map((p) => pos(...p))),
        points.length * 2,
        r,
        4,
        false,
      ),
      c,
    )
  }
  // Turn a series of cross sections around the neck. Negative Z is forward.
  function rings(rows, n, surface) {
    for (const [i, row] of rows.entries())
      for (let j = 0; j <= n; j++) {
        const a = tau * (j / n - 0.5)
        const k = surface(row, a, i)
        if (i && j) quad(k - n - 2, k - n - 1, k - 1, k)
      }
  }
  // Jaw, teeth line, philtrum, tip and bridge, brow, temples, crown.
  // Depth is defined independently from the portrait.
  const skull = [
    [1574, 31, 73, 0, chin + 6],
    [1586, 48, 101, 0, chin],
    [1600, 63, 109, 2, chin * 0.55 + lip * 0.45],
    [1620, 72, 114, 2, lip + 10],
    [1631, 76, 116, 4, lip],
    [1642, 80, 114, 4, lip - 11],
    [1653, 82, 113, 9, nose + 7],
    [1663, 84, 113, 28, nose],
    [1671, 85, 114, 28, nose - 6],
    [1687, 88, 115, 18, (nose + eye) * 0.5],
    [1706, 89, 112, 13, eye + 5],
    [1712, 89, 112, 13, eye],
    [1723, 90, 113, 11, eye - 10],
    [1735, 92, 118, 7, eye - 21],
    [1750, 93, 117, 3, eye - 36],
    [1777, 95, 114, 0, eye - 63],
    [1802, 90, 103, 0, eye - 76],
    [1818, 76, 86, 0, eye - 78],
    [1834, 50, 55, 0, eye - 78],
    [1840, 1, 1, 0, eye - 78],
  ]
  rings(skull, 48, ([y, r, depth, noseDepth, v], a) => {
    const x = r * Math.sin(a) * width
    const front = Math.max(0, Math.cos(a))
    const ax = Math.abs(x)
    const bridge = noseDepth * Math.exp(-((ax / (y < 1674 ? 15 : 12)) ** 2))
    const socket = 6 * Math.exp(-(((ax - 36) / 21) ** 2 + ((y - 1712) / 12) ** 2))
    const cheek = 6 * Math.exp(-(((ax - 48) / 23) ** 2 + ((y - 1686) / 13) ** 2))
    const z =
      -16 - (depth - 16) * front ** 0.77 + (socket - bridge - cheek) * front + Math.max(0, -Math.cos(a)) * 105

    const px = cx + Math.sin(Math.max(-1.57, Math.min(1.57, a))) * spacing * 1.15
    const u = ((index % 4) + px / 362) / 4
    const t = 1 - (Math.floor(index / 4) + Math.max(3, v) / 362) / 3
    return vertex(
      x,
      y,
      z,
      0xffffff,
      (0.08 + 1.01 * front) * (0.79 + 0.21 * T.MathUtils.smoothstep(y, 1582, 1615)),
      u,
      t,
    )
  })
  // Rolled scarf with diagonal folds and a raised hem below the chin.
  const wrap = index === 5 ? 1.15 : 1
  rings(
    [
      [1508, 137],
      [1533, 145],
      [1543, 131],
      [1557, 143],
      [1566, 129],
      [1578, 133],
      [1587, 114],
      [1597, 119],
      [1605, 108],
      [1610, 92],
    ],
    28,
    ([y, r], a, i) => {
      const fold = Math.sin(a * 2 + 0.66 * i) * 7 + Math.sin(a * 6 + i) * 2
      const radius = r + fold
      return vertex(
        Math.sin(a) * radius * wrap,
        y + fold * 0.64 + Math.sin(a + 0.21 * i) * 9,
        -12 - Math.cos(a) * (radius + 6),
        scarf,
        i % 2 ? 1 : 0.58,
      )
    },
  )
  const hood = [2, 6, 11].includes(index),
    hair = [1, 4, 5, 9, 10].includes(index)
  const bulk = hair ? 0.92 : 1
  const top = hair && index !== 10 ? 0x382c24 : cap
  // Padded liners sit between the headset rails and temples. A hairline
  // follows the jaw into the nape, covering the back of the portrait UVs.
  for (const side of [-1, 1]) {
    add(new T.SphereGeometry(1, 14, 10).scale(17, 63, 54).translate(side * 84, 1697, -6), black)
    block(side * 95, 1753, -12, 32, 38, 98, strap, 0.13)
  }
  rings(
    [
      [1580, 84],
      [1645, 94],
      [1720, 99],
      [1777, 98],
      [1812, 91],
    ],
    32,
    ([y, r], a, i) => {
      const front = Math.cos(a)
      const cut = Math.max(0, Math.min(1, (front + 0.1) / 0.72))
      const h = y + Math.max(0, 1762 - y) * cut
      return vertex(
        (r + 1.8 * Math.sin(9 * a)) * Math.sin(a),
        h,
        -8 - front * (r + 11),
        hair ? top : strap,
        0.67 + 0.21 * Math.sin(16 * a),
      )
    },
  )
  const cover = hood
    ? [
        [1515, 173],
        [1586, 160],
        [1688, 145],
        [1778, 132],
        [1825, 121],
        [1867, 76],
        [1882, 1],
      ]
    : [
        [1740, 112],
        [1750, 114],
        [1760, 113],
        [1798, 113],
        [1833, 99],
        [1856, 71],
        [1871, 39],
        [1876, 1],
      ]
  rings(cover, 32, ([y, r], a, i) => {
    const front = Math.cos(a)
    const fold = (hood ? 5 : 1.2) * Math.sin(a * 9 + i * 0.7) + 2 * Math.cos(4 * a)
    const cut = hood ? Math.pow(Math.max(0, front), 2.2) : 0
    const edge = hood ? Math.max(0, 1777 - y) * cut : Math.max(0, 1800 - y) * 0.29 * front
    const z = -14 - ((r - 45 * cut * Math.max(0, (1778 - y) / 263)) * 1.19 * bulk + fold) * front
    return vertex(
      (r + fold) * Math.sin(a) * (hood ? 1.13 : bulk),
      y + edge + fold * 0.5,
      z,
      top,
      i === 0 ? 0.43 : 1,
    )
  })
  if (!hood) {
    const band = index === 1 || index === 4 || index === 10
    const brim = index === 7
    rings(
      [
        [1735, 121],
        [1741, 123],
        [1745, 121],
        [1768, 119],
        [1773, 121],
      ],
      36,
      ([y, r], a, i) => {
        const rad = (r + 3 + (brim && i <= 1 ? 64 : 0)) * bulk
        const front = Math.cos(a)
        return vertex(
          Math.sin(a) * rad,
          y + front * 12 + (brim ? Math.sin(a * 4) * 5 : 0),
          -13 - front * rad * 1.19,
          band ? cap : i < 2 ? strap : top,
          i === 2 ? 0.59 : 1,
        )
      },
    )
    if (index === 8) {
      const brim = new T.SphereGeometry(1, 16, 6).scale(110, 5, 76).rotateX(-0.14).translate(0, 1745, -123)
      add(brim, cap)
    } else if (!hair && !brim) {
      block(0, 1797, -150, 63, 71, 18, strap, -0.21)
      block(0, 1797, -163, 41, 47, 17, black, -0.21)
      block(0, 1804, -172, 29, 13, 8, steel, -0.21)
    }
  }
  if (index === 2) {
    // Strips of loose scrim, attached at the crown.
    for (let i = 0; i < 38; i++) {
      const a = i * 2.39996
      const near = Math.cos(a) > 0.59
      const r = near ? 124 : 147
      const y = near ? 1752 + 13 * Math.sin(i * 45) : 1509 + 69 * Math.cos(i * 23)
      seam(
        [
          [Math.sin(a) * 72, 1870, -Math.cos(a) * 91],
          [Math.sin(a + 0.08) * 124, 1822, -Math.cos(a + 0.08) * 146],
          [Math.sin(a) * r, y, -Math.cos(a) * r * 1.37],
        ],
        3 + (i % 4),
        i % 3 === 0 ? 0x807847 : 0x444c2c,
      )
    }
  }
  if (index === 6) {
    for (const side of [-1, 1]) {
      disc(side * 45, 1721, -149, 66, 72, 65, black)
      disc(side * 45, 1721, -187, 58, 12, 58, strap)
      disc(side * 45, 1721, -195, 43, 9, 43, 0x15391d)
      disc(side * 45, 1721, -201, 32, 6, 32, 0x49b91d)
    }
    block(0, 1760, -146, 29, 72, 38, black)
  }
  if ([3, 9, 11].includes(index)) {
    const height = index === 3 ? 1717 : index === 11 ? 1733 : 1784
    for (const side of [-1, 1]) {
      const lens = new T.SphereGeometry(1, 16, 8)
        .scale(62, 32, 21)
        .rotateY(-side * 0.43)
        .translate(side * 47, height, -134)
      add(lens, index === 11 ? 0xb4581e : index === 3 ? 0x434a51 : 0x574b3c)
      seam(
        [
          [side * 3, height + 20, -155],
          [side * 57, height + 32, -148],
          [side * 95, height + 20, -112],
          [side * 112, height + 15, -51],
        ],
        6,
        black,
      )
      seam(
        [
          [side * 4, height - 4, -157],
          [side * 54, height - 30, -148],
          [side * 93, height - 22, -112],
          [side * 112, height - 15, -51],
        ],
        5,
        black,
      )
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(xyz, 3))
  geometry.setAttribute('color', new T.Float32BufferAttribute(color, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(faces)
  geometry.computeVertexNormals()
  return (models[index] = geometry)
}

export function headMaterial(map, neon) {
  const m = new T.MeshStandardMaterial({ map, vertexColors: true, roughness: 0.79 })
  m.onBeforeCompile = (shader) => {
    shader.uniforms.neon = neon
    shader.uniforms.weave = { value: finishTile() }
    const common = 'varying vec3 vCap;\n'
    shader.vertexShader =
      common +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCap=position;')
    shader.fragmentShader =
      common +
      'uniform sampler2D weave; uniform float neon;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
   vec2 clothUv=(vCap.xy+vec2(.74,.24)*vCap.z)*4.;
   vec4 grain=texture2D(weave,clothUv);
   #ifdef USE_MAP
   vec3 face=texture2D(map,vMapUv).rgb;
   if(vMapUv.x>=0.){
     diffuseColor.rgb*=face*1.29+vec3(.027,.016,.009);
   }else
   #endif
   {
     diffuseColor.rgb*=.3+.61*grain.r+.75*grain.b;
   }
  `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
   #include <roughnessmap_fragment>
   if(vCap.z<-.145&&vCap.y>.125&&vCap.y<.21)roughnessFactor=.37;
  `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
   float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
   outgoingLight+=neon*(vec3(.052,.138,.19)*rim+diffuseColor.rgb*vec3(.6,.33,.19));
   #include <opaque_fragment>
  `,
        )
  }
  return m
}

const bodies = new WeakMap()
// Keep the original skeleton and all garment attributes. Replace just the
// triangles above the neckline. The rolled scarf covers the join at the neck.
export function uniformBody(geo) {
  if (bodies.has(geo)) return bodies.get(geo)
  const body = new T.BufferGeometry()
  for (const [key, attribute] of Object.entries(geo.attributes)) body.setAttribute(key, attribute)
  const index = [],
    p = geo.attributes.position,
    src = geo.index.array
  for (let i = 0; i < src.length; i += 3) {
    if ((p.getY(src[i]) + p.getY(src[i + 1]) + p.getY(src[i + 2])) / 3 < 1.571)
      index.push(src[i], src[i + 1], src[i + 2])
  }
  body.setIndex(index)
  bodies.set(geo, body)
  return body
}
