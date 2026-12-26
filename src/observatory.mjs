import { researchRooms } from './research-rooms.mjs'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { labGlass } from './lab-glass.mjs'
import { finishTile } from './finishes.mjs'
import * as T from 'three'

// Summit's flared façades use continuous curved strips, with a separate
// tinted glass band and a sheltered ground level.
const trim = 0x273239,
  slate = 0x535e62,
  zinc = 0xabadac,
  enamel = 0xe6e6de,
  orange = 0xc95121
const shell = new T.MeshStandardMaterial({ roughness: 0.43, metalness: 0.32 })
// Diffuse enamel wear and melt streaks wrap the curved fascia.
shell.onBeforeCompile = (shader) => {
  shader.uniforms.patina = { value: finishTile() }
  const shared = 'varying vec3 vShell;\n'
  shader.vertexShader =
    shared +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\nvShell=(instanceMatrix*vec4(position,1.)).xyz;',
    )
  shader.fragmentShader =
    'uniform sampler2D patina;\n' +
    shared +
    shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
    #include <color_fragment>
    vec2 coat=vec2(vShell.x+.83*vShell.z,vShell.y+.013*vShell.x);
    vec3 oxide=texture2D(patina,coat*.68).rgb;
    float drips=texture2D(patina,coat*vec2(1.8,.083)).b;
    float seams=1.-smoothstep(.002,.007,abs(fract(coat.x*.68)-.5));
    float chalk=.67+.33*oxide.r+.35*(drips-.5)+.24*(oxide.b-.5);
    diffuseColor.rgb*=chalk*(1.-.48*seams);
    diffuseColor.rgb+=vec3(.065*oxide.g);
  `,
    )
}
const bands = shell.clone()
bands.vertexColors = true
bands.onBeforeCompile = shell.onBeforeCompile
const cladding = new Map()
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
  // Arc length keeps room width consistent along straight and curved walls.
  // Duplicate the seam so the last bay doesn't sample the entire floor.
  const distance = [0]
  for (let i = 0; i < n; i++) {
    const [a, b] = ring[i],
      [c, d] = ring[(i + 1) % n]
    distance.push(distance[i] + Math.hypot(c - a, d - b))
  }
  const rooms = Math.max(1, Math.round(distance[n] / 3.45))
  for (const y of [0, 1]) {
    const scale = y ? top : 1
    for (let i = 0; i <= n; i++) {
      const [a, b] = ring[i % n]
      p.push(a * scale, y - 0.5, b * scale)
      uv.push((distance[i] / distance[n]) * rooms, y)
    }
  }
  const step = n + 1,
    cap = step * 2
  for (let i = 0; i < n; i++) {
    const j = i + 1
    faces.push(i, i + step, j, j, i + step, j + step)
    if (i > 0 && j < n) faces.push(cap + step, cap + step + j, cap + step + i, cap, cap + i, cap + j)
  }
  p.push(...p)
  uv.push(...uv)
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geo.setIndex(faces)
  geo.computeVertexNormals()
  const norm = geo.attributes.normal
  for (const start of [0, step]) {
    const a = new T.Vector3().fromBufferAttribute(norm, start)
    const b = new T.Vector3().fromBufferAttribute(norm, start + n)
    a.add(b).normalize()
    for (const i of [start, start + n]) norm.setXYZ(i, a.x, a.y, a.z)
  }
  table.set(id, geo)
  return geo
}
const icicle = new T.ConeGeometry(0.5, 1, 5)
const cylinder = new T.CylinderGeometry(0.5, 0.5, 1, 40)
export function observatory(scene, pack, texture, batches, place, blocks) {
  const m = pack(scene, true, shell),
    trimBatch = pack(scene, true, bands),
    glass = pack(scene, true, labGlass(scene, texture)),
    b = batches.steel
  function label(x, y, z, width, height, line, sub, angle) {
    const map = texture(512, 128, (c) => {
      c.scale(0.5, 0.5)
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
    map.anisotropy = 4
    const plane = new T.Mesh(new T.PlaneGeometry(width, height), new T.MeshBasicMaterial({ map }))
    plane.position.set(x, y, z)
    plane.rotation.y = angle
    scene.add(plane)
  }
  let seed = 1302
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  function lab({ x, z, w, d, h, base }, extension = false) {
    const taller = h > 4
    const steelBlue = x < 0 ? 0x7592a1 : 0x708995
    const radius = Math.min(d, w) * 0.21
    const rise = h - 2.83
    // Assemble a single colored shell per building size. Opposite wings
    // share one geometry and one draw. The windows use their own material.
    const key = [w, d, h, base].join()
    if (!cladding.has(key)) {
      const parts = []
      function layer(y, hh, offset, tint, scale = 1) {
        const g = profile(w + offset, d + offset, radius, scale)
          .clone()
          .scale(1, hh, 1)
          .translate(0, y, 0)
        const rgb = new T.Color(tint)
        const color = new T.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3)
        for (let k = 0; k < color.count; k++) color.setXYZ(k, rgb.r, rgb.g, rgb.b)
        g.setAttribute('color', color)
        parts.push(g)
      }
      if (!base) {
        layer(0.3, 0.6, 0.14, trim)
        layer(0.61, 0.054, 0.22, zinc)
        layer(0.66, 0.06, 0.19, enamel, 0.99)
      }
      layer(2.725, 0.055, 0.544, orange, 1.016)
      layer(h + 0.18, 0.079, 1.55, zinc, 1.02)
      layer(h + 0.32, 0.056, 1.51, trim)
      layer(2.59, 0.14, 0.26, trim)
      layer(2.76, 0.23, 0.24, enamel, 1.07)
      layer(h - 0.04, 0.17, 1.15, trim)
      layer(h + 0.17, 0.33, 1.35, enamel, 1.04)
      layer(h + 0.37, 0.14, 1.66, 0xf2f4fb)
      const facade = mergeGeometries(parts)
      facade.name = 'Summit cladding'
      cladding.set(key, facade)
    }
    trimBatch(x, 0, z, 1, 1, 1, 0xffffff, cladding.get(key))
    if (!base) glass(x, 1.45, z, 1, 2.34, 1, steelBlue, profile(w, d, radius, 1))
    glass(x, 2.84 + rise * 0.5, z, 1, rise, 1, steelBlue, profile(w + 0.61, d + 0.61, radius, 1.07))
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
        const count = Math.ceil((2 * half) / 1.8)
        for (let k = 0; k <= count; k++) {
          const j = half * ((2 * k) / count - 1)
          if (!base) strip(j, 1.42, 0.017, 0.068, 2.26, 0.055, trim)
          const extend = (depth + 0.305) * 0.07
          // Follow the flared upper glazing instead of hanging a vertical
          // bar in space outside the lower edge.
          b(
            X(j, 0.335 + extend * 0.5),
            h - rise * 0.5,
            Z(j, 0.335 + extend * 0.5),
            0.065,
            Math.hypot(rise, extend),
            0.079,
            trim,
            undefined,
            axis ? 0 : side * Math.atan2(extend, rise),
            0,
            axis ? -side * Math.atan2(extend, rise) : 0,
          )
        }
        strip(0, 2.57, 0.23, length - radius * 1.8, 0.04, 0.05, 0xffefc7, 0, false)
        strip(0, h - 0.03, 0.55, length - radius * 1.75, 0.045, 0.05, 0xe3ffff, 0, false)
        if (!base)
          for (let s of [-1, 1]) {
            strip(s * half, 1.44, 0.1, 0.28, 2.98, 0.29, enamel, s * 0.24)
            strip(s * (half - 0.17), 1.44, 0.148, 0.058, 2.97, 0.285, trim, s * 0.24)
          }
        if (extension) continue
        // A folded sill catches snow above each bank of glazing.
        const cluster = (random() - 0.5) * half * 1.36
        for (let i = 0; i < 11; i++) {
          const u = cluster + random() * 0.74 - 0.37
          const length = 0.072 + 0.367 * random() ** 2
          const diameter = 0.024 + 0.112 * length
          m(
            X(u, 0.751),
            h + 0.312 - length * 0.5,
            Z(u, 0.751),
            diameter,
            length,
            diameter,
            0xbad5eb,
            icicle,
            Math.PI + 0.06 * random(),
            0,
            0.05 * random(),
          )
        }
        if (!base) strip(0, 2.5, 0.08, 2 * half, 0.092, 0.15, trim)

        if (!base && (axis || taller)) {
          scene.userData.lamps?.push([X(0, 0.49), 2.29, Z(0, 0.49), 0xffcb85, 1.92, 4.15])
          strip(0, 1.34, 0.07, 1.64, 2.43, 0.09, trim)
          for (let s of [-1, 1]) {
            strip(s * 0.395, 1.31, 0.129, 0.767, 2.31, 0.078, 0x8f999e)
            strip(s * 0.395, 1.62, 0.175, 0.53, 0.49, 0.042, 0x172328)
            strip(s * 0.108, 1, 0.21, 0.028, 0.43, 0.042, trim)
            strip(s * 0.395, 1.62, 0.18, 0.448, 0.421, 0.049, 0x477484)
            strip(s * 0.395, 0.43, 0.177, 0.71, 0.35, 0.022, slate)
            strip(s * 0.395, 2.16, 0.179, 0.663, 0.169, 0.044, orange)
            for (let k = 0; k < 5; k++)
              strip(s * 0.395 + (k - 2) * 0.101, 2.16, 0.203, 0.044, 0.172, 0.01, enamel, -0.49)
            strip(s * 0.395, 1.27, 0.174, 0.75, 0.063, 0.025, orange)
            for (let k = 0; k < 5; k++) strip(s * 0.395, 0.34 + 0.047 * k, 0.195, 0.54, 0.014, 0.019, trim)
            strip(s * 0.84, 1.32, 0.161, 0.09, 2.41, 0.161, trim)
            for (const h of [0.74, 2.11]) strip(s * 0.74, h, 0.209, 0.12, 0.065, 0.08, enamel)
            for (const h of [0.8, 1.2]) strip(s * 0.108, h, 0.203, 0.047, 0.037, 0.11, trim)
          }
          strip(0, 2.45, 0.24, 1.56, 0.046, 0.05, 0xffdc99, 0, false)
          strip(0, 2.54, 0.24, 1.84, 0.102, 0.46, trim)
          strip(0, 2.61, 0.356, 1.93, 0.087, 0.297, enamel)
          strip(0.97, 1.35, 0.137, 0.172, 0.293, 0.14, trim)
          strip(0.97, 1.41, 0.213, 0.115, 0.049, 0.012, 0xfa5936, 0, false)
          for (let k = 0; k < 4; k++) strip(0.97, 1.255 + k * 0.03, 0.212, 0.11, 0.012, 0.022, zinc)
          strip(0, 0.12, 0.18, 1.84, 0.16, 0.38, slate)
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
        if (!axis && !taller) {
          strip(0, 1.5, 0.06, 2.12, 0.095, 0.03, orange)
          for (let j = -3; j <= 3; j++) strip(j * 0.062, 1.5, 0.085, 0.025, 0.105, 0.018, enamel, -0.42)
        }
      }
    }
    if (taller) {
      b(x, h + 0.72, z, 1.3, 0.54, 1.3, trim, cylinder)
      b(x, h + 1.6, z, 0.08, 2.4, 0.08, trim, cylinder)
      for (let j = 0; j < 4; j++) b(x, h + 1.28 + j * 0.32, z, 0.12, 0.059, 1.35 - j * 0.21, trim)
    }
  }
  for (const o of blocks.filter((o) => o.type === 'station')) lab(o)
  researchRooms(scene, blocks, b, glass, profile, texture)
  for (const s of [-1, 1]) {
    // Bridges link the occupied wings above the traversable path.
    if (s === -1) {
      const x = -3.9 * s,
        z = -9.5 * s
      m(x, 3.43, z, 12.36, 0.38, 2.71, trim)
      glass(x, 4.35, z, 1, 1.61, 1, 0x708b92, profile(12.36, 2.53, 0.16, 1))
      m(x, 5.26, z, 12.44, 0.26, 2.91, enamel)
      for (let j = -7; j <= 7; j++) b(x + j * 0.8, 3.212, z, 0.095, 0.19, 2.68, slate)
      for (let k = -1; k <= 1; k++) {
        b(x, 3.155, z + k * 0.37, 12.22, 0.121, 0.122, k ? trim : orange)
        for (let j = -3; j <= 3; j++) b(x + j * 1.77, 3.13, z + k * 0.37, 0.07, 0.173, 0.18, zinc)
      }
      for (const side of [-1, 1]) {
        for (let k = -2; k <= 2; k++) {
          const lx = x + k * 2.35,
            lz = z + side * 0.93
          b(lx, 3.129, lz, 1.57, 0.106, 0.221, trim)
          b(lx, 3.069, lz, 1.39, 0.024, 0.173, 0xffd497, undefined, 0, 0, 0, false)
          scene.userData.lamps?.push([lx, 2.92, lz, 0xffc47e, 1.22, 4.53])
        }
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
  const rail = pack(tilt, false, shell)
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI) / 12

    for (let j = 0; j < 6; j++) {
      const r = (j + 0.5) * 0.48,
        dy = 0.258 * r
      // pack uses XYZ Euler order. Compose azimuth before elevation.
      const rotation = new T.Euler().setFromQuaternion(
        new T.Quaternion().setFromEuler(new T.Euler(-Math.atan(dy), a, 0, 'YXZ')),
      )
      rail(
        Math.sin(a) * r,
        0.129 * r * r - 0.045,
        Math.cos(a) * r,
        0.04,
        0.082,
        0.5 * Math.hypot(1, dy),
        trim,
        undefined,
        rotation.x,
        rotation.y,
        rotation.z,
      )
    }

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
  rail.end()
  scene.userData.dish = pivot
  m.end()
  glass.end()
  trimBatch.end()
}
