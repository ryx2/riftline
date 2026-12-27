import { trestleArt } from './trestle.mjs'
import { siding } from './panels.mjs'

const ends = [-1, 1],
  half = Math.PI / 2
const cedar = 0xa57954,
  trim = 0x513426,
  iron = 0x323338,
  ivory = 0xe6d3ad
const paints = [0xba4031, 0x387478]

// The field chart, first-aid placards and enamel signs use one atlas.
// Generate contours by tracing successive heights around each summit.
export function placards(c, area = 'CANOPY') {
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  function label(x, y, size, value, ink = '#f6e8ca') {
    c.fillStyle = ink
    c.font = 'bold ' + size + 'px sans-serif'
    c.fillText(value, x, y)
  }
  rect(0, 0, 512, 384, '#ded2af')
  for (let i = 0; i < 10; i++) {
    const x = (i % 4) * 155 + Math.cos(i) * 50,
      y = 165 * Math.floor(i / 4) + 40 * Math.sin(i)
    for (let j = 0; j < 16; j++) {
      c.beginPath()
      for (let k = 0; k <= 96; k++) {
        const a = (k * Math.PI) / 48
        const r =
          (100 - j * 6) *
          (1 + 0.14 * Math.cos(a * 3 + i) + 0.1 * Math.sin(5 * a + j * 0.13) + 0.064 * Math.sin(a * 11 + i))
        c.lineTo(x + r * Math.cos(a), y + 1.1 * r * Math.sin(a))
      }
      if (j === 0) {
        c.fillStyle = i % 3 ? '#b6bf97' : '#d2c7a3'
        c.fill()
      }
      c.strokeStyle = j % 5 ? '#86704357' : '#806c47a6'
      c.stroke()
    }
  }
  for (let i = 0; i < 512; i += 40) {
    rect(i, 0, 1, 384, '#3d523e63')
    rect(0, i, 512, 1, '#3d523e63')
  }
  c.beginPath()
  c.moveTo(0, 56)
  c.bezierCurveTo(340, 75, 116, 255, 512, 290)
  c.strokeStyle = '#568696'
  c.lineWidth = 7
  c.stroke()
  c.beginPath()
  c.moveTo(36, 390)
  c.lineTo(168, 210)
  c.lineTo(310, 154)
  c.lineTo(390, -8)
  c.strokeStyle = '#ad4021'
  c.lineWidth = 4
  c.setLineDash([9, 3])
  c.stroke()
  c.setLineDash([])
  for (const [x, y, name] of [
    [168, 210, 'FALLS'],
    [310, 154, 'NORTH PASS'],
    [232, 185, 'CAMP'],
  ]) {
    c.beginPath()
    c.arc(x, y, 9, 0, Math.PI * 2)
    c.stroke()
    label(x + 13, y - 6, 12, name, '#272b24')
  }
  rect(10, 11, 234, 39, '#213e37')
  label(22, 39, 24, area + '    /    1 : 25 000')
  rect(352, 309, 145, 62, '#f1dfb5')
  for (let i = 0; i < 4; i++) rect(360, 323 + i * 11, 121 - (i % 3) * 14, 4, '#757665')
  rect(512, 0, 512, 384, '#dfd6bc')
  rect(512, 0, 512, 76, '#942e21')
  label(537, 56, 44, 'FIELD MEDIC')
  for (let i = 0; i < 3; i++) {
    const x = 531 + i * 161
    rect(x, 92, 145, 92, '#454e45')
    label(x + 34, 162, 68, '0' + (i + 1))
    label(x + 3, 218, 26, ['RADIO', 'TRIAGE', 'EVAC'][i], '#712821')
    for (let j = 0; j < 13; j++) rect(x + 2, 232 + j * 10, 132 - ((i + j) % 4) * 13, 4, '#6d6250')
  }
  for (let i = 0; i < 2; i++) {
    const x = i * 512
    rect(x, 384, 512, 128, i ? '#174846' : '#992f21')
    rect(x + 9, 393, 494, 2, '#e2d6b2')
    rect(x + 9, 499, 494, 2, '#e2d6b2')
    label(x + 21, 476, 76, i ? '02' : '01')
    rect(x + 129, 411, 3, 72, '#e2d6b2')
    label(x + 156, 470, 59, i ? 'DISPATCH' : 'RESCUE')
  }
}

export function rangerPosts({ root, wood, steel, wall, log, texture, boards }) {
  const sheet = texture(1024, 512, placards)
  // The larger notices use the top three quarters. The entrance labels
  // occupy the remaining strip, with each pair sharing the same material.
  const panel = siding(root, sheet, 2, 4, 0)
  function piece({ type, x, z, w, d, h, base = 0 }) {
    if (type !== 'planks' && type !== 'sill' && type !== 'counter') return false
    const s = Math.sign(x),
      paint = paints[Number(s > 0)]
    if (type === 'counter') {
      wood(x, 0.45, z, w - 0.04, 0.9, d - 0.04, trim)
      wood(x, 0.924, z, w, 0.072, d, cedar)
      for (let j = -1; j <= 1; j++) {
        steel(x - 0.38 * s, 0.47, z + j * 0.776, 0.044, 0.81, 0.748, paint)
        for (let k = 0; k < 3; k++) {
          steel(x - 0.402 * s, 0.224 + k * 0.25, z + j * 0.776, 0.026, 0.224, 0.688, 0x676862)
          steel(x - 0.423 * s, 0.255 + k * 0.25, z + j * 0.776, 0.046, 0.04, 0.2, iron)
        }
      }
      return true
    }
    wood(x, (h + base) / 2, z, w, h - base, d, base ? trim : cedar)
    if (base) return true
    const along = w > d
    const run = along ? w : d
    const band = (y, height, depth, tint) => wood(x, y, z, along ? w : depth, height, along ? depth : d, tint)
    wall(x, 0.12, z, along ? w : 0.34, 0.24, along ? 0.34 : d, 0x86776c)
    band(0.6, 0.76, 0.295, paint)
    band(0.995, 0.07, 0.33, trim)
    if (type !== 'sill') {
      // Carry the weathered siding of the upper storey around the open doors.
      // Sample just the courses below the upper window, beneath raised trim.
      const face = Math.sign(along ? z : Math.abs(x) - 7)
      const yaw = along ? (face > 0 ? 0 : Math.PI) : s * face * half
      const dx = Math.sin(yaw),
        dz = Math.cos(yaw)
      const cols = Math.ceil(run / 2.1)
      for (let k = 0; k < cols; k++)
        for (let j = 0; j < 4; j++) {
          const u = run * ((k + 0.5) / cols - 0.5)
          boards(
            1,
            x + 0.146 * dx + u * dz,
            1.245 + j * 0.45,
            z + 0.146 * dz - u * dx,
            run / cols,
            0.45,
            yaw,
            { rowOffset: 0.765, rowsHigh: 0.231, brightness: 1.17 },
          )
        }
      band(2.3, 0.085, 0.327, trim)
    }
    if (type === 'sill') band(h - 0.045, 0.09, 0.405, cedar)
    else
      for (const t of ends) {
        const offset = t * (run / 2 - 0.055)
        wood(
          x + (along ? offset : 0),
          1.44,
          z + (along ? 0 : offset),
          along ? 0.11 : 0.35,
          2.75,
          along ? 0.35 : 0.11,
          trim,
        )
      }
    return true
  }
  // The two windows frame the underside of the bridge. Recess the
  // joists and work lights into its slab above the 3.15 m clearance.
  for (let j = -4; j <= 4; j++) {
    wood(j * 0.973, 3.247, 0, 0.148, 0.194, 3.3, cedar)
    for (const s of ends) steel(j * 0.973, 3.231, s * 1.32, 0.168, 0.162, 0.138, iron)
  }
  for (const z of [-1.32, -0.83, 0.83, 1.32]) {
    steel(0, 3.233, z, 0.083, 8.6, 0.083, 0xa86a34, log, 0, 0, half)
  }
  for (const s of ends) {
    const x = s * 2.43
    steel(x, 3.237, 0, 0.29, 0.158, 1.43, iron)
    steel(x, 3.165, 0, 0.181, 0.03, 1.305, 0xffdfa1, undefined, 0, 0, 0, false)
    for (let j = -3; j <= 3; j++) steel(x, 3.155, j * 0.183, 0.223, 0.012, 0.017, iron)
    root.userData.lamps?.push([x, 2.91, 0, 0xffcb92, 3.85, 4.75])
  }
  for (const s of ends) {
    const id = Number(s > 0),
      paint = paints[id]
    // Local X points toward the back counter in either lodge.
    const at = (x, y, z) => [s * x, y, s * z]
    const light = (x, y, z, c, power, radius) => root.userData.lamps?.push([...at(x, y, z), c, power, radius])
    const glow = (x, y, z, w, h, d, c, geo) => steel(...at(x, y, z), w, h, d, c, geo, 0, 0, 0, false)
    wood(...at(7, 0.004, 0), 5.25, 0.038, 5.86, 0x88684e)
    for (let j = -5; j <= 5; j++) wood(...at(7 + j * 0.445, 0.024, 0), 0.009, 0.002, 5.8, 0x281e19)
    wood(...at(7, 2.79, 0), 5.36, 0.044, 5.98, cedar)
    for (let j = -2; j <= 2; j++) wood(...at(7, 2.7, j * 1.24), 5, 0.165, 0.165, trim)
    for (const t of ends) {
      const z = 2.94 * t
      steel(...at(7, 0.036, z), 2, 0.034, 0.39, iron)
      wood(...at(7, 2.36, z), 2.22, 0.14, 0.24, cedar)
      for (const j of ends) {
        wood(...at(7 + j * 1.024, 1.19, z), 0.14, 2.37, 0.28, cedar)
        wood(...at(7 + j * 1.58, 2.7, 3.21 * t), 0.145, 0.156, 1.1, trim)
      }
      wood(...at(7, 2.858, 3.27 * t), 4.15, 0.1, 0.812, trim, undefined, s * t * 0.14)
      steel(...at(7, 2.56, t * 3.036), 1.67, 0.426, 0.067, iron)
      panel(6 + id, ...at(7, 2.56, t * 3.073), 1.62, 0.39, s * t > 0 ? 0 : Math.PI)
      steel(...at(7, 2.79, t * 3.31), 0.72, 0.09, 0.174, iron)
      glow(7, 2.739, t * 3.31, 0.61, 0.027, 0.12, 0xffdfac)
      light(7, 2.43, 3.49 * t, 0xffc684, 0.88, 2.6)
      // Ceiling strip in metal housing, with suspended end caps.
      steel(...at(6.77, 2.596, t * 1.25), 1.45, 0.09, 0.263, iron)
      for (const j of ends)
        glow(6.77, 2.541, t * 1.25 + j * 0.057, 1.22, 0.049, 0.058, id ? 0xffda99 : 0xc4efff)
      light(6.77, 2.34, t * 1.25, id ? 0xffce95 : 0xc8ebff, 3.23, 4.45)
    }
    wood(...at(4.44, 2.26, 0), 0.4, 0.12, 3.18, cedar)
    for (const z of [-1.51, 1.51]) wood(...at(4.44, 1.73, z), 0.36, 1.04, 0.106, cedar)
    // Boot mats just inside the trail doors. Caged extinguishers and
    // conduit runs stay inside wall clearance and clear the window.
    for (const t of ends) {
      steel(...at(7, 0.033, 2.35 * t), 1.92, 0.015, 0.745, 0x38312b)
      for (let j = -4; j <= 4; j++)
        steel(...at(7, 0.044, (2.35 + j * 0.079) * t), 1.84, 0.01, 0.036, 0x181815)
      steel(...at(5.41, 2.29, 2.68 * t), 0.038, 1.6, 0.038, iron, log, 0, 0, half)
      steel(...at(4.73, 1.79, 2.68 * t), 0.04, 1.024, 0.04, iron, log)
      steel(...at(4.73, 1.34, 2.666 * t), 0.187, 0.26, 0.105, 0x696153)
      for (const j of ends) steel(...at(4.73 + 0.041 * j, 1.34, 2.603 * t), 0.056, 0.099, 0.035, ivory)
      for (const j of ends) {
        steel(...at(5.43 + 0.37 * j, 1.31, 3.027 * t), 0.04, 2.53, 0.04, iron, log)
        for (const y of [0.54, 1.94]) steel(...at(5.43 + 0.37 * j, y, 3.02 * t), 0.081, 0.047, 0.113, iron)
      }
      const z = 1.978 * t
      steel(...at(4.627, 1.068, z), 0.075, 0.68, 0.255, iron)
      steel(...at(4.752, 1.043, z), 0.216, 0.58, 0.216, 0xc3341b, log)
      for (const y of [0.842, 1.235]) steel(...at(4.752, y, z), 0.222, 0.047, 0.222, iron, log)
      steel(...at(4.752, 1.06, z), 0.223, 0.18, 0.223, ivory, log)
      steel(...at(4.752, 1.355, z), 0.113, 0.11, 0.113, 0xa72719, log)
      steel(...at(4.752, 1.454, z), 0.046, 0.128, 0.046, iron, log)
      steel(...at(4.752, 1.51, z + t * 0.058), 0.065, 0.044, 0.24, iron)
      steel(...at(4.756, 1.188, z + t * 0.142), 0.03, 0.591, 0.03, iron, log)
      // Timber shutters folded back against the outer face.
      for (let j = -2; j <= 2; j++) wood(...at(4.25, 1.74, z + j * 0.172), 0.074, 0.96, 0.166, paint)
      for (const y of [1.421, 2.063]) steel(...at(4.203, y, z), 0.029, 0.053, 0.744, iron)
    }
    steel(...at(9.72, 2.516, -1.5), 0.062, 0.386, 1.409, iron)
    panel(6 + id, ...at(9.756, 2.516, -1.5), 1.37, 0.344, s * half)
    light(9.955, 2.346, -1.5, 0xffdcb8, 0.8, 2.45)
    steel(...at(9.861, 2.779, -1.5), 0.42, 0.08, 1.63, iron)
    glow(9.95, 2.73, -1.5, 0.136, 0.03, 0.75, 0xffdcb8)
    // Rail and wall map above the drawer bank.
    wood(...at(9.364, 1.81, 1.18), 0.1, 1.43, 1.92, trim)
    panel(1 - id, ...at(9.306, 1.81, 1.18), 1.84, 1.36, -s * half, { rowsHigh: 3 })
    steel(...at(9.17, 2.56, 1.18), 0.36, 0.095, 1.43, iron)
    glow(9.12, 2.509, 1.18, 0.13, 0.035, 1.33, 0xffedbf)
    light(8.98, 2.21, 1.17, 0xffdfae, 1.32, 2.8)
    for (const t of ends) {
      const z = 1.18 + t * 0.84
      steel(...at(9.29, 2.42, z), 0.046, 0.04, 0.04, 0xcb431f, log, 0, 0, half)
    }
    for (let i = 0; i < 5; i++)
      wood(...at(8.91, 0.976 + i * 0.008, 1.08), 0.37, 0.008, 0.25, ivory, undefined, 0, i * 0.19)
    if (id) {
      // Stack of VHF receivers, speaker grilles and illuminated meters.
      for (let i = 0; i < 3; i++) {
        const y = 1.06 + i * 0.186
        steel(...at(8.985, y, 2), 0.444, 0.179, 0.667, iron)
        steel(...at(8.76, y, 2), 0.019, 0.151, 0.617, 0x656555)
        glow(8.746, y + 0.012, 1.87, 0.013, 0.059, 0.181, 0xfbac45)
        for (let j = 0; j < 6; j++) steel(...at(8.744, y - 0.052 + 0.02 * j, 2.207), 0.018, 0.012, 0.15, iron)
        steel(...at(8.72, y, 2.041), 0.081, 0.076, 0.081, iron, log, 0, 0, half)
      }
      steel(...at(9.13, 1.96, 2.21), 0.019, 1.01, 0.019, iron, log)
      steel(...at(9, 1.14, 0.374), 0.29, 0.36, 0.22, 0x474d3e)
      for (let i = 0; i < 3; i++) {
        steel(...at(8.95, 1.425, 0.32 + 0.06 * i), 0.046, 0.275, 0.046, iron, log)
        steel(...at(8.95, 1.663, 0.32 + 0.06 * i), 0.012, 0.235, 0.012, iron, log)
      }
    } else {
      steel(...at(8.99, 1.164, 1.98), 0.425, 0.4, 0.697, paint)
      for (const t of ends) steel(...at(8.99, 1.164, 1.98 + t * 0.245), 0.444, 0.415, 0.059, iron)
      for (const w of [0.074, 0.246]) steel(...at(8.774, 1.16, 1.98), 0.02, w, 0.32 - w, ivory)
      for (let j = 0; j < 2; j++) {
        const z = 0.199 + j * 0.304
        steel(...at(9, 1.249, z), 0.244, 0.57, 0.244, 0x387579, log)
        steel(...at(9, 1.49, z), 0.25, 0.083, 0.25, ivory, log)
        steel(...at(9, 1.587, z), 0.078, 0.133, 0.078, iron, log)
        steel(...at(9, 1.66, z), 0.149, 0.045, 0.149, paint, log)
      }
    }
  }
  return {
    piece,
    crossing: trestleArt({ root, wood, steel, wall, log, sign: panel, boards }),
    finish: panel.finish,
  }
}
