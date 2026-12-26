import { casings, poseWeapon, progress, shoulder } from './handling.mjs'
import { lighting, sunlight } from './light.mjs'
import { loadOperators, poseOperator } from './operator.mjs'
import { observatory } from './observatory.mjs'
import { props } from './props.mjs'
import { weapon } from './weapon.mjs'
import { landscape, unload } from './materials.mjs'
import { redoubt } from './redoubt.mjs'
import { maps, regions, REDOUBT } from './maps.mjs'
import * as T from 'three'
import { blocks, guns, dist, sight, EYE, clamp, angle } from './sim.mjs'
const steel = 0x253548,
  ink = 0x111a28,
  ash = 0x526477,
  ice = 0xebf3fc,
  red = 0xe3491c,
  amber = 0xffaa24
const cube = new T.BoxGeometry(),
  cone = new T.ConeGeometry(0.5, 1, 7),
  rod = new T.CylinderGeometry(0.5, 0.5, 1, 24),
  orb = new T.IcosahedronGeometry(0.56, 1)
const matte = new T.MeshLambertMaterial({ flatShading: true }),
  bright = new T.MeshBasicMaterial()
function group(root) {
  let g = new T.Group()
  root.add(g)
  return g
}
// Group repeated geometry into instanced draws to reduce work on mobile GPUs.
export function pack(root, shadow = true, material = matte) {
  let sets = new Map()
  function draw(x, y, z, w, h, d, c, geo = cube, rx = 0, ry = 0, rz = 0, lit = true) {
    let key = geo.id * 2 + Number(lit)
    if (!sets.has(key)) sets.set(key, { geo, lit, list: [] })
    let mat = new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz))
    mat.scale(new T.Vector3(w, h, d)).setPosition(x, y, z)
    sets.get(key).list.push([mat, new T.Color(c)])
  }
  draw.end = () => {
    for (let { geo, lit, list } of sets.values()) {
      const mesh = new T.InstancedMesh(geo, lit ? material : bright, list.length)
      list.forEach(([m, c], i) => {
        mesh.setMatrixAt(i, m)
        mesh.setColorAt(i, c)
      })
      mesh.castShadow = shadow && lit
      mesh.receiveShadow = shadow && lit
      root.add(mesh)
    }
    sets.clear()
  }
  return draw
}
function light(scene, shadow) {
  scene.add(new T.HemisphereLight(0xc1dcff, 0x9daebe, 1.22))
  const sun = new T.DirectionalLight(0xffe1bf, 3.15)
  sun.position.set(28, 25, 14)
  scene.add(sun)
  if (shadow) {
    sun.castShadow = true
    sun.shadow.mapSize.set(2048, 2048)
    Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 0.1, far: 100 })
    sun.shadow.camera.updateProjectionMatrix()
    sun.shadow.normalBias = 0.015
    sun.shadow.bias = -0.00025
  }
  return sun
}
export function texture(w, h, paint) {
  let c = document.createElement('canvas')
  c.width = w
  c.height = h
  paint(c.getContext('2d'))
  let t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  return t
}
function world(scene, index, mobile) {
  const region = maps[index].region
  const { trim: red, cargo, roof: ice } = regions[region]
  const surfaces = landscape(scene, region, mobile, index === REDOUBT)
  if (index === REDOUBT) return redoubt(scene, blocks, surfaces, pack, texture, mobile)
  const batches = Object.fromEntries(
    Object.entries(surfaces).map(([key, material]) => [key, pack(scene, true, material)]),
  )
  const b = batches.steel,
    far = pack(scene, false)
  batches.floor(0, -0.26, 0, 70, 0.5, 65, region === 2 ? 0xb1c8e0 : 0xffffff)
  // Dockyard gantries at the perimeter.
  if (region === 4) {
    for (let i = -2; i <= 2; i++)
      for (const side of [-1, 1]) {
        const x = i * 19,
          z = side * (30 + Math.cos(index * i) * 5),
          height = 15 + Math.sin(i + index) * 4
        for (const offset of [-2, 2]) far(x + offset, height / 2, z, 0.7, height, 0.7, red)
        far(x + 4, height, z, 21, 0.8, 1, red)
        far(x + 2, height - 1, z, 3, 2, 2, steel)
        far(x + 11, height - 2, z, 0.1, 4, 0.1, ink)
        far(x + 11, height - 4, z, 5.4, 2, 2.2, cargo)
      }
  }
  function mast(x, y, z, h) {
    for (let s of [-1, 1]) b(x + s * 0.47, y + h / 2, z, 0.12, h, 0.12, steel)
    for (let j = 0; j < h - 1; j++)
      b(x, y + 0.5 + j, z, 0.09, 1.39, 0.09, j % 2 ? red : ice, cube, 0, 0, j % 2 ? 0.76 : -0.76)
    b(x, y + h, z, 0.18, 3, 0.18, steel)
    b(x, y + h + 1.55, z, 0.26, 0.25, 0.26, 0xff4810, orb, 0, 0, 0, false)
    b(x, y + h - 1, z, 0.12, 1.4, 1.4, ice, rod, 0, 0, 0.9)
  }
  function sign(x, y, z, text, rev) {
    let tex = texture(384, 128, (c) => {
      c.fillStyle = '#152637'
      c.fillRect(0, 0, 384, 128)
      c.fillStyle = '#ff652c'
      c.fillRect(0, 0, 15, 128)
      c.fillStyle = 'white'
      c.font = 'bold 78px Arial'
      c.fillText(text, 37, 93)
    })
    let m = new T.Mesh(new T.PlaneGeometry(2.6, 0.87), new T.MeshBasicMaterial({ map: tex }))
    m.position.set(x, y, z)
    if (rev) m.rotation.y = Math.PI
    scene.add(m)
  }
  const place = props(scene)
  let seed = 147 + index
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  // Low roadside vegetation and loose rubble break up the straight seams at ground level.
  const gravel = pack(scene, false)
  for (let o of blocks.slice(4)) {
    for (let i = 0; i < 18; i++) {
      const x = o.x + (random() - 0.5) * (o.w + 1.2),
        z = o.z + (random() < 0.5 ? -1 : 1) * (o.d / 2 + random() * 0.5)
      const size = random() ** 3 * 0.118 + 0.026
      gravel(
        x,
        0.002,
        z,
        size,
        size * 0.41,
        size * 0.67,
        random() > 0.5 ? 0x665e54 : 0x8d887c,
        orb,
        random(),
        random() * 6,
        random(),
      )
    }
    if (region !== 0 && random() < 0.75) {
      let size = 0.28 + random() * 0.57
      place(
        'grass_medium_01',
        o.x + o.w * 0.46,
        -0.05,
        o.z + o.d * 0.5,
        size,
        size * 0.54,
        size,
        random() * 6,
      )
    }
    if ((region === 3 || region === 1) && random() < 0.46)
      place(
        'shrub_02',
        o.x - o.w * 0.46,
        -0.17,
        o.z - o.d * 0.5,
        0.9,
        0.64 + random() * 0.49,
        1.1,
        random() * 6,
      )
  }
  if (index === 0) observatory(scene, pack, texture, batches, place, blocks)
  for (let side of [-1, 1]) {
    if (region === 3 || region === 0 || region === 1)
      for (let i = 0; i < 9; i++) {
        const size = 1.5 + random() * 3
        place('shrub_02', side * 23.5, -0.4, -16 + i * 4.1, size, size * 1.06, size, random() * 6)
      }
    if (index !== 0)
      for (const x of [-17, 0, 17]) {
        place('modular_electricity_poles', x, 0, side * 20, 1.9, 9, 2.6)
        if (x === 17) continue
        for (let n = 0; n < 3; n++)
          for (let i = 0; i < 12; i++) {
            const t = (i + 0.5) / 12
            far(
              x + 17 * t,
              8.45 - 3.65 * t * (1 - t),
              side * 20 + (n - 1) * 0.69,
              1.45,
              0.025,
              0.025,
              ink,
              cube,
              0,
              0,
              (2 * t - 1) * 0.214,
            )
          }
      }
  }
  gravel.end()
  // Bake soft contact shading into a single transparent layer above the ground.
  const shade = texture(1024, 800, (ctx) => {
    ctx.translate(512, 400)
    ctx.scale(22, 22)
    ctx.fillStyle = '#131718'
    // Phones use a baked directional shadow on the floor.
    if (mobile) {
      ctx.beginPath()
      for (const o of blocks) {
        const dx = -o.h * 0.96,
          dz = -o.h * 0.48
        ctx.moveTo(o.l + dx, o.t + dz)
        ctx.lineTo(o.r + dx, o.t + dz)
        ctx.lineTo(o.r, o.t)
        ctx.lineTo(o.r, o.b)
        ctx.lineTo(o.l, o.b)
        ctx.lineTo(o.l + dx, o.b + dz)
        ctx.closePath()
      }
      ctx.globalAlpha = 0.31
      ctx.fill()
    }
    // Worn service markings and wheel tracks.
    if (region !== 3) {
      ctx.save()
      ctx.strokeStyle = '#b89052'
      ctx.globalAlpha = 0.46
      ctx.lineWidth = 0.086
      for (let s of [-1, 1]) {
        ctx.strokeRect(-18, s * 9, 36, s * 4.3)
        for (let j = -16; j <= 16; j += 4) ctx.strokeRect(j, s * 9, 0.02, 3.2 * s)
      }
      ctx.fillStyle = '#312b21'
      for (let n = 0; n < 2; n++) {
        ctx.save()
        ctx.translate(n * 16 - 8, 0)
        ctx.rotate(n ? 0.72 : -0.37)
        for (let i = -120; i < 120; i++)
          for (let s of [-1, 1]) {
            ctx.globalAlpha = 0.035 + random() * 0.135
            ctx.fillRect(s * 0.82, -i * 0.154, 0.23, 0.129)
          }
        ctx.restore()
      }
      ctx.restore()
    }
    for (const o of blocks) {
      for (let i = 1; i <= 8; i++) {
        ctx.globalAlpha = 0.1 - i * 0.008
        let pad = i * 0.083
        ctx.fillRect(o.l - pad, o.t - pad, o.w + 2 * pad, o.d + 2 * pad)
      }
    }
  })
  const contact = new T.Mesh(
    new T.PlaneGeometry(1024 / 22, 800 / 22),
    new T.MeshBasicMaterial({ map: shade, transparent: true, depthWrite: false }),
  )
  contact.rotation.x = -Math.PI / 2
  contact.position.y = -0.004
  scene.add(contact)
  // Connect two buildings across a playable alley. Beams stay above head height.
  const bridge = (x, z, w, d, y) => {
    b(x, y, z, w, 0.21, d, 0x373f41)
    for (const side of [-1, 1]) {
      const px = x + side * (w / 2 - 0.1)
      b(px, y + 0.24, z, 0.16, 0.49, d, 0x6d5340)
      for (let j = -d / 2; j < d / 2; j += 0.72)
        b(px, y + 0.18, z + j, 0.18, 0.61, 0.069, 0xada09a, cube, 0.7)
    }
    for (let j = -d / 2 + 0.2; j < d / 2; j += 1.7) {
      b(x, y - 0.17, z + j, w, 0.22, 0.12, steel)
      b(x, y - 0.3, z + j, w * 0.38, 0.055, 0.105, 0xffefc5, cube, 0, 0, 0, false)
    }
  }
  for (const s of [-1, 1]) {
    if (index === 21) bridge(-12 * s, -9 * s, 9, 7, 3.82)
    if (index === 6) bridge(-12 * s, -9.6 * s, 3.5, 4.8, 2.57)
  }
  if (index === 12) {
    for (const z of [-9, -2, 2, 9]) {
      for (let x = -21; x <= 21; x += 1.5) {
        const y = 4.7 + 0.004 * x * x
        b(x, y, z, 1.56, 0.023, 0.022, ink, cube, 0, 0, x * 0.008)
        b(x, y - 0.17, z, 0.014, 0.34, 0.014, ink)
        b(x, y - 0.44, z, 0.31, 0.46, 0.31, z > 0 ? 0xffad46 : 0xff552c, orb, 0, 0, 0, false)
        b(x, y - 0.66, z, 0.16, 0.069, 0.16, ink)
      }
    }
  }
  let objectNo = 0,
    cargoNo = 0
  const bagGeo = new T.SphereGeometry(0.53, 10, 7)
  const bagMat = new T.MeshStandardMaterial({ roughness: 1 })
  const bags = pack(scene, true, bagMat)
  function sandbags(x, z, w, d, h) {
    const rows = Math.ceil(h / 0.235),
      cols = Math.ceil(w / 0.7)
    for (let row = 0; row < rows; row++) {
      const count = cols + (row % 2)
      for (let k = 0; k < count; k++) {
        for (const s of [-1, 1]) {
          const offset = Math.sin(k * 57 + row * 19 + s * 5)
          bags(
            x - w / 2 + ((k + 0.5) * w) / count,
            ((row + 0.48) * h) / rows,
            z + s * d * 0.232,
            (w / count) * 1.23,
            (h / rows) * 1.39,
            d * 0.57,
            offset > 0 ? 0x797359 : 0x686448,
            bagGeo,
            0,
            offset * 0.09,
            offset * 0.06,
          )
        }
      }
    }
  }
  for (let { x, z, w, d, h, type } of blocks) {
    if (index === 0 && ['station', 'relay'].includes(type)) continue
    if (index === 0 && type === 'red') {
      for (const side of [-1, 1]) {
        place(
          'namaqualand_boulder_04',
          x,
          -0.43,
          z + side * d * 0.227,
          w * 1.08,
          h + 0.39,
          d * 0.62,
          side * 3.04,
          true,
        )
        place('shrub_02', x + side * w * 0.41, -0.1, z + side * d * 0.43, 0.86, 1.42, 0.95, side * 2)
      }
      continue
    }
    if (index === 0 && type === 'blue') {
      batches.wall(x, 0.37, z, w, 0.74, d, 0xbfbcb5)
      b(x, 0.78, z, w + 0.07, 0.11, d + 0.07, 0x31393d)
      for (let j = -2; j <= 2; j++) {
        place('shrub_02', x + j * w * 0.175, 0.71, z, w * 0.29, h - 0.64, d * 0.89, j)
      }
      continue
    }
    if (type === 'stall') {
      const color = x > 0 ? 0x91402a : 0x2b6068
      batches.wood(x, h * 0.48, z, w, h * 0.96, d, 0xe9bb7a)
      for (const side of [-1, 1]) {
        for (const end of [-1, 1])
          b(x + end * (w * 0.5 - 0.06), 1.43, z + side * (d * 0.5 - 0.06), 0.072, 2.86, 0.072, 0x534734)
        for (let i = 0; i < 12; i++) {
          const px = x + ((i - 5.5) * w) / 12,
            tint = i % 2 ? 0xd7bb85 : color
          b(px, 2.85, z + side * d * 0.26, w / 12, 0.054, d * 0.69, tint, cube, side * 0.32)
          b(px, 2.85 - d * 0.11 - 0.07, z + side * d * 0.586, w / 12, 0.18, 0.05, tint)
        }
      }
      for (let i = 0; i < 6; i++)
        b(x + ((i - 2.5) * w) / 6, h + 0.043, z, w / 6 - 0.04, 0.16, d * 0.85, 0x795c32)
      continue
    }
    if (type === 'crate') {
      const style = (objectNo++ + index) % 5
      if (w > d * 1.4) {
        place('concrete_road_barrier', x, 0, z, w, h, d * 0.62, 0, true)
      } else if (style === 1 || (style === 0 && region !== 2)) {
        place(
          'namaqualand_boulder_04',
          x,
          -0.14,
          z,
          w * 1.07,
          h + 0.16,
          d * 1.06,
          objectNo % 2 ? Math.PI : 0,
          true,
        )
      } else if (style === 2) {
        for (let dx of [-1, 1])
          for (let dz of [-1, 1])
            place(
              'barrel_03',
              x + dx * w * 0.245,
              0,
              z + dz * d * 0.245,
              w * 0.47,
              h * (dx === dz ? 1 : 0.91),
              d * 0.47,
              dx * dz * 0.12,
              true,
            )
      } else if (style === 3) {
        sandbags(x, z, w, d, h)
      } else {
        for (let s of [-1, 1])
          for (let j = 0; j < 2; j++)
            place(
              'wooden_military_crate',
              x,
              (h * j) / 2,
              z + s * d * 0.245,
              w,
              h * 0.5,
              d * 0.49,
              s * j * 0.065,
              true,
            )
      }
      continue
    }
    if (type === 'red' || type === 'blue') {
      const style = index === 21 ? 3 : (cargoNo++ + index) % 4
      if (style === 0) {
        // Twin storage vessels with reinforcing bands, a catwalk and pipework.
        const cross = w > d,
          n = 2,
          len = Math.max(w, d),
          r = Math.min(w, d) * 0.97
        for (let j = 0; j < n; j++) {
          const off = ((j + 0.5) / n - 0.5) * len
          const px = x + (cross ? off : 0),
            pz = z + (cross ? 0 : off)
          const tw = cross ? len / n : r,
            td = cross ? r : len / n
          b(px, h * 0.46, pz, tw, h * 0.86, td, 0xaaa798, rod)
          b(px, h * 0.887, pz, tw * 0.96, h * 0.19, td * 0.96, 0x909188, orb)
          for (let dy of [0.08, 0.21, 0.71, 0.87])
            b(px, h * dy, pz, tw + 0.06, 0.067, td + 0.06, 0x53524a, rod)
          b(px, h * 0.62, pz, tw + 0.017, 0.19, td + 0.017, 0x963f25, rod)
          b(px, h + 0.026, pz, 0.38, 0.19, 0.38, steel, rod)
          b(px, h + 0.19, pz, 0.11, 0.39, 0.11, ash, rod)
        }
        b(x, h + 0.38, z, cross ? len * 0.55 : 0.105, 0.105, cross ? 0.105 : len * 0.55, ash)
        b(x, 0.23, z, w, 0.46, d, 0x74716c)
        continue
      }
      if (style === 1 && (region === 0 || region === 3 || region === 1)) {
        const horizontal = w > d
        for (let s of [-1, 1]) {
          const px = x + (horizontal ? s * w * 0.224 : 0),
            pz = z + (horizontal ? 0 : s * d * 0.224)
          place(
            'namaqualand_boulder_04',
            px,
            -0.22,
            pz,
            horizontal ? w * 0.62 : w * 1.04,
            h * (s === 1 ? 1 : 0.89) + 0.22,
            horizontal ? d * 1.04 : d * 0.62,
            s === 1 ? Math.PI : 0,
            true,
          )
        }
        continue
      }
      if (style === 2 && Math.max(w, d) < 4 && region !== 4) {
        const rot = w > d ? Math.PI / 2 : 0
        place(
          'old_military_compressor',
          x,
          0.55,
          z,
          Math.min(w, d) * 0.97,
          h - 0.5,
          Math.max(w, d),
          rot,
          true,
        )
        b(x, 0.28, z, w, 0.56, d, 0x848378)
        continue
      }
    }
    if (type === 'wall' && (w < d || region === 3 || region === 0)) {
      const wide = w > d
      batches.wall(x, 0.58, z, w, 1.16, d, 0xb0a999)
      const span = wide ? w : d,
        segments = Math.ceil(span / 3.4),
        len = span / segments
      for (let k = 0; k < segments; k++) {
        const v = (k + 0.5) * len - span / 2
        const px = wide ? v : x - Math.sign(x) * 0.86,
          pz = wide ? z - Math.sign(z) * 0.86 : v
        place('modular_chainlink_fence', px, 1.13, pz, len, 2.3, 0.086, wide ? 0 : Math.PI / 2)
        b(px - (wide ? len * 0.5 : 0), 2.27, pz - (wide ? 0 : len * 0.5), 0.083, 2.55, 0.083, 0x4e514e, rod)
      }
      continue
    }
    let col = { wall: ash, station: ice, red, blue: cargo, relay: steel, crate: 0x776958 }[type]
    const shell =
      type === 'crate' ? batches.wood : type === 'red' || type === 'blue' ? batches.cargo : batches.wall
    if (type === 'relay') {
      // The antenna stands on a stepped round plinth.
      for (let j = 0; j < 3; j++) b(x, 0.22 + j * 0.4, z, w - j * 0.21, 0.435, d - j * 0.21, 0x85837b, rod)
      b(x, 1.96, z, w * 0.86, 1.74, d * 0.86, 0x536069, rod)
      b(x, 2.69, z, w * 0.91, 0.16, d * 0.91, 0xd5a34c, rod)
      b(x, 2.98, z, w * 0.89, 0.42, d * 0.89, 0x343b41, rod)
      mast(x, h, z, 8)
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6
        b(x + Math.cos(a) * w * 0.434, 1.9, z + Math.sin(a) * d * 0.434, 0.09, 1.58, 0.09, steel, rod)
      }
      continue
    }
    shell(x, h / 2, z, w, h, d, type === 'wall' ? 0x93918b : type === 'station' ? 0xbab7a9 : col)
    // Contact darkening along the ground even when dynamic shadows are off.
    b(x, 0.06, z, w + 0.04, 0.14, d + 0.04, 0x393833)
    b(x, h + 0.045, z, w + 0.08, 0.09, d + 0.08, region === 0 ? ice : ash)
    if (type === 'wall') {
      if (region === 2 || region === 4) {
        // Backlot skyline behind the boundary, with recessed-looking window rows.
        for (let j = -16; j <= 16; j += 8) {
          const height = 5 + ((j + index + 29) % 7)
          const px = w > d ? j : x * 1.27,
            pz = w > d ? z * 1.34 : j
          batches.wall(px, height / 2, pz, 7.92, height, 7, 0x989183)
          for (let dy = 3.6; dy < height - 0.4; dy += 2.5) {
            b(px, dy, pz, 7.98, 1.31, 7.06, 0x262a31)
            for (let n = -3; n <= 3; n += 1.5)
              b(
                px + (w > d ? n : 0),
                dy,
                pz + (w > d ? 0 : n),
                w > d ? 0.22 : 8,
                1.37,
                w > d ? 7.08 : 0.22,
                0x807366,
              )
          }
        }
      }
      for (let j = -15; j <= 15; j += 10) {
        const px = x + (w > d ? j : -Math.sign(x) * 1.065)
        const pz = z + (w > d ? -Math.sign(z) * 1.065 : j)
        place(
          'power_box_01',
          px,
          0.94,
          pz,
          0.54,
          0.73,
          0.23,
          w > d ? (z > 0 ? Math.PI : 0) : (-Math.sign(x) * Math.PI) / 2,
        )
      }
      for (let j = -16; j <= 16; j += 8) {
        const px = x + (w > d ? j : 0),
          pz = z + (w > d ? 0 : j)
        b(px, 3.46, pz, 0.055, 1, 0.055, steel)
        b(px, 3.85, pz, w > d ? 0.64 : 0.17, 0.14, w > d ? 0.17 : 0.64, ink)
        b(px, 3.79, pz, w > d ? 0.55 : 0.185, 0.059, w > d ? 0.185 : 0.55, 0xffdfb1, cube, 0, 0, 0, false)
      }
      for (let j = 0; j < 3; j++) b(x, 3.15 + j * 0.19, z, w > d ? w : 0.023, 0.022, w > d ? 0.023 : d, ink)
      for (let j = -16; j <= 16; j += 4)
        b(
          x + (w > d ? j : 0),
          1.56,
          z + (w > d ? 0 : j),
          w > d ? 0.23 : w + 0.14,
          3.12,
          w > d ? d + 0.14 : 0.23,
          steel,
        )
    } else if (type === 'red' || type === 'blue') {
      for (let j = -w / 2 + 0.16; j < w / 2; j += 0.32) shell(x + j, h / 2, z, 0.095, h - 0.18, d + 0.07, col)
      for (let j = -d / 2 + 0.16; j < d / 2; j += 0.32) shell(x, h / 2, z + j, w + 0.07, h - 0.18, 0.11, col)
      for (let side of [-1, 1]) {
        for (let j of [-0.37, -0.12, 0.12, 0.37]) {
          const px = x + j * w,
            pz = z + side * (d / 2 + 0.069)
          b(px, h * 0.5, pz, 0.036, h * 0.9, 0.04, 0xacb0ad, rod)
          for (let y of [0.32, 1.17, h - 0.32]) b(px, y, pz, 0.09, 0.082, 0.06, ink)
        }
        for (let j of [-1, 1]) b(x + j * (w / 2 - 0.048), h / 2, z + (side * d) / 2, 0.098, h, 0.1, steel)
      }
      for (let j of [0.12, h - 0.12]) b(x, j, z, w + 0.14, 0.12, d + 0.14, steel)
    } else if (type === 'crate') {
      for (let j of [-1, 1]) {
        b(x + j * w * 0.36, h / 2, z, 0.12, h, d + 0.04, steel)
        b(x, h / 2, z + j * d * 0.36, w + 0.04, h, 0.12, steel)
      }
      b(x, h * 0.72, z, w + 0.055, 0.09, d + 0.055, amber)
    } else {
      b(x, 0.24, z, w + 0.08, 0.48, d + 0.08, steel)
      b(x, h - 0.2, z, w + 0.32, 0.28, d + 0.32, ink)
      b(x, h - 1, z, w + 0.04, 0.88, d + 0.04, 0x253544)
      for (let side of [-1, 1]) {
        b(x + side * (w * 0.5 + 0.035), h - 1.15, z, 0.06, 0.046, d, ash)
        for (let j = -d * 0.5 + 0.3; j < d * 0.5; j += 0.91)
          b(x + side * (w * 0.5 + 0.035), h - 1, z + j, 0.06, 0.91, 0.052, ink)
        const px = x - w * 0.5 + 0.49
        b(px, 1, z + side * (d * 0.5 + 0.065), 0.8, 2, 0.053, steel)
        b(px, 1.62, z + side * (d * 0.5 + 0.098), 0.61, 0.32, 0.03, ink)
        b(px + 0.25, 1, z + side * (d * 0.5 + 0.12), 0.14, 0.038, 0.038, ash)
        b(px, 2.13, z + side * (d * 0.5 + 0.13), 0.66, 0.05, 0.14, 0xffe4a5, cube, 0, 0, 0, false)
      }
      for (let j = -w / 2; j <= w / 2; j += 1) b(x + j, h - 1, z, 0.072, 0.92, d + 0.085, ash)
      b(x, h - 1.52, z, w + 0.11, 0.1, d + 0.11, 0x6e6e6a)
      for (const s of [-1, 1]) {
        const doorH = Math.min(3.02, h - 1.57)
        place(
          'rollershutter_door',
          x + s * (w / 2 + 0.13),
          0,
          z,
          Math.min(3, d * 0.82),
          doorH,
          0.235,
          (-s * Math.PI) / 2,
        )
        for (let dy = 0.1; dy < doorH; dy += 0.109)
          b(x + s * (w / 2 + 0.16), dy, z, 0.064, 0.094, Math.min(2.86, d * 0.76), 0x697174)
        for (let t of [-1, 1])
          b(x + s * (w / 2 + 0.16), doorH / 2, z + t * Math.min(1.46, d * 0.384), 0.13, doorH, 0.11, 0x41484a)
        const slope = 0.37
        const span = (w * 0.5 + 0.37) / Math.cos(slope)
        const top = h + span * 0.5 * Math.sin(slope)
        b(
          x + s * (w * 0.25 + 0.185),
          top,
          z,
          span,
          0.14,
          d + 0.62,
          region === 0 ? ice : 0x4c545c,
          cube,
          0,
          0,
          -s * slope,
        )
        for (let k = -d / 2 - 0.24; k <= d / 2 + 0.24; k += 0.4)
          b(x + s * (w * 0.25 + 0.185), top + 0.076, z + k, span, 0.052, 0.035, ash, cube, 0, 0, -s * slope)
        for (let i = 0; i < 12; i++) {
          const dy = ((w * 0.5 + 0.37) * Math.tan(slope)) / 12
          b(x, h + (i + 0.42) * dy, z + s * d * 0.5, (w + 0.62) * (1 - i / 12), dy + 0.01, 0.11, 0x68675f)
        }
        const px = x + s * (w * 0.5 - 0.07)
        b(px, h * 0.51, z - d / 2 - 0.1, 0.1, h, 0.1, 0x595852, rod)
        for (let j = 0.4; j < h; j += 1.1) b(px, j, z - d / 2 - 0.1, 0.13, 0.05, 0.13, ink, rod)
      }
      if (type === 'station') {
        b(x, h + 0.57, z, 0.49, 1.63, 0.5, ash)
        for (let s of [-1, 1]) {
          if (h > 4) sign(x, 2.69, z + s * (d / 2 + 0.095), x > 0 ? 'B / 02' : 'A / 01', s < 0)
          b(x + s * (w * 0.5 - 0.2), h / 2, z, 0.3, h, d + 0.16, red)
        }
        if (h > 4 && x > 0) mast(x + Math.min(w / 4, 1.8), h, z, 4.5)
      } else {
        mast(x, h, z, 10)
        for (let i = -2; i <= 2; i++) b(x + i * 0.7, 1, z, 0.29, 1.03, d + 0.08, red, cube, 0, 0, -0.4)
      }
    }
  }
  if (region === 0 && index !== 0) {
    for (let x of [-24, 24]) {
      far(x, 6, -12, 0.56, 12, 0.56, steel)
      far(x, 12, -12, 0.48, 0.5, 4, steel)
    }
    for (let i of [-1, 1]) far(0, 12, -12 + i * 1.7, 64, 0.055, 0.055, ink)
    for (let x of [-14, 8, 28]) {
      far(x, 11, -10.3, 0.13, 2, 0.13, ink)
      far(x, 9.6, -10.3, 2.4, 2.2, 1.9, red)
      far(x, 9.85, -10.3, 2.47, 0.98, 1.97, steel)
      far(x, 10.76, -10.3, 2.5, 0.16, 2, ice)
    }
  }
  scene.userData.ready = place.finish()
  bags.end()
  scene.userData.bagGeo = bagGeo
  scene.userData.bagMat = bagMat
  for (const batch of Object.values(batches)) batch.end()
  far.end()
}
// Lightweight fallback when an asset request fails.
function fallbackOperator(root) {
  let g = group(root),
    b = pack(g),
    legs = []
  const cloth = 0x585b50,
    armor = 0x333632
  b(0, 1.08, 0, 0.54, 0.81, 0.39, cloth, orb)
  b(0, 1.17, -0.075, 0.44, 0.49, 0.29, armor)
  b(0, 1.45, -0.02, 0.21, 0.23, 0.22, ink, rod)
  b(0, 1.633, -0.045, 0.307, 0.39, 0.322, ink, orb)
  b(0, 1.722, -0.008, 0.354, 0.266, 0.388, cloth, orb)
  b(0, 1.705, -0.026, 0.354, 0.058, 0.389, armor, rod)
  b(0, 1.65, -0.182, 0.28, 0.09, 0.088, 0xb24b24, orb)
  b(0, 1.54, -0.179, 0.177, 0.146, 0.113, armor, orb)
  b(0, 1.13, 0.19, 0.41, 0.56, 0.239, armor)
  b(0, 1.18, 0.309, 0.28, 0.082, 0.018, red)
  b(-0.181, 1.433, 0.23, 0.014, 0.45, 0.014, ink)
  b(0, 0.888, 0, 0.519, 0.097, 0.374, ink)
  for (let j = -1; j <= 1; j++) {
    b(j * 0.133, 1.087, -0.24, 0.115, 0.201, 0.09, cloth)
    b(j * 0.133, 1.127, -0.29, 0.111, 0.046, 0.018, armor)
  }
  for (let s of [-1, 1]) {
    b(s * 0.157, 1.628, 0, 0.075, 0.162, 0.126, armor, orb)
    b(s * 0.236, 1.32, -0.042, 0.217, 0.244, 0.241, cloth, orb)
    b(s * 0.286, 1.195, -0.107, 0.177, 0.39, 0.197, cloth, orb, 0.43)
    b(s * 0.286, 1.238, -0.1, 0.192, 0.07, 0.192, red, rod, 0.43)
    b(s * 0.222 + 0.04, 1.185, -0.329, 0.142, 0.175, 0.502, armor, orb, 0.49, -s * 0.53)
    b(s * 0.112 + 0.073, 1.28, -0.494, 0.133, 0.13, 0.186, ink, orb)
    const leg = group(g),
      l = pack(leg)
    leg.position.set(0.132 * s, 0.848, 0)
    l(0, -0.19, 0, 0.228, 0.527, 0.25, cloth, orb, 0.12)
    l(0.095 * s, -0.207, 0.01, 0.074, 0.189, 0.181, armor)
    l(0, -0.539, 0, 0.196, 0.443, 0.202, cloth, orb, -0.15)
    l(0, -0.401, -0.085, 0.165, 0.208, 0.127, armor, orb)
    l(0, -0.692, 0, 0.163, 0.21, 0.179, ink, rod)
    l(0, -0.769, -0.043, 0.179, 0.137, 0.294, ink, orb)
    l(0, -0.822, -0.043, 0.156, 0.046, 0.269, ink)
    l.end()
    legs.push(leg)
  }
  b(0.095, 1.31, -0.63, 0.16, 0.19, 0.85, ink)
  b(0.095, 1.3, -1.08, 0.068, 0.07, 0.44, ash)
  b(0.095, 1.45, -0.64, 0.1, 0.13, 0.14, ink)
  b(0.095, 1.12, -0.55, 0.12, 0.26, 0.14, ink)
  b.end()
  return { g, legs }
}

// Camera-facing puffs and hot streaks share a single additive sprite map.
function flareTexture() {
  return texture(128, 128, (c) => {
    c.translate(64, 64)
    const haze = c.createRadialGradient(0, 0, 0, 0, 0, 64)
    haze.addColorStop(0, '#fffffb')
    haze.addColorStop(0.13, '#fff0b8')
    haze.addColorStop(0.31, '#ffab4299')
    haze.addColorStop(0.68, '#ff660e28')
    haze.addColorStop(1, '#ff610000')
    c.fillStyle = haze
    c.fillRect(-64, -64, 128, 128)
    c.fillStyle = '#ffdb9188'
    for (let i = 0; i < 12; i++) {
      c.rotate(2.4)
      c.beginPath()
      c.moveTo(-3, 1)
      c.lineTo(0, -24 - ((i * 23) % 38))
      c.lineTo(4, 2)
      c.fill()
    }
  })
}
function flashSprite(map) {
  return new T.Sprite(
    new T.SpriteMaterial({ map, transparent: true, depthWrite: false, blending: T.AdditiveBlending }),
  )
}

function opponents(scene, mobile, puffMap, flare) {
  const shadowMat = new T.MeshBasicMaterial({
    color: 0x1b100b,
    map: puffMap,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
  })
  const shadowGeo = new T.PlaneGeometry(1.43, 0.97).rotateX(-Math.PI / 2)
  const marker = new T.PlaneGeometry(0.105, 0.105)
  const slots = Array.from({ length: 7 }, () => {
    const g = group(scene)
    g.visible = false
    const tag = new T.Mesh(marker, new T.MeshBasicMaterial({ side: T.DoubleSide }))
    tag.position.y = 2.075
    const contact = new T.Mesh(shadowGeo, shadowMat)
    contact.position.y = 0.013
    const glow = flashSprite(flare)
    glow.visible = false
    g.add(tag, contact)
    return { g, tag, glow }
  })
  const fallback = () => {
    for (const slot of slots) {
      slot.simple = fallbackOperator(slot.g)
      if (mobile)
        slot.simple.g.traverse((node) => {
          node.castShadow = false
        })
      slot.g.add(slot.glow)
      slot.glow.position.set(0.095, 1.3, -1.33)
    }
  }
  const loading = loadOperators()
  if (!loading) fallback()
  else
    slots.ready = loading.then(
      (source) => {
        slots.forEach((slot, i) => {
          slot.actor = poseOperator(slot.g, source, i, mobile)
          slot.actor.weapon.add(slot.glow)
        })
      },
      (error) => {
        console.warn('Using backup character geometry', error)
        fallback()
      },
    )
  return slots
}
export function createView(canvas, mobile) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: !mobile, alpha: false })
  renderer.autoClear = false
  renderer.shadowMap.enabled = true
  // Phones refresh the static shadow atlas once per map and after the models arrive.
  renderer.shadowMap.autoUpdate = !mobile
  renderer.shadowMap.type = T.PCFSoftShadowMap
  let scene = new T.Scene(),
    hands = new T.Scene(),
    camera = new T.PerspectiveCamera(72, 1, 0.035, 160),
    cam2 = new T.PerspectiveCamera(60, 1, 0.02, 5)
  const compose = lighting(renderer, mobile, camera)
  let sunWeight = 1
  const sun = light(scene, true)
  if (mobile) sun.shadow.mapSize.set(1024, 1024)
  const key = light(hands, false)
  key.position.set(-2, 4, 3)
  key.intensity = 2.1
  let arena
  function setMap(index) {
    if (arena?.name === String(index)) return
    if (arena) {
      scene.remove(arena)
      unload(arena)
    }
    sunWeight = -1
    arena = group(scene)
    arena.name = String(index)
    world(arena, index, mobile)
    const loaded = arena
    const curtain = document.getElementById('loading')
    curtain.textContent = 'Deploying  /  ' + maps[index].name
    curtain.hidden = false
    const reveal = () => {
      if (loaded === arena) curtain.hidden = true
    }
    if (arena.userData.ready) {
      const timeout = setTimeout(reveal, 7000)
      Promise.all([arena.userData.ready, models.ready]).then(() => {
        clearTimeout(timeout)
        reveal()
      })
    } else reveal()
    if (mobile) {
      renderer.shadowMap.needsUpdate = true
      loaded.userData.ready?.then(() => {
        if (loaded === arena) renderer.shadowMap.needsUpdate = true
      })
    }
    const region = maps[index].region
    sun.position.set(28, 28, index === 0 ? -17 : 14)
    sun.intensity = [3.6, 3.2, 1.15, 2.45, 3.5][region]
    sun.color.setHex([0xffebd2, 0xffd49c, 0xffbb8e, 0xffedbd, 0xffedd5][region])
    if (index === REDOUBT) {
      sun.position.set(-28, 26, 20)
      sun.intensity = 4.25
      sun.color.setHex(0xffe2b6)
    }
    scene.background = arena.background
    scene.environment = hands.environment = arena.userData.reflection
    hands.environmentIntensity = 1.4
    scene.environmentIntensity = 0.43
    // Match the direction of the photographed sun to the shadow cast by the key.
    scene.backgroundRotation.y = index === REDOUBT ? -1.89 : 0.6
    scene.environmentRotation.y = scene.backgroundRotation.y
    scene.backgroundIntensity = index === REDOUBT ? 1.38 : 1
    scene.fog = arena.fog
  }
  const muzzle = new T.PointLight(0xffac49, 0, 3)
  muzzle.position.set(0, 0.18, -1.36)
  hands.add(muzzle)
  const weapons = []
  // A fixed-size pool keeps dust impacts allocation-free during sustained fire.
  const puffMap = texture(64, 64, (c) => {
    const grad = c.createRadialGradient(32, 32, 0, 32, 32, 32)
    grad.addColorStop(0, 'rgba(255,255,255,.8)')
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    c.fillStyle = grad
    c.fillRect(0, 0, 64, 64)
  })
  const flare = flareTexture()
  const models = opponents(scene, mobile, puffMap, flare)
  const impacts = Array.from({ length: mobile ? 8 : 18 }, () => {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({ map: puffMap, transparent: true, depthWrite: false, color: 0xe3d6be }),
    )
    sprite.visible = false
    scene.add(sprite)
    return sprite
  })
  const lines = Array.from({ length: 18 }, () => {
    const geom = new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()])
    const m = new T.Line(geom, new T.LineBasicMaterial({ color: 0xff9528, transparent: true }))
    m.frustumCulled = false
    m.visible = false
    scene.add(m)
    return m
  })
  let quality = 1,
    frames = 0,
    seconds = 0
  function resize() {
    renderer.setPixelRatio(
      quality *
        Math.min(
          devicePixelRatio,
          mobile ? 1.45 : 1.65,
          Math.sqrt((mobile ? 1100000 : 2400000) / (innerWidth * innerHeight)),
        ),
    )
    renderer.setSize(innerWidth, innerHeight, false)
    cam2.aspect = camera.aspect = innerWidth / innerHeight
    cam2.updateProjectionMatrix()
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)
  const brass = casings(hands)
  let aimTime = 0,
    life,
    lastGun,
    phase = 0,
    sprint = 0,
    sway = 0,
    previousYaw = 0,
    kick = 0
  function shot(p, e, mine) {
    if (mine && !e.extra) {
      kick = 1
      if (weapons[e.gun]) brass.eject(weapons[e.gun].g, guns[e.gun].type)
    }
    if (!e.hit && e.y < 8) {
      const puff = impacts[e.n % impacts.length]
      puff.visible = true
      puff.position.set(e.x + (p.x - e.x) * 0.018, e.y + 0.05, e.z + (p.z - e.z) * 0.018)
      puff.material.opacity = 0.77
      puff.scale.setScalar(0.17)
    }
    let l = lines[e.n % lines.length]
    let a = l.geometry.attributes.position
    a.setXYZ(
      0,
      p.x + 0.74 * Math.sin(p.yaw) + 0.14 * Math.cos(p.yaw),
      1.32,
      p.z - 0.74 * Math.cos(p.yaw) + 0.14 * Math.sin(p.yaw),
    )
    a.setXYZ(1, e.x, e.y, e.z)
    a.needsUpdate = true
    l.material.opacity = 1
    l.visible = true
  }
  function draw(g, me, i, dt) {
    setMap(g.map)
    if (arena.userData.flags) for (const flag of arena.userData.flags) flag.value += dt
    if (arena.userData.dish)
      arena.userData.dish.rotation.y = 2.48 + Math.sin(performance.now() * 0.00028) * 0.61
    if (dt > 0) {
      frames++
      seconds += dt
      if (seconds > 2.5) {
        const fps = frames / seconds
        const adjusted = clamp(quality + (fps < 31 ? -0.12 : fps > 54 ? 0.06 : 0), 0.63, 1)
        if (adjusted !== quality) {
          quality = adjusted
          resize()
        }
        frames = seconds = 0
      }
    }
    let accel = 1 - Math.exp(-dt * 17),
      speed = Math.min(1, Math.hypot(i.a, i.f))
    if (life !== me.life || lastGun !== me.gun || !me.hp) {
      aimTime = 0
      life = me.life
      lastGun = me.gun
    }
    const {
      time,
      blend: zoom,
      focus,
      arc,
      settle,
    } = shoulder(aimTime, guns[me.gun], i.ads && !me.reloading && me.hp, dt)
    aimTime = time
    sprint += ((i.run && !i.ads && !i.fire && !me.reloading ? speed : 0) - sprint) * accel
    sway += (clamp(angle(me.yaw - previousYaw), -0.1, 0.1) - sway) * accel
    previousYaw = me.yaw
    phase += speed * dt * (i.run ? 15 : 10)
    const baseFov = innerWidth < innerHeight ? 88 : 73
    camera.fov = baseFov + (guns[me.gun].zoom - 73) * focus + 4 * sprint * (1 - zoom)
    camera.updateProjectionMatrix()
    camera.position.set(me.x, me.hp ? EYE + Math.sin(phase * 2) * speed * 0.02 : 0.54, me.z)
    camera.rotation.set(me.pitch + kick * 0.014, -me.yaw, 0, 'YXZ')
    let j = 0
    for (let p of g.players) {
      if (p === me) continue
      const { g: m, actor, simple, glow, tag } = models[j++]
      const jump = m.userData.id !== p.id || m.userData.life !== p.life
      const dx = (p.x - m.position.x) * (jump ? 1 : accel)
      const dz = (p.z - m.position.z) * (jump ? 1 : accel)
      m.position.x += dx
      m.position.z += dz
      m.rotation.y += angle(-p.yaw - m.rotation.y) * (jump ? 1 : accel)
      m.visible = p.hp > 0 || (!!actor && !actor.fallen && !jump)
      if (actor && m.visible) {
        actor.update(g, p, dt, dx, dz, jump)
        glow.position.set(0, 0.012, actor.weapon.userData.muzzle)
      } else if (simple) {
        const moving = Math.hypot(dx, dz) > 0.008
        simple.legs[0].rotation.x = moving ? Math.sin(performance.now() * 0.014) * 0.6 : 0
        simple.legs[1].rotation.x = -simple.legs[0].rotation.x
      }
      if (!jump && m.userData.shots !== p.shots) {
        m.userData.flash = 0.061
        glow.material.rotation = Math.random() * Math.PI
        glow.scale.setScalar(0.46 + Math.random() * 0.32)
      }
      glow.visible = p.hp > 0 && !jump && m.userData.flash > 0
      m.userData.flash = glow.visible ? m.userData.flash - dt : 0
      m.userData.shots = p.shots
      tag.visible = p.hp > 0 && sight(me, p)
      tag.material.color.setHex(p.shield ? 0x50edff : 0xff4516)
      // Remove the parent's yaw before billboarding so the marker stays legible.
      tag.quaternion.copy(m.quaternion).invert().multiply(camera.quaternion)
      tag.rotateZ(Math.PI / 4)
      m.userData.id = p.id
      m.userData.life = p.life
    }
    while (j < models.length) models[j++].g.visible = false
    for (const puff of impacts)
      if (puff.visible) {
        puff.material.opacity -= dt * 2.1
        puff.position.y += dt * 0.63
        puff.scale.setScalar(0.18 + (0.77 - puff.material.opacity) * 0.96)
        if (puff.material.opacity <= 0) puff.visible = false
      }
    for (let l of lines)
      if (l.visible) {
        l.material.opacity -= dt * 10
        if (l.material.opacity <= 0) l.visible = false
      }
    if (compose && quality > 0.72) {
      camera.updateMatrixWorld()
      compose(scene, sun)
    } else {
      renderer.clear()
      renderer.render(scene, camera)
    }
    // Keep light direction consistent between the two render passes.
    key.position.copy(sun.position).applyQuaternion(camera.quaternion.clone().invert())
    key.color.copy(sun.color)
    const lit = sunlight(me.x, me.z, sun)
    sunWeight = sunWeight < 0 ? lit : sunWeight + (lit - sunWeight) * (1 - Math.exp(-12 * dt))
    key.intensity = sun.intensity * (0.17 + 0.67 * sunWeight)
    hands.environmentRotation.y = scene.backgroundRotation.y + me.yaw

    weapons[me.gun] ??= weapon(hands, me.gun, pack, texture, false, flashSprite(flare))
    weapons.forEach(({ g }, j) => (g.visible = j === me.gun))
    const { g: w, flash, pistol, optic } = weapons[me.gun],
      bob = speed * (1 - zoom)
    w.position.set(
      (1 - zoom) * Math.min(0.203, 0.255 * camera.aspect) +
        Math.cos(phase) * bob * 0.011 +
        sway * 0.3 * (1 - zoom) -
        0.027 * arc,
      -0.272 +
        0.107 * zoom +
        0.023 * arc +
        0.004 * settle +
        Math.sin(phase * 2) * bob * 0.01 -
        0.085 * sprint * (1 - zoom) +
        0.003 * Math.sin(performance.now() * 0.002) * (1 - zoom),
      -0.408 + 0.203 * zoom - 0.04 * arc + kick * (0.052 - 0.036 * zoom),
    )
    if (pistol) {
      // Present a sidearm at arm's length, then line up its lower reflex sight.
      w.position.z -= 0.206 * (1 - zoom)
      w.position.y += 0.165 - (0.165 * optic.scale.y + optic.position.y)
    }
    w.rotation.set(
      0.081 * (1 - zoom) + kick * (0.052 - 0.032 * zoom) + 0.019 * arc - 0.008 * settle,
      0.107 * (1 - zoom) + 0.38 * sprint * (1 - zoom) - 0.023 * arc,
      -0.045 * (1 - zoom) + 0.25 * sprint * (1 - zoom) - 0.151 * arc + 0.021 * settle,
    )
    poseWeapon(weapons[me.gun], progress(g, me), kick, me.ammo)
    muzzle.intensity = kick > 0.67 ? 1.4 : 0
    flash.visible = kick > 0.67
    if (flash.visible) {
      flash.material.rotation = Math.random() * Math.PI
      flash.scale.setScalar(guns[me.gun].type === 'Pistol' ? 0.245 : 0.37)
    }
    brass.step(dt, me.hp > 0)
    kick = Math.max(0, kick - dt * 10)
    if (me.hp) {
      renderer.clearDepth()
      renderer.render(hands, cam2)
    }
  }
  return { draw, shot }
}
