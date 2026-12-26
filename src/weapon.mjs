import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { guns } from './catalog.mjs'

const bevel = new RoundedBoxGeometry(1, 1, 1, 2, 0.085)
const body = new T.CylinderGeometry(0.5, 0.5, 1, 32)
const oval = new T.SphereGeometry(0.5, 18, 12)
const chrome = 0x727577,
  steel = 0x353b42,
  black = 0x161a1e,
  gray = 0x44474a,
  glove = 0x2e2e2a
const machined = new T.MeshStandardMaterial({ metalness: 0.58, roughness: 0.44 })
// Fine grain varies the finish across the receiver without a per-weapon texture.
machined.onBeforeCompile = (shader) => {
  shader.vertexShader =
    'varying vec3 vFinish;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
    #include <begin_vertex>
    vFinish=(instanceMatrix*vec4(position,1.)).xyz;`,
    )
  shader.fragmentShader =
    'varying vec3 vFinish;\n' +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
    #include <color_fragment>
    vec3 p=fract(floor(vFinish*2000.)*.1031);
    p+=dot(p,p.zyx+31.32);
    float grain=fract((p.x+p.y)*p.z);
    diffuseColor.rgb*=.78+.5*grain;
    diffuseColor.rgb+=.004*grain;`,
    )
}
const textile = new T.MeshStandardMaterial({ roughness: 0.97 })
const glass = new T.MeshPhysicalMaterial({
  color: 0x3a93ab,
  metalness: 0.4,
  roughness: 0.1,
  transparent: true,
  opacity: 0.18,
  depthWrite: false,
})
const ringMaterial = new T.MeshStandardMaterial({
  side: T.DoubleSide,
  color: 0x282b2e,
  metalness: 0.75,
  roughness: 0.36,
})
const pi = Math.PI
export function weapon(root, index, pack, texture, display = false) {
  const g = new T.Group()
  root.add(g)
  const { type, len, color: c, name } = guns[index]
  const pistol = type === 'Pistol',
    scope = type === 'Sniper' || type === 'DMR'
  const metal = pack(g, false, machined),
    fabric = pack(g, false, textile)
  const block = (x, y, z, w, h, d, col, rx = 0, ry = 0, rz = 0) =>
    metal(x, y, z, w, h, d, col, bevel, rx, ry, rz)
  const barrel = (y, z, d, r, color) => metal(0, y, z, r, d, r, color, body, pi / 2)
  const base = pistol ? 0.097 : 0.13
  barrel(0.005, -len, 0.44, 0.047, black)
  barrel(0.005, -len - 0.21, 0.115, 0.066, steel)
  for (let j = 0; j < 4; j++) barrel(0.005, -len - 0.16 - j * 0.025, 0.011, 0.068, black)
  block(0, 0.003, -len * 0.6, 0.105, 0.121, len * 0.77, steel)
  block(0, -0.006, -0.172, base, 0.138, 0.36, black)
  block(0, 0.035, -0.175, base + 0.009, 0.084, 0.38, gray)
  block(0, -0.006, -0.043, base + 0.003, 0.138, 0.105, steel)
  if (!pistol && type !== 'Shotgun') {
    const mag = type === 'SMG' ? 0.093 : 0.126
    block(0, -0.172, -0.29, 0.086, 0.27, mag, steel, 0.14)
    for (let side of [-1, 1])
      for (let n = -1; n <= 1; n++)
        block(side * 0.043, -0.195, -0.298 + n * mag * 0.22, 0.005, 0.162, 0.011, black, 0.14)
    block(0, -0.305, -0.31, 0.092, 0.024, mag + 0.012, black, 0.14)
  }
  if (display) {
    // Complete the off-camera rear assembly for the inspection turntable.
    block(0, -0.179, -0.011, 0.091, 0.266, 0.113, black, -0.264)
    block(0, -0.291, 0.019, 0.1, 0.034, 0.124, steel, -0.264)
    for (let n = 0; n < 8; n++)
      block(0, -0.118 - n * 0.02, -0.03 + n * 0.005, 0.094, 0.008, 0.108, gray, -0.264)
    block(0, -0.149, -0.141, 0.041, 0.016, 0.16, black)
    block(0, -0.111, -0.218, 0.041, 0.09, 0.016, black)
    block(0, -0.101, -0.123, 0.022, 0.069, 0.016, chrome, 0.23)
    if (!pistol) {
      const reach = type === 'SMG' ? 0.308 : scope ? 0.52 : 0.445
      barrel(0.002, reach * 0.46, reach, 0.085, black)
      block(0, -0.003, reach * 0.695, 0.105, 0.126, reach * 0.59, steel)
      block(0, -0.112, reach * 0.942, 0.106, 0.191, 0.084, steel, 0.13)
      block(0, -0.091, reach, 0.112, 0.284, 0.035, black, 0.09)
      block(0, -0.126, reach * 0.756, 0.065, 0.031, reach * 0.49, gray, 0.71)
      block(0, 0.052, reach * 0.628, 0.119, 0.038, reach * 0.46, black)
      block(0, -0.027, reach * 0.656, 0.113, 0.016, reach * 0.376, c)
      if (type === 'Rifle' || type === 'SMG') {
        block(0, -0.131, -len * 0.79, 0.068, 0.174, 0.078, black, -0.17)
        for (let j = 0; j < 6; j++)
          block(0, -0.084 - j * 0.022, -len * 0.79 + 0.004 * j, 0.074, 0.008, 0.081, steel)
      }
    }
  }
  block(0, 0.082, -len * 0.5, 0.083, 0.022, len, black)
  for (let j = 0.028; j < len; j += 0.026) block(0, 0.096, -j, 0.089, 0.014, 0.017, gray)
  for (const s of [-1, 1]) {
    block(s * base * 0.52, 0.012, -0.16, 0.012, 0.062, 0.256, steel)
    block(s * base * 0.57, 0.021, -0.11, 0.007, 0.012, 0.108, black)
    block(s * 0.052, 0.043, -len * 0.71, 0.009, 0.012, len * 0.32, c)
    for (let j = 0.35; j < len - 0.03; j += 0.038)
      block(s * 0.053, 0.004, -j, 0.009, 0.041, 0.019, black, -0.3)
    for (let j of [0.05, 0.197, 0.332]) {
      metal(s * base * 0.55, -0.012, -j, 0.021, 0.017, 0.021, chrome, body, 0, 0, pi / 2)
      metal(s * base * 0.55, -0.012, -j, 0.011, 0.018, 0.011, black, body, 0, 0, pi / 2)
    }
    for (let j = 0; j < 5; j++)
      block(s * base * 0.52, 0.049, -0.042 - j * 0.014, 0.014, 0.049, 0.006, black, 0.2)
  }
  if (type === 'Shotgun') {
    barrel(-0.049, -len, 0.41, 0.05, gray)
    for (let j = 0; j < 6; j++) {
      metal(-0.078, 0.001, -0.136 - 0.031 * j, 0.026, 0.081, 0.026, 0x852e1e, body)
      metal(-0.078, 0.041, -0.136 - 0.031 * j, 0.027, 0.013, 0.027, 0xb88d4e, body)
    }
  }
  if (type === 'LMG') {
    block(0, -0.145, -0.28, 0.29, 0.23, 0.2, gray)
    block(0, -0.145, -0.28, 0.296, 0.058, 0.208, 0x635a36)
  }
  // Open tube with rolled rims and a real line of sight through the optic.
  const radius = scope ? 0.065 : pistol ? 0.036 : 0.043
  const depth = scope ? 0.245 : pistol ? 0.05 : 0.073
  const back = scope ? -0.126 : -0.192
  const cy = 0.165,
    cz = back - depth / 2
  block(0, 0.115, cz, radius * 2.4, 0.032, depth + 0.026, black)
  block(0, 0.125, cz, radius * 2, 0.031, depth, gray)
  if (!scope) {
    for (let side of [-1, 1]) {
      block(side * 0.048, 0.167, cz, 0.013, 0.096, depth, black)
      block(side * 0.041, 0.212, cz, 0.014, 0.034, depth, steel, 0, 0, side * 0.54)
    }
    block(0, 0.224, cz, 0.074, 0.011, depth, black)
    const pane = new T.Mesh(new T.PlaneGeometry(0.087, 0.091), glass)
    pane.position.set(0, 0.171, cz)
    g.add(pane)
    block(0, 0.108, -len + 0.05, 0.041, 0.03, 0.054, black)
    block(0, 0.132, -len + 0.05, 0.007, 0.033, 0.024, steel)
  } else {
    const tube = new T.Mesh(new T.CylinderGeometry(radius, radius, depth, 48, 1, true), ringMaterial)
    tube.rotation.x = pi / 2
    tube.position.set(0, cy, cz)
    g.add(tube)
    for (const z of [back, back - 0.014, back - depth]) {
      const rim = new T.Mesh(new T.TorusGeometry(radius, 0.008, 10, 48), ringMaterial)
      rim.position.set(0, cy, z)
      g.add(rim)
    }
    const lens = new T.Mesh(new T.CircleGeometry(radius, 48), glass)
    lens.position.set(0, cy, back - 0.012)
    g.add(lens)
    for (let j = 0; j < 44; j++) {
      let a = (j * pi) / 22
      block(
        Math.sin(a) * (radius + 0.003),
        cy + Math.cos(a) * (radius + 0.003),
        back - 0.031,
        0.005,
        0.007,
        0.027,
        steel,
        0,
        0,
        -a,
      )
    }
  }
  for (const s of [-1, 1]) {
    metal(s * (radius + 0.017), cy, cz, 0.041, 0.04, 0.041, black, body, 0, 0, pi / 2)
    metal(s * (radius + 0.038), cy, cz, 0.032, 0.005, 0.032, chrome, body, 0, 0, pi / 2)
    block(s * (radius + 0.041), cy, cz, 0.004, 0.005, 0.018, black, 0.45)
  }
  if (scope) metal(0, cy + radius + 0.014, cz, 0.041, 0.031, 0.041, black, body)
  if (scope) metal(0, cy + radius + 0.03, cz, 0.036, 0.004, 0.036, gray, body)
  metal(0, cy, back - 0.006, 0.003, 0.003, 0.003, 0xff3215, oval, 0, 0, 0, false)
  block(0, 0.102, -0.136, 0.079, 0.015, 0.044, black)
  block(0, 0.111, -0.138, 0.028, 0.003, 0.005, c)
  const label = texture(512, 128, (ctx) => {
    ctx.fillStyle = '#d6d2bc'
    ctx.font = 'bold 58px monospace'
    ctx.fillText(name.toUpperCase(), 8, 58)
    ctx.font = '30px monospace'
    ctx.fillText('RL   /   SERIES ' + String(index + 1).padStart(2, '0'), 8, 105)
  })
  const mark = new T.Mesh(
    new T.PlaneGeometry(0.132, 0.033),
    new T.MeshBasicMaterial({ map: label, transparent: true, opacity: 0.77 }),
  )
  mark.position.set(-base * 0.57 - 0.005, 0.021, -0.255)
  mark.rotation.y = -pi / 2
  g.add(mark)
  if (display) {
    metal.end()
    return { g }
  }
  // Support arm and articulated glove around the fore-end.
  const grip = pistol ? -0.275 : Math.max(-len * 0.69, -0.55)
  // Build the sleeve from wrist to elbow in model space.
  const wrist = new T.Vector3(-0.119, -0.119, grip + 0.045)
  const elbow = new T.Vector3(-0.376, -0.342, grip + 0.54)
  const axis = elbow.clone().sub(wrist)
  const rot = new T.Euler().setFromQuaternion(
    new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.clone().normalize()),
  )
  function sleeve(t, width, length, col, geo) {
    const v = wrist.clone().lerp(elbow, t)
    fabric(v.x, v.y, v.z, width, length, width, col, geo, rot.x, rot.y, rot.z)
  }
  sleeve(0.5, 0.15, axis.length(), 0x181d20, body)
  sleeve(0.08, 0.16, 0.071, black, body)
  for (let i = 0; i < 7; i++)
    sleeve(0.19 + i * 0.09, 0.17 + i * 0.005, 0.108, i % 2 ? 0x282b2c : 0x252627, oval)
  sleeve(0.32, 0.181, 0.089, 0x14161b, body)
  sleeve(0.4, 0.19, 0.012, 0x5e6259, body)
  for (let n = 0; n < 6; n++) sleeve(0.11 + n * 0.016, 0.165, 0.004, 0x333637, body)
  fabric(-0.21, -0.118, grip + 0.197, 0.104, 0.027, 0.096, steel, body, 0.28, 0.19, 0.46)
  fabric(-0.21, -0.106, grip + 0.197, 0.085, 0.016, 0.085, black, body, 0.28, 0.19, 0.46)
  fabric(-0.093, -0.079, grip, 0.126, 0.165, 0.215, glove, oval, -0.31)
  fabric(-0.134, -0.07, grip + 0.023, 0.049, 0.098, 0.134, 0x242524, bevel, -0.2, 0.19)
  fabric(-0.079, 0.002, grip + 0.027, 0.062, 0.063, 0.178, glove, oval, 0.33)
  fabric(-0.068, 0.023, grip - 0.031, 0.045, 0.05, 0.088, black, oval)
  for (let j = 0; j < 4; j++) {
    const z = grip - 0.076 + j * 0.04
    fabric(-0.006, -0.09, z, 0.153, 0.063, 0.047, glove, oval, 0, 0, 0.25)
    fabric(0.056, -0.051, z, 0.047, 0.108, 0.041, black, oval, 0, 0, -0.18)
    fabric(-0.146, -0.061, z, 0.021, 0.061, 0.028, black, oval, 0.15)
  }
  fabric(0.03, -0.153, -0.039, 0.142, 0.179, 0.215, glove, oval, -0.51)
  metal.end()
  fabric.end()
  const flash = new T.Mesh(new T.ConeGeometry(0.09, 0.31, 8), new T.MeshBasicMaterial({ color: 0xffdd88 }))
  flash.position.set(0, 0, -len - 0.37)
  flash.rotation.x = -pi / 2
  g.add(flash)
  return { g, flash }
}
