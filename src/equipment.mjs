import { kit } from './uniform-shade.mjs'
import * as T from 'three'
import { finishTile } from './finishes.mjs'

// Low-poly trims in the uniform's bind pose, in millimeters. The one
// additional skinned mesh shares the actor's existing bones and palette.
const black = 0x242524,
  ink = 0x111414,
  strap = 0x504d41,
  olive = 0x675f4d,
  edge = 0x8c816a,
  metal = 0x676b69
const caches = new WeakMap()
function build(bones, local = false) {
  const position = [],
    normals = [],
    color = [],
    indices = [],
    joints = [],
    weights = []
  const jointNames = bones.map((b) => b.name)
  let joint
  function attach(name) {
    joint = jointNames.indexOf(name)
    if (joint === -1) throw new Error('Missing equipment bone ' + name)
  }
  const normal = new T.Vector3(),
    point = new T.Vector3(),
    tint = new T.Color()
  const rotation = new T.Quaternion(),
    e = new T.Euler()
  function add(geo, x, y, z, w, h, d, c, rx = 0, ry = 0, rz = 0) {
    rotation.setFromEuler(e.set(rx, ry, rz, 'YXZ'))
    const start = position.length / 3
    const p = geo.attributes.position,
      n = geo.attributes.normal
    for (let i = 0; i < p.count; i++) {
      point.fromBufferAttribute(p, i)
      normal
        .fromBufferAttribute(n, i)
        .set(normal.x / w, normal.y / h, normal.z / d)
        .applyQuaternion(rotation)
        .normalize()
      const ao = 0.86 + 0.19 * Math.min(0.5, Math.max(-0.5, point.y)) + 0.14 * normal.y
      point.set(point.x * w, point.y * h, point.z * d).applyQuaternion(rotation)
      position.push((point.x + x) * 0.001, (point.y + y) * 0.001, (point.z + z) * 0.001)
      normals.push(...normal.toArray())
      color.push(...tint.setHex(c).multiplyScalar(ao).toArray())
      joints.push(joint, 0, 0, 0)
      weights.push(1, 0, 0, 0)
    }
    for (const i of geo.index.array) indices.push(start + i)
  }
  // Beveled outer edge with a recessed top lip for the fabric pockets.
  const shape = new T.Shape()
  shape.moveTo(-0.39, -0.5)
  for (const [x, y] of [
    [0.39, -0.5],
    [0.5, -0.42],
    [0.5, 0.42],
    [0.39, 0.5],
    [-0.39, 0.5],
    [-0.5, 0.42],
    [-0.5, -0.42],
  ])
    shape.lineTo(x, y)
  shape.closePath()
  const padded = new T.ExtrudeGeometry(shape, {
    depth: 0.82,
    bevelSegments: 1,
    bevelSize: 0.045,
    bevelThickness: 0.09,
  }).translate(0, 0, -0.41)
  padded.setIndex(Array.from({ length: padded.attributes.position.count }, (_, i) => i))
  const pocket = (...args) => add(padded, ...args)
  const square = new T.BoxGeometry()
  const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 10)
  const foam = new T.SphereGeometry(0.5, 10, 6)
  const box = (...a) => add(square, ...a)
  const drum = (...a) => add(cylinder, ...a)
  const oval = (...a) => add(foam, ...a)
  const half = Math.PI / 2
  function lead(points, r, c) {
    const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)))
    add(new T.TubeGeometry(path, points.length * 2, r, 5, false), 0, 0, 0, 1, 1, 1, c)
  }
  attach('head')
  // Suspended earcups, boom microphone, and rail clips.
  for (const s of [-1, 1]) {
    drum(s * 93, 1692, -1, 104, 37, 129, black, 0, 0, half)
    drum(s * 113, 1692, -1, 89, 14, 111, olive, 0, 0, half)
    drum(s * 122, 1693, -2, 63, 9, 89, strap, 0, 0, half)
    for (let j = -1; j <= 1; j++) box(s * 127, 1691 + j * 12, -4, 4, 5, 42, black)
    box(s * 103, 1766, -10, 26, 28, 114, black, 0.13)
    for (let j = 0; j < 6; j++) box(s * 117, 1766 + j * 2 - 5, j * 18 - 55, 7, 19, 12, strap, 0.13)
    for (const t of [-1, 1]) {
      box(s * 121, 1732, t * 34, 8, 68, 7, metal, t * 0.23, 0, s * 0.16)
      drum(s * 130, 1706, t * 29, 13, 8, 13, black, 0, 0, half)
    }
  }
  lead(
    [
      [-123, 1684, -25],
      [-112, 1662, -57],
      [-91, 1636, -97],
      [-42, 1627, -151],
    ],
    4,
    ink,
  )
  oval(-36, 1628, -151, 54, 25, 27, black)
  attach('chest')
  // Load-bearing webbing around the existing pouches, shoulder pads and pack.
  for (const s of [-1, 1]) {
    // Sweep a padded strap continuously from the front buckle to the pack.
    const web = [
      [125, 1432, -184],
      [137, 1478, -164],
      [145, 1519, -126],
      [148, 1541, -80],
      [151, 1558, -21],
      [151, 1560, 34],
      [149, 1554, 88],
      [140, 1526, 129],
      [128, 1480, 152],
      [126, 1425, 166],
    ]
    const profile = [
      [-27, -31],
      [-27, 2],
      [-22, 7],
      [-18, 7],
      [18, 7],
      [22, 7],
      [27, 2],
      [27, -31],
    ]
    const start = position.length / 3
    for (let i = 0; i < web.length; i++) {
      const [x, y, z] = web[i],
        a = web[Math.max(0, i - 1)],
        b = web[Math.min(web.length - 1, i + 1)]
      const normalY = b[2] - a[2],
        normalZ = a[1] - b[1],
        length = Math.hypot(normalY, normalZ)
      for (let j = 0; j < profile.length; j++) {
        const [u, v] = profile[j]
        position.push(
          (s * x + u) * 0.001,
          (y + (v * normalY) / length) * 0.001,
          (z + (v * normalZ) / length) * 0.001,
        )
        const nx = [-1, -0.82, -0.3, 0, 0, 0.3, 0.82, 1][j]
        const ny = Math.sqrt(1 - nx * nx) / length
        normals.push(nx, normalY * ny, normalZ * ny)
        color.push(...tint.setHex(j === 2 || j === 5 ? edge : v < 0 ? ink : strap).toArray())
        joints.push(joint, 0, 0, 0)
        weights.push(1, 0, 0, 0)
        if (!i) continue
        const k = start + i * 8 + j,
          l = start + i * 8 + ((j + 1) % 8)
        indices.push(k - 8, k, l - 8, k, l, l - 8)
      }
    }
    const tilt = s * 0.2
    box(124 * s, 1413, -176, 48, 138, 23, strap, 0.17, -tilt, -s * 0.2)
    box(125 * s, 1429, -193, 55, 32, 15, ink, 0.17, -tilt, -s * 0.2)
    box(125 * s, 1429, -203, 36, 18, 9, metal, 0.17, -tilt, -s * 0.2)
    box(125 * s, 1429, -210, 25, 9, 4, black, 0.17, -tilt, -s * 0.2)
    pocket(126 * s, 1281, 151, 44, 276, 49, strap, 0.01, s * 0.28, -s * 0.05)
    box(126 * s, 1389, 179, 53, 39, 16, ink, 0, s * 0.28)
    box(126 * s, 1389, 187, 31, 22, 8, metal, 0, s * 0.28)
  }
  for (let j = -2; j <= 2; j++) {
    const x = j * 73,
      z = -250 + j * j * 8,
      a = -j * 0.174
    pocket(x, 1211, z, 61, 149, 24, strap, 0.02, a)
    pocket(x, 1260, z - 8, 61, 49, 22, olive, 0.12, a)
    box(x, 1208, z - 17, 17, 121, 9, black, 0, a)
    box(x, 1190, z - 23, 28, 37, 12, ink, 0, a)
    box(x, 1191, z - 30, 20, 13, 5, edge, 0, a)
    box(x, 1156, z - 18, 68, 9, 10, olive, 0, a)
  }
  // Compact radio, push-to-talk cable and whip.
  box(-90, 1365, -212, 57, 109, 49, black, 0.08, 0.18)
  for (let j = 0; j < 5; j++) box(-90, 1350 + j * 8, -239, 41, 3, 6, metal, 0, 0.18)
  drum(-106, 1426, -211, 16, 27, 16, ink)
  lead(
    [
      [-108, 1415, -219],
      [-169, 1481, -165],
      [-170, 1504, -54],
      [-157, 1494, 114],
      [-152, 1427, 180],
    ],
    5,
    ink,
  )
  lead(
    [
      [-152, 1427, 180],
      [-169, 1510, 186],
      [-181, 1643, 203],
    ],
    3,
    black,
  )
  box(-181, 1640, 203, 6, 30, 7, ink)
  pocket(0, 1295, 183, 203, 300, 98, black)
  pocket(0, 1301, 221, 192, 274, 67, strap)
  pocket(0, 1383, 254, 186, 92, 21, olive)
  box(0, 1384, 266, 121, 54, 7, black)
  for (let j = -2; j <= 2; j++) box(j * 20, 1385, 272, 11, 31, 5, j === 0 ? 0xd6703c : edge, 0, 0, -0.32)
  for (let j = 0; j < 6; j++) {
    box(0, 1161 + j * 29, 258, 193, 15, 16, olive)
    for (const s of [-1, 1]) box(s * 61, 1161 + j * 29, 268, 19, 18, 12, black)
  }
  for (const s of [-1, 1]) {
    box(s * 99, 1289, 251, 12, 305, 14, ink)
    box(s * 99, 1321, 260, 24, 35, 11, metal)
    box(s * 99, 1321, 266, 15, 21, 6, black)
  }
  attach('pelvis')
  box(0, 1000, -167, 79, 53, 14, black)
  box(0, 1000, -176, 49, 31, 11, metal)
  box(0, 1000, -182, 37, 20, 6, black)
  for (const s of [-1, 1]) {
    for (let j = 0; j < 3; j++) box(s * (55 + j * 33), 998, -164 + j * 9, 14, 60, 19, strap, 0, -s * 0.31)
    drum(s * 175, 979, 78, 68, 119, 68, 0x4f5544)
    for (const y of [943, 1016]) drum(s * 175, y, 78, 70, 11, 70, black)
    drum(s * 175, 1044, 78, 39, 21, 39, metal)
    box(s * 175, 1015, 111, 19, 92, 6, black)
    const side = s < 0 ? 'L' : 'R'
    attach('shin' + side)
    const cap = position.length / 3
    const k = s * 145
    oval(k, 496, -107, 153, 162, 65, strap)
    oval(k, 496, -125, 128, 128, 62, black)
    for (let j = -1; j <= 1; j++) box(k, 496 + j * 24, -153 + j * j * 4, 85, 8, 7, 0x484a43)
    for (const t of [-1, 1]) drum(k + t * 46, 503, -147, 9, 9, 9, metal, half)
    // Match the cloth's thigh-to-shin transition. A rigid shin mount
    // swings away from the knee at full heel lift.
    const thigh = jointNames.indexOf('thigh' + side)
    for (let i = cap; i < position.length / 3; i++) {
      const blend = T.MathUtils.smoothstep(position[i * 3 + 1], 0.385, 0.625)
      joints[i * 4 + 1] = thigh
      weights[i * 4] = 1 - blend
      weights[i * 4 + 1] = blend
    }
    const x = s * 171
    attach('boot' + side)
    // The outsole extends below the original, smooth boot.
    box(x, 14, -38, 113, 24, 297, black)
    oval(x + s * 12, 27, -152, 128, 56, 128, 0x484138)
    for (let j = 0; j < 9; j++) box(x, 7, 96 - j * 35, 124, 15, 23, ink, 0, s * 0.1)

    oval(x + s * 6, 118, -65, 82, 132, 48, strap, 0.62)
    for (let j = 0; j < 6; j++)
      for (const t of [-1, 1]) {
        box(x + s * 6, 81 + j * 14, -111 + j * 10, 72, 6, 6, ink, 0.64, 0, t * 0.19)
      }
    attach('pelvis')
  }
  const original = position.length / 3
  if (local) {
    // A closed waist and plate carrier seen from directly overhead. Mount
    // these to the pelvis so the near-camera shell stays below the eyes
    // through a deep crouch or a slide, independent of head pitch.
    oval(0, 961, 0, 436, 281, 343, ink)
    drum(0, 1012, 0, 407, 148, 328, strap)
    drum(0, 1073, -6, 391, 74, 326, olive)
    oval(0, 1097, -6, 395, 83, 320, strap)
    for (let i = -2; i <= 2; i++) {
      const x = i * 67,
        z = -172 + i * i * 8
      const lean = -i * 0.234
      pocket(x, 1071, z, 66, 165, 68, black, 0, lean)
      pocket(x, 1102, z - 9, 62, 116, 62, olive, 0, lean)
      box(x, 1162, z - 8, 54, 8, 47, strap, 0, lean)
      box(x, 1167, z - 7, 18, 6, 51, ink, 0, lean)
      box(x, 1172, z - 12, 14, 4, 11, metal, 0, lean)
      for (const t of [-1, 1]) box(x + t * 19, 1168, z - 7 + t * i * 4, 3, 4, 36, edge, 0, lean)
    }
    for (const side of [-1, 1]) {
      pocket(side * 189, 955, 19, 62, 168, 152, olive, 0, -side * 0.16)
      box(side * 192, 1041, 15, 56, 15, 123, strap, 0, -side * 0.16)
      box(side * 179, 1042, 27, 29, 16, 46, metal, 0, -side * 0.16)
    }
  }
  const geo = new T.BufferGeometry()
  for (const [name, arr] of [
    ['position', position],
    ['normal', normals],
    ['color', color],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(arr, 3))
  geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4))
  geo.setAttribute(
    'skinWeight',
    new T.Uint8BufferAttribute(
      weights.map((w) => Math.round(w * 255)),
      4,
      true,
    ),
  )
  geo.setIndex(indices)
  applyShade(geo, kit, original)
  return geo
}

// Both the uniform and its equipment are shared across every player.
// During an art rebuild the old sample count can differ. Use full ambient
// light until the updated bake is loaded.
export function applyShade(geo, bytes, original = geo.attributes.position.count) {
  const count = geo.attributes.position.count
  const decoded = Uint8Array.from(atob(bytes), (c) => c.charCodeAt(0))
  const data = new Uint8Array(count).fill(255)
  if (decoded.length === original) {
    data.set(decoded)
    data.fill(178, original)
  }
  geo.setAttribute('skyVisibility', new T.Uint8BufferAttribute(data, 1, true))
}

const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.73, metalness: 0.14 })
material.onBeforeCompile = (shader) => {
  shader.uniforms.grain = { value: finishTile() }
  shader.vertexShader =
    'attribute float skyVisibility; varying float vSky; varying vec3 vRest;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n vRest=position; vSky=skyVisibility;',
    )
  shader.fragmentShader =
    'uniform sampler2D grain; varying float vSky; varying vec3 vRest;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
    #include <color_fragment>
    vec4 wear=texture2D(grain,(vRest.xy+vRest.z*vec2(.41,.71))*3.8);
    diffuseColor.rgb*=.67+.47*wear.r+.42*wear.b;
    diffuseColor.rgb+=vec3(.031)*wear.g;
    diffuseColor.rgb*=mix(.26,1.09,vSky);
  `,
    )
}

export function outfit(skin, mobile, local = false) {
  if (!local && !caches.has(skin.geometry)) caches.set(skin.geometry, build(skin.skeleton.bones))
  const gear = new T.SkinnedMesh(
    local ? build(skin.skeleton.bones, true) : caches.get(skin.geometry),
    material,
  )
  gear.bind(skin.skeleton, skin.bindMatrix)
  gear.boundingSphere = skin.boundingSphere
  gear.castShadow = !mobile
  gear.receiveShadow = true
  skin.parent.add(gear)
  return gear
}
