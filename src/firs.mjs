import * as T from 'three'
import { assetURL } from './materials.mjs'

// Rings share vertices up each trunk. A folded, drooping bough fans out
// from the trunk at each turn of a spiral. Batch the entire stand twice,
// once for solid bark, once for alpha-tested needles.
export function surface(root, material) {
  const position = [],
    uv = [],
    color = [],
    indices = []
  return {
    vertex(x, y, z, u, v, shade, tint) {
      position.push(x, y, z)
      uv.push(u, v)
      color.push(tint.r * shade, tint.g * shade, tint.b * shade)
      return position.length / 3 - 1
    },
    quad(a, b, c, d) {
      indices.push(a, b, c, c, d, a)
    },
    finish() {
      const geometry = new T.BufferGeometry()
      for (const [key, array, stride] of [
        ['position', position, 3],
        ['uv', uv, 2],
        ['color', color, 3],
      ])
        geometry.setAttribute(key, new T.Float32BufferAttribute(array, stride))
      geometry.setIndex(indices)
      geometry.computeVertexNormals()
      const mesh = new T.Mesh(geometry, material)
      mesh.castShadow = mesh.receiveShadow = true
      root.add(mesh)
      return mesh
    },
  }
}

export function firs(root, bark, mobile, seed, winter = false) {
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const trunks = surface(root, new T.MeshLambertMaterial({ map: bark, vertexColors: true }))
  const needles = new T.Texture()
  needles.colorSpace = T.SRGBColorSpace
  const green = new T.MeshLambertMaterial({
    map: needles,
    vertexColors: true,
    side: T.DoubleSide,
    alphaTest: 0.44,
  })
  // Soft transmission through a backlit spray prevents coal-black undersides.
  green.customProgramCacheKey = () => 'fir-' + winter
  green.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <color_fragment>',
      `
      #include <color_fragment>
      ${
        winter
          ? `
      float frost=smoothstep(.058,.165,diffuseColor.g+.021*sin(vMapUv.y*42.));
      diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.51,.68,.74),vec3(.61,.71,.84),frost*.86);
      totalEmissiveRadiance+=diffuseColor.rgb*.12;
      `
          : 'totalEmissiveRadiance += diffuseColor.rgb*vec3(.4,.26,.32);'
      }
   `,
    )
  }
  const sprays = surface(root, green)
  function tree(x, z, r, height, near = false, clearance = 0) {
    const tint = new T.Color(0xe5dbce)
    const sides = near ? 12 : 7,
      pieces = Math.ceil(height / (near ? 3 : 6))
    const phase = random() * 6.28
    for (let piece = 0; piece < pieces; piece++) {
      for (let v = 0; v <= 1; v++) {
        const t = (piece + v) / pieces
        const radius = r * (t === 0 ? 1.065 : Math.max(0.05, 1 - t * 0.94))
        for (let i = 0; i <= sides; i++) {
          const angle = (i / sides) * Math.PI * 2 + phase
          const px = x + radius * Math.sin(angle),
            pz = z + radius * Math.cos(angle)
          const j = trunks.vertex(
            px,
            t * height - 0.04,
            pz,
            (1.02 + (i / sides) * 0.96) / 3,
            (0.018 + v * 0.964) / 3,
            t === 0 ? 0.59 : 1,
            tint,
          )
          if (i && v) trunks.quad(j - sides - 2, j - sides - 1, j, j - 1)
        }
      }
    }
    const base = Math.max(clearance, near ? 4.35 + random() * 1.4 : 1.4 + random() * 4.3)
    const count = near ? (mobile ? 46 : 65) : mobile ? 32 : 43
    const breadth = near ? 4.35 : 3.76
    const color = new T.Color(random() > 0.5 ? 0xc4c8cf : 0xe6d4ba)
    for (let j = 0; j < count; j++) {
      const az = phase + j * 2.39996 + random() * 0.34
      const t = j / (count - 1)
      const sx = Math.sin(az),
        sz = Math.cos(az)
      const span = breadth * (0.75 + random() * 0.48) * (1 - t ** 2.6) + 0.67
      const up = base + (height - base) * t
      const tilt = random() * 0.49 - (near ? 0.29 : 0.46) + t * 0.46
      const roll = random() * 0.85 - 0.425
      const side = span * (0.33 + random() * 0.16)
      const light = 0.65 + random() * 0.52
      // Trim the entire bough if either outer tip or either inner corner
      // hangs below the walkway clearance. Leave the forest seed intact.
      if (clearance && up + Math.min(0, span * tilt) - side * (Math.abs(roll) + 0.66) < clearance) continue
      for (let end = 0; end <= 1; end++) {
        for (let k = -1; k <= 1; k++) {
          const offset = k * side
          const reach = span * end
          const y = Math.max(near ? 2.86 : 0.2, up + reach * tilt + offset * roll - Math.abs(offset) * 0.66)
          const n = sprays.vertex(
            x + sx * reach + sz * offset,
            y,
            z + sz * reach - sx * offset,
            (k + 1) / 2,
            end,
            light * (end ? 1.32 : 0.63),
            color,
          )
          if (end && k >= 0) sprays.quad(n - 4, n - 1, n, n - 3)
        }
      }
    }
  }
  // Ground cover uses much smaller, upward-facing sprays in the same draw.
  tree.fern = (x, z, scale) => {
    const tint = new T.Color(random() > 0.5 ? 0xe2d2a1 : 0xb5c0a3)
    const phase = random() * 6.28
    for (let j = 0; j < 7; j++) {
      const angle = phase + j * 2.4
      const sx = Math.sin(angle),
        sz = Math.cos(angle)
      const r = scale * (0.38 + random() * 0.48),
        h = scale * (0.44 + random() * 0.42)
      for (let step = 0; step <= 2; step++) {
        const t = step / 2
        for (const side of [-1, 1]) {
          const u = side * r * 0.31
          const k = sprays.vertex(
            x + sx * r * t + sz * u,
            h * (t * 1.96 - t * t * 1.23) - 0.05,
            z + sz * r * t - sx * u,
            (side + 1) / 2,
            t,
            0.42 + 1.39 * t,
            tint,
          )
          if (side === 1 && step) sprays.quad(k - 3, k - 1, k, k - 2)
        }
      }
    }
  }
  tree.finish = () => {
    trunks.finish()
    const canopy = sprays.finish()
    canopy.visible = false
    if (typeof Image !== 'undefined') {
      const ready = new T.ImageLoader()
        .loadAsync(assetURL('fir.webp'))
        .then((image) => {
          needles.image = image
          needles.needsUpdate = true
          canopy.visible = true
        })
        .catch(() => console.warn('Fir texture unavailable'))
      root.userData.ready = Promise.all([root.userData.ready, ready])
    }
  }
  return tree
}

// One indexed patch for all blades, rooted in the footprint contact shade.
export function grass(root, mobile, seed) {
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const field = surface(root, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))
  const palette = [0x9b9b4a, 0x606732, 0xb28543, 0x627036, 0x98a063].map((hex) => new T.Color(hex))
  function patch(x, z, r, h) {
    for (let i = 0; i < (mobile ? 9 : 14); i++) {
      const angle = random() * 6.283
      const a = x + Math.sin(angle) * random() * r
      const b = z + Math.cos(angle) * random() * r
      const size = h * (0.4 + random() * 0.8)
      const tint = palette[Math.floor(random() * palette.length)]
      for (let j = 0; j < 7; j++) {
        const t = random() * 6.283
        const sx = Math.sin(t),
          sz = Math.cos(t),
          w = 0.009 + random() * 0.012
        const lean = size * random() * 0.82
        const y = size * (0.48 + random() * 0.53)
        for (let step = 0; step <= 2; step++) {
          const f = step * 0.5,
            dx = a + sx * (lean * f * f + 0.044),
            dz = b + sz * (lean * f * f + 0.044)
          const d = w * (1 - f * 0.98)
          field.vertex(dx + sz * d, y * f - 0.04, dz - sx * d, 0, f, 0.16 + f * 1.11, tint)
          const k = field.vertex(dx - sz * d, y * f - 0.04, dz + sx * d, 1, f, 0.16 + f * 1.11, tint)
          if (step) field.quad(k - 3, k - 1, k, k - 2)
        }
      }
    }
  }
  patch.finish = () => {
    field.finish().castShadow = false
  }
  return patch
}
