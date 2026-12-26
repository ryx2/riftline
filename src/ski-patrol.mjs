import { roadblock } from './chiller.mjs'
import * as T from 'three'
import { causeway } from './quay.mjs'

const sides = [-1, 1],
  half = Math.PI / 2
const ice = 0xe8f4ff,
  ink = 0x1e282f,
  zinc = 0x879197,
  safety = 0xf3aa20,
  red = 0xb72c20
// Split the geodesic panels slightly to leave a seam over the metal liner.
const shell = new T.IcosahedronGeometry(0.5, 3)
const face = shell.attributes.position
for (let j = 0; j < face.count; j += 3) {
  const p = new T.Vector3()
  for (let k = j; k < j + 3; k++) p.add(new T.Vector3().fromBufferAttribute(face, k))
  p.divideScalar(3)
  for (let k = j; k < j + 3; k++) {
    const v = new T.Vector3().fromBufferAttribute(face, k).lerp(p, 0.028)
    face.setXYZ(k, v.x, v.y, v.z)
  }
}
shell.computeVertexNormals()
const liner = new T.IcosahedronGeometry(0.5, 3)
const drum = new T.CylinderGeometry(0.495, 0.49, 1, 32)
const slope = new T.CylinderGeometry(0.5, 0.365, 1, 32)
const spike = new T.CylinderGeometry(0.51, 0.015, 1, 5)
export function patrol(root, index, { steel, wall, paint, panel, cap, tube, round, accent, marks }) {
  function lamp(x, y, z, w, d, tint = 0xffd999, power = 0.92) {
    paint(x, y, z, w, 0.072, d, tint, undefined, 0, 0, 0, false)
    root.userData.lamps?.push([x, y - 0.18, z, tint, power, 5.8])
  }
  function hazard(x, y, z, w, h, d) {
    steel(x, y, z, w, h, d, ink)
    const count = Math.ceil(w / 0.43)
    for (let i = 0; i < count; i++)
      steel(
        x + w * ((i + 0.5) / count - 0.5),
        y,
        z,
        (w * 0.4) / count,
        h * 0.95,
        d + 0.032,
        safety,
        undefined,
        0,
        0,
        -0.51,
      )
    for (const side of sides) steel(x, y + side * h * 0.47, z, w + 0.04, 0.073, d + 0.09, zinc)
  }
  // The radar dome and the refrigeration stacks both use round hulls.
  function stack({ x, z, w, h }) {
    const radar = index === 5
    const color = !radar && x > 0 ? 0x235778 : accent
    const height = radar ? 4.29 : h
    const band = (y, t, d, c, geo = drum) => steel(x, y, z, d, t, d, c, geo)
    band(height * 0.5, height, w, radar ? 0x435667 : 0xa6b3ba)
    band(0.58, 1.16, w + 0.074, color)
    for (const y of [1.2, 2.24, 3.27, height - 0.04]) band(y, 0.094, w + 0.17, ink)
    for (let k = 0; k < 24; k++) {
      const a = (k * Math.PI) / 12
      const post = (y, t, r, c) =>
        steel(x + Math.sin(a) * w * 0.5, y, z + Math.cos(a) * w * 0.5, r, t, r, c, tube)
      post(height * 0.5, height, 0.066, ink)
      if (k % 3 === 0) post(height * 0.5, height + 0.22, 0.141, zinc)
      if (!radar) {
        const px = x + Math.sin(a) * 2.39,
          pz = z + Math.cos(a) * 2.39
        steel(px, 5.13, pz, 0.593, 1.76, 0.082, ink, undefined, 0, a)
        for (let j = 0; j < 6; j++)
          steel(px, 4.44 + j * 0.269, pz, 0.581, 0.088, 0.146, zinc, undefined, 0.23, a)
      }
    }
    for (const s of sides) {
      if (!radar) {
        const face = z + s * (w * 0.5 + 0.13)
        steel(x, 3.75, face, 2.22, 0.783, 0.136, ink)
        marks(x > 0 ? 1 : 0, x, 3.75, face + s * 0.071, 2.19, 0.755, s > 0 ? 0 : Math.PI)
        cap(x, 4.148, face, 2.204, 0.245, 0.081)
        for (const t of sides) {
          const px = x + 1.464 * t,
            pz = z + 1.99 * s
          steel(px, 1.61, pz, 0.221, 3.22, 0.221, zinc, tube)
          for (const y of [0.35, 1.11, 1.22, 2.52, 3.11]) steel(px, y, pz, 0.302, 0.094, 0.302, ink, tube)
          steel(px, 1.62, pz + s * 0.184, 0.103, 0.387, 0.103, zinc, tube, half)
          steel(px, 1.62, pz + s * 0.357, 0.354, 0.07, 0.354, red, tube, half)
          steel(px, 1.62, pz + s * 0.396, 0.206, 0.034, 0.206, ink, tube, half)
        }
      }
      panel(3, x, 1.48, z + s * w * 0.5, 1.94, 2.96, s === 1 ? 0 : Math.PI)
      for (const t of sides) {
        steel(x + t * 0.964, 1.5, z + s * (w * 0.5 - 0.11), 0.107, 3.01, 0.303, ink)
        steel(x + t * 1.17, 1.47, z + s * (w * 0.5 - 0.18), 0.11, 3.31, 0.112, safety, tube)
        for (const py of [0.37, 1.47, 2.53])
          steel(x + t * 1.17, py, z + s * (w * 0.5 - 0.18), 0.145, 0.104, 0.146, zinc, tube)
      }
      steel(x, 3.1, z + s * (w * 0.5 + 0.16), 2.5, 0.13, 0.79, ink)
      lamp(x, 3.01, z + s * (w * 0.5 + 0.48), 1.64, 0.14)
    }
    if (radar) {
      band(4.42, 0.38, w + 0.39, ice)
      band(4.96, 0.96, w - 1.04, zinc, slope)
      steel(x, 5.18, z, 6.71, 6.71, 6.71, 0x374c5a, liner)
      steel(x, 5.18, z, 6.75, 6.75, 6.75, ice, shell)
      steel(x, 8.87, z, 0.072, 1.09, 0.072, ink, tube)
      paint(x, 9.43, z, 0.143, 0.161, 0.143, red, tube, 0, 0, 0, false)
    } else {
      band(3.82, 0.75, w + 0.065, color)
      band(6.34, 0.35, w + 0.29, ink)
      band(6.53, 0.17, w + 0.32, ice)
      band(6.74, 0.41, 3.75, zinc, slope)
      band(6.956, 0.06, 3.37, ink)
    }
  }
  function snowcat({ x, z }) {
    // Twin continuous tracks with drive wheels, grousers and a hydraulic blade.
    for (const s of sides) {
      const px = x + s * 1.41
      steel(px, 0.654, z, 1.18, 1.16, 5.3, ink, round)
      for (let j = -2; j <= 2; j++) {
        const pz = z + j * 1.006
        for (const [r, offset, color] of [
          [0.917, 0, ink],
          [0.7, 0.032, zinc],
          [0.44, 0.068, red],
          [0.17, 0.096, ink],
        ])
          steel(x + s * (1.993 + offset), 0.639, pz, r, 0.115, r, color, tube, 0, 0, half)
      }
      for (let j = -9; j <= 9; j++)
        for (const y of [0.103, 1.19])
          steel(px, y, z + j * 0.282, 1.272, 0.108, 0.098, y > 0.8 && j % 3 ? zinc : ink)
      for (const v of sides) {
        steel(px, 0.634, z + v * 2.456, 1.12, 1.12, 1.12, ink, tube, 0, 0, half)
        steel(px, 0.78, z + v * 2.676, 1.04, 0.17, 0.08, ice)
        steel(x + s * 1.3, 2.16, z + 0.73 + v * 0.79, 0.115, 1.51, 0.112, ink)
      }
      steel(x + s * 1.312, 2.19, z + 0.73, 0.064, 1.021, 1.34, 0x47647b)
      steel(x + s * 1.375, 2.61, z + 0.8, 0.17, 0.11, 1.72, ink)
      for (let j = 0; j < 5; j++) steel(x + s * 1.135, 1.51 + j * 0.077, z - 1.44, 0.054, 0.043, 1.41, ink)
      steel(x + s * 0.963, 2.187, z + 1.66, 0.052, 1, 0.041, ink, undefined, -0.18, 0, 0.42)
      steel(x + s * 0.976, 1.42, z + 1.88, 0.65, 0.272, 0.164, ink)
      lamp(x + s * 0.976, 1.438, z + 1.987, 0.53, 0.074, 0xffe9c7, 1.48)
      steel(x + s * 1.42, 2.51, z + 1.27, 0.39, 0.073, 0.079, zinc)
      steel(x + s * 1.639, 2.35, z + 1.27, 0.23, 0.41, 0.118, ink, round)
      steel(x + s * 0.95, 1, z + 2.49, 0.187, 1.73, 0.19, zinc, tube, 1.86)
      steel(x + s * 1.18, 2.91, z + 0.35, 0.277, 0.27, 0.277, ink, tube)
      paint(x + s * 1.18, 3.126, z + 0.35, 0.217, 0.211, 0.217, 0xff921c, tube, 0, 0, 0, false)
    }
    steel(x, 0.973, z, 2.23, 0.85, 4.95, ink, round)
    steel(x, 1.61, z - 1.38, 2.28, 0.59, 2.21, red, round)
    steel(x, 1.6, z + 0.79, 2.82, 0.687, 2.33, red, round)
    steel(x, 2.16, z + 0.81, 2.61, 1.22, 1.75, ink, round)
    steel(x, 2.233, z + 1.736, 2.487, 0.914, 0.1, 0x7897aa, undefined, -0.187)
    steel(x, 1.81, z + 1.945, 2.73, 0.135, 0.14, zinc)
    steel(x, 2.71, z + 1.814, 2.68, 0.095, 0.07, ink)
    for (let j = -4; j <= 4; j++) steel(x + j * 0.123, 1.475, z + 1.959, 0.072, 0.317, 0.09, ink)
    for (const s of sides) {
      steel(x + s * 0.53, 2.193, z + 1.897, 0.043, 0.764, 0.042, ink, undefined, -0.2, 0, -s * 0.68)
      steel(x + s * 1.371, 1.745, z + 0.76, 0.073, 0.115, 1.62, ice)
      for (let j = 0; j < 3; j++)
        steel(x + s * 1.357, 2.155, z + 0.786 + (j - 1) * 0.558, 0.061, 1.047, 0.046, zinc)
      steel(x + s * 1.426, 2.28, z + 0.13, 0.091, 0.915, 0.059, safety)
      steel(x + s * 0.84, 2.842, z + 1.936, 0.703, 0.221, 0.108, ink)
      lamp(x + s * 0.84, 2.846, z + 2.004, 0.621, 0.062, 0xe8f6ff, 0.73)
      for (let j = 0; j < 6; j++)
        steel(x + s * (0.606 + j * 0.093), 2.846, z + 2.051, 0.021, 0.116, 0.025, ink)
      steel(x + s * 1.007, 3.057, z - 0.278, 0.143, 1.451, 0.141, ink, tube)
      steel(x + s * 1.007, 3.721, z - 0.278, 0.165, 0.117, 0.172, zinc, tube)
      steel(x + s * 1.807, 1.339, z - 0.751, 0.415, 0.083, 2.721, red)
      for (let j = 0; j < 6; j++) steel(x + s * 1.85, 1.352, z - 1.971 + j * 0.416, 0.273, 0.097, 0.197, ice)
    }
    for (const s of [-1, 0, 1])
      steel(x + s * 1.209, 2.169, z + 1.829, 0.063, 1.065, 0.063, ink, undefined, -0.187)
    steel(x, 2.785, z + 0.74, 2.96, 0.24, 2.33, red, round)
    cap(x, 2.935, z + 0.721, 2.89, 2.21, 0.138)
    hazard(x, 1.17, z - 2.493, 1.94, 0.28, 0.086)
    for (const s of sides) {
      steel(x + s * 0.54, 1.466, z - 2.49, 0.53, 0.296, 0.07, red)
      paint(x + s * 0.54, 1.46, z - 2.544, 0.433, 0.128, 0.045, 0xff3615, undefined, 0, 0, 0, false)
    }
  }
  return (o) => {
    const { x, z, w, h, d, type, base } = o
    if (type === 'tower' && w > 3) stack(o)
    else if (type === 'cat') snowcat(o)
    else if (type === 'blade') {
      for (let k = 0; k < 4; k++) {
        const dy = 0.18 + k * 0.268
        steel(x, dy, z + 0.35 + 0.117 * Math.abs(k - 1.5), w, 0.347, 0.129, red, undefined, (k - 1.5) * -0.25)
      }
      steel(x, 0.133, z + 0.556, w, 0.247, 0.19, ink)
      for (let k = -8; k <= 8; k++) steel(x + k * 0.28, 0.145, z + 0.654, 0.064, 0.063, 0.041, zinc)
      for (const s of sides) steel(x + s * 2.443, 0.58, z + 0.029, 0.136, 1.16, 1.32, red)
      cap(x, 1.133, z + 0.48, w, 0.29, 0.13)
      for (const s of sides) {
        steel(x + s * 2.312, 0.936, z + 0.571, 0.062, 1.44, 0.054, ink)
        paint(x + s * 2.312, 1.566, z + 0.571, 0.085, 0.272, 0.062, 0xff861b, undefined, 0, 0, 0, false)
        hazard(x + s * 1.84, 0.916, z + 0.563, 0.861, 0.247, 0.11)
      }
    } else if (type === 'duct') {
      for (const s of sides) {
        const pz = z + s * 0.476
        steel(x, 4.17, pz, 0.919, w, 0.919, s > 0 ? 0x95452c : 0x36617b, drum, 0, 0, half)
        steel(x, 4.17, z + s * 0.949, 1.39, 0.448, 0.077, ink)
        marks(3, x, 4.17, z + s * 0.992, 1.36, 0.432, s > 0 ? 0 : Math.PI)
        for (const end of sides) {
          steel(end * 2.72, 4.17, pz, 1.18, 0.173, 1.18, zinc, drum, 0, 0, half)
          for (let k = 0; k < 12; k++) {
            const a = (k * Math.PI) / 6
            steel(
              end * 2.72,
              4.17 + Math.cos(a) * 0.519,
              pz + Math.sin(a) * 0.519,
              0.087,
              0.239,
              0.087,
              ink,
              tube,
              0,
              0,
              half,
            )
          }
        }
        for (let j = -3; j <= 3; j++) {
          steel(j, 4.17, z + s * 0.476, 1, 0.137, 1, ink, drum, 0, 0, half)
          steel(j, 4.17, z + s * 0.476, 1.012, 0.086, 1.012, zinc, drum, 0, 0, half)
        }
      }
      cap(x, 4.628, z, w, 1.65)
      lamp(x, 3.674, z, 2.8, 0.16, 0xb8f2ff)
    } else if (type === 'barrier') {
      roadblock(o, { wall, steel, paint, cap, tube, marks })
    } else if (type === 'buttress') {
      wall(x, h * 0.5, z, w, h, d, 0x8f999f)
      steel(x, h - 0.255, z, w + 0.048, 0.251, d + 0.044, accent)
      steel(x, 0.52, z, w + 0.079, 1.04, d + 0.078, ink)
    } else if (type === 'labLink') {
      steel(x, (base + h) * 0.5, z, w, h - base, d, ink)
      for (const s of sides) {
        for (let j = -3; j <= 3; j++)
          panel(1, x + j * 1.45, 4.945, z + s * (d / 2 + 0.03), 1.39, 1.49, s > 0 ? 0 : Math.PI)
        steel(x, 3.831, z + (s * d) / 2, w, 0.679, 0.085, accent)
        lamp(x, 3.28, z + s * 1.35, 4.64, 0.244, 0x9afaff, 1.18)
      }
      cap(x, h + 0.022, z, w + 0.32, d + 0.35)
    } else if (type === 'tunnel') {
      wall(x, (base + h) / 2, z, w, h - base, d, 0x87949e)
      for (const s of sides) {
        steel(3.54 * s, 4.25, 0, 0.96, 0.44, d, ink)
        steel(3.65 * s, 4.42, 0, 0.94, 0.157, d + 0.123, accent)
        hazard(x, 4.827, s * 8.735, 6.34, 0.51, 0.12)
        for (let j = 0; j < 20; j++) {
          const t = 0.137 + 0.647 * Math.sin(j * 73.8) ** 6
          paint(x + (j - 9.5) * 0.371, h - t / 2, s * 8.851, 0.098, t, 0.14, 0xb7d6eb, spike)
        }
      }
      for (let j = -3; j <= 3; j++) {
        steel(0, 4.31, j * 2.59, 6.48, 0.24, 0.19, ink)
        lamp(0, 4.156, j * 2.59, 3.78, 0.21, j % 2 ? 0xb4edff : 0xffdf9c, 1.17)
        for (const s of sides)
          steel(2.94 * s, 3.94, j * 2.59, 0.18, 1.23, 0.16, accent, undefined, 0, 0, -s * 0.77)
      }
      cap(x, h, z, w + 0.32, d + 0.21, 0.32)
    } else if (type === 'deck' || type === 'bulwark') {
      causeway(o, { steel, wall }, 0xde4623, 0xa5b7c4)
    } else if (type === 'pole') {
      steel(x, h / 2, z, w, h, d, accent)
      for (let j = 0; j < 4; j++) steel(x, 3.73 + j * 0.478, z, w + 0.041, 0.187, d + 0.05, ice)
    } else if (type === 'gate') {
      steel(x, (base + h) / 2, z, w, h - base, d, ink)
      for (const s of sides) {
        const px = x + s * 0.241
        steel(px, 5.86, z, 0.048, 0.42, 3.94, accent)
        for (let j = -3; j <= 3; j++)
          steel(px + s * 0.054, 5.86, z + j * 0.49, 0.075, 0.42, 0.153, ice, undefined, 0.52)
      }
      for (const side of sides) {
        const pz = z + side * 1.801
        steel(x, h + 0.143, pz, 0.624, 0.361, 0.576, ink)
        for (const a of sides)
          paint(x + a * 0.319, h + 0.15, pz, 0.07, 0.225, 0.229, 0x45ffbc, tube, 0, 0, half, false)
      }
      cap(x, h, z, w + 0.079, d + 0.127)
    } else return false
    return true
  }
}
