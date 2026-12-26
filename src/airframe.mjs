import * as T from 'three'
import { assetURL } from './materials.mjs'
import { finishTile } from './finishes.mjs'
import { hold } from './airstrip.mjs'

const sides = [-1, 1],
  half = Math.PI / 2
const ivory = 0xfffaf0,
  charcoal = 0x343637,
  steel = 0x9b9991,
  orange = 0xeb571a
const tiles = [
  [0, 0, 1024, 256],
  [0, 256, 1024, 256],
  [0, 512, 512, 512],
  [512, 512, 512, 512],
]

// Loft the hull between cross-sections. The airline markings follow the
// curvature on both sides, including the taper at the nose and tail.
// A streak of burned lacquer along the belly, with torn edges at each
// opening. Use position noise so the soot continues across panel UV seams.
function scorch(material) {
  material.customProgramCacheKey = () => 'airlift-scars'
  material.onBeforeCompile = (shader) => {
    shader.uniforms.ash = { value: finishTile() }
    shader.vertexShader =
      'varying vec3 hullPoint;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n hullPoint=position;')
    shader.fragmentShader =
      'varying vec3 hullPoint; uniform sampler2D ash;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
   #include <color_fragment>
   vec3 p=hullPoint;
   vec2 coord=p.xy+.61*p.zy+vec2(0.,.53*p.z);
   vec4 clouds=texture2D(ash,coord*.28);
   vec4 grain=texture2D(ash,coord*2.);
   float ragged=clouds.b-.5+(grain.g-.5)*.36;
   float cut=min(abs(abs(p.x-1.6)-7.8),abs(abs(p.x-1.45)-10.85));
   float burnt=1.-smoothstep(.05,1.03,cut+ragged*1.32);
   float belly=1.-smoothstep(-.22,1.,p.y+ragged);
   float burn=max(belly*.78,burnt*.92);
   diffuseColor.rgb*=mix(vec3(1.),vec3(.135,.082,.052),burn);
   diffuseColor.rgb*=.73+clouds.b*.35+grain.r*.18;
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.33,.29,.24),burnt*smoothstep(.59,.84,grain.g)*.74);
   `,
      )
  }
}
function shell(root) {
  const pos = [],
    uv = [],
    colors = [],
    ind = []
  const color = new T.Color()
  function quad(a, b, c, d, tint = ivory, tile = 2, l = 0, r = 1, lo = 0, hi = 1) {
    const n = pos.length / 3
    const [x, y, w, h] = tiles[tile]
    color.set(tint)
    pos.push(...a, ...b, ...c, ...d)
    for (const [u, v] of [
      [l, lo],
      [r, lo],
      [r, hi],
      [l, hi],
    ]) {
      uv.push((x + 2 + u * (w - 4)) / 1024, 1 - (y + 2 + (1 - v) * (h - 4)) / 1024)
      colors.push(color.r, color.g, color.b)
    }
    ind.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  function finish() {
    const geo = new T.BufferGeometry()
    for (const [key, values, n] of [
      ['position', pos, 3],
      ['uv', uv, 2],
      ['color', colors, 3],
    ])
      geo.setAttribute(key, new T.Float32BufferAttribute(values, n))
    geo.setIndex(ind)
    geo.computeVertexNormals()
    const map = new T.Texture()
    map.colorSpace = T.SRGBColorSpace
    map.anisotropy = 4
    if (typeof Image !== 'undefined') {
      const ready = new T.ImageLoader()
        .loadAsync(assetURL('airlift.webp'))
        .then((image) => {
          if (!root.parent) return
          map.image = image
          map.needsUpdate = true
        })
        .catch(() => {
          material.map = null
          material.needsUpdate = true
        })
      root.userData.ready = Promise.all([root.userData.ready, ready])
    }
    const material = new T.MeshStandardMaterial({
      map,
      side: T.DoubleSide,
      vertexColors: true,
      roughness: 0.61,
      metalness: 0.28,
    })
    scorch(material)
    const mesh = new T.Mesh(geo, material)
    mesh.name = 'Airlift 07'
    mesh.receiveShadow = mesh.castShadow = true
    root.add(mesh)
  }
  return { quad, finish }
}

export function airframe(root, metal, paint, tube) {
  const { quad, finish } = shell(root)
  const { left, right, door, sill, radius } = hold
  const lintel = Math.asin((sill - 0.91) / 2.74)
  const wing = 0xacaea9
  const point = ([x, w, h, y], s, a) => [x, y + h * Math.sin(a), s * w * Math.cos(a)]
  const at = (x, shrink = 0) => [x, radius - shrink, 2.74 - shrink, 0.91]
  function course(s, a, b, start, end, n, tint, tile = 2, u = 0, v = 1) {
    for (let j = 0; j < n; j++) {
      const lo = start + ((end - start) * j) / n,
        hi = start + ((end - start) * (j + 1)) / n
      quad(
        point(a, s, lo),
        point(b, s, lo),
        point(b, s, hi),
        point(a, s, hi),
        tint,
        tile,
        s > 0 ? u : 1 - u,
        s > 0 ? v : 1 - v,
        j / n,
        (j + 1) / n,
      )
    }
  }
  const rib = (x, s, start) => {
    const outer = at(x, 0.107),
      inner = at(x, 0.245)
    for (let i = 0; i < 14; i++) {
      const a = start + ((half - start) * i) / 14,
        b = start + ((half - start) * (i + 1)) / 14
      quad(point(outer, s, a), point(inner, s, a), point(inner, s, b), point(outer, s, b), steel)
    }
    course(s, at(x - 0.042, 0.242), at(x + 0.042, 0.242), start, half, 14, steel)
  }
  for (const s of sides) {
    for (const [a, b, tile] of [
      [left, -door, 1],
      [door, right, 0],
    ]) {
      course(s, at(a), at(b), -0.39, 0.84, 16, ivory, tile)
      course(s, at(a), at(b), 0.84, half, 9, ivory)
      course(s, at(a, 0.142), at(b, 0.142), -0.39, half, 22, 0x878379)
      const count = Math.round((b - a) / 0.91)
      for (let j = 0; j <= count; j++) rib(a + ((b - a) * j) / count, s, -0.39)
      // The service runs terminate at the cargo door.
      for (const [y, z, d, c] of [
        [0.24, 2.37, 0.115, charcoal],
        [1.02, 2.39, 0.072, orange],
        [1.19, 2.39, 0.04, charcoal],
        [2.22, 2.02, 0.124, steel],
        [2.31, 1.93, 0.082, charcoal],
      ]) {
        metal((a + b) / 2, y, s * z, d, b - a, d, c, tube, 0, 0, half)
      }
      for (const end of [a, b]) {
        metal(end, 1.22, s * 2.35, 0.14, 2.44, 0.32, charcoal)
        for (let j = 0; j < 6; j++) metal(end, 0.18 + j * 0.366, s * 2.35, 0.155, 0.134, 0.34, orange)
      }
      // Small recessed cabin lights cast warm pools over the tiedowns.
      for (let j = 0; j < count; j += 2) {
        const x = a + ((j + 0.5) * (b - a)) / count
        metal(x, 2.735, s * 1.65, 0.13, 0.365, 0.125, charcoal)
        metal(x, 2.55, s * 1.65, 0.66, 0.108, 0.18, charcoal)
        paint(x, 2.487, s * 1.65, 0.55, 0.041, 0.119, 0xffc27e, undefined, 0, 0, 0, false)
        root.userData.lamps?.push([x, 2.31, s * 1.52, 0xff9537, 0.69, 3.52])
      }
    }
    course(s, at(-door), at(door), lintel, half, 12, ivory)
    course(s, at(-door, 0.142), at(door, 0.142), lintel + 0.04, half, 12, steel)
    metal(0, sill + 0.064, s * 2.12, door * 2, 0.128, 0.23, orange)
    for (let j = -1; j <= 1; j++) rib(j * 0.81, s, lintel + 0.089)
    // Short exposed wiring looms curve away from the snapped frame.
    for (const x of [left, right]) {
      const dir = Math.sign(x)
      for (let i = 0; i < 4; i++) {
        let last
        for (let j = 0; j <= 8; j++) {
          const t = j / 8
          const next = new T.Vector3(
            x + dir * (0.5 * t + 0.12 * Math.sin(t * 4 + i)),
            2.77 - t * t * (0.39 + i * 0.142),
            s * (1.41 + i * 0.095 + 0.21 * t),
          )
          if (last) {
            const middle = last.clone().lerp(next, 0.5)
            const delta = next.clone().sub(last)
            const length = delta.length()
            const angles = new T.Euler().setFromQuaternion(
              new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), delta.normalize()),
            )
            metal(
              ...middle.toArray(),
              0.024,
              length + 0.01,
              0.024,
              i === 1 ? orange : charcoal,
              tube,
              angles.x,
              angles.y,
              angles.z,
            )
          }
          last = next
        }
      }
    }
    // Broken ends expose the thickness of the hull and uneven, torn sheets.
    for (const x of [left, right]) {
      const dir = Math.sign(x)
      for (let j = 0; j < 24; j++) {
        const a = -0.39 + ((half + 0.39) * j) / 24,
          b = a + (half + 0.39) / 24
        const edge = (angle, k) =>
          point(at(x + dir * (0.06 + 0.23 * Math.sin(k * 5.2 + s) ** 2), -0.047), s, angle)
        quad(point(at(x), s, a), point(at(x), s, b), edge(b, j + 1), edge(a, j), j % 4 ? steel : charcoal)
        quad(
          point(at(x), s, a),
          point(at(x), s, b),
          point(at(x, 0.242), s, b),
          point(at(x, 0.242), s, a),
          charcoal,
        )
      }
    }
    // A compressed radome, sloping cockpit glass and a short pressurised section.
    const nose = [
      [-18.18, 0.12, 0.12, 0.76],
      [-17.72, 1.14, 0.84, 0.73],
      [-16.36, 1.97, 1.33, 0.69],
      [-15.27, 2.29, 2.18, 0.86],
      [-14.08, 2.59, 2.61, 0.92],
      at(-9.4),
    ]
    for (let j = 1; j < nose.length; j++) {
      const a = nose[j - 1],
        b = nose[j]
      if (j === 5) {
        course(s, a, b, -0.42, 0.84, 16, ivory, 1)
        course(s, a, b, 0.84, half, 9, ivory)
      } else if (j === 3 || j === 4) {
        course(s, a, b, -half, 0.565, 20, ivory)
        const stop = j === 3 ? half : 1.05
        course(s, a, b, 0.565, stop, 5, 0x273740)
        for (let k = 0; k <= (j === 3 ? 2 : 1); k++) {
          const ang = 0.565 + ((stop - 0.565) * k) / (j === 3 ? 2 : 1)
          const rim = ([x, w, h, y]) => [x, w + 0.025, h + 0.025, y]
          course(s, rim(a), rim(b), ang - 0.026, ang + 0.026, 1, steel)
        }
        if (j === 4) course(s, a, b, stop, half, 6, ivory)
      } else course(s, a, b, -half, half, 24, j === 1 ? charcoal : ivory)
    }
    const tail = [
      at(12.3),
      [14.92, 2.28, 2.25, 1.34],
      [16.35, 1.77, 1.81, 1.92],
      [18.12, 1.04, 1.44, 2.16],
      [19.12, 0.32, 0.52, 2.72],
    ]
    for (let j = 1; j < tail.length; j++) {
      course(s, tail[j - 1], tail[j], -half, -0.39, 12, steel)
      course(s, tail[j - 1], tail[j], -0.39, 0.84, 16, j === 1 ? ivory : 0xbfbab3, j === 1 ? 1 : 2)
      course(s, tail[j - 1], tail[j], 0.84, half, 9, ivory)
    }
    // Riveted fin spars close the narrow trailing edge.
    metal(18.36, 6.55, s * 0.068, 0.129, 6.41, 0.092, charcoal, undefined, 0, 0, 0.082)
    // Folded undercarriage fills the wedge beneath the broken tail.
    for (const [x, w, h, z] of [
      [16.46, 1.52, 1.03, 1.47],
      [17.57, 0.93, 1.58, 1.19],
      [18.4, 0.88, 2.51, 0.83],
    ]) {
      metal(x, h * 0.42 - 0.07, 0, w, h * 0.91, z * 1.78, charcoal)
      metal(x, h * 0.43, z * s, w * 0.99, h * 0.79, 0.105, steel, undefined, -s * 0.26, 0, 0.115)
      for (const sign of sides)
        metal(
          x + w * 0.34 * sign,
          h * 0.43,
          z * s,
          0.078,
          h * 0.86,
          0.133,
          charcoal,
          undefined,
          -s * 0.26,
          0,
          0.06,
        )
    }
    quad(
      [13.36, 3.35, 0.118 * s],
      [18.63, 3.35, 0.118 * s],
      [18.1, 9.74, 0.085 * s],
      [16.09, 9.74, 0.085 * s],
      ivory,
      3,
      s < 0 ? 1 : 0,
      s < 0 ? 0 : 1,
    )
    // Foil skins meet at a narrow trailing edge. Retain the snapped spars.
    const foil = (x, y, z, span, length, chord, rise, sweep) => {
      const v = (f, t, h) => [
        x + sweep * f + (t - 0.5) * length * (1 - f * 0.48),
        y + rise * f + chord * h * (1 - f * 0.53),
        s * (z + f * span),
      ]
      const path = [
        [0, 0],
        [0.029, 0.39],
        [0.21, 0.53],
        [0.67, 0.23],
        [1, 0.05],
        [1, -0.05],
        [0.51, -0.34],
        [0.12, -0.39],
        [0.022, -0.25],
        [0, 0],
      ]
      for (let j = 1; j < path.length; j++) {
        const a = path[j - 1],
          b = path[j]
        quad(v(0, ...a), v(0, ...b), v(1, ...b), v(1, ...a), j === 1 ? charcoal : wing)
        quad(v(1, ...a), v(1, ...b), v(1, 0.4, 0), v(1, 0.4, 0), charcoal)
      }
      for (let j = 0; j < 4; j++) {
        const [px, py, pz] = v(1, 0.1 + j * 0.18, 0)
        metal(px, py, pz, 0.077, 0.13, 0.44 + 0.18 * Math.sin(j * 7), steel)
      }
    }
    foil(4.53, 3.26, 1.08, 10.32, 4.4, 0.59, 0.02, 1.72)
    foil(16.84, 3.37, 0.04, 5.34, 2.78, 0.36, 0.66, 1.21)
  }
  quad([16.09, 9.74, -0.085], [16.09, 9.74, 0.085], [18.1, 9.74, 0.085], [18.1, 9.74, -0.085], steel)
  quad([13.36, 3.35, -0.118], [13.36, 3.35, 0.118], [16.09, 9.74, 0.085], [16.09, 9.74, -0.085], steel)
  quad([18.63, 3.35, 0.118], [18.63, 3.35, -0.118], [18.1, 9.74, -0.085], [18.1, 9.74, 0.085], steel)
  for (const [x, dir] of [
    [-9.4, 1],
    [12.3, -1],
  ]) {
    for (let j = 0; j < 40; j++) {
      const edge = (angle) => point(at(x), 1, angle)
      const a = edge((Math.PI * j) / 20),
        b = edge((Math.PI * (j + 1)) / 20)
      quad(a, b, [x, 0.91, 0], [x, 0.91, 0], charcoal)
      if (j % 3 === 0)
        metal(
          x,
          0.91 + Math.sin((j * Math.PI) / 20) * 1.32,
          Math.cos((j * Math.PI) / 20) * 1.32,
          0.23,
          2.38,
          0.084,
          steel,
          undefined,
          (j * Math.PI) / 20 - half,
        )
    }
    metal(x + dir * 0.15, 1.12, 0, 1.63, 0.28, 1.63, steel, tube, 0, 0, half)
    metal(x + dir * 0.21, 1.12, 0, 1.29, 0.24, 1.29, charcoal, tube, 0, 0, half)
  }
  metal(19.1, 2.72, 0, 0.65, 0.098, 0.67, charcoal, tube, 0, 0, half)
  metal((left + right) / 2, 0.001, 0, right - left, 0.021, 4.61, 0x736f66)
  for (const s of sides)
    for (const d of [1.01, 1.79]) {
      metal(1.6, 0.018, s * d, right - left, 0.021, 0.13, charcoal)
      for (let j = 0; j < 36; j++) metal(left + 0.23 + 0.43 * j, 0.034, s * d, 0.182, 0.018, 0.064, steel)
    }
  finish()
}
