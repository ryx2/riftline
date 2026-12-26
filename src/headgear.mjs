import { fitGloves } from './operator-gloves.mjs'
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
  // Negative U values tag untextured surfaces. Reserve positive UVs for
  // the portrait sheet so all head materials still share a single draw.
  function vertex(x, y, z, c, value = 1, u = -1, v = -1) {
    xyz.push(x * 0.001, (y - 1550) * 0.001, z * 0.001)
    color.push(...tint.setHex(c).multiplyScalar(value).toArray())
    uv.push(u, v)
    return xyz.length / 3 - 1
  }
  function quad(i, j, k, l) {
    faces.push(i, k, j, j, k, l)
  }
  function add(g, c, surface = -1) {
    const p = g.attributes.position
    const start = xyz.length / 3
    for (let i = 0; i < p.count; i++) vertex(p.getX(i), p.getY(i), p.getZ(i), c, 1, surface)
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
  rings(skull, 36, ([y, r, depth, noseDepth, v], a) => {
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
      [1468, 151],
      [1476, 162],
      [1480, 141],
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
        i % 2 ? 0.43 : 1,
        -4,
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
    block(side * 93, 1753, -12, 33, 38, 103, strap, 0.13)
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
  // Section height, half width, depth and the half-angle of the opening.
  // A separate inside surface closes the gap between the ears and the cowl.
  if (hood) {
    const rows = [
      [1494, 165, 158, 0.54],
      [1528, 174, 169, 0.63],
      [1570, 164, 165, 0.75],
      [1623, 154, 159, 0.82],
      [1680, 147, 158, 0.79],
      [1730, 147, 163, 0.67],
      [1765, 145, 164, 0.41],
      [1779, 141, 178, 0],
      [1801, 131, 162, 0],
      [1831, 111, 129, 0],
      [1854, 86, 96, 0],
      [1871, 53, 58, 0],
      [1878, 1, 1, 0],
    ]
    function cloth(i, a, offset = 0) {
      const [y, w, d, angle] = rows[i]
      const r = Math.min(1, w / 80)
      const ripple =
        (6 * Math.sin(10 * a + i * 0.45) + 3 * Math.cos(17 * a - i * 0.51) + 4 * Math.cos(5 * a)) * r
      const turn = angle + ((tau - 2 * angle) * a) / tau
      return [
        Math.sin(turn) * (w + ripple + offset),
        y + r * (3 * Math.sin(turn * 3 + i * 0.36) - 7 * Math.cos(turn * 2)),
        -12 - Math.cos(turn) * (d + ripple + offset),
      ]
    }
    const n = 32
    for (let layer = 0; layer < 2; layer++) {
      for (let i = 0; i < (layer ? 9 : rows.length); i++)
        for (let j = 0; j <= n; j++) {
          const a = (tau * j) / n
          const k = vertex(
            ...cloth(i, a, layer ? -6 : 0),
            top,
            layer ? 0.16 : 0.84 + 0.16 * Math.cos(10 * a + i * 0.45),
            -2,
          )
          if (i && j) {
            if (layer) quad(k - n - 1, k - n - 2, k, k - 1)
            else quad(k - n - 2, k - n - 1, k - 1, k)
          }
        }
    }
    const rim = []
    for (let i = 0; i <= 7; i++) rim.push(cloth(i, 0, -3))
    for (let i = 6; i >= 0; i--) rim.push(cloth(i, tau, -3))
    seam(rim, 7, index === 11 ? 0x86939e : scarf)
    seam(
      rim.map(([x, y, z]) => [x, y + 3, z - 5]),
      2.1,
      index === 2 ? 0x938964 : top,
    )
    if (index === 2) {
      // Folded strips of torn scrim. Both sides remain visible at grazing angles.
      for (let j = 0; j < 52; j++) {
        const a = ((j + 0.5) * tau) / 52
        const from = 9 + (j % 3),
          to = j % 4 === 0 ? 6 : 1 + (j % 6)
        const color = [0x777248, 0x45492b, 0x61663b, 0x3c4129, 0x897951][j % 5]
        for (let i = from; i >= to; i--) {
          const t = (from - i) / (from - to)
          const u = a + 0.042 * Math.sin(1.37 * i + j)
          const w = (0.045 + 0.021 * Math.cos(j)) * (i === to ? 0.31 : 1)
          const h = 4 + t * (12 + 10 * Math.sin(j * 0.74 + i * 0.45))
          const one = cloth(i, u - w, h)
          const two = cloth(i, u + w, h + 5 * Math.cos(j + i))
          if (i === to) one[1] -= 9 + (j % 13)
          const k = vertex(...one, color, 0.62 + 0.25 * Math.sin(i + j), -2)
          vertex(...two, color, 0.9, -2)
          vertex(...one, color, 0.35, -2)
          vertex(...two, color, 0.49, -2)
          if (i !== from) {
            quad(k - 4, k - 3, k, k + 1)
            quad(k - 1, k - 2, k + 3, k + 2)
          }
        }
      }
    }
  } else {
    const cover = [
      [1740, 112],
      [1750, 114],
      [1760, 113],
      [1798, 113],
      [1833, 99],
      [1856, 71],
      [1871, 39],
      [1876, 1],
    ]
    const locks = hair && index !== 10
    function crown(y, r, a, i, offset = 0) {
      const front = Math.cos(a)
      const edge = Math.max(0, 1800 - y) * 0.29 * front
      const ridge = (locks ? 2.6 : 1.2) * Math.sin(a * (locks ? 17 : 9) + i * 0.7) + 2 * Math.cos(4 * a)
      const fold = (ridge + offset) * Math.min(1, r / 32)
      return [(r * bulk + fold) * Math.sin(a), y + edge + fold * 0.5, -14 - (r * 1.19 * bulk + fold) * front]
    }
    rings(cover, locks ? 60 : 36, ([y, r], a, i) =>
      vertex(
        ...crown(y, r, a, i),
        top,
        locks ? 0.87 + 0.37 * Math.sin(17 * a + i * 0.7) : i === 0 ? 0.43 : 1,
        locks ? -3 : -2,
      ),
    )
    if (locks) {
      // Break up the hairline with swept, tapered locks of varying length.
      for (let j = 0; j < 40; j++) {
        const a = (j * tau) / 40
        const curl = 0.21 * Math.cos(j * 0.5) + 0.26
        for (let i = 0; i < 5; i++) {
          const [y, r] = cover[i + 2]
          const turn = a + (curl * i) / 4
          const v = crown(y, r, turn, i + 2, i === 4 ? -2 : 2)
          const w = i === 4 ? 1 : 5 + 2 * Math.sin(j)
          const color = j % 5 === 0 ? 0x543f2f : top
          const k = vertex(v[0] - Math.cos(turn) * w, v[1], v[2] - Math.sin(turn) * w, color, 0.65, -3)
          vertex(v[0] + Math.cos(turn) * w, v[1] + 2, v[2] + Math.sin(turn) * w, color, 1.25, -3)
          if (i) quad(k - 2, k - 1, k, k + 1)
        }
      }
    } else {
      // Stitched panel boundaries follow the crown instead of floating above it.
      for (let j = 0; j < 6; j++) {
        const a = ((j + 0.5) * tau) / 6
        seam(
          cover.slice(2).map(([y, r], i) => crown(y, r, a, i + 2, 0)),
          1.45,
          scarf,
        )
      }
    }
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
          -4,
        )
      },
    )
    if (index === 8) {
      const brim = new T.SphereGeometry(1, 16, 6).scale(110, 5, 76).rotateX(-0.14).translate(0, 1745, -123)
      add(brim, cap, -2)
    } else if (!hair && !brim) {
      block(0, 1794, -147, 63, 71, 15, strap, 0.19)
      for (const side of [-1, 1]) {
        block(side * 25, 1794, -155, 7, 61, 7, black, 0.19)
        for (const y of [1771, 1816]) disc(side * 25, y, -160 + (y - 1794) * 0.18, 5, 4, 5, steel)
      }
      block(0, 1797, -155, 39, 47, 12, black, 0.19)
      block(0, 1804, -162, 26, 10, 6, steel, 0.19)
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
      add(lens, index === 11 ? 0xb4581e : index === 3 ? 0x434a51 : 0x574b3c, -5)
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
   vec2 clothUv=vCap.xy+vec2(.74,.24)*vCap.z;
   float part=1.;
   #ifdef USE_MAP
   part=floor(-vMapUv.x+.5);
   #endif
   float hair=1.-step(.5,abs(part-3.));
   float glass=1.-step(.5,abs(part-5.));
   vec2 fiber=mix(clothUv*6.,vec2((vCap.x+.64*vCap.z-.32*vCap.y)*16.,vCap.y*.8),hair);

   vec4 grain=texture2D(weave,fiber);
   vec4 pattern=texture2D(weave,clothUv*2.);
   float thread=1.-smoothstep(.001,.004,length(fwidth(clothUv)));
   #ifdef USE_MAP
   vec3 face=texture2D(map,vMapUv).rgb;
   if(vMapUv.x>=0.){
     float visor=1.-.52*smoothstep(.155,.215,vCap.y);
     diffuseColor.rgb*=(face*1.34+vec3(.021,.012,.007))*visor;
   }else
   #endif
   {
     float wear=.26+.63*grain.r+.72*grain.b+.36*(grain.a-.5);
     if(part==2.){
       float camo=.68+.49*smoothstep(.44,.475,pattern.b)+.28*smoothstep(.555,.58,pattern.b);
       wear*=camo*(.83+.36*pattern.r);
     }
     if(part==4.){
       // Alternating warp and weft with a wider contrasting check.
       vec2 s=fract((clothUv*mat2(.9,.44,-.44,.9))*68.);
       vec2 line=smoothstep(vec2(.73),vec2(.88),s);
       float check=mix(.97,1.18-.4*line.x-.33*line.y,thread);
       wear*=check*(.54+.85*pattern.r);
     }
     wear*=mix(1.,.36+1.12*grain.r+.32*pattern.b,hair);
     diffuseColor.rgb*=mix(wear,1.,glass);
     if(glass>.5)diffuseColor.rgb*=.44+1.1*smoothstep(.143,.208,vCap.y);

   }
  `,
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `
   #include <roughnessmap_fragment>
   roughnessFactor=mix(roughnessFactor,.53,hair);
   roughnessFactor=mix(roughnessFactor,.17,glass);
  `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
   float rim=pow(1.-clamp(dot(normal,normalize(vViewPosition)),0.,1.),2.);
   outgoingLight+=vec3(.066,.103,.142)*rim*glass;
   outgoingLight+=neon*(vec3(.052,.138,.19)*rim+diffuseColor.rgb*vec3(.6,.33,.19));
   #include <opaque_fragment>
  `,
        )
  }
  return m
}

// Join each cut shoulder to a short collar. The exported shirt is split
// along UV seams, so match coincident edges by position, not vertex ID.
// Reuse discarded head vertices in the private copy made by fitGloves.
function closeCollar(body, skeleton, sourceCount) {
  const { position: p, normal, uv, skinIndex, skinWeight } = body.attributes
  const indices = Array.from(body.index.array)
  const chest = skeleton.bones.findIndex((b) => b.name === 'chest')
  const edges = new Map()
  const key = (i) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 1000)).join(',')
  for (let i = 0; i < indices.length; i += 3) {
    for (let j = 0; j < 3; j++) {
      const a = indices[i + j],
        b = indices[i + ((j + 1) % 3)]
      if (p.getY(a) < 1.46 || p.getY(b) < 1.46) continue
      const id = [key(a), key(b)].sort().join('/')
      if (!edges.delete(id)) edges.set(id, [a, b])
    }
  }
  let spare = 0
  const rings = new Map()
  function over(k) {
    const id = key(k)
    const x = p.getX(k),
      z = p.getZ(k)
    // The shoulder belongs to the coat, not to the rotating jaw.
    const sleeve = skeleton.bones.findIndex((b) => b.name === (x > 0 ? 'armR' : 'armL'))
    const blend = T.MathUtils.smoothstep(Math.abs(x), 0.14, 0.225) * 0.31
    skinIndex.setXYZW(k, chest, sleeve, 0, 0)
    skinWeight.setXYZW(k, 1 - blend, blend, 0, 0)
    if (rings.has(id)) return [k, ...rings.get(id).slice(1)]
    const ring = [k]
    for (let j = 0; j < 2; j++) {
      while (spare < sourceCount && p.getY(spare) < 1.55) spare++
      if (spare >= sourceCount) throw Error('Operator collar ran out of vertices')
      const r = spare++
      p.setXYZ(r, x * (j ? 0.41 : 0.83), j ? 1.569 : 1.551, z * (j ? 0.58 : 0.91))
      normal.setXYZ(r, x * 2.8, 0.85, z * 3.8)
      uv.setXY(r, -8, j ? 0.28 : 0.77)
      skinIndex.setXYZW(r, chest, 0, 0, 0)
      skinWeight.setXYZW(r, 1, 0, 0, 0)
      ring.push(r)
    }
    rings.set(id, ring)
    return ring
  }
  for (const [a, b] of edges.values()) {
    const u = over(a),
      v = over(b)
    for (let i = 0; i < 2; i++) indices.push(v[i], u[i], u[i + 1], v[i], u[i + 1], v[i + 1])
  }
  body.setIndex(indices)
}
const bodies = new WeakMap()
// Keep the original skeleton and garment attributes. Replace hands and
// triangles above the neckline. The rolled scarf covers the join at the neck.
export function uniformBody(geo, skeleton) {
  if (bodies.has(geo)) return bodies.get(geo)
  const body = new T.BufferGeometry()
  for (const [key, attribute] of Object.entries(geo.attributes)) body.setAttribute(key, attribute)
  const index = [],
    p = geo.attributes.position,
    src = geo.index.array
  for (let i = 0; i < src.length; i += 3) {
    if (Math.max(p.getY(src[i]), p.getY(src[i + 1]), p.getY(src[i + 2])) < 1.55)
      index.push(src[i], src[i + 1], src[i + 2])
  }
  body.setIndex(index)
  fitGloves(body, skeleton)
  closeCollar(body, skeleton, p.count)
  bodies.set(geo, body)
  return body
}
