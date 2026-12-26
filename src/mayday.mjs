import * as T from 'three'
import { airframe } from './airframe.mjs'
import { courtyard } from './redoubt.mjs'
import { palms, escarpment } from './oasis.mjs'
import { column, plume, flame } from './exhaust.mjs'
import { props } from './props.mjs'

const sides = [-1, 1],
  half = Math.PI / 2
const tube = new T.CylinderGeometry(0.5, 0.5, 1, 12)
const drum = new T.CylinderGeometry(0.5, 0.5, 1, 36)
const cone = new T.CylinderGeometry(0.293, 0.5, 1, 36, 1, true)
const rim = new T.TorusGeometry(1.447, 0.146, 8, 40)
const steel = 0xacaaa4,
  ink = 0x292f31,
  rust = 0xc94219,
  navy = 0x213745
function engine({ x, z }, metal) {
  const dir = z > 0 ? -1 : 1
  const ring = (u, r, t, color) => metal(x + dir * u, 1.31, z, 2 * r, t, 2 * r, color, drum, 0, 0, half)
  ring(0.11, 1.605, 2.64, navy)
  ring(-0.94, 1.618, 0.55, rust)
  for (const u of [-1.2, -0.65, 0.36, 1.22]) ring(u, 1.633, 0.062, steel)
  ring(1.47, 1.546, 0.188, ink)
  metal(x + dir * 1.89, 1.31, z, 1, 1, 1, steel, rim, 0, half)
  ring(1.72, 0.31, 0.53, steel)
  for (let j = 0; j < 4; j++) ring(1.91 + j * 0.05, 0.262 - 0.041 * j, 0.067, steel)
  ring(2.104, 0.08, 0.028, ink)
  // Opposed blade twist at the two detached intakes.
  for (let j = 0; j < 32; j++) {
    const a = (2 * Math.PI * j) / 32
    metal(
      x + dir * 1.64,
      1.31 + 0.865 * Math.cos(a),
      z + 0.865 * Math.sin(a),
      0.07,
      1.22,
      0.202,
      0x747c7f,
      undefined,
      a,
      dir * 0.61,
      0.09,
    )
  }
  // The exhaust narrows behind the broken shroud. Serrated vanes
  // catch the sun and leave the inner nozzle in shadow.
  metal(x - dir * 1.63, 1.31, z, 2.76, 0.94, 2.76, 0x726a60, cone, 0, 0, dir * half)
  ring(-1.37, 1.345, 0.21, ink)
  ring(-1.88, 0.83, 0.4, ink)
  ring(-2.15, 0.42, 0.24, 0x60594d)
  ring(-2.28, 0.318, 0.036, ink)
  for (let j = 0; j < 24; j++) {
    const a = (j * Math.PI) / 12,
      cy = Math.cos(a),
      cz = Math.sin(a)
    metal(
      x - dir * 1.68,
      1.31 + 1.105 * cy,
      z + 1.105 * cz,
      1.08,
      0.072,
      0.099,
      0x575753,
      undefined,
      a,
      0,
      dir * 0.53,
    )
    metal(x - dir * 2.12, 1.31 + 0.624 * cy, z + 0.624 * cz, 0.122, 0.42, 0.072, 0x504d47, undefined, a, 0.42)
  }
  ring(-2.085, 0.857, 0.085, 0x8e816f)
}
export function mayday(root, blocks, surfaces, pack, mobile, place = props(root)) {
  const metal = pack(root, true, surfaces.steel),
    wall = pack(root, true, surfaces.wall),
    wood = pack(root, true, surfaces.wood)
  const paint = pack(root, true),
    far = pack(root, false, surfaces.steel)
  courtyard(root, blocks, surfaces.floor, pack, false)
  escarpment(root, surfaces.range, 2.16)
  const palm = palms(root, surfaces, mobile, 24762)
  airframe(root, metal, paint, tube)
  for (const o of blocks) {
    const { x, z, w, h, d } = o
    if (o.type === 'fan') engine(o, metal)
    if (o.type === 'load') {
      const count = Math.ceil(w / 2.64)
      for (let k = 0; k < count; k++) {
        const width = w / count,
          at = x + width * (k + 0.5 - count / 2)
        for (const s of sides) {
          for (const y of [0.29, h - 0.075]) {
            metal(at, y, z, width, 0.075, d, 0x433d31)
            for (const end of sides)
              metal(at + s * width * 0.367, y + 0.014, z + end * (d * 0.5 + 0.03), 0.133, 0.107, 0.028, steel)
          }
          for (const end of sides)
            metal(
              at + s * (width * 0.5 - 0.06),
              h * 0.5,
              z + end * (d * 0.5 - 0.05),
              0.087,
              h,
              0.089,
              0x534b3f,
            )
        }
        wood(at, 0.106, z, width - 0.04, 0.201, d, 0x715437)
        const c = x * z > 0 ? 0x5e6849 : 0xb48754
        metal(at, h / 2 + 0.081, z, width - 0.093, h - 0.167, d - 0.061, c)
        for (const s of sides) {
          for (const t of sides) {
            metal(at + s * width * 0.367, h * 0.5, z + t * d * 0.5, 0.082, h, 0.036, ink)
            metal(at + s * width * 0.497, h * 0.5, z + t * d * 0.334, 0.034, h, 0.083, ink)
          }
          metal(at + s * width * 0.367, h, z, 0.082, 0.023, d, ink)
          metal(at, h, z + s * d * 0.334, width, 0.027, 0.082, ink)
          metal(at, h * 0.64, z + s * d * 0.5, 0.48, 0.283, 0.021, 0xdad2ba)
          metal(at, h * 0.69, z + s * (d * 0.5 + 0.012), 0.38, 0.04, 0.024, rust)
          for (let i = 0; i < 9; i++)
            metal(at + (i - 4) * 0.03, h * 0.598, z + s * (d * 0.5 + 0.012), 0.011, 0.082, 0.024, ink)
        }
      }
    }
    if (o.type === 'shed') {
      wall(x, h / 2, z, w, h, d, 0xb49c80)
      for (const s of sides) {
        metal(x, h + 0.29, z + s * 1.33, w + 0.36, 0.182, 2.93, 0x5e5750, undefined, s * 0.26)
        metal(x, h - 0.36, z + s * d * 0.5, w, 0.39, 0.142, rust)
        metal(x, 1.68, z + s * d * 0.5, 4.34, 3.36, 0.243, navy)
        for (let j = 1; j <= 20; j++)
          metal(x, j * 0.155, z + s * (d * 0.5 + 0.13), 4.23, 0.132, 0.066, 0x656866)
        for (const t of sides) {
          metal(x + t * 2.24, 1.72, z + s * (d * 0.5 + 0.12), 0.125, 3.44, 0.26, ink)
          metal(x + t * w * 0.5, 2.1, z + s * 2.42, 0.241, 4.2, 0.244, ink)
          metal(x + t * w * 0.5, 2.9, z + s * 0.91, 0.154, 0.97, 1.68, navy)
          for (let j = -1; j <= 1; j++)
            metal(x + t * (w * 0.5 + 0.07), 2.9, z + s * 0.91 + j * 0.501, 0.065, 1.12, 0.051, steel)
        }
      }
    }
  }
  let seed = 47138
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (const side of sides) {
    for (const along of [false, true]) {
      const end = along ? 17 : 22,
        span = along ? 44 : 34,
        n = along ? 16 : 12,
        step = span / n
      const at = (u, y, v) => (along ? [u, y, side * (end + v)] : [side * (end + v), y, u])
      const yaw = along ? 0 : half
      for (let i = 0; i < n; i++) {
        const u = (i + 0.5) * step - span / 2
        wall(...at(u, 1.5, 0.2), step - 0.015, 3, 0.42, 0xaba190, undefined, 0, yaw)
        wall(...at(u - step / 2, 1.51, 0.02), 0.21, 3.15, 0.26, 0x777674, undefined, 0, yaw)
        metal(...at(u, 2.44, -0.022), step, 0.296, 0.03, i % 4 ? 0x884332 : 0xae8a5a, undefined, 0, yaw)
        if (i % 2 === 0) {
          const depth = 6 + random() * 6,
            h = 4 + random() * 5
          far(...at(u, h * 0.5, depth), step * 2.1, h, 5, 0x948d83, undefined, 0, yaw)
          far(...at(u, h - 0.89, depth - 2.51), step * 2, 0.85, 0.24, ink, undefined, 0, yaw)
          for (let j = -2; j <= 2; j++)
            far(...at(u + j, h - 0.89, depth - 2.64), 0.094, 1.01, 0.1, steel, undefined, 0, yaw)
          if (i % 4 === 0) {
            const [px, , pz] = at(u, 0, 2)
            palm(px, pz, 8 + random() * 3, 3.17, random() * 6)
          }
        }
        if (i % 4 === 1) {
          metal(...at(u, 5, 0.76), 0.151, 10, 0.151, steel, tube)
          metal(...at(u, 9.67, 0.76), 2.63, 0.903, 0.26, ink, undefined, 0, yaw)
          for (let j = -2; j <= 2; j++)
            paint(...at(u + 0.49 * j, 9.67, 0.61), 0.413, 0.687, 0.11, 0xffe0a6, undefined, 0, yaw)
        }
      }
    }
    // Scatter sheared skin and spars along the crash path.
    for (let j = 0; j < (mobile ? 67 : 128); j++) {
      const u = random() * 35 - 17.5,
        v = (2.63 + random() ** 2 * 4.68) * side
      const span = 0.061 + 0.43 * random() ** 2
      metal(
        u,
        0.018,
        v,
        span,
        0.043,
        span * (0.22 + random() * 0.55),
        [steel, ink, navy, rust, 0xd8cfb9][j % 5],
        undefined,
        random() * 0.34,
        random() * 6,
        0.4 - random() * 0.8,
      )
    }
    for (let i = 0; i < (mobile ? 10 : 20); i++) {
      const x = random() * 39 - 19.5,
        z = side * (3.7 + random() * 12.8)
      place('namaqualand_stones_01', x, -0.048, z, 1.31, 0.18, 0.91, random() * 6)
    }
    place('namaqualand_boulder_04', 17.48, -0.28, side * 1.07, 2.88, 1.18, 0.94, side * 0.2, true)
    const x = side * 22,
      z = side * 25
    far(x, 6, z, 4.61, 12, 4.61, 0x967e66)
    for (const [y, w, h, c] of [
      [10, 5, 0.53, rust],
      [11.8, 7, 0.66, 0x585758],
      [13.1, 6.3, 2, navy],
      [14.21, 7, 0.33, 0xd2c2ae],
    ]) {
      far(x, y, z, w, h, w, c)
    }
    for (const s of sides)
      for (let j = -3; j <= 3; j++) {
        far(x + j, 13, z + s * 3.17, 0.112, 2.16, 0.087, steel)
        far(x + s * 3.17, 13, z + j, 0.087, 2.16, 0.112, steel)
      }
    far(x, 16, z, 0.126, 4, 0.126, ink, tube)
    paint(x, 18, z, 0.155, 0.211, 0.155, 0xff3719, tube, 0, 0, 0, false)
  }
  const clock = (root.userData.sceneryTime = { value: 0 }),
    soot = plume(clock, 0x463d35)
  root.userData.surfaces.push(soot)
  const smoke = pack(root, false, soot)
  smoke(-12, 3.2, 0.2, 1, 1, 1, 0xffffff, column)
  smoke(-6.68, 2.22, -9.22, 1, 1, 1, 0xffffff, column)
  smoke.end()
  const heat = flame(clock)
  root.userData.surfaces.push(heat)
  const fire = pack(root, false, heat)
  for (const [x, y, z] of [
    [-11.03, 3.48, 0.29],
    [-6.49, 2.39, -9.19],
  ]) {
    for (const side of [-1, 0, 1])
      fire(x + 0.49 * side, y, z + 0.31 * side, 1.48, side ? 1.76 : 2.64, 1, 0xffffff, column)
    root.userData.lamps?.push([x, y + 0.65, z, 0xff5e13, 4.52, 5.46])
  }
  fire.end()
  palm.finish()
  for (const b of [metal, wall, wood, paint, far]) b.end()
  root.userData.ready = Promise.all([root.userData.ready, place.finish()])
}
