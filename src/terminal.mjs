import { mailCar } from './mail-car.mjs'
// Shared steel, siding and light batches keep the port landmarks within
// the same draw budget as the small loading sheds.
const sides = [-1, 1],
  iron = 0x313b43,
  black = 0x172028,
  blue = 0x1c4958,
  cream = 0xe5e1d2,
  gold = 0xe79616,
  zinc = 0x959994,
  glass = 0x547282
const half = Math.PI / 2
export function portLandmarks(scene, index, steel, far, pipe, panel, load) {
  function glow(x, y, z, w, h, d, tint, power = 0) {
    far(x, y, z, w, h, d, tint, undefined, 0, 0, 0, false)
    if (power) scene.userData.lamps?.push([x, y - 0.19, z, tint, power, 5.3])
  }

  if (index === 22) {
    // Flush railhead and a weathered bed of sleepers under both cars.
    for (let j = -31; j <= 31; j++) {
      const x = j * 0.704
      // The wheelsets and underframe hide every sleeper beneath each car.
      if ((x > -14.25 && x < -2.25) || (x > 2.25 && x < 15.45)) continue
      steel(x, 0.012, 0, 0.24, 0.038, 2.48, 0x564436)
      for (const s of sides) steel(x, 0.041, s * 0.8, 0.165, 0.056, 0.31, iron)
    }
    for (const s of sides) {
      steel(0, 0.059, s * 0.8, 44, 0.094, 0.085, zinc)
      steel(0, 0.032, s * 1.62, 44, 0.063, 0.094, gold)
    }
  }

  function wagon({ x, z, w, d, type }) {
    const engine = type === 'engine'
    steel(x, 0.95, z, w, 0.39, d, iron)
    steel(x, 0.54, z, w * 0.94, 0.73, d - 0.78, black)
    for (const side of sides) {
      const pz = z + side * d * 0.5
      steel(x, 1.12, pz, w, 0.21, 0.09, gold)
      steel(x, 0.84, pz, w, 0.11, 0.09, black)
      for (let j = -5; j <= 5; j++) {
        steel(x + j, 1.12, pz, 0.32, 0.11, 0.117, cream)
        steel(x + j, 0.96, pz, 0.12, 0.15, 0.118, zinc)
      }
      for (const s of sides) {
        const cx = x + s * (w / 2 - 2)
        for (const offset of [-0.69, 0.69]) {
          const px = cx + offset
          for (const [r, depth, color] of [
            [0.92, 0.23, black],
            [0.7, 0.25, zinc],
            [0.54, 0.27, iron],
            [0.21, 0.34, black],
          ])
            steel(px, 0.535, z + side * 1.04, r, depth, r, color, pipe, half)
          steel(px, 0.54, z + side * 1.2, 0.22, 0.27, 0.068, zinc)
        }
        steel(cx, 0.65, z + side * 1.21, 2.26, 0.15, 0.12, iron)
        for (let j = -1; j <= 1; j++) steel(cx, 0.62 + j * 0.115, z + side * 1.22, 0.41, 0.058, 0.18, black)
      }
      const end = x + side * (w / 2 - 0.08)
      steel(end, 0.69, z, 0.21, 0.79, d - 0.14, iron)
      for (const s of sides)
        steel(end + side * 0.13, 0.8, z + s * 0.92, 0.32, 0.13, 0.32, black, pipe, 0, 0, half)
      if (!engine) continue
      // Walkway rail and louvered engine grilles on each side.
      steel(x - 1.9, 2.39, z + side * 1.4, 7.81, 0.06, 0.058, gold)
      for (let i = 0; i <= 8; i++) steel(x - 5.75 + i * 0.964, 1.82, z + side * 1.4, 0.054, 1.2, 0.056, gold)
      for (let i = 0; i < 5; i++) {
        const u = x - 5 + i * 1.48
        steel(u, 2.56, z + side * 1.214, 1.33, 1.81, 0.062, black)
        for (let j = 0; j < 9; j++) steel(u, 1.77 + j * 0.188, z + side * 1.27, 1.225, 0.074, 0.077, iron)
      }
      steel(x - 2, 1.57, z + side * 1.231, 7.75, 0.26, 0.07, gold)
      panel(7, x + 2.9, 2.2, pz + side * 0.069, 1.53, 1.04, side > 0 ? 0 : Math.PI)
      steel(x + 3.14, 3.78, pz, 3.49, 1.195, 0.058, black)
      for (const s of sides) steel(x + 3.14 + s * 0.815, 3.78, pz + side * 0.053, 1.53, 1.016, 0.052, glass)
      for (const s of sides) {
        const face = x + 3.15 + s * 1.955
        steel(face, 3.78, z + side * 0.705, 0.055, 1.23, 1.335, black)
        steel(face + s * 0.034, 3.78, z + side * 0.705, 0.047, 1.014, 1.183, glass)
      }
      steel(x + 5.64, 2.82, z + side * 0.93, 0.69, 0.81, 0.66, iron)
      glow(x + 5.999, 2.84, z + side * 0.93, 0.041, 0.47, 0.44, 0xffdea1, 0.53)
    }
    if (!engine) return
    steel(x - 2, 2.51, z, 7.95, 2.56, 2.4, blue)
    steel(x + 3.15, 2.8, z, 3.9, 3.34, 3.04, 0x296479)
    steel(x + 3.15, 3.05, z, 3.964, 0.178, 3.21, gold)
    steel(x + 3.15, 4.353, z, 4.085, 0.153, 3.225, cream)
    for (const s of sides) {
      const pz = z + s * 1.575
      // Cab window gaskets, inset access door, handles and warning paint.
      for (const u of [1.64, 4.49]) {
        steel(x + u, 2.1, pz, 0.069, 1.69, 0.07, iron)
        steel(x + u + 0.11, 2.1, pz, 0.036, 1.34, 0.035, gold)
      }
      for (const y of [1.44, 2.88]) steel(x + 3.11, y, pz, 2.79, 0.055, 0.052, iron)
      for (const u of [1.33, 2.23, 3.1, 3.97, 4.87]) steel(x + u, 3.75, pz, 0.068, 1.144, 0.058, zinc)
      steel(x + 4.67, 2.24, pz, 0.14, 0.056, 0.09, cream)
      for (const v of sides) {
        steel(x + 5.17, 3.79, z + s * 0.71 + v * 0.584, 0.05, 1.15, 0.07, iron)
        steel(x + 5.23, 3.79, z + s * 0.71 + v * 0.25, 0.048, 0.93, 0.042, black, undefined, s * 0.49)
      }
      for (let j = 0; j < 4; j++) steel(x + 5.46, 1.33 + j * 0.27, z + s * 1.44, 0.75, 0.073, 0.168, zinc)
    }
    steel(x + 3.15, 4.53, z, 4.24, 0.16, 3.34, black)
    steel(x + 5.54, 2.23, z, 0.84, 2.12, 2.79, 0xc28934)
    steel(x + 5.98, 1.58, z, 0.09, 0.42, 2.77, gold)
    panel(6, x + 6.034, 2.6, z, 1.13, 0.78, half)
    for (let j = 0; j < 3; j++) {
      steel(x - 4.73 + 1.97 * j, 3.86, z, 1.13, 0.21, 1.13, black, pipe)
      steel(x - 4.73 + 1.97 * j, 3.99, z, 0.88, 0.11, 0.88, zinc, pipe)
    }
    steel(x + 5.94, 1.143, z, 0.21, 0.16, 2.98, black)
    steel(x + 6.03, 1.885, z, 0.068, 0.117, 2.78, cream)
    for (let j = -3; j <= 3; j++)
      steel(x + 6.036, 1.575, z + j * 0.386, 0.075, 0.386, 0.177, black, undefined, 0.54)
    for (const s of sides) {
      for (let j = 0; j < 4; j++) steel(x + 6.028, 2.62 + j * 0.119, z + s * 0.93, 0.032, 0.009, 0.49, zinc)
      steel(x + 6.04, 2.24, z + s * 0.93, 0.093, 0.19, 0.21, black)
      glow(x + 6.097, 2.24, z + s * 0.93, 0.029, 0.119, 0.141, 0xff4120)
      for (const j of [-1, 1]) steel(x + 6.079, 2.34, z + s * 1.24 + j * 0.021, 0.048, 0.81, 0.042, gold)
      steel(x + 6.1, 0.69, z + s * 0.63, 0.17, 0.19, 0.26, zinc)
    }
    steel(x + 6.05, 0.71, z, 0.23, 0.39, 0.51, iron)
    steel(x + 6.19, 0.74, z, 0.215, 0.21, 0.31, zinc)
    steel(x + 6.31, 0.75, z, 0.11, 0.31, 0.58, black)
    steel(x + 5.97, 3.31, z, 0.17, 0.114, 2.79, gold)
  }
  function terminal({ w, d, base }) {
    // Suspended fluorescent rectangles and overhead transverse trusses.
    steel(0, base + 0.31, 0, w, 0.62, d, cream)
    for (let j = -3; j <= 3; j++) {
      const x = j * 2.74
      steel(x, base - 0.09, 0, 0.15, 0.2, d, iron)
      steel(x, base - 0.63, 0, 0.11, 0.086, d, blue)
      for (let i = -5; i < 5; i++)
        steel(x, base - 0.36, i + 0.5, 0.071, 0.061, 1.125, zinc, undefined, i % 2 ? 0.466 : -0.466)
    }
    for (const s of sides) {
      for (let i = -2; i <= 2; i++) {
        const x = i * 3.69,
          z = s * 2.76
        steel(x, 4.15, z, 2.74, 0.14, 0.42, black)
        glow(x, 4.06, z, 2.56, 0.056, 0.305, 0xffedcb, 0.94)
      }
      steel(0, 4.66, s * 5.11, w, 0.96, 0.31, 0x367587)
      steel(0, 4.21, s * 5.19, w, 0.095, 0.29, gold)
      steel(0, 5.44, s * 5.29, w + 0.49, 0.19, 0.64, cream)
      // Terminal clock, fluted crown and pier numbers above both doors.
      for (let j = -2; j <= 2; j++) {
        const x = j * 0.93,
          top = 8.13 - Math.abs(j) * 0.71
        steel(x, (top + 5) / 2, s * 4.65, 0.95, top - 5, 1.42, cream)
        steel(x, top, s * 4.65, 1.02, 0.131, 1.58, blue)
        for (const v of sides) steel(x + v * 0.38, (top + 5) / 2, s * 5.39, 0.058, top - 5, 0.074, zinc)
      }
      for (const [diameter, offset, tint] of [
        [2.66, 5.49, blue],
        [2.42, 5.57, gold],
        [2.29, 5.625, cream],
      ])
        steel(0, 6.02, s * offset, diameter, 0.148, diameter, tint, pipe, half)
      for (let j = 0; j < 12; j++) {
        const a = (j * Math.PI) / 6
        steel(
          Math.sin(a) * 0.97,
          6.02 + Math.cos(a) * 0.97,
          s * 5.71,
          0.057,
          0.159,
          0.045,
          iron,
          undefined,
          0,
          0,
          -a,
        )
      }
      for (const [a, len] of [
        [-1.08, 0.64],
        [0.84, 0.92],
      ])
        steel(
          s * Math.sin(a) * len * 0.5,
          6.02 + Math.cos(a) * len * 0.5,
          s * 5.73,
          0.09,
          len,
          0.057,
          black,
          undefined,
          0,
          0,
          -a * s,
        )
      for (const side of sides) {
        panel(6, side * 5.87, 4.93, s * 5.716, 2.75, 1.87, s === 1 ? 0 : Math.PI)
        steel(side * 5.87, 4.93, s * 5.566, 2.88, 2.02, 0.28, iron)
        steel(s * 8.66, 4.61, side * 2.54, 0.47, 0.94, 5.24, blue)
        steel(s * 8.78, 4.19, side * 2.54, 0.31, 0.12, 5.24, gold)
      }
      for (let j = -2; j <= 2; j++) {
        const x = j * 1.04
        glow(x, 4.168, s * 5.25, 0.95, 0.06, 0.177, 0xffdf9f, j % 2 ? 0.5 : 0)
      }
      for (let j = 0; j < 4; j++) {
        const x = s * (3.4 + j * 1.3)
        steel(x, 5.98, 0, 1.27, 0.87, 4.2, glass)
        steel(x, 6.46, 0, 1.33, 0.116, 4.55, blue)
      }
    }
  }
  return (o) => {
    const { x, z, w, d, h, base, type } = o
    if (o.mail) {
      if (type === 'deck' && !o.gz) wagon(o)
      mailCar(o, steel, glow, pipe, panel)
    } else if (type === 'engine') wagon(o)
    else if (type === 'span') load(x, base, z, w, h - base, d, 3, true)
    else if (type === 'cabRoof') return true
    else if (type === 'terminal') terminal(o)
    else if (type === 'column') {
      steel(x, h * 0.5, z, w - 0.04, h, d - 0.04, cream)
      for (const [y, t, r, tint] of [
        [0.55, 1.1, 0.045, blue],
        [1.16, 0.091, 0.081, gold],
        [3.93, 0.143, 0.17, blue],
        [4.18, 0.32, 0.29, cream],
      ])
        steel(x, y, z, w + r, t, d + r, tint)
      for (const s of sides)
        for (const v of sides)
          steel(x + s * (w * 0.5 - 0.07), 2.59, z + v * d * 0.5, 0.058, 2.77, 0.057, zinc)
    } else if (type === 'kiosk') {
      steel(x, h * 0.5, z, w, h, d, blue)
      steel(x, h - 0.075, z, w + 0.075, 0.15, d + 0.075, cream)
      steel(x, 0.15, z, w + 0.032, 0.2, d + 0.034, iron)
      for (const s of sides) {
        for (let i = -4; i <= 4; i++) {
          if (w > d) steel(x + i * 0.44, 0.61, z + s * d * 0.5, 0.041, 0.78, 0.045, zinc)
          else steel(x + s * w * 0.5, 0.61, z + i * 0.375, 0.045, 0.78, 0.041, zinc)
        }
      }
    } else if (type === 'sign') {
      steel(x, (base + h) * 0.5, z, w, h - base, d, blue)
      steel(x, base, z, w, 0.128, d + 0.14, gold)
      for (const s of sides) panel(7, x, 3.13, z + s * (d * 0.5 + 0.02), 2.31, 1.53, s === 1 ? 0 : Math.PI)
      glow(x, base - 0.07, z, w * 0.91, 0.047, 0.27, 0xffe8ab, 0.51)
    } else return false
    return true
  }
}
