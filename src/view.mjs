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
  rod = new T.CylinderGeometry(0.5, 0.5, 1, 10),
  orb = new T.IcosahedronGeometry(0.56, 1)
const matte = new T.MeshLambertMaterial({ flatShading: true }),
  bright = new T.MeshBasicMaterial()
function group(root) {
  let g = new T.Group()
  root.add(g)
  return g
}
// Group repeated geometry into instanced draws to reduce work on mobile GPUs.
function pack(root, shadow = true) {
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
      const mesh = new T.InstancedMesh(geo, lit ? matte : bright, list.length)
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
  scene.add(new T.HemisphereLight(0xfff9ef, 0x98b7df, 1.85))
  const sun = new T.DirectionalLight(0xffdec2, 2.25)
  sun.position.set(24, 34, 16)
  scene.add(sun)
  if (shadow) {
    sun.castShadow = true
    sun.shadow.mapSize.set(1536, 1536)
    Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 32, bottom: -32, near: 0.1, far: 100 })
    sun.shadow.normalBias = 0.025
    sun.shadow.bias = -0.00025
  }
}
function texture(w, h, paint) {
  let c = document.createElement('canvas')
  c.width = w
  c.height = h
  paint(c.getContext('2d'))
  let t = new T.CanvasTexture(c)
  t.colorSpace = T.SRGBColorSpace
  return t
}
function world(scene) {
  let seed = 42
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  scene.background = texture(4, 512, (c) => {
    let grad = c.createLinearGradient(0, 0, 0, 512)
    for (let [a, col] of [
      [0, '#367ca8'],
      [0.35, '#95c9df'],
      [0.55, '#ffdab2'],
      [1, '#f18c60'],
    ])
      grad.addColorStop(a, col)
    c.fillStyle = grad
    c.fillRect(0, 0, 4, 512)
  })
  scene.fog = new T.FogExp2(0xb5cede, 0.014)
  let b = pack(scene),
    far = pack(scene, false)
  b(0, -0.26, 0, 70, 0.5, 65, 0xcbdced)
  for (let i = 0; i < 600; i++) {
    let x = rand() * 44 - 22,
      z = rand() * 34 - 17
    b(
      x,
      -0.011,
      z,
      0.02 + rand() * 0.22,
      0.008,
      rand() * 1.3,
      rand() < 0.45 ? 0xb7cbdd : 0xe0edf7,
      cube,
      0,
      0.52,
    )
  }
  for (let i = 0; i < 38; i++) {
    let a = i * 2.4,
      r = 49 + rand() * 32,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r,
      h = 10 + rand() * 32,
      w = 22 + rand() * 38
    far(x, h * 0.5 - 4, z, w, h, w, i % 2 ? 0x344961 : 0x51617a, cone, 0, a)
    far(x, h * 0.805 - 4, z, w * 0.405, h * 0.406, w * 0.405, ice, cone, 0, a)
  }
  for (let i = 0; i < 140; i++) {
    let a = rand() * 6.283,
      r = 30 + rand() * 18,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r,
      h = 3 + rand() * 10
    far(x, h * 0.3, z, 0.38, h * 0.6, 0.38, steel)
    for (let j = 0; j < 3; j++) {
      let w = h * (0.44 - 0.08 * j)
      far(x, h * (0.42 + 0.205 * j), z, w, h * 0.49, w, 0x153447, cone)
      far(x, h * (0.46 + 0.205 * j), z, w * 0.83, h * 0.44, w * 0.83, 0xc3d6e4, cone)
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
  for (let { x, z, w, d, h, type } of blocks) {
    let col = { wall: ash, station: 0xa6b8c8, red: 0xb53d20, blue: 0x255471, relay: steel, crate: 0x776958 }[
      type
    ]
    b(x, h / 2, z, w, h, d, col)
    b(x, h + 0.045, z, w + 0.08, 0.09, d + 0.08, ice)
    if (type === 'wall') {
      b(x, 2.7, z, w + 0.02, 0.26, d + 0.02, red)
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
      for (let j = -w / 2 + 0.16; j < w / 2; j += 0.32) b(x + j, h / 2, z, 0.11, h - 0.18, d + 0.07, col)
      for (let j = -d / 2 + 0.16; j < d / 2; j += 0.32) b(x, h / 2, z + j, w + 0.07, h - 0.18, 0.11, col)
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
      b(x, h - 1, z, w + 0.04, 0.88, d + 0.04, steel)
      for (let j = -w / 2; j <= w / 2; j += 1) b(x + j, h - 1, z, 0.072, 0.92, d + 0.085, ash)
      b(x, h - 1.52, z, w + 0.11, 0.18, d + 0.11, red)
      if (type === 'station') {
        b(x, h + 0.58, z, 2.5, 1.1, 1.7, ash)
        for (let s of [-1, 1]) {
          if (h > 4) sign(x, 1.65, z + s * (d / 2 + 0.025), x > 0 ? 'B / 02' : 'A / 01', s < 0)
          b(x + s * (w * 0.5 - 0.2), h / 2, z, 0.3, h, d + 0.16, red)
        }
        if (h > 4) mast(x + 1.8, h, z, 6)
      } else {
        mast(x, h, z, 10)
        for (let i = -2; i <= 2; i++) b(x + i * 0.7, 1, z, 0.29, 1.03, d + 0.08, red, cube, 0, 0, -0.4)
      }
    }
  }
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
  b.end()
  far.end()
}
function ranger(root) {
  let g = group(root),
    b = pack(g),
    legs = []
  b(0, 1.11, 0, 0.68, 0.71, 0.42, 0xd1deeb)
  b(0, 1.13, 0, 0.55, 0.56, 0.52, steel)
  b(0, 1.55, 0, 0.4, 0.42, 0.4, ink)
  b(0, 1.76, 0.015, 0.51, 0.31, 0.51, ice, orb)
  b(0, 1.624, -0.19, 0.425, 0.15, 0.13, 0xff5c16, cube, 0, 0, 0, false)
  b(0, 1.1, 0.28, 0.48, 0.68, 0.24, ash)
  b(-0.22, 1.48, 0.3, 0.03, 0.48, 0.03, ink)
  for (let s of [-1, 1]) {
    b(s * 0.344, 1.29, -0.12, 0.222, 0.31, 0.49, red)
    b(s * 0.244, 1.19, -0.38, 0.193, 0.23, 0.52, steel, cube, 0, -s * 0.5)
    let leg = group(g),
      l = pack(leg)
    leg.position.set(0.177 * s, 0.84, 0)
    l(0, -0.34, 0, 0.27, 0.72, 0.31, ash)
    l(0, -0.7, -0.05, 0.29, 0.23, 0.41, ink)
    l(0, -0.43, -0.14, 0.21, 0.2, 0.12, steel)
    l.end()
    legs.push(leg)
  }
  b(0.095, 1.31, -0.63, 0.16, 0.19, 0.85, ink)
  b(0.095, 1.3, -1.08, 0.068, 0.07, 0.44, ash)
  b(0.095, 1.45, -0.64, 0.1, 0.13, 0.14, ink)
  b(0.095, 1.12, -0.55, 0.12, 0.26, 0.14, ink)
  b.end()
  const tag = new T.Mesh(
    new T.PlaneGeometry(0.38, 0.19),
    new T.MeshBasicMaterial({ color: 0xff4618, side: T.DoubleSide }),
  )
  tag.position.y = 2.2
  g.add(tag)
  const glow = new T.Mesh(orb, new T.MeshBasicMaterial({ color: 0xffca39 }))
  glow.position.set(0.095, 1.3, -1.33)
  glow.scale.set(0.2, 0.2, 0.44)
  g.add(glow)
  return { g, legs, tag, glow }
}
function weapon(root, index) {
  const g = group(root),
    b = pack(g, false),
    len = [0.76, 0.57, 0.93][index],
    c = [0xd84b1b, 0x3691a0, 0xe9ac3f][index]
  const barrel = (y, z, d, r, color) => b(0, y, z, r, d, r, color, rod, Math.PI / 2)
  barrel(0.005, -len, 0.44, 0.059, ink)
  barrel(0.005, -len - 0.21, 0.115, 0.074, ash)
  b(0, 0, -len * 0.6, 0.113, 0.117, len * 0.77, steel)
  b(0, -0.012, -0.18, 0.157, 0.165, 0.34, ink)
  b(0, 0.04, -0.205, 0.16, 0.079, 0.39, ash)
  b(0, -0.006, -0.043, 0.15, 0.144, 0.105, steel)
  b(0, -0.043, -0.09, 0.155, 0.042, 0.15, c)
  b(0, -0.16, -0.29, 0.092, 0.27, 0.135, steel, cube, 0.14)
  b(0, 0.086, -len * 0.5, 0.102, 0.018, len, ink)
  for (let j = 0.03; j < len; j += 0.032) b(0, 0.097, -j, 0.107, 0.014, 0.018, ash)
  for (let s of [-1, 1]) {
    b(s * 0.062, 0.04, -len * 0.71, 0.013, 0.036, len * 0.37, c)
    for (let j = 0.37; j < len - 0.03; j += 0.042) b(s * 0.063, -0.013, -j, 0.012, 0.039, 0.024, ink)
    b(s * 0.054, 0.163, -0.235, 0.014, 0.12, 0.067, ink)
    b(s * 0.055, 0.185, -0.199, 0.01, 0.024, 0.006, c)
  }
  b(0, 0.214, -0.235, 0.12, 0.014, 0.067, ink)
  b(0, 0.116, -0.235, 0.132, 0.03, 0.09, steel)
  b(0, 0.165, -0.234, 0.004, 0.004, 0.004, 0xff4500, orb, 0, 0, 0, false)
  b(-0.16, -0.21, -0.24, 0.14, 0.15, 0.49, ash, cube, 0.42, 0.45)
  b(-0.087, -0.085, -0.44, 0.145, 0.15, 0.2, ink, orb)
  b(0.03, -0.194, -0.037, 0.155, 0.187, 0.29, steel, cube, -0.51)
  b.end()
  let flash = new T.Mesh(cone, new T.MeshBasicMaterial({ color: 0xffc253 }))
  flash.position.set(0, 0, -len - 0.37)
  flash.rotation.x = -Math.PI / 2
  flash.scale.set(0.17, 0.28, 0.17)
  g.add(flash)
  return { g, flash }
}
export function createView(canvas, mobile) {
  const renderer = new T.WebGLRenderer({ canvas, antialias: !mobile, alpha: false })
  renderer.autoClear = false
  renderer.shadowMap.enabled = !mobile
  renderer.shadowMap.type = T.PCFShadowMap
  let scene = new T.Scene(),
    hands = new T.Scene(),
    camera = new T.PerspectiveCamera(72, 1, 0.035, 160),
    cam2 = new T.PerspectiveCamera(60, 1, 0.02, 5)
  light(scene, !mobile)
  light(hands, false)
  world(scene)
  const models = Array.from({ length: 7 }, () => ranger(scene)),
    weapons = guns.map((_, i) => weapon(hands, i))
  const lines = Array.from({ length: 18 }, () => {
    const geom = new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()])
    const m = new T.Line(geom, new T.LineBasicMaterial({ color: 0xff9528, transparent: true }))
    m.frustumCulled = false
    m.visible = false
    scene.add(m)
    return m
  })
  function resize() {
    renderer.setPixelRatio(
      Math.min(devicePixelRatio, mobile ? 1.35 : 1.65, Math.sqrt(2400000 / (innerWidth * innerHeight))),
    )
    renderer.setSize(innerWidth, innerHeight, false)
    cam2.aspect = camera.aspect = innerWidth / innerHeight
    cam2.updateProjectionMatrix()
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)
  let zoom = 0,
    phase = 0,
    kick = 0
  function shot(p, e, mine) {
    if (mine) kick = 1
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
    let accel = 1 - Math.exp(-dt * 17),
      speed = Math.min(1, Math.hypot(i.a, i.f))
    zoom += ((i.ads && !me.reloading ? 1 : 0) - zoom) * accel
    phase += speed * dt * (i.run ? 15 : 10)
    camera.fov = (innerWidth < innerHeight ? 88 : 73) + (guns[me.gun].zoom - 73) * zoom
    camera.updateProjectionMatrix()
    camera.position.set(me.x, me.hp ? EYE + Math.sin(phase * 2) * speed * 0.02 : 0.54, me.z)
    camera.rotation.set(me.pitch + kick * 0.014, -me.yaw, 0, 'YXZ')
    let j = 0
    for (let p of g.players) {
      if (p === me) continue
      let { g: m, legs, glow, tag } = models[j++]
      m.visible = p.hp > 0
      const jump = m.userData.id !== p.id || m.userData.life !== p.life
      let moving = Math.hypot(p.x - m.position.x, p.z - m.position.z) > 0.04
      m.position.lerp(new T.Vector3(p.x, 0, p.z), jump ? 1 : accel)
      m.rotation.y += angle(-p.yaw - m.rotation.y) * (jump ? 1 : accel)
      legs[0].rotation.x = moving ? Math.sin(performance.now() * 0.014) * 0.6 : 0
      legs[1].rotation.x = -legs[0].rotation.x
      glow.visible = p.cool > guns[p.gun].rate - 0.05
      tag.visible = sight(me, p)
      tag.material.color.setHex(p.shield ? 0x50edff : 0xff4516)
      tag.quaternion.copy(camera.quaternion)
      tag.rotateZ(Math.PI / 4)
      tag.scale.set(0.42, 0.84, 1)
      m.userData.id = p.id
      m.userData.life = p.life
    }
    while (j < models.length) models[j++].g.visible = false
    for (let l of lines)
      if (l.visible) {
        l.material.opacity -= dt * 10
        if (l.material.opacity <= 0) l.visible = false
      }
    renderer.clear()
    renderer.render(scene, camera)
    weapons.forEach(({ g }, j) => (g.visible = j === me.gun))
    const { g: w, flash } = weapons[me.gun],
      bob = speed * (1 - zoom),
      rl = Math.sin((Math.PI * me.reloading) / guns[me.gun].reload)
    w.position.set(
      (1 - zoom) * Math.min(0.218, 0.27 * camera.aspect) + Math.cos(phase) * bob * 0.011,
      -0.225 + 0.06 * zoom + Math.sin(phase * 2) * bob * 0.01 - rl * 0.14,
      -0.31 + 0.11 * zoom + kick * 0.052,
    )
    w.rotation.set(
      0.059 * (1 - zoom) + kick * 0.052 + rl * 0.39,
      0.165 * (1 - zoom),
      -0.045 * (1 - zoom) - rl * 0.68,
    )
    flash.visible = kick > 0.67
    flash.rotation.y = Math.random() * 6
    kick = Math.max(0, kick - dt * 10)
    if (me.hp) {
      renderer.clearDepth()
      renderer.render(hands, cam2)
    }
  }
  return { draw, shot }
}
