// Port ramps follow the same three planes that clip bullets. Work in
// longitudinal coordinates so a single detail pass fits both approaches.
const iron = 0x41484c,
  steel = 0x89918e,
  gold = 0xffaf24,
  bone = 0xe7debd,
  black = 0x272d32
export function causeway(o, batches, stripe = gold, surface = 0x757b79) {
  const { x, z, w, d, h, alongX, gx, gz } = o
  const length = alongX ? w : d,
    width = alongX ? d : w,
    slope = gx || gz
  const k = Math.hypot(1, slope)
  const a = Math.atan(slope)
  function beam(u, v, y, l, t, b, color, flat = false, draw = batches.steel) {
    const run = flat ? l : l * k
    const tilt = flat ? 0 : a
    if (alongX) draw(x + u, y, z + v, run, t, b, color, undefined, 0, 0, tilt)
    else draw(x + v, y, z + u, b, t, run, color, undefined, -tilt)
  }
  const wall = o.type === 'bulwark'
  // Recess the upper face by half its thickness along the plane normal.
  // Vertical concrete panels fill the underside up to this face.
  const panels = Math.ceil(length / 0.48)
  const size = length / panels
  const thickness = 0.24
  beam(0, 0, h - (thickness * k) / 2, length, thickness, width, wall ? iron : surface)
  for (let j = 0; j < panels; j++) {
    const u = (j + 0.5) * size - length / 2
    const height = h + u * slope - 0.121
    if (height > 0)
      beam(
        u,
        0,
        height / 2,
        size + 0.002,
        height,
        width - 0.008,
        wall ? 0x85827a : 0x655f56,
        true,
        batches.wall,
      )
  }
  if (batches.planks) {
    const count = Math.ceil(length / (wall ? 1.15 : 0.33))
    for (let j = 0; j < count; j++) {
      const u = length * ((j + 0.5) / count - 0.5)
      const y = h + slope * u
      if (wall) beam(u, 0, y / 2, 0.14, y + 0.04, width + 0.05, 0x513823, true)
      else beam(u, 0, y - 0.006, length / count - 0.012, 0.025, width - 0.6, j % 3 ? surface : 0x765338)
    }
    if (wall) beam(0, 0, h - 0.14, length, 0.135, width + 0.025, stripe)
    return
  }
  if (wall) {
    beam(0, 0, h - 0.16, length, 0.115, width + 0.012, stripe)
    beam(0, 0, h - 0.34, length, 0.15, width + 0.014, black)
    const num = Math.round(length / 0.85)
    for (let j = 0; j < num; j++) {
      const u = ((j + 0.5) * length) / num - length / 2
      const y = h + u * slope
      beam(u, 0, y - 0.34, 0.29, 0.148, width + 0.023, stripe)
      beam(u - 0.09, 0, y - 0.041, 0.12, 0.034, width + 0.019, bone)
      if (j % 2) continue
      beam(u, 0, y * 0.5, 0.083, y - 0.03, width + 0.071, iron, true)
      for (const rise of [0.15, 0.64]) beam(u, 0, y - rise, 0.042, 0.045, width + 0.093, steel, true)
    }
    return
  }
  // Non-slip strips, paint, expansion joints and edge channels.
  for (const side of [-1, 1]) {
    beam(0, side * (width / 2 - 0.53), h + 0.005, length, 0.009, 0.079, stripe)
    beam(0, side * (width / 2 - 0.41), h + 0.01, length, 0.021, 0.086, iron)
    for (let u = -length / 2 + 0.7; u < length / 2; u += 1.36)
      beam(u, side * 0.062, h + u * slope + 0.006, 0.7, 0.011, 0.065, bone)
  }
  const steps = Math.ceil(length / (slope ? 0.34 : 1.45))
  for (let j = 0; j < steps; j++) {
    const u = ((j + 0.5) * length) / steps - length / 2
    beam(u, 0, h + u * slope + 0.004, slope ? 0.064 : 0.024, slope ? 0.019 : 0.01, width - 1.22, iron)
  }
}

export function reservoir(o, draw, pipe, panel) {
  const { x, z, h, w } = o
  const paint = x > 0 ? 0xb2482b : 0x195d6c
  const band = (y, t, r, color) => draw(x, y, z, w + r, t, w + r, color, pipe)
  band(h * 0.5, h, 0, 0xcccac0)
  band(0.54, 1.08, 0.031, paint)
  band(4.86, 0.74, 0.041, paint)
  for (const y of [0.12, 1.14, 2.22, 3.35, 4.45, 5.31, 6.44]) band(y, 0.066, 0.089, iron)
  band(h + 0.09, 0.17, 0.16, steel)
  for (let j = 0; j < 20; j++) {
    const a = (j * Math.PI) / 10
    const dx = Math.cos(a),
      dz = Math.sin(a)
    const post = (radius, y, t, r, color) => draw(x + dx * radius, y, z + dz * radius, r, t, r, color)
    const mid = a + Math.PI / 20,
      r = Math.cos(Math.PI / 20) * w * 0.5
    for (const y of [0.64, 1.12])
      draw(
        x + Math.cos(mid) * r,
        h + y,
        z + Math.sin(mid) * r,
        0.052,
        0.052,
        w * Math.sin(Math.PI / 20) + 0.045,
        gold,
        undefined,
        0,
        -mid,
      )
    post(w * 0.5, h + 0.56, 1.12, 0.059, gold)
    if (j % 5 === 0) {
      post(w * 0.5 + 0.064, 3.31, 6.43, 0.113, steel)
      for (const y of [1.15, 3.37, 5.32]) post(w * 0.5 + 0.064, y, 0.15, 0.179, iron)
    }
  }
  for (const side of [-1, 1]) {
    const a = side * (Math.PI / 2 - 0.71)
    const px = x + (Math.sin(a) * w) / 2,
      pz = z + (Math.cos(a) * w) / 2
    draw(px, 3.29, pz, 2.15, 1.49, 0.09, black, undefined, 0, a)
    panel(x > 0 ? 7 : 6, px + Math.sin(a) * 0.049, 3.29, pz + Math.cos(a) * 0.049, 2.08, 1.43, a)
  }
  for (const side of [-1, 1]) draw(x + side * 0.32, 3.72, z + w * 0.5 + 0.11, 0.053, 7.48, 0.056, gold)
  for (let y = 0.3; y < h + 1; y += 0.36) draw(x, y, z + w * 0.5 + 0.11, 0.68, 0.047, 0.043, iron)
  for (let i = 0; i < 2; i++) {
    const u = x + (i ? 0.95 : -0.84)
    draw(u, h + 0.52, z, 0.53, 1.1, 0.53, iron, pipe)
    draw(u, h + 1.05, z, 0.8, 0.12, 0.8, steel, pipe)
    draw(u, h + 1.18, z, 0.42, 0.18, 0.42, paint, pipe)
  }
}

// Two unused slots on the warehouse sheet become paint and safety placards.
// No extra material, request or texture unit on the phone renderer.
export function portSigns(image, index) {
  const page = document.createElement('canvas')
  const w = (page.width = image.width),
    h = (page.height = image.height)
  const ctx = page.getContext('2d')
  ctx.drawImage(image, 0, 0)
  ctx.scale(w / 1536, h / 1024)
  ctx.translate(0, (1024 * 2) / 3)
  let seed = 8877
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const labels = {
    22: [
      ['CARGO RAIL', '308', 'HEAVY  ELECTRIC'],
      ['NORTH YARD', 'R8', 'MAIL   EXPRESS'],
    ],
    23: [
      ['TIDAL   PORT', '07', 'OVERHEAD  TRANSFER'],
      ['LIFT   LIMIT', '32T', 'KEEP  CLEAR'],
    ],
    24: [
      ['PIER', '09', 'FERRY  TERMINAL'],
      ['BOARDING', 'A1', 'EXPRESS  SERVICE'],
    ],
    25: [
      ['PORT   RESERVE', 'T01', 'NO   OPEN   FLAMES'],
      ['PORT   RESERVE', 'T02', 'NO   OPEN   FLAMES'],
    ],
  }
  for (let i = 0; i < 2; i++) {
    const [title, number, caption] = labels[index][i]
    const tank = index === 25
    ctx.fillStyle = tank ? (i ? '#923827' : '#194651') : i ? '#292e31' : '#d7b14d'
    ctx.fillRect(0, 0, 512, 342)
    ctx.fillStyle = i || tank ? '#f2eedc' : '#211f1d'
    ctx.textAlign = 'center'
    ctx.font = 'bold 36px Arial'
    ctx.fillText(title, 256, 64)
    ctx.font = '900 204px Arial'
    ctx.fillText(number, 256, 239, 438)
    ctx.fillRect(28, 256, 456, 5)
    ctx.font = 'bold 25px monospace'
    ctx.fillText(caption, 256, 301)
    if (index === 22 && i) {
      ctx.strokeStyle = '#e6bc6b'
      ctx.lineWidth = 4
      ctx.strokeRect(13, 12, 486, 318)
      ctx.fillStyle = '#deac57'
      for (let k = 0; k < 4; k++) {
        const len = 78 - 13 * k
        ctx.fillRect(111 - len, 124 + k * 23, len, 13)
        ctx.fillRect(401, 124 + k * 23, len, 13)
      }
    }
    for (let n = 0; n < 3000; n++) {
      ctx.fillStyle = n % 3 ? '#2a130e52' : '#dac8af69'
      ctx.fillRect(rand() * 512, rand() * 342, rand() * 5, rand() * 2)
    }
    for (let n = 0; n < 120; n++) {
      ctx.fillStyle = '#32170d20'
      ctx.fillRect(rand() * 512, 0, rand() * 11, rand() ** 3 * 169)
    }
    ctx.translate(512, 0)
  }
  return page
}

// Rail-mounted lifting frame with an overhead winch and a side cab.
export function portal({ x, z, w, d, h, base }, draw, pipe, panel) {
  const orange = 0xc14b21
  const leg = base - 2.46
  for (const s of [-1, 1]) {
    const px = x + s * 2.08
    for (const side of [-1, 1]) {
      const pz = z + side * 1.58
      draw(px, 2.46 + leg * 0.5, pz, 0.3, leg, 0.41, orange)
      draw(px, 3.74, pz, 0.34, 1.22, 0.48, black)
      for (let k = 0; k < 3; k++) draw(px, 3.3 + k * 0.36, pz, 0.35, 0.18, 0.49, gold)
      draw(px, base - 0.07, pz, 0.45, 0.64, 0.61, iron)
    }
    draw(px, base - 0.43, z, 0.34, 0.43, 3.65, orange)
    for (let j = 0; j < 3; j++)
      draw(px, 3.94 + j * 1.78, z, 0.16, 0.15, 3.57, orange, undefined, j % 2 ? 0.505 : -0.505)
    draw(x, base + 0.4, z + s * 1.56, w, 0.8, 0.6, orange)
    for (const y of [base + 0.04, base + 0.8]) draw(x, y, z + s * 1.56, w + 0.12, 0.09, 0.74, black)
    panel(6, x, base + 0.45, z + s * 1.87, 1.41, 0.91, s === 1 ? 0 : Math.PI)
    draw(x, base + 0.18, z + s * 0.52, w, 0.34, 0.32, steel)
    draw(x + s * 1.2, base + 0.28, z, 0.76, 0.58, 2.84, iron)
    draw(x + s * 0.48, base + 0.22, z, 0.48, 2.77, 0.48, gold, pipe, Math.PI / 2)
    draw(px, base + 1.21, z, 0.09, 1.02, 0.09, steel)
    draw(px, base + 1.74, z, 0.2, 0.21, 0.2, 0xff4825, pipe)
    for (let j = 0; j < 2; j++) draw(x, base + 1.07 + j * 0.45, z + s * 1.64, w, 0.05, 0.055, gold)
    for (let j = -3; j <= 3; j++) draw(x + j * 0.78, base + 1.13, z + s * 1.64, 0.05, 0.83, 0.05, gold)
  }
  draw(x, base + 0.88, z, w, 0.08, d, iron)
  draw(x + 2.86, base - 0.32, z, 1.28, 1.96, 2.96, gold)
  for (const s of [-1, 1]) {
    draw(x + 2.86, base - 0.13, z + s * 1.49, 1.12, 1.13, 0.051, 0x263439)
    draw(x + 2.86 + s * 0.65, base - 0.13, z, 0.055, 1.13, 2.77, 0x28373d)
    for (let j = -1; j <= 1; j++)
      draw(x + 2.86 + s * 0.67, base - 0.13, z + j * 0.74, 0.048, 1.14, 0.044, black)
  }
  panel(7, x + 2.86, base - 0.93, z + 1.51, 0.89, 0.58)
}
