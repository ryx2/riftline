import * as T from 'three'

// Summit's flared façades use continuous curved strips, with a separate
// tinted glass band and a sheltered ground level.
const trim = 0x273239,
  enamel = 0xe6e6de,
  orange = 0xc95121
const shell = new T.MeshStandardMaterial({ roughness: 0.43, metalness: 0.32 })
const glazing = new T.MeshStandardMaterial({ roughness: 0.11, metalness: 0.86, envMapIntensity: 1.8 })
const table = new Map()
function profile(w, d, r, top) {
  const id = [w, d, r, top].join()
  if (table.has(id)) return table.get(id)
  const ring = [],
    x = w / 2 - r,
    z = d / 2 - r
  for (let side = 0; side < 4; side++) {
    for (let j = 0; j <= 6; j++) {
      const a = ((side + j / 6) * Math.PI) / 2
      ring.push([
        (side === 0 || side === 3 ? x : -x) + r * Math.cos(a),
        (side < 2 ? z : -z) + r * Math.sin(a),
      ])
    }
  }
  const p = [],
    uv = [],
    faces = [],
    n = ring.length
  for (let y of [0, 1]) {
    const scale = y === 1 ? top : 1
    ring.forEach(([a, b], i) => {
      p.push(a * scale, y - 0.5, b * scale)
      uv.push(i / n, y)
    })
  }
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n
    faces.push(i, i + n, j, j, i + n, j + n)
    // Cap vertices are split so they do not affect the façade normals.
    if (i > 0 && j) faces.push(3 * n, 3 * n + j, 3 * n + i, 2 * n, 2 * n + i, 2 * n + j)
  }
  p.push(...p)
  uv.push(...uv)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  table.set(id, geo)
  return geo
}
const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 40)
export function observatory(scene, pack, texture, batches, place, blocks) {
  const m = pack(scene, true, shell),
    glass = pack(scene, true, glazing),
    b = batches.steel
  function label(x, y, z, width, height, line, sub, angle) {
    const map = texture(1024, 256, (c) => {
      c.fillStyle = '#101b20'
      c.fillRect(0, 0, 1024, 256)
      c.fillStyle = '#ff722d'
      c.fillRect(0, 0, 28, 256)
      c.fillStyle = '#f8f9f6'
      c.font = 'bold 115px Arial'
      c.fillText(line, 68, 133, 904)
      c.fillStyle = '#afc4ce'
      c.font = 'bold 42px Arial'
      c.fillText(sub, 74, 203)
    })
    const plane = new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshBasicMaterial({ map }))
    plane.position.set(x, y, z)
    plane.rotation.y = angle
    scene.add(plane)
  }
  function lab({ x, z, w, d, h }, extension = false) {
    const taller = h > 4
    const steelBlue = x < 0 ? 0x7592a1 : 0x708995
    const radius = Math.min(d, w) * 0.21
    const layer = (y, hh, offset, color, scale = 1, draw = m) =>
      draw(x, y, z, 1, hh, 1, color, profile(w + offset, d + offset, radius, scale))
    layer(0.17, 0.34, 0.14, trim)
    layer(1.45, 2.34, 0, steelBlue, 1, glass)
    layer(2.59, 0.14, 0.26, trim)
    layer(2.76, 0.23, 0.24, enamel, 1.07)
    const rise = h - 2.83
    layer(2.84 + rise * 0.5, rise, 0.61, steelBlue, 1.07, glass)
    layer(h - 0.04, 0.17, 1.15, trim)
    layer(h + 0.17, 0.33, 1.35, enamel, 1.04)
    layer(h + 0.37, 0.14, 1.57, 0xf2f4fb)
    for (const side of [-1, 1]) {
      for (const axis of [0, 1]) {
        const length = axis ? d : w,
          depth = (axis ? w : d) / 2
        const X = (u, v) => x + (axis ? side * (depth + v) : u)
        const Z = (u, v) => z + (axis ? u : side * (depth + v))
        const angle = axis ? (side * Math.PI) / 2 : side === 1 ? 0 : Math.PI
        const strip = (u, y, v, width, height, thickness, color, tilt = 0, lit = true) => {
          b(X(u, v), y, Z(u, v), width, height, thickness, color, undefined, 0, angle, tilt, lit)
        }
        const half = length * 0.5 - radius
        for (let j = -half; j <= half + 0.01; j += 0.88) {
          strip(j, 1.42, 0.017, 0.044, 2.26, 0.055, trim)
          strip(j, h - rise * 0.5, 0.44, 0.064, rise, 0.09, trim)
        }
        strip(0, 2.57, 0.23, length - radius * 1.8, 0.04, 0.05, 0xffefc7, 0, false)
        strip(0, h - 0.03, 0.55, length - radius * 1.75, 0.045, 0.05, 0xe3ffff, 0, false)
        for (let s of [-1, 1]) {
          strip(s * half, 1.44, 0.1, 0.28, 2.98, 0.29, enamel, s * 0.24)
          strip(s * (half - 0.17), 1.44, 0.148, 0.058, 2.97, 0.285, trim, s * 0.24)
        }
        if (!extension && (axis || taller)) {
          strip(0, 1.34, 0.07, 1.64, 2.43, 0.09, trim)
          for (let s of [-1, 1]) {
            strip(s * 0.395, 1.31, 0.129, 0.767, 2.31, 0.078, 0x8f999e)
            strip(s * 0.395, 1.62, 0.175, 0.53, 0.49, 0.042, 0x172328)
            strip(s * 0.108, 1, 0.21, 0.028, 0.43, 0.042, trim)
          }
          strip(0, 2.45, 0.19, 1.56, 0.046, 0.05, 0xb8fbff, 0, false)
        }
        if (!axis && taller)
          label(
            X(0, 0),
            h - 0.79,
            Z(0, 0.55),
            3.14,
            0.76,
            x < 0 ? '01   /   ARRAY' : '02   /   OPS',
            'SUMMIT   +   RESEARCH     3460 M',
            angle,
          )
        if (!axis && !taller) strip(0, 1.5, 0.06, 1.6, 0.095, 0.03, orange)
      }
    }
    if (taller) {
      b(x, h + 0.72, z, 1.3, 0.54, 1.3, trim, cylinder)
      b(x, h + 1.6, z, 0.08, 2.4, 0.08, trim, cylinder)
      for (let j = 0; j < 4; j++) b(x, h + 1.28 + j * 0.32, z, 0.12, 0.059, 1.35 - j * 0.21, trim)
    }
  }
  for (const o of blocks.filter((o) => o.type === 'station')) lab(o)
  for (const s of [-1, 1]) {
    // Bridges link the occupied wings above the traversable path.
    if (s === -1) {
      const x = -3.9 * s,
        z = -9.5 * s
      m(x, 3.43, z, 12.36, 0.38, 2.71, trim)
      glass(x, 4.35, z, 12.36, 1.61, 2.53, 0x708b92)
      m(x, 5.26, z, 12.44, 0.26, 2.91, enamel)
      for (const side of [-1, 1]) {
        for (let j = -5; j <= 5; j++) {
          m(x + j, 4.38, z + side * 1.3, 0.075, 1.81, 0.089, trim, undefined, 0, 0, (j % 2 ? 1 : -1) * 0.44)
        }
        m(x, 3.6, z + side * 1.38, 12.36, 0.073, 0.04, 0xffc393, undefined, 0, 0, 0, false)
      }
    }
    // Edge buildings are behind the arena perimeter.
    lab({ x: 14 * s, z: -21 * s, w: 11, d: 7, h: 5.8 }, true)
    lab({ x: -26 * s, z: -6 * s, w: 7.5, d: 14, h: 4.8 }, true)
    for (let j = 0; j < 6; j++) {
      place(
        'namaqualand_boulder_04',
        -13 * s + j * 1.95 * s,
        -0.7,
        18.9 * s,
        4.9,
        2.9 + Math.cos(j),
        4.1,
        j * 0.61,
      )
    }
  }
  // Central tracking antenna. A parabolic lathe and radial truss are animated as one assembly.
  const drum = (y, width, height, c) => b(0, y, 0, width, height, width * 0.81, c, cylinder)
  drum(0.22, 4.64, 0.45, trim)
  drum(1.26, 4.4, 1.75, 0xcac7bb)
  for (let j = 0; j < 5; j++) drum(0.12 + j * 0.064, 4.69, 0.021, 0x939798)
  for (let j = 0; j < 6; j++) drum(2.42 + j * 0.09, 4.33, 0.032, 0x6d7476)
  drum(2.21, 4.43, 0.34, orange)
  drum(2.68, 4.25, 0.6, trim)
  drum(3.04, 4.55, 0.18, enamel)
  drum(3.32, 2.16, 0.42, trim)
  for (let i = 0; i < 24; i++) {
    let a = (i * Math.PI) / 12
    m(2.195 * Math.sin(a), 1.18, 1.78 * Math.cos(a), 0.045, 1.7, 0.055, 0x687577, undefined, 0, a)
  }
  for (let s of [-1, 1]) {
    label(0, 1.35, 1.832 * s, 1.79, 0.45, 'RX  /  07', 'POLAR   UPLINK', s < 0 ? Math.PI : 0)
    m(s * 0.66, 4.11, 0, 0.32, 1.83, 0.6, trim, undefined, 0, 0, -s * 0.19)
  }
  const pivot = new T.Group()
  pivot.position.set(0, 4.74, 0)
  scene.add(pivot)
  const tilt = new T.Group()
  pivot.add(tilt)
  tilt.rotation.x = 0.86
  const path = Array.from({ length: 18 }, (_, i) => new T.Vector2(i * 0.17, 0.129 * (i * 0.17) ** 2))
  const dish = new T.Mesh(
    new T.LatheGeometry(path, 64),
    new T.MeshStandardMaterial({ color: 0xebedec, roughness: 0.42, metalness: 0.27, side: T.DoubleSide }),
  )
  dish.castShadow = dish.receiveShadow = true
  tilt.add(dish)
  const struts = pack(tilt, true, shell)
  const rib = new T.TorusGeometry(2.89, 0.039, 8, 64)
  const edge = new T.Mesh(rib, new T.MeshStandardMaterial({ color: trim }))
  edge.rotation.x = Math.PI / 2
  edge.position.y = 1.07
  tilt.add(edge)
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12
    const arm = new T.Group()
    arm.rotation.y = a
    tilt.add(arm)
    const rail = pack(arm, false, shell)
    for (let j = 0; j < 6; j++) {
      const r = (j + 0.5) * 0.48,
        dy = 0.258 * r
      rail(0, 0.129 * r * r - 0.045, r, 0.04, 0.082, 0.5 * Math.hypot(1, dy), trim, undefined, -Math.atan(dy))
    }
    rail.end()
    if (i % 6 === 0) {
      const bar = new T.Mesh(
        new T.CylinderGeometry(0.031, 0.044, 3.12, 8),
        new T.MeshStandardMaterial({ color: trim }),
      )
      const end = new T.Vector3(Math.sin(a) * 2.4, 0.76, Math.cos(a) * 2.4)
      const feed = new T.Vector3(0, 2.75, 0)
      bar.position.lerpVectors(end, feed, 0.5)
      bar.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), feed.sub(end).normalize())
      tilt.add(bar)
    }
  }
  struts(0, 2.77, 0, 0.49, 0.67, 0.49, orange, cylinder)
  struts(0, 3.14, 0, 0.39, 0.2, 0.39, enamel, cylinder)
  struts.end()
  scene.userData.dish = pivot
  m.end()
  glass.end()
}
