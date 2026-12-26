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
function build(bones) {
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
  // Suspended earcups, boom microphone, rail clips, lens rim and helmet mount.
  for (const s of [-1, 1]) {
    drum(s * 108, 1692, -1, 104, 37, 129, black, 0, 0, half)
    drum(s * 128, 1692, -1, 89, 14, 111, olive, 0, 0, half)
    drum(s * 137, 1693, -2, 63, 9, 89, strap, 0, 0, half)
    for (let j = -1; j <= 1; j++) box(s * 142, 1691 + j * 12, -4, 4, 5, 42, black)
    box(s * 125, 1771, -18, 20, 29, 139, black, 0.13)
    for (let j = 0; j < 6; j++) box(s * 135, 1771 + j * 2 - 5, j * 21 - 71, 7, 19, 14, strap, 0.13)
    for (const t of [-1, 1]) {
      box(s * 140, 1736, t * 36, 7, 77, 7, metal, t * 0.23)
      drum(s * 145, 1706, t * 29, 13, 8, 13, black, 0, 0, half)
    }
    box(s * 98, 1796, -104, 22, 28, 69, strap, 0, -s * 0.46)
    box(s * 82, 1736, -112, 64, 11, 17, ink, -0.05, -s * 0.66)
    box(s * 79, 1695, -117, 63, 9, 12, black, 0, -s * 0.58)
    // Lens fittings and rubber eyecups.
    drum(s * 53, 1845, -162, 63, 51, 65, black, half)
    drum(s * 53, 1845, -189, 54, 13, 56, strap, half)
    drum(s * 53, 1845, -196, 41, 5, 42, 0x172d2e, half)
    drum(s * 53, 1845, -199, 32, 3, 32, 0x385653, half)
    box(s * 53 - 7, 1851, -201, 11, 4, 2, 0x9ab8ad, 0, 0, 0.31)
  }
  box(0, 1835, -137, 33, 72, 41, black)
  box(0, 1853, -166, 65, 21, 16, metal)
  box(0, 1813, -167, 20, 28, 18, strap)
  box(0, 1803, 106, 106, 52, 37, black)
  box(0, 1803, 127, 83, 32, 9, strap)
  for (const s of [-1, 1]) box(28 * s, 1803, 133, 12, 39, 8, olive)
  lead(
    [
      [-138, 1684, -25],
      [-145, 1662, -69],
      [-119, 1636, -107],
      [-42, 1627, -151],
    ],
    4,
    ink,
  )
  oval(-36, 1628, -151, 54, 25, 27, black)
  for (let j = 0; j < 3; j++) box(0, 1607 + j * 10, -124 - j * 3, 45 + j * 7, 4, 6, 0x464642)
  attach('chest')
  // Load-bearing webbing around the existing pouches, shoulder pads and pack.
  for (const s of [-1, 1]) {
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
    const k = s * 145
    oval(k, 496, -107, 153, 162, 65, strap)
    oval(k, 496, -125, 128, 128, 62, black)
    for (let j = -1; j <= 1; j++) box(k, 496 + j * 24, -153 + j * j * 4, 85, 8, 7, 0x484a43)
    for (const t of [-1, 1]) drum(k + t * 46, 503, -147, 9, 9, 9, metal, half)
    drum(k, 424, 14, 176, 21, 204, 0x3d4038)
    attach('boot' + side)
    const x = s * 171
    // The outsole extends below the original, smooth boot.
    box(x, 14, -38, 113, 24, 297, black)
    oval(x, 27, -153, 122, 61, 132, 0x484138)
    for (let j = 0; j < 9; j++) box(x, 7, 96 - j * 35, 124, 15, 23, ink, 0, s * 0.1)

    oval(x + s * 6, 118, -65, 82, 132, 48, strap, 0.62)
    for (let j = 0; j < 6; j++)
      for (const t of [-1, 1]) {
        box(x + s * 6, 81 + j * 14, -111 + j * 10, 72, 6, 6, ink, 0.64, 0, t * 0.19)
      }
    attach('pelvis')
  }
  const geo = new T.BufferGeometry()
  for (const [name, arr] of [
    ['position', position],
    ['normal', normals],
    ['color', color],
  ])
    geo.setAttribute(name, new T.Float32BufferAttribute(arr, 3))
  geo.setAttribute('skinIndex', new T.Uint16BufferAttribute(joints, 4))
  geo.setAttribute('skinWeight', new T.Uint8BufferAttribute(weights, 4))
  geo.setIndex(indices)
  return geo
}

const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.73, metalness: 0.14 })
material.onBeforeCompile = (shader) => {
  shader.uniforms.grain = { value: finishTile() }
  shader.vertexShader =
    'varying vec3 vRest;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vRest=position;')
  shader.fragmentShader =
    'uniform sampler2D grain; varying vec3 vRest;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
    #include <color_fragment>
    vec4 wear=texture2D(grain,(vRest.xy+vRest.z*vec2(.41,.71))*3.8);
    diffuseColor.rgb*=.67+.47*wear.r+.42*wear.b;
    diffuseColor.rgb+=vec3(.031)*wear.g;
  `,
    )
}

export function outfit(skin, mobile) {
  if (!caches.has(skin.geometry)) caches.set(skin.geometry, build(skin.skeleton.bones))
  const gear = new T.SkinnedMesh(caches.get(skin.geometry), material)
  gear.bind(skin.skeleton, skin.bindMatrix)
  gear.boundingSphere = skin.boundingSphere
  gear.castShadow = !mobile
  gear.receiveShadow = true
  skin.parent.add(gear)
  return gear
}
