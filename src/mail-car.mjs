import { car } from './mail-plan.mjs'

const iron = 0x283335,
  trim = 0x888777,
  black = 0x182024,
  red = 0xa73727,
  ruby = 0x732221,
  gold = 0xecab41,
  bone = 0xdad1b3,
  pine = 0x54706a,
  slate = 0x38494c
const sides = [-1, 1]
const { floor, depth, ceiling, half, opening, door } = car

// Portable loading ramps. Offset the tilted skin along the normal to
// leave its upper surface on the same plane used by footsteps and shots.
function ramp(o, steel) {
  const { x, z, w, d, h, gz } = o
  const k = Math.hypot(1, gz),
    angle = -Math.atan(gz)
  function plate(u, v, y, width, height, length, color) {
    steel(x + u, h + gz * v + y - (height * k) / 2, z + v, width, height, length * k, color, undefined, angle)
  }
  if (o.type === 'rampEdge') {
    plate(0, 0, 0, w, 0.64, d, slate)
    plate(0, 0, 0.008, w + 0.012, 0.082, d, gold)
    for (let i = 0; i < 8; i++) {
      const v = d * ((i + 0.5) / 8 - 0.5)
      plate(0, v, -0.077, w + 0.022, 0.08, 0.175, bone)
      const rise = h + gz * v - 0.18
      steel(x, rise / 2, z + v, w - 0.016, rise, d / 8 + 0.002, iron)
    }
    return
  }
  plate(0, 0, 0, w, 0.14, d, slate)
  for (const side of sides) {
    plate(side * (w / 2 - 0.27), 0, 0.008, 0.124, 0.02, d, gold)
    plate(side * (w / 2 - 0.42), 0, 0.007, 0.043, 0.02, d, bone)
  }
  for (let j = 1; j < 16; j++) plate(0, (j / 16 - 0.5) * d, 0.021, w - 0.99, 0.032, 0.07, trim)
}

function roof(steel, glow, pipe) {
  const { x } = car
  const span = half * 2
  // A shallow barreled shell wraps down at each eave.
  steel(x, ceiling + 0.08, 0, span, 0.16, depth * 2, slate)
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.11
    const z = 2.96 * Math.sin(a),
      y = ceiling + 0.43 - 2.96 * (1 - Math.cos(a))
    steel(x, y, z, span + 0.14, 0.112, 0.336, iron, undefined, a)
    if (Math.abs(i) < 5) steel(x, (y + ceiling + 0.08) / 2, z, span - 0.03, y - ceiling, 0.34, slate)
  }
  for (const s of sides) {
    steel(x, ceiling - 0.064, depth * s, span + 0.12, 0.11, 0.19, black)
    steel(x, ceiling - 0.168, depth * s, span + 0.02, 0.078, 0.073, gold)
    // Conduit, clerestory trim and hand rails.
    steel(x, ceiling - 0.13, s * 0.88, span - 0.4, 0.25, 0.34, pine, undefined, s * 0.45)
    steel(x, ceiling - 0.275, s * 0.86, span - 0.62, 0.049, 0.049, gold, pipe, 0, 0, Math.PI / 2)
    for (let j = -3; j <= 3; j++) steel(x + j * 1.78, ceiling - 0.16, s * 0.86, 0.043, 0.284, 0.043, trim)
    const dx = x + door * s
    steel(dx, 3.56, s * 1.57, opening + 0.36, 0.09, 0.32, iron)
    glow(dx, 3.51, s * 1.64, 1.45, 0.058, 0.091, 0xffecbf, 0.62)
  }
  for (let j = -2; j <= 2; j++) {
    const u = x + j * 2.4
    steel(u, ceiling - 0.054, 0, 2.18, 0.108, 0.56, iron)
    for (const s of sides) glow(u, ceiling - 0.124, s * 0.112, 1.87, 0.04, 0.075, 0xffe7bf)
    glow(u, ceiling - 0.119, 0, 0.075, 0.025, 0.05, 0xffe2af, 1.77)
    steel(u + 1.19, ceiling - 0.06, 0, 0.068, 0.1, 2.8, trim)
    // Louvered extractors on the crown.
    if (j % 2) {
      steel(u, 4.385, 0, 1.7, 0.236, 1.06, black)
      for (const s of sides)
        for (let i = -1; i <= 1; i++) steel(u, 4.406 + i * 0.072, s * 0.532, 1.52, 0.033, 0.069, trim)
      steel(u, 4.565, 0, 1.81, 0.13, 1.16, slate)
    }
  }
}

// The red sliding door rests on the outside of a mail sorting rack.
// Keep each parcel, label and handle in the same batch as the chassis.
function pigeonholes(x, s, steel, panel) {
  const shelf = depth - 0.47
  steel(x, 2.53, s * (depth - 0.092), 2.85, 2.6, 0.184, ruby)
  steel(x, 2.48, s * (shelf + 0.2), 2.8, 2.49, 0.06, iron)
  for (let i = 0; i <= 7; i++)
    steel(x + (i - 3.5) * 0.389, 2.49, s * (shelf + 0.099), 0.032, 2.48, 0.205, pine)
  for (let j = 0; j <= 6; j++) {
    const y = 1.28 + j * 0.395
    steel(x, y, s * (shelf + 0.1), 2.76, 0.037, 0.206, trim)
    if (!j || j === 6) continue
    for (let i = 0; i < 7; i++) {
      const u = x + (i - 3) * 0.389,
        n = (i * 17 + j * 23 + i * j) % 13
      if (n < 4) continue
      const size = 0.07 + 0.019 * n
      steel(u, y + size / 2 + 0.02, s * (shelf + 0.097), 0.327, size, 0.161, n % 3 ? 0xb68d5a : bone)
      steel(
        u + 0.026,
        y + size / 2 + 0.023,
        s * (shelf + 0.012),
        0.074,
        size + 0.004,
        0.012,
        n % 3 ? bone : 0x985e3a,
      )
      if (n > 7) steel(u - 0.084, y + 0.126, s * (shelf + 0.01), 0.109, 0.064, 0.019, 0xffefd6)
    }
  }
  steel(x, 1.5, s * (shelf + 0.079), 2.74, 0.409, 0.191, pine)
  steel(x, 3.75, s * (shelf + 0.11), 2.83, 0.29, 0.233, pine)
  for (let i = -2; i <= 2; i++) steel(x + i * 0.52, 1.48, s * (shelf - 0.028), 0.23, 0.051, 0.032, trim)
  // Short destination stencils fit above the parcel slots.
  panel(7, x, 3.74, s * (shelf - 0.009), 0.399, 0.263, s < 0 ? 0 : Math.PI)
  // Sliding tracks, inset door, large stenciled siding number.
  steel(x, 2.43, s * 1.535, 2.68, 2.38, 0.07, red)
  for (const dy of [1.33, 3.52]) steel(x, dy, s * 1.613, 2.8, 0.089, 0.09, iron)
  for (const t of sides) {
    steel(x + t * 1.305, 2.44, s * 1.588, 0.105, 2.16, 0.109, ruby)
    steel(x + t * 1.134, 2.46, s * 1.584, 0.053, 2.06, 0.062, gold)
  }
  panel(7, x, 2.5, s * 1.578, 1.81, 1.21, s > 0 ? 0 : Math.PI)
  steel(x + s * 1.194, 2.24, s * 1.694, 0.052, 0.57, 0.062, trim)
  for (const t of sides) steel(x + s * 1.194, 2.24 + t * 0.26, s * 1.637, 0.051, 0.057, 0.149, trim)
}

export function mailCar(o, steel, glow, pipe, panel) {
  const { x, z, w, d, h, base = 0, type } = o
  if (type === 'mailRoof') return roof(steel, glow, pipe)
  if (o.gz) return ramp(o, steel)
  if (type === 'deck') {
    steel(x, floor - 0.045, z, w, 0.09, d, iron)
    for (let i = -7; i <= 7; i++) {
      steel(x + i * 0.87, floor + 0.002, 0, 0.855, 0.014, 2.89, i % 3 ? slate : 0x414d50)
    }
    for (const s of sides) {
      steel(x, floor + 0.011, s * 0.77, w - 0.42, 0.008, 0.062, gold)
      steel(x + s * door, floor + 0.018, s * 1.36, opening - 0.31, 0.012, 0.164, gold)
      for (let j = -4; j <= 4; j++)
        steel(x + s * door + j * 0.247, floor + 0.026, s * 1.36, 0.116, 0.012, 0.16, iron)
    }
    return
  }
  const s = Math.sign(z)
  if (type === 'sorter') return pigeonholes(x, s, steel, panel)
  const low = base || floor
  steel(x, (low + h) / 2, z, w, h - low, d, red)
  // Work in the wall's own coordinates to repeat trim around the ends.
  const side = w > d
  const direction = side ? s : Math.sign(x - car.x)
  const length = side ? w : d,
    thick = side ? d : w
  function stripe(u, v, y, width, height, depth, color) {
    if (side) steel(x + u, y, z + direction * v, width, height, depth, color)
    else steel(x + direction * v, y, z + u, depth, height, width, color)
  }
  if (!base) {
    for (const y of [1.32, 1.54, 1.78, 2.03]) stripe(0, thick / 2, y, length, 0.05, 0.033, ruby)
    stripe(0, thick / 2, 2.23, length, 0.145, 0.032, bone)
    stripe(0, thick / 2, 2.112, length, 0.037, 0.04, gold)
    stripe(0, -thick / 2, 1.835, length, 1.21, 0.034, pine)
    stripe(0, -thick / 2, 1.33, length, 0.154, 0.06, black)
  }
  if (type === 'carSill' || type === 'carHeader') {
    const sill = type === 'carSill'
    stripe(0, 0, sill ? h - 0.055 : base + 0.055, length, 0.11, thick + 0.113, black)
    stripe(0, 0, sill ? h - 0.11 : base + 0.11, length, 0.055, thick + 0.145, trim)
    if (sill && !side) panel(7, x - direction * 0.152, 1.88, z, 1.04, 0.69, (-direction * Math.PI) / 2)
    if (sill)
      for (const t of sides) stripe(t * (length / 2 + 0.04), 0, 2.96, 0.083, 1.14, thick + 0.045, black)
  }
  if (type === 'carEnd' || type === 'carWall') {
    stripe(0, -thick / 2, 3.16, length, 1.48, 0.025, bone)
    stripe(0, thick / 2, 2.53, 0.077, 2.59, 0.088, ruby)
    if (length > 1) {
      stripe(0, thick / 2 + 0.044, 2.37, 0.063, 1.69, 0.093, gold)
      for (const y of [1.54, 3.21]) stripe(0, thick / 2 + 0.027, y, 0.153, 0.062, 0.15, black)
    }
  }
}
