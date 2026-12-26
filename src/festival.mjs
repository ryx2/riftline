import * as T from 'three'

// A quarter turn maps the same joinery onto each side. Keep the lanterns,
// lattice, timber and brass in the existing city instance pools.
const red = 0xb72816,
  lacquer = 0x521716,
  pine = 0x522918,
  ink = 0x191a24,
  gold = 0xe8aa49
const quarter = Math.PI / 2
const ember = new T.Color(0xff7423).multiplyScalar(3)
const darkGold = 0xa56a27
export function festival({
  arena,
  wood,
  metal,
  detail,
  black,
  sign,
  lanterns,
  shade,
  reflected,
  fruit,
  pipe,
  bulb,
  glow,
  haze,
  mobile,
}) {
  function roof({ w, d, base }) {
    wood(0, base + 0.15, 0, w - 0.48, 0.3, d - 0.48, pine)
    black(0, base + 0.15, 0, w, 0.3, d, 0xffffff)
    // Successively steeper courses on the hip roof. Stagger the tile lips
    // and raise all four ridge ends above the bronze fascia.
    const rows = mobile ? 12 : 18
    for (let i = 0; i < rows; i++) {
      const t = i / rows,
        s = (i + 1) / rows
      const span = w - 7.65 * t
      const y = 3.95 + 0.78 * t + 0.97 * t * t
      const rise = (s - t) * (0.78 + 0.97 * (t + s))
      metal(0, y + rise * 0.5, 0, span, rise + 0.015, span, 0x243b43)
      metal(0, y + rise * 0.15, 0, span + 0.07, 0.043, span + 0.07, 0x426161)
    }
    detail(0, 5.76, 0, 0.86, 0.16, 0.86, gold)
    detail(0, 5.95, 0, 0.35, 0.37, 0.35, ink, pipe)
    detail(0, 6.23, 0, 0.19, 0.4, 0.19, gold, pipe)
    for (let side = 0; side < 4; side++) {
      const a = side * quarter,
        x = Math.sin(a),
        z = Math.cos(a)
      const beam = (u, y, r, l, h, b, c, tilt = 0) =>
        detail(z * u + x * r, y, x * -u + z * r, l, h, b, c, undefined, 0, a, tilt)
      beam(0, 3.59, 3.2, 7.63, 0.28, 0.42, red)
      beam(0, 3.47, 3.2, 7.72, 0.045, 0.445, gold)
      beam(0, 3.74, 3.96, 7.96, 0.2, 0.22, lacquer)
      beam(0, 3.84, 4.08, 8.26, 0.055, 0.13, gold)
      for (let i = -8; i <= 8; i++) beam(i * 0.45, 3.64, 3.56, 0.112, 0.14, 1.18, i % 2 ? red : pine)
      for (const s of [-1, 1]) {
        beam(s * 3.47, 3.96, 4.15, 1.56, 0.18, 0.14, ink, s * 0.18)
        beam(s * 3.47, 3.89, 4.17, 1.57, 0.045, 0.165, gold, s * 0.18)
        beam(s * 2.69, 3.21, 3.2, 0.79, 0.105, 0.16, red, -s * 0.56)
      }
      // A bank of alternating ribbed lamps over the opening.
      for (let i = -3; i <= 3; i++) {
        const u = i * 0.59
        beam(u, 3.36, 3.79, 0.021, 0.64, 0.021, ink)
        bulb(z * u + x * 3.79, 3.02 - 0.16 * (i === 0), -x * u + z * 3.79, i % 2 ? 0xffac4a : 0xff3412, 0.395)
      }
      glow(x * 3.86, z * 3.86, 3.9, '#fc4218')
      // Coffers stay in silhouette against the lamp pool.
      for (let i = -4; i <= 4; i++) beam(i * 0.67, 3.63, 1.55, 0.077, 0.13, 3.1, lacquer)
    }
    lanterns(0, 2.98, 0, 1.33, 1.34, 1.33, ember, shade)
    reflected(0, 2.98, 0, 1.33, 1.34, 1.33, ember, fruit)
    for (const y of [2.31, 3.62]) {
      detail(0, y, 0, 0.88, 0.12, 0.88, ink, pipe)
      detail(0, y, 0, 0.898, 0.038, 0.898, gold, pipe)
    }
    arena.userData.lamps?.push([0, 2.12, 0, 0xff9d52, 4, 5.6])
    haze(0, 2.92, 0, 4, 0xff5113, 0.46)
    glow(0, 0, 4, '#eb5016')
  }
  return (b) => {
    if (b.type === 'festivalRoof') return roof(b)
    const { x, z, w, h, d, face } = b
    black(x, h / 2, z, w, h, d, 0xffffff)
    if (b.type === 'festivalPost') {
      wood(x, h / 2, z, w, h, d, red)
      for (const y of [0.23, 3.24]) {
        detail(x, y, z, 0.56, 0.39, 0.56, ink)
        for (const r of [-0.15, 0.15]) detail(x, y + r, z, 0.57, 0.04, 0.57, gold)
      }
      return
    }
    const a = face * quarter,
      dx = Math.cos(a),
      dz = -Math.sin(a),
      width = Math.max(w, d)
    const trim = (u, y, v, l, breadth, depth, tint, batch = detail, angle = 0) =>
      batch(x + u * dx - v * dz, y, z + u * dz + v * dx, l, breadth, depth, tint, undefined, 0, a, angle)
    wood(x, h / 2, z, w, h, d, lacquer)
    trim(0, 0.14, 0, width, 0.26, 0.37, ink)
    trim(0, 1.1, 0, width + 0.04, 0.092, 0.39, red, wood)
    for (const y of [0.32, 1.015]) trim(0, y, 0, width, 0.028, 0.36, darkGold)
    for (const s of [-1, 1]) {
      trim(s * (width / 2 - 0.064), h / 2, 0, 0.113, h, 0.368, red)
      for (const r of [-1, 1]) {
        trim(0, 0.66, s * 0.18, 0.36, 0.027, 0.04, darkGold, detail, (r * Math.PI) / 4)
        trim(r * 0.13, 0.66, s * 0.18, 0.027, 0.28, 0.04, darkGold)
      }
      if (b.type === 'festivalRail') continue
      sign.print(
        face % 2,
        x - s * dz * 0.169,
        2.23,
        z + s * dx * 0.169,
        width - 0.18,
        1.98,
        a + (s < 0 ? Math.PI : 0),
        1.95,
      )
      for (const i of [-3, 3]) trim(i * 0.181, 2.23, s * 0.184, 0.033, 2, 0.045, pine)
      for (const i of [-3, 3]) trim(0, 2.23 + i * 0.274, s * 0.188, width - 0.16, 0.031, 0.051, pine)
      const lx = x - s * dz * 0.36,
        lz = z + s * dx * 0.36
      arena.userData.lamps?.push([lx, 1.84, lz, 0xffb764, 1.05, 3.7])
      haze(lx, 2.1, lz, 2.4, 0xffb35a, 0.17)
    }
    if (b.type === 'festivalRail') metal(x, 1.146, z, w + 0.03, 0.014, d + 0.03, gold)
  }
}

// Printed rice paper behind the wooden lattice. Both landscapes share
// the spare column in the shop-sign atlas, including its mirror copy.
export function screenArt(c) {
  let seed = 171
  const noise = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  for (let side = 0; side < 2; side++) {
    c.save()
    c.translate(1024, side * 512)
    c.beginPath()
    c.rect(0, 0, 512, 512)
    c.clip()
    const sky = c.createLinearGradient(0, 0, 0, 512)
    sky.addColorStop(0, side ? '#376988' : '#b43425')
    sky.addColorStop(0.45, side ? '#e3c1a0' : '#ffa956')
    sky.addColorStop(0.66, '#ffedba')
    sky.addColorStop(1, '#bb6a47')
    c.fillStyle = sky
    c.fillRect(0, 0, 512, 512)
    const disk = (x, y, r, color) => {
      c.fillStyle = color
      c.beginPath()
      c.ellipse(x, y, r, r * 0.695, 0, 0, 2 * Math.PI)
      c.fill()
    }
    disk(side ? 168 : 339, 157, 104, side ? '#ffecd4' : '#fff2ba')
    for (let i = 0; i < 74; i++) {
      c.fillStyle = '#fff2bc3d'
      c.fillRect(noise() * 580 - 105, noise() * 270 + 30, noise() * 215, noise() * 2.6)
    }
    for (let i = 0; i < 5; i++) {
      c.fillStyle = ['#9d413858', '#8d393986', '#72313ca6', '#391f2dd0', '#131828'][i]
      c.beginPath()
      c.moveTo(0, 512)
      let y = 0
      for (let x = 0; x <= 515; x += 3) {
        y = y * 0.89 + (noise() - 0.5) * 10
        c.lineTo(x, 252 + i * 52 + Math.cos(x * 0.012 + i * 4 + side) * 42 + Math.sin(x * 0.039 + i) * 11 + y)
      }
      c.lineTo(515, 512)
      c.fill()
    }
    // Near bank and a windswept pine.
    if (side) {
      c.translate(512, 0)
      c.scale(-1, 1)
    }
    c.fillStyle = '#1a1522'
    c.beginPath()
    c.moveTo(-5, 431)
    c.bezierCurveTo(80, 390, 42, 263, 142, 186)
    c.bezierCurveTo(71, 276, 124, 402, -5, 479)
    c.fill()
    for (const [x, y, r] of [
      [110, 220, 127],
      [182, 181, 86],
      [8, 259, 119],
      [148, 289, 89],
      [28, 347, 98],
    ]) {
      c.strokeStyle = '#1a1522'
      c.lineWidth = 7
      c.beginPath()
      c.moveTo(81, y + 33)
      c.lineTo(x, y)
      c.stroke()
      for (let i = 0; i < 140; i++) {
        const t = noise() * 2 - 1
        disk(x + r * t, y - 19 * (1 - t * t) + noise() * 18, 3 + noise() * 15, '#191423')
      }
    }
    for (let i = 0; i < 7500; i++) {
      c.fillStyle = i % 2 ? '#2f0c1720' : '#fff2d622'
      c.fillRect(noise() * 512, noise() * 512, noise() * 3, 1)
    }
    c.restore()
  }
}
