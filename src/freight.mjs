import * as T from 'three'
import { finishTile } from './finishes.mjs'
import { props } from './props.mjs'

const sides = [-1, 1]
const half = Math.PI / 2

// Loft a flattened, filled sack between two thin pressed seams. Vertices on
// each end pull toward the folds, while the center bulges under compression.
export function sackGeometry(mobile) {
  const vertices = [],
    colors = [],
    uv = [],
    indices = []
  const stations = mobile
    ? [0, 0.045, 0.155, 0.47, 0.835, 0.95, 1]
    : [0, 0.02, 0.045, 0.09, 0.155, 0.32, 0.47, 0.61, 0.72, 0.835, 0.91, 0.95, 0.98, 1]
  const rounded = (n) => Math.sign(n) * Math.abs(n) ** 0.54
  const count = mobile ? 12 : 24
  for (const u of stations) {
    const end = Math.min(u, 1 - u)
    const fill = 1 - Math.exp(-end * 31)
    const crease = Math.exp(-end * 10)
    for (let i = 0; i <= count; i++) {
      const v = i / count
      const angle = (i === count ? 0 : 2 * Math.PI * v) - half
      const sin = Math.sin(angle),
        cos = Math.cos(angle)
      const ripple = Math.cos(6 * angle + u * 5)
      const dents =
        0.032 * Math.sin(15 * u + 3 * angle) + crease * (0.07 * ripple - 0.044 * Math.cos(9 * angle))
      const x = u - 0.5 + 0.013 * crease * Math.cos(4 * angle + 0.8) * Math.sign(u - 0.5)
      const y =
        rounded(sin) * (0.043 + 0.501 * fill) * (1 + dents) +
        crease * (0.068 * Math.cos(4 * angle + u * 6)) +
        0.013 * Math.cos(u * 11 + cos)
      const z = rounded(cos) * (0.468 + 0.039 * fill - 0.026 * Math.sin(u * 12)) * (1 + dents * 0.3)
      const n = vertices.length / 3
      vertices.push(x, y, z)
      uv.push(u, v)
      const shade = (0.32 + 0.68 * fill) * (0.55 + 0.45 * Math.min(1, 0.95 + sin)) * (1 + dents * 2)
      colors.push(shade, shade, shade)
      if (i && u > 0) {
        const a = n - count - 2
        indices.push(a, n - 1, n, a, n, a + 1)
      }
    }
  }
  for (let i = 1; i < count - 1; i++) {
    const end = (count + 1) * (stations.length - 1)
    indices.push(0, i, i + 1, end, end + i + 1, end + i)
  }
  const geo = new T.BufferGeometry()
  for (const [key, data, size] of [
    ['position', vertices, 3],
    ['uv', uv, 2],
    ['color', colors, 3],
  ])
    geo.setAttribute(key, new T.Float32BufferAttribute(data, size))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  geo.userData.cement = true
  return geo
}

function sackMaterial() {
  const material = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82 })
  if (typeof document === 'undefined') return material
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const c = canvas.getContext('2d')
  c.fillStyle = '#cfc7a9'
  c.fillRect(0, 0, 512, 512)
  c.fillStyle = '#27475b'
  for (const x of [38, 53, 446, 465]) c.fillRect(x, 0, x === 38 || x === 465 ? 8 : 13, 512)
  c.fillRect(0, 117, 512, 23)
  c.fillRect(0, 372, 512, 23)
  c.fillRect(99, 198, 314, 110)
  c.fillStyle = '#e1d8ba'
  c.textAlign = 'center'
  c.font = '900 60px Arial'
  c.fillText('NORTH PIER', 256, 255, 282)
  c.font = 'bold 22px monospace'
  c.fillText('PORTLAND   /   25 KG', 256, 287)
  c.strokeStyle = '#83735e'
  c.lineWidth = 3
  c.setLineDash([5, 4])
  for (const x of [9, 503]) {
    c.beginPath()
    c.moveTo(x, 0)
    c.lineTo(x, 512)
    c.stroke()
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  material.map = map
  material.onBeforeCompile = (s) => {
    s.uniforms.fibre = { value: finishTile() }
    s.fragmentShader =
      'uniform sampler2D fibre;\n' +
      s.fragmentShader.replace(
        '#include <map_fragment>',
        `
   #include <map_fragment>
   vec4 paper=texture2D(fibre,vMapUv);
   float dirt=texture2D(fibre,vMapUv*.67+vec2(.4,.18)).b;
   vec2 folds=vec2(1.4*vMapUv.x+vMapUv.y, .22*vMapUv.y-.18*vMapUv.x);
   float wrinkle=texture2D(fibre,folds).b;
   float ridge=texture2D(fibre,folds+vec2(.012,0.)).b;
   diffuseColor.rgb*=.09+.42*paper.r+.25*paper.a+1.03*dirt+clamp((ridge-wrinkle)*2.4,-.33,.31);
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.18,.13,.08),smoothstep(.56,.73,paper.b)*.76);
   diffuseColor.rgb+=vec3(.09,.071,.06)*paper.g;
   `,
      )
  }
  return material
}

// Two open fork channels and spaced planks are shared by street and port loads.
export function skid(wood, x, z, w, d) {
  for (let i = -1; i <= 1; i++) {
    const cx = x + i * (w / 2 - 0.09)
    wood(cx, 0.016, z, 0.149, 0.032, d - 0.02, 0x866745)
    for (const j of [-1, 0, 1]) wood(cx, 0.07, z + j * (d / 2 - 0.101), 0.141, 0.081, 0.176, 0x68533b)
  }
  const count = Math.ceil(d / 0.21)
  for (let i = 0; i < count; i++)
    wood(
      x,
      0.126,
      z + ((i + 0.5) / count - 0.5) * d,
      w - 0.024,
      0.039,
      d / count - 0.018,
      i % 3 ? 0xb69a74 : 0x927252,
    )
}

export function dockLoads(root, { wood, steel }, panel, mobile, place = props(root)) {
  let seed = 7239
  const roll = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const bags = []
  function powder(x, z, w, d, h) {
    const layers = Math.round((h - 0.145) / 0.2)
    const rise = (h - 0.145) / layers
    for (let j = 0; j < layers; j++) {
      const turn = j % 2 === 1
      const nx = turn ? 3 : 2,
        nz = turn ? 2 : 3
      for (let i = 0; i < nx; i++)
        for (let k = 0; k < nz; k++) {
          const sx = w / nx,
            sz = d / nz
          const cx = x + ((i + 0.5) / nx - 0.5) * w + (roll() - 0.5) * 0.041
          const cz = z + ((k + 0.5) / nz - 0.5) * d + (roll() - 0.5) * 0.041
          const yaw = (turn ? half : 0) + (roll() - 0.5) * 0.085 + (roll() < 0.5 ? Math.PI : 0)
          const m = new T.Matrix4().makeRotationFromEuler(
            new T.Euler(0.04 * (roll() - 0.5), yaw, (roll() - 0.5) * 0.022),
          )
          m.scale(new T.Vector3(turn ? sz : sx, rise, turn ? sx : sz))
          m.setPosition(cx, 0.145 + rise * (j + 0.5), cz)
          bags.push([m, new T.Color().setScalar(0.61 + roll() * 0.52)])
        }
    }
  }
  function cases(x, z, w, d, h) {
    const rise = (h - 0.145) / 2
    for (let j = 0; j < 2; j++) {
      const y = 0.145 + (j + 0.5) * rise
      wood(x, y, z, w - 0.106, rise - 0.043, d - 0.106, 0x917b66)
      for (const s of sides) {
        panel(8, x, y, z + s * (d / 2 - 0.041), w - 0.089, rise - 0.041, s < 0 ? Math.PI : 0)
        panel(8, x + s * (w / 2 - 0.041), y, z, d - 0.089, rise - 0.041, s * half)
        const bz = z + s * (d / 2 - 0.027)
        for (const t of sides) {
          const bx = x + t * (w / 2 - 0.027)
          steel(bx, y, bz, 0.067, rise - 0.012, 0.067, 0x484545)
          wood(x, y + t * (rise * 0.5 - 0.049), bz, w - 0.052, 0.079, 0.046, 0x998267)
          wood(x + s * (w / 2 - 0.027), y + t * (rise * 0.5 - 0.049), z, 0.046, 0.079, d - 0.052, 0x9b896d)
          steel(x + t * w * 0.29, y, bz, 0.045, rise - 0.004, 0.055, 0x34322b)
          steel(x + t * w * 0.29, y + 0.045, bz + s * 0.032, 0.078, 0.074, 0.02, 0x92867b)
        }
      }
    }
    for (let i = 0; i < 8; i++)
      wood(
        x,
        h - 0.02,
        z + ((i + 0.5) / 8 - 0.5) * (d - 0.088),
        w - 0.08,
        0.039,
        (d - 0.088) / 8 - 0.009,
        i % 3 ? 0x8b7159 : 0x988569,
      )
    for (const s of sides) steel(x + s * w * 0.29, h - 0.003, z, 0.045, 0.012, d - 0.023, 0x34322b)
  }
  function load({ x, z, w, d, h }, n) {
    const count = Math.ceil(w / 2.6)
    const span = w / count
    for (let i = 0; i < count; i++) {
      const cx = x - w * 0.5 + (i + 0.5) * span
      skid(wood, cx, z, span, d)
      const kind = ((n % 4) + i) % 3
      if (kind === 0) powder(cx, z, span, d, h)
      if (kind === 1) {
        const columns = Math.max(2, Math.round(span / 0.76)),
          rows = Math.max(2, Math.round(d / 0.76))
        for (let a = 0; a < columns; a++)
          for (let b = 0; b < rows; b++) {
            const px = cx + ((a + 0.5) / columns - 0.5) * span,
              pz = z + ((b + 0.5) / rows - 0.5) * d
            place(
              'barrel_03',
              px,
              0.145,
              pz,
              span / columns - 0.017,
              h - 0.145,
              d / rows - 0.017,
              Math.PI * Math.round(roll()) + 0.085 * (roll() - 0.5),
              true,
            )
          }
      }
      if (kind === 2) cases(cx, z, span, d, h)
    }
  }
  load.finish = () => {
    root.userData.ready = Promise.all([root.userData.ready, place.finish()])
    if (!bags.length) return
    const geo = sackGeometry(mobile),
      material = sackMaterial()
    const mesh = new T.InstancedMesh(geo, material, bags.length)
    mesh.name = 'Cement bags'
    bags.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i, matrix)
      mesh.setColorAt(i, color)
    })
    mesh.castShadow = mesh.receiveShadow = true
    root.add(mesh)
    root.userData.disposeBags = () => {
      geo.dispose()
      material.map?.dispose()
      material.dispose()
    }
  }
  return load
}
