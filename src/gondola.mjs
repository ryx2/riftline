import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

const shell = new RoundedBoxGeometry(1, 1, 1, 2, 0.17)
const rail = new T.CylinderGeometry(0.5, 0.5, 1, 9)
const slate = 0x242932,
  zinc = 0x828888
const enamel = new T.MeshStandardMaterial({ roughness: 0.38, metalness: 0.36 })
const panes = new T.MeshStandardMaterial({ roughness: 0.13, metalness: 0.76, envMapIntensity: 1.9 })

// The supports and cars sample the same cable profile, including both slopes
// either side of the pylons. The return line runs in the opposite direction.
export function cableHeight(x) {
  const t = (x + 24) / 48
  return 12.7 - 0.043 * x - 7.5 * t * (1 - t)
}

export function gondola(root, pack, steel, accent, z) {
  for (const x of [-24, 24]) {
    const h = cableHeight(x)
    steel(x, h / 2, z, 0.75, h, 0.75, slate, rail)
    steel(x, h - 0.68, z, 0.59, 0.55, 6.8, slate)
    for (const s of [-1, 1]) {
      steel(x, h - 1.34, z + s * 1.1, 0.19, 2.95, 0.19, zinc, undefined, s * 0.92)
      for (let k = -2; k <= 2; k++)
        steel(x + k * 0.38, h - 0.16, z + s * 2.78, 0.32, 0.29, 0.32, slate, rail, Math.PI / 2)
      steel(x, h - 0.41, z + s * 2.78, 2.26, 0.16, 0.43, zinc)
    }
  }
  for (const line of [-1, 1]) {
    for (let i = -35; i < 35; i++) {
      const u = i * 2,
        v = u + 2,
        dy = cableHeight(v) - cableHeight(u)
      steel(
        u + 1,
        (cableHeight(u) + cableHeight(v)) / 2,
        z + line * 2.78,
        Math.hypot(2, dy) + 0.01,
        0.085,
        0.085,
        slate,
        undefined,
        0,
        0,
        Math.atan2(dy, 2),
      )
    }
  }
  const cars = []
  for (const line of [-1, 1]) {
    const car = new T.Group()
    const body = pack(car, false, enamel),
      glass = pack(car, false, panes)
    body(0, -0.036, 0, 0.89, 0.14, 0.19, zinc)
    body(0.01, -0.64, line * 0.32, 0.125, 1.4, 0.16, slate, undefined, line * -0.57)
    body(0.01, -1.21, line * 0.15, 0.15, 0.14, 0.96, slate)
    body(0, -1.39, 0, 2.45, 0.33, 1.78, 0xccd4d7, shell)
    body(0, -1.535, 0, 2.49, 0.128, 1.8, accent, shell)
    glass(0, -2.13, 0, 2.45, 1.24, 1.76, 0x608096, shell)
    body(0, -2.98, 0, 2.53, 0.78, 1.85, accent, shell)
    body(0, -3.36, 0, 2.21, 0.13, 1.54, slate, shell)
    for (const s of [-1, 1]) {
      for (const x of [-0.91, -0.43, 0, 0.43, 0.91]) body(x, -2.09, s * 0.871, 0.048, 1.07, 0.05, slate)
      body(0, -2.962, s * 0.922, 2.01, 0.097, 0.032, 0xe8e8de)
      body(0, -2.94, s * 0.93, 0.035, 0.725, 0.04, slate)
      for (const t of [-1, 1]) body(s * 1.221, -2.13, t * 0.36, 0.042, 1.14, 0.06, slate)
      body(s * 1.27, -2.91, 0, 0.038, 0.083, 1.45, 0xebede9)
    }
    body.end()
    glass.end()
    for (let i = 0; i < 3; i++) {
      const copy = i === 0 ? car : car.clone()
      copy.name = 'Cable car'
      root.add(copy)
      cars.push({ car: copy, line, offset: i * 44 + (line === 1 ? 7 : 29) })
    }
  }
  const update = (time) => {
    for (const { car, line, offset } of cars) {
      const x = ((((offset + time * line * 2.28) % 132) + 132) % 132) - 66
      car.position.set(x, cableHeight(x), z + line * 2.78)
      car.rotation.x = 0.021 * Math.sin(time * 1.49 + offset)
    }
  }
  root.userData.lift = update
  update(0)
}
