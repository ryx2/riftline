// Optional art pipeline. Uses the same dependencies as remote-weapons.mjs.
// Start from the unmodified stock meshes so repeated exports don't accumulate
// compression error. Run weapon-occlusion.mjs after this step.
import { execFileSync } from 'node:child_process'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { Document, NodeIO } from '@gltf-transform/core'
import { ALL_EXTENSIONS } from '@gltf-transform/extensions'
import { meshopt, weld } from '@gltf-transform/functions'
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer'
import { guns } from '../src/catalog.mjs'

const original = 'e44f41c04d677dca89a7be856ec861b9671338f6'
// Receiver joint and rear extent in model space. Side profiles use Z,Y.
const fittings = [
  [-36, 369, 'carbine', 0x957c5a],
  [-76, 219, 'wire'],
  [-27, 364, 'target', 0x62664d],
  null,
  [-39, 401, 'walnut'],
  [-43, 380, 'heavy', 0x626449],
  [-41, 488, 'target', 0x89938d],
  [-36, 285, 'wire'],
  [-50, 252, 'carbine', 0x494b46],
  [-27, 449, 'walnut'],
  null,
  null,
  [-79, 362, 'walnut'],
  [-39, 406, 'wire'],
  [-31, 392, 'walnut'],
  [-75, 312, 'walnut'],
  [-27, 414, 'target', 0x494e42],
  null,
  [-100, 341, 'heavy', 0x695d4a],
  [3, 462, 'heavy', 0x505446],
  [-36, 494, 'target', 0x55584e],
  [-37, 300, 'carbine', 0x967c5a],
  [-52, 303, 'carbine', 0x545558],
  [-27, 396, 'target', 0x535749],
  [-30, 325, 'carbine', 0x806c53],
  [-80, 237, 'wire'],
  [-41, 488, 'target', 0x7d8381],
  null,
]
const guards = {
  0: { a: -891, b: -429, w: 43 },
  5: { a: -916, b: -507, w: 49 },
  9: { a: -1256, b: -491, w: 48 },
}
const graphite = 0x303335,
  rubber = 0x202122,
  parkerized = 0x414449,
  alloy = 0x686968,
  dark = 0x17191b
const pi = Math.PI
const clamp = T.MathUtils.clamp

function furniture(i, piece) {
  const [joint, end, kind, tint] = fittings[i]
  const offset = i === 4 ? -16.5 : 0
  const pos = [],
    normal = [],
    color = [],
    index = []
  const v = new T.Vector3(),
    n = new T.Vector3()
  function add(geo, tone, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const from = pos.length / 3,
      q = new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, 'YXZ'))
    const dye = new T.Color(tone)
    const attrs = geo.attributes
    for (let j = 0; j < attrs.position.count; j++) {
      v.fromBufferAttribute(attrs.position, j).applyQuaternion(q)
      n.fromBufferAttribute(attrs.normal, j).applyQuaternion(q).normalize()
      pos.push((v.x + x + offset) * 0.001, (v.y + y) * 0.001, (v.z + z) * 0.001)
      normal.push(n.x, n.y, n.z)
      const light = 0.85 + 0.14 * n.y
      color.push(dye.r * light, dye.g * light, dye.b * light)
    }
    if (geo.index) for (const j of geo.index.array) index.push(from + j)
    else for (let j = 0; j < attrs.position.count; j++) index.push(from + j)
    geo.dispose()
  }
  // Fillet each profile corner along both neighboring edges.
  function outline(points, radius) {
    const s = new T.Shape()
    const path = points.map(([x, y]) => new T.Vector2(x, y))
    for (const [j, p] of path.entries()) {
      const trim = (q) => p.clone().lerp(q, Math.min(0.44, radius / p.distanceTo(q)))
      const a = trim(path[(j + path.length - 1) % path.length]),
        b = trim(path[(j + 1) % path.length])
      if (!j) s.moveTo(a.x, a.y)
      else s.lineTo(a.x, a.y)
      s.quadraticCurveTo(p.x, p.y, b.x, b.y)
    }
    s.closePath()
    return s
  }
  function profile(points, width, tone, holes = [], r = 5, x = 0, bevel = 1.4) {
    const s = outline(points, r)
    for (const hole of holes) s.holes.push(outline(hole, Math.min(r, 6)))
    const g = new T.ExtrudeGeometry(s, {
      depth: width - 2 * bevel,
      bevelThickness: bevel,
      bevelSize: bevel,
      bevelSegments: 1,
      curveSegments: 3,
    })
    add(g, tone, x + width / 2 - bevel, 0, 0, 0, -pi / 2)
  }
  const rectangle = (z0, y0, z1, y1) => [
    [z0, y0],
    [z1, y0],
    [z1, y1],
    [z0, y1],
  ]
  function cylinder(z, y, r, length, tone, axis = 'z', x = 0, segments = 20) {
    add(
      new T.CylinderGeometry(r, r, length, segments),
      tone,
      x,
      y,
      z,
      axis === 'z' ? pi / 2 : 0,
      0,
      axis === 'x' ? pi / 2 : 0,
    )
  }
  function fastener(z, y, x, r = 6) {
    for (const sign of [-1, 1]) {
      cylinder(z, y, r + 1.4, 2, dark, 'x', sign * x)
      cylinder(z, y, r, 2.8, alloy, 'x', sign * (x + 1.3))
      cylinder(z, y, r * 0.54, 0.6, dark, 'x', sign * (x + 2.82), 6)
    }
  }
  // Build a continuous cheek and heel from superellipse cross sections.
  // The axis is longitudinal so front and back normals follow the taper.
  function contour(rows, tone, round = 0.7) {
    const segments = 24,
      points = [],
      faces = []
    for (const [k, [z, top, bottom, width]] of rows.entries()) {
      const curve = (t) => Math.sign(t) * Math.pow(Math.abs(t), round)
      for (let j = 0; j < segments; j++) {
        const a = (j * 2 * pi) / segments
        points.push(width * curve(Math.cos(a)), (top + bottom + (top - bottom) * curve(Math.sin(a))) / 2, z)
        const l = k * segments + j,
          r = k * segments + ((j + 1) % segments)
        if (k) faces.push(l - segments, r - segments, l, l, r - segments, r)
      }
    }
    const last = (rows.length - 1) * segments
    for (let j = 1; j < segments - 1; j++) faces.push(0, j + 1, j, last, last + j, last + j + 1)
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    geo.setIndex(faces)
    geo.computeVertexNormals()
    add(geo, tone)
  }
  function heel(top, bottom, width) {
    contour(
      [
        [end - 36, top - 4, bottom + 3, width - 3],
        [end - 34, top, bottom, width],
        [end - 29, top, bottom, width],
        [end - 27, top - 3, bottom + 2, width - 1],
      ],
      graphite,
      0.48,
    )
    contour(
      [
        [end - 28, top - 3, bottom + 2, width - 1],
        [end - 25, top, bottom, width],
        [end - 19, top, bottom, width + 1],
        [end - 7, top - 2, bottom + 2, width],
        [end - 3, top - 9, bottom + 10, width - 5],
      ],
      rubber,
      0.58,
    )
    for (let y = bottom + 19; y < top - 14; y += 10) {
      const w = width * 1.52 * (1 - 0.26 * ((y - (top + bottom) * 0.5) / ((top - bottom) * 0.5)) ** 2)
      add(new T.BoxGeometry(w, 4, 6), graphite, 0, y, end - 4)
    }
  }
  // Shared collar with a lock ring and short axial notches.
  function collar() {
    cylinder(joint + 8, 6, 36, 23, graphite)
    cylinder(joint + 23, 6, 34, 9, parkerized)
    cylinder(joint + 29, 6, 31, 3, dark)
    for (let j = 0; j < 16; j++) {
      const a = (j * pi) / 8
      add(new T.BoxGeometry(3, 4, 8), dark, 33 * Math.cos(a), 6 + 33 * Math.sin(a), joint + 23, 0, 0, a)
    }
  }
  // The source sling swivels and sight beads on some barrels sat just
  // outside the model. Join them to the shell before baking the shadows.
  if (piece === 'shell') {
    const loops = [
      -920,
      -541,
      -1160,
      null,
      -1030,
      -944,
      -1477,
      -849,
      null,
      -1285,
      null,
      null,
      -1425,
      -1084,
      -808,
      -639,
      -1107,
      null,
      -1162,
      null,
      null,
      -777,
      -799,
      -1071,
      -843,
      -863,
      -1406,
    ]
    if (loops[i]) {
      const base = i === 4 ? -80 : -34
      cylinder(loops[i], base + 12, 6, 29, parkerized, 'y')
      cylinder(loops[i], base + 3, 7, 5, alloy, 'y')
    }
    if (i === 4 || i === 18) {
      const z = i === 4 ? -1205 : -1336
      profile(
        [
          [z - 9, 18],
          [z - 6, 41],
          [z + 6, 41],
          [z + 24, 25],
          [z + 58, 24],
          [z + 58, 18],
        ],
        13,
        parkerized,
        [],
        2,
      )
      for (let back = z + 55; back < z + 582; back += 68) cylinder(back, 25, 6, 20, parkerized, 'y')
    }
    // Continuous dark liners inside the separate rings of ported muzzles.
    const liner = { 12: [-1735, -1618, 27], 15: [-949, -818, 20], 24: [-1152, -1039, 28] }[i]
    if (liner) {
      const [front, back, r] = liner
      cylinder((front + back) / 2, 0, r, back - front, graphite)
      cylinder(front, 0, r * 0.75, 1, dark)
    }
    if (i === 12) {
      profile(rectangle(-1295, -37, -670, -8), 52, 0x754128, [], 10)
      cylinder(-1418, 40, 14, 39, graphite, 'y')
    }
    if (i === 18) cylinder(-1151, -73, 7, 29, graphite, 'y')
    if (i === 25) profile(rectangle(-770, 41, -690, 60), 29, graphite)
    // Lower saddles tie the bipod hinges into the barrel jacket.
    if (i === 19 || i === 20) {
      const z = i === 19 ? -788 : -1122
      cylinder(z, 0, 47, 46, graphite)
      profile(
        [
          [z - 21, -29],
          [z + 21, -29],
          [z + 27, -52],
          [z - 27, -52],
        ],
        53,
        parkerized,
      )
      fastener(z, -43, 27, 6)
      if (i === 19) {
        cylinder(-1121, 0, 43, 33, graphite)
        profile(
          [
            [-1139, 23],
            [-1106, 23],
            [-1109, 78],
            [-1132, 78],
          ],
          18,
          parkerized,
        )
      }
    }
    // Visible barrel through rows of milled openings. Each side has a
    // second inset lip to catch light at grazing angles.
    const guard = guards[i]
    if (guard) {
      const { a, b, w } = guard
      const count = Math.floor((b - a - 62) / 70)
      const pitch = (b - a - 62) / count
      const outer = [
        [a, -13],
        [a + 17, -33],
        [b - 7, -33],
        [b, -26],
        [b, 35],
        [a + 9, 35],
        [a, 28],
      ]
      const holes = []
      for (let j = 0; j < count; j++) {
        const z = a + 22 + pitch * j
        holes.push(rectangle(z, 1, z + pitch - 17, 17))
        holes.push([
          [z + 6, -24],
          [z + pitch - 9, -24],
          [z + pitch - 16, -10],
          [z, -10],
        ])
      }
      profile(outer, w * 2, parkerized, holes, 6)
      const dye = i === 0 ? 0x947957 : i === 9 ? 0x514e47 : 0x5b604b
      for (const side of [-1, 1]) {
        profile(outer, 5, dye, holes, 5, (w + 2) * side, 1)
        // Flat socket screws sit in solid lands outside the cutouts.
        if (side === 1) for (const z of [a + 11, b - 20]) fastener(z, 10, w + 5, 5)
        profile(rectangle(b - 38, -22, b - 12, -8), 3, graphite, [], 3, (w + 5) * side, 0.7)
      }
      const mid = (a + b) * 0.5
      add(new T.BoxGeometry(2 * w - 15, 14, b - a - 10), graphite, 0, 39, mid)
      add(new T.BoxGeometry(47, 9, b - a - 8), parkerized, 0, 47, mid)
      for (let z = a + 14; z < b - 12; z += 19) {
        add(new T.BoxGeometry(57, 8, 11), graphite, 0, 54, z)
        add(new T.BoxGeometry(52, 3, 10), parkerized, 0, 59, z)
      }
      profile(
        [
          [a + 22, -41],
          [a + 38, -49],
          [b - 35, -49],
          [b - 12, -42],
          [b - 14, -29],
          [a + 22, -29],
        ],
        52,
        graphite,
        [],
        6,
      )
      for (let z = a + 46; z < b - 40; z += 21) add(new T.BoxGeometry(54, 7, 10), rubber, 0, -48, z)
      for (const z of [a + 4, b - 4]) cylinder(z, 0, w + 1, 10, graphite)
    }
    return { pos, normal, color, index }
  }
  // A swept profile keeps the ribs and base plate on the same curve as
  // the magazine body, even on long, sharply curved silhouettes.
  if (piece === 'feed') {
    const smg = guns[i].type === 'SMG',
      dmr = guns[i].type === 'DMR',
      sniper = guns[i].type === 'Sniper'
    const depth = i === 5 ? 386 : smg ? 257 : sniper ? 264 : 283
    const width = smg ? 47 : sniper || dmr || i === 5 ? 60 : 52
    const length = smg ? 86 : sniper || i === 5 ? 136 : dmr ? 123 : 109
    const center = dmr || guns[i].type === 'Rifle' || i === 8 ? -283 : i === 5 ? -311 : -300
    const bend = sniper || [1, 22].includes(i) ? -5 : i === 5 ? 28 : smg ? -39 : dmr ? -30 : -43
    const darkMag = sniper || dmr || i === 14 || smg
    const body = darkMag ? parkerized : (tint ?? 0x696452)
    const t = (y) => clamp((y - 105) / (depth - 105), 0, 1)
    const point = (u, y) => [center + u + bend * t(y) ** 2, -y + (u * bend * t(y) * 1.4) / (depth - 105)]
    const strip = (a, b, y0, y1, w, dye, r, side = 0, bevel = 1) => {
      const steps = Math.ceil((y1 - y0) / 26)
      const path = []
      for (let j = 0; j <= steps; j++) path.push(point(a, T.MathUtils.lerp(y0, y1, j / steps)))
      for (let j = steps; j >= 0; j--) path.push(point(b, T.MathUtils.lerp(y0, y1, j / steps)))
      profile(path, w, dye, [], r, side, bevel)
    }
    const half = length / 2
    strip(-half, half, 73, depth, width, body, 4, 0, 2.4)
    strip(-half - 2, half + 2, 90, 101, width + 4, graphite, 2)
    strip(-half - 5, half + 5, depth - 10, depth + 6, width + 9, graphite, 4, 0, 1.8)
    strip(-half - 3, half + 3, depth + 4, depth + 10, width + 6, rubber, 2)
    for (const side of [-1, 1]) {
      const x = (side * width) / 2
      const count = smg ? 3 : 4
      for (let k = 0; k < count; k++) {
        const u = ((k - (count - 1) / 2) * length) / (count + 1)
        strip(u - 4, u + 4, 112, depth - 26, 4.8, body, 3.5, x, 1.5)
      }
      if (!darkMag) {
        for (let k = 0; k < 3; k++) {
          const y = depth - 38 - k * 23
          strip(-half + 5, half - 5, y, y + 5, 4.5, body, 1.6, side * (width / 2 + 1.5))
        }
      }
      for (let k = 0; k < 3; k++) {
        const [z, y] = point(half - 9, 131 + k * 25)
        cylinder(z, y, 3, 1.5, dark, 'x', x, 10)
      }
      profile(
        rectangle(center - half * 0.22, -78, center + half * 0.95, -56),
        5,
        parkerized,
        [],
        3,
        side * 11,
      )
    }
    cylinder(center + 10, -61, 12, length * 0.62, 0xb39251)
    cylinder(center + length * 0.38, -61, 12.4, 4, 0xc7a867)
    add(new T.CylinderGeometry(10, 1, length * 0.23, 20), 0xaa673c, 0, -61, center - length * 0.32, pi / 2)
    return { pos, normal, color, index }
  }
  const len = end - joint
  if (kind === 'walnut') {
    const tall = i === 9 || i === 12
    const low = tall ? -160 : -137
    const finish = 0x754128
    const z = (t) => joint + t * len
    contour(
      [
        [joint - 6, 42, -38, 30],
        [joint + 5, 43, -40, 32],
        [z(0.07), 30, -43, 30],
        [z(0.14), 19, -51, 28],
        [z(0.21), 15, -61, 26],
        [z(0.26), 17, -68, 28],
        [z(0.31), 26, -74, 31],
        [z(0.34), 39, -76, 34],
        [z(0.41), 43, -77, 37],
        [z(0.53), 42, -82, 39],
        [z(0.65), 38, -96, 41],
        [z(0.8), 33, low + 20, 41],
        [end - 45, 29, low + 4, 38],
        [end - 31, 26, low, 34],
      ],
      finish,
      0.79,
    )
    if (tall) {
      contour(
        [
          [z(0.36), 40, 1, 31],
          [z(0.41), 57, 0, 41],
          [z(0.49), 65, -4, 43],
          [end - 94, 64, -10, 43],
          [end - 68, 57, -7, 40],
          [end - 56, 38, 1, 30],
        ],
        0x473124,
      )
    }
    for (const t of [0.55, 0.82]) {
      const y = t === 0.55 ? -85 : low + 21
      cylinder(z(t), y, 6, 17, parkerized, 'y')
      add(new T.TorusGeometry(12, 2.8, 6, 18), alloy, 0, y - 15, z(t), 0, pi / 2)
    }
    heel(26, low, 36)
  } else if (kind === 'wire') {
    const back = end - 49
    profile(
      [
        [joint - 8, 48],
        [joint + 30, 43],
        [joint + 35, -46],
        [joint + 9, -63],
        [joint - 8, -50],
      ],
      64,
      graphite,
    )
    cylinder(joint + 12, -7, 20, 119, parkerized, 'y')
    fastener(joint + 6, 5, 32, 10)
    cylinder((joint + back) / 2, 16, 16, back - joint + 29, parkerized)
    const rise = 64,
      run = back - joint - 4
    add(
      new T.CylinderGeometry(11, 11, Math.hypot(run, rise), 16),
      parkerized,
      0,
      -58,
      joint + 18 + run / 2,
      pi / 2 + Math.atan2(rise, run),
    )
    cylinder((joint + back) * 0.5 + 7, 16, 24, back - joint - 76, graphite)
    for (let k = 0; k < 3; k++) cylinder(back - 37 - k * 7, 16, 25, 3.5, rubber)
    profile(
      [
        [back - 29, 31],
        [end - 35, 47],
        [end - 22, 40],
        [end - 24, -116],
        [back - 4, -124],
        [back - 20, -99],
        [back, -34],
      ],
      47,
      graphite,
    )
    fastener(back, 9, 24)
    fastener(back + 2, -93, 24)
    heel(46, -122, 29)
  } else {
    collar()
    const target = kind === 'target',
      heavy = kind === 'heavy'
    const neck = joint + len * (target ? 0.24 : heavy ? 0.16 : 0.29)
    const back = end - 35,
      low = target ? -158 : heavy ? -153 : -133
    cylinder((joint + neck + 32) / 2, 6, 27, neck - joint + 32, parkerized)
    profile(rectangle(joint + 15, -30, neck + 13, -14), 23, graphite)
    for (let z = joint + 42; z < neck; z += 13) cylinder(z, -26, 3, 25, dark, 'x', 0, 10)
    const h = target ? 26 : 47
    const outer = [
      [neck - 17, 22],
      [neck, 38],
      [back - 51, h],
      [back - 31, h + 11],
      [back, h + 8],
      [back + 12, low + 9],
      [back - 5, low],
      [back - 29, low + 6],
      [neck + 49, -54],
      [neck + 6, -42],
      [neck - 15, -24],
    ]
    const opening = [
      [neck + 82, -37],
      [back - 45, -34],
      [back - 42, low + 49],
    ]
    const holes = heavy ? [] : [opening]
    profile(outer, 59, tint, holes, 9)
    if (heavy) {
      for (const s of [-1, 1]) {
        profile(
          [
            [neck + 59, -25],
            [back - 36, -26],
            [back - 32, low + 44],
            [back - 51, low + 52],
          ],
          6,
          graphite,
          [],
          8,
          29 * s,
          1,
        )
        for (let j = 0; j < 5; j++) {
          const z = back - 54 - j * 23
          profile(
            [
              [z, -34],
              [z - 9, -34],
              [z - 2, -94 + j * 12],
              [z + 5, -94 + j * 12],
            ],
            5,
            tint,
            [],
            3,
            33 * s,
            0.8,
          )
        }
      }
    }
    const roof = target ? 26 : 50
    contour(
      [
        [neck - 14, 21, -12, 26],
        [neck, roof - 3, -19, 36],
        [neck + 14, roof, -18, 42],
        [back - 59, roof, -19, 44],
        [back - 25, roof - 4, -21, 40],
        [back - 17, roof - 11, -19, 32],
      ],
      tint,
      0.63,
    )
    for (const sign of [-1, 1]) {
      profile(
        [
          [neck + 16, 11],
          [neck + 16, 19],
          [back - 53, 19],
          [back - 25, 3],
          [back - 35, -10],
          [neck + 18, -8],
        ],
        4,
        graphite,
        [],
        7,
        sign * 43,
        0.6,
      )
      for (let k = 0; k < 4; k++) {
        const z = neck + 32 + k * 10
        profile(
          [
            [z, 17],
            [z + 4, 17],
            [z + 13, 0],
            [z + 9, 0],
          ],
          3,
          rubber,
          [],
          1.7,
          sign * 46,
          0.4,
        )
      }
    }
    profile(
      [
        [neck + 8, -44],
        [neck + 29, -40],
        [neck + 74, -53],
        [neck + 52, -68],
        [neck + 7, -56],
      ],
      33,
      graphite,
    )
    fastener(neck + 29, -34, 30, 7)
    fastener(back - 19, 0, 30, 9)
    fastener(back - 18, low + 26, 30, 7)
    if (target) {
      for (const z of [neck + 53, back - 98]) {
        cylinder(z, 39, 10, 46, alloy, 'y')
        cylinder(z, 26, 15, 14, graphite, 'y')
        cylinder(z, 8, 13, 85, parkerized, 'x')
        fastener(z, 8, 43, 8)
      }
      contour(
        [
          [neck + 9, 48, 45, 17],
          [neck + 22, 66, 45, 36],
          [neck + 42, 74, 46, 43],
          [back - 70, 74, 45, 44],
          [back - 49, 66, 45, 40],
          [back - 35, 49, 44, 26],
        ],
        graphite,
        0.56,
      )
    }
    heel(h + 9, low, 38)
  }
  return { pos, normal, color, index }
}

await Promise.all([MeshoptDecoder.ready, MeshoptEncoder.ready])
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder })
function partGeometry(piece, limit, guard) {
  const { position: p, normal: n, color: c } = piece.geometry.attributes
  const pos = [],
    normal = [],
    color = [],
    index = [],
    v = new T.Vector3()
  for (let k = 0; k < p.count; k++) {
    pos.push(...v.fromBufferAttribute(p, k).applyMatrix4(piece.matrix).toArray())
    normal.push(...v.fromBufferAttribute(n, k).normalize().toArray())
    color.push(c.getX(k), c.getY(k), c.getZ(k))
  }
  const idx = piece.geometry.index.array
  for (let j = 0; j < idx.length; j += 3) {
    const a = idx[j],
      b = idx[j + 1],
      c = idx[j + 2]
    if (piece.name === 'shell' && Math.max(pos[a * 3 + 2], pos[b * 3 + 2], pos[c * 3 + 2]) > limit) continue
    if (piece.name === 'shell' && guard) {
      const points = [a, b, c]
      const within = points.every(
        (k) => pos[k * 3 + 2] * 1000 >= guard.a - 4 && pos[k * 3 + 2] * 1000 <= guard.b + 4,
      )
      if (
        within &&
        points.every((k) => pos[k * 3 + 1] > -0.054) &&
        points.some((k) => Math.hypot(pos[k * 3], pos[k * 3 + 1]) > (guard.w === 49 ? 0.04 : 0.033))
      )
        continue
    }
    index.push(a, b, c)
  }
  return { pos, normal, color, index }
}
for (const i of process.argv.length > 2 ? process.argv.slice(2).map(Number) : guns.keys()) {
  if (!fittings[i]) continue
  const path = 'src/assets/arm' + i + '.glb'
  const bytes = execFileSync('git', ['show', original + ':' + path])
  const { scene } = await loader.parseAsync(
    bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength),
    '',
  )
  scene.updateMatrixWorld()
  const out = new Document(),
    root = out.createScene(),
    buf = out.createBuffer()
  const attr = (a, type = 'VEC3') => out.createAccessor().setBuffer(buf).setType(type).setArray(a)
  for (const piece of scene.children) {
    // The old exporter split by triangle depth, so the shoulder end
    // was divided between the stock and shell meshes.
    const replace = piece.name === 'stock' || (piece.name === 'feed' && ![12, 15, 25].includes(i))
    const { pos, normal, color, index } = replace
      ? furniture(i, piece.name)
      : partGeometry(piece, (fittings[i][0] + 8) * 0.001, guards[i])
    if (piece.name === 'shell') {
      const trim = furniture(i, 'shell')
      for (const j of trim.index) index.push(j + pos.length / 3)
      pos.push(...trim.pos)
      normal.push(...trim.normal)
      color.push(...trim.color)
    }
    const prim = out
      .createPrimitive()
      .setAttribute('POSITION', attr(new Float32Array(pos)))
      .setAttribute('NORMAL', attr(new Float32Array(normal)))
      .setAttribute('COLOR_0', attr(new Float32Array(color)))
      .setIndices(attr(new Uint32Array(index), 'SCALAR'))
    root.addChild(out.createNode(piece.name).setMesh(out.createMesh().addPrimitive(prim)))
    if (piece.name === 'stock') console.log(i, guns[i].name, index.length / 3)
  }
  await out.transform(
    weld(),
    meshopt({ encoder: MeshoptEncoder, level: 'high', quantizePosition: 14, quantizeColor: 8 }),
  )
  await io.write(path, out)
}
