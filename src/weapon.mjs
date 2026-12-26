import { sight } from './optics.mjs'
import { mount } from './armaments.mjs'
import { fieldKit } from './field-kit.mjs'
import { finish } from './finishes.mjs'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { guns } from './catalog.mjs'

const bevel = new RoundedBoxGeometry(1, 1, 1, 2, 0.085)
const body = new T.CylinderGeometry(0.5, 0.5, 1, 32)
const chrome = 0x727577,
  steel = 0x353b42,
  black = 0x161a1e,
  gray = 0x44474a
const machined = finish()
const pi = Math.PI

export function weapon(root, index, pack, texture, display = false, flash, lighting) {
  const g = new T.Group()
  root.add(g)
  const { type, len, color: c, name } = guns[index]
  const pistol = type === 'Pistol',
    scope = type === 'Sniper' || type === 'DMR'
  const fallback = new T.Group()
  g.add(fallback)
  const metal = pack(fallback, false, machined)
  const block = (x, y, z, w, h, d, col, rx = 0, ry = 0, rz = 0) =>
    metal(x, y, z, w, h, d, col, bevel, rx, ry, rz)
  const barrel = (y, z, d, r, color) => metal(0, y, z, r, d, r, color, body, pi / 2)
  const finishColor = [0x81725b, 0x40484a, 0x555d43, 0x2b3235, 0x5c4535, 0x4a5142, 0x969690][index % 7]
  const base = pistol ? 0.097 : 0.13
  barrel(0.005, -len, 0.44, 0.047, black)
  barrel(0.005, -len - 0.21, 0.115, 0.066, steel)
  for (let j = 0; j < 4; j++) barrel(0.005, -len - 0.16 - j * 0.025, 0.011, 0.068, black)
  block(0, 0.003, -len * 0.6, 0.105, 0.121, len * 0.77, finishColor)
  block(0, -0.006, -0.172, base, 0.138, 0.36, black)
  block(0, 0.035, -0.175, base + 0.009, 0.084, 0.38, finishColor)
  block(0, -0.006, -0.043, base + 0.003, 0.138, 0.105, steel)
  const magazine = new T.Group(),
    action = new T.Group()
  g.add(magazine, action)
  const feed = pack(magazine, false, machined)
  const part = (x, y, z, w, h, d, col, rx = 0) => feed(x, y, z, w, h, d, col, bevel, rx)
  if (type === 'Shotgun') {
    if (!display) {
      feed(0, 0, 0, 0.044, 0.12, 0.044, 0x912510, body, pi / 2)
      feed(0, 0, 0.051, 0.046, 0.029, 0.046, 0xdbad55, body, pi / 2)
      feed(0, 0, 0.068, 0.049, 0.006, 0.049, 0xc7994c, body, pi / 2)
      feed(0, 0, 0.072, 0.016, 0.003, 0.016, chrome, body, pi / 2)
    }
    magazine.visible = false
  } else if (pistol) {
    part(0, -0.181, -0.009, 0.08, 0.252, 0.096, steel, -0.264)
    part(0, -0.307, 0.024, 0.1, 0.03, 0.126, gray, -0.264)
  } else if (type === 'LMG') {
    part(0, -0.158, -0.28, 0.25, 0.206, 0.193, 0x4b503c)
    part(0, -0.093, -0.28, 0.264, 0.038, 0.21, black)
    part(0, -0.249, -0.28, 0.261, 0.024, 0.202, gray)
    for (let j = 0; j < 5; j++) part(0, -0.176, -0.35 + j * 0.035, 0.26, 0.098, 0.013, steel)
  } else {
    const mag = type === 'SMG' ? 0.093 : 0.126
    block(0, -0.073, -0.281, 0.117, 0.072, mag + 0.033, finishColor, 0.14)
    block(0, -0.103, -0.287, 0.123, 0.017, mag + 0.047, steel, 0.14)
    part(0, -0.172, -0.29, 0.086, 0.27, mag, steel, 0.14)
    for (let side of [-1, 1])
      for (let n = -1; n <= 1; n++)
        part(side * 0.043, -0.195, -0.293 + n * mag * 0.22, 0.005, 0.162, 0.011, black, 0.14)
    part(0, -0.305, -0.31, 0.092, 0.024, mag + 0.012, black, 0.14)
    part(0, -0.248, -0.301, 0.091, 0.035, mag + 0.005, 0x6e644d, 0.14)
    for (let n = 0; n < 3; n++)
      part(0, -0.12 - n * 0.011, -0.283 - n * 0.0015, 0.089, 0.004, mag + 0.004, gray, 0.14)
    feed(0, -0.039, -0.274, 0.023, mag - 0.012, 0.023, 0xcf9e51, body, pi / 2)
  }
  feed.end()
  const moving = pack(action, false, machined)
  if (pistol) {
    moving(0, 0.033, -0.164, 0.114, 0.095, 0.378, finishColor, bevel)
    for (let i = 0; i < 7; i++) moving(0, 0.022, -0.014 * i, 0.117, 0.053, 0.006, black, bevel, -0.19)
  } else {
    block(-0.074, 0.02, -0.176, 0.007, 0.03, 0.202, black)
    moving(-0.092, 0.021, -0.225, 0.052, 0.017, 0.02, steel, bevel)
    moving(-0.119, 0.021, -0.225, 0.03, 0.042, 0.054, black, bevel, -0.31)
    for (let i = 0; i < 4; i++)
      moving(-0.134, 0.021, -0.243 + i * 0.011, 0.005, 0.033, 0.004, gray, bevel, -0.31)
  }
  moving.end()
  block(0, -0.179, -0.011, 0.091, 0.246, 0.113, black, -0.264)
  for (let n = 0; n < 8; n++)
    block(0, -0.118 - n * 0.02, -0.03 + n * 0.005, 0.094, 0.008, 0.108, gray, -0.264)
  block(0, -0.149, -0.141, 0.041, 0.016, 0.16, black)
  block(0, -0.111, -0.218, 0.041, 0.09, 0.016, black)
  block(0, -0.101, -0.123, 0.022, 0.069, 0.016, chrome, 0.23)
  if (!display && !pistol) {
    barrel(0.003, 0.08, 0.163, 0.076, black)
    for (let n = 0; n < 4; n++) barrel(0.003, 0.015 + n * 0.009, 0.004, 0.093, gray)
    block(0, 0.006, 0.161, 0.103, 0.114, 0.187, steel)
    block(0, 0.058, 0.16, 0.11, 0.028, 0.181, black)
    block(0, -0.078, 0.206, 0.099, 0.092, 0.113, black, 0.22)
    for (let n = 0; n < 6; n++) block(0, 0.004, 0.11 + n * 0.021, 0.107, 0.068, 0.009, black, -0.34)
  }
  if (display) {
    if (!pistol) {
      const reach = type === 'SMG' ? 0.308 : scope ? 0.52 : 0.445
      barrel(0.002, reach * 0.46, reach, 0.085, black)
      block(0, -0.003, reach * 0.695, 0.105, 0.126, reach * 0.59, steel)
      block(0, -0.112, reach * 0.942, 0.106, 0.191, 0.084, steel, 0.13)
      block(0, -0.091, reach, 0.112, 0.284, 0.035, black, 0.09)
      block(0, -0.126, reach * 0.756, 0.065, 0.031, reach * 0.49, gray, 0.71)
      block(0, 0.052, reach * 0.628, 0.119, 0.038, reach * 0.46, black)
      block(0, -0.027, reach * 0.656, 0.113, 0.016, reach * 0.376, c)
      if (type === 'Rifle' || type === 'SMG') {
        block(0, -0.131, -len * 0.79, 0.068, 0.174, 0.078, black, -0.17)
        for (let j = 0; j < 6; j++)
          block(0, -0.084 - j * 0.022, -len * 0.79 + 0.004 * j, 0.074, 0.008, 0.081, steel)
      }
    }
  }
  block(0, 0.082, -len * 0.5, 0.083, 0.022, len, black)
  for (let j = 0.028; j < len; j += 0.026) block(0, 0.096, -j, 0.089, 0.014, 0.017, gray)
  for (const s of [-1, 1]) {
    block(s * base * 0.52, 0.012, -0.16, 0.012, 0.062, 0.256, steel)
    block(s * base * 0.57, 0.021, -0.11, 0.007, 0.012, 0.108, black)
    block(s * 0.052, 0.043, -len * 0.71, 0.009, 0.008, len * 0.175, black)
    for (let j = 0.35; j < len - 0.03; j += 0.038)
      block(s * 0.053, 0.004, -j, 0.009, 0.041, 0.019, black, -0.3)
    for (let j of [0.05, 0.197, 0.332]) {
      metal(s * base * 0.55, -0.012, -j, 0.021, 0.017, 0.021, chrome, body, 0, 0, pi / 2)
      metal(s * base * 0.55, -0.012, -j, 0.011, 0.018, 0.011, black, body, 0, 0, pi / 2)
    }
    for (let j = 0; j < 5; j++)
      block(s * base * 0.52, 0.049, -0.042 - j * 0.014, 0.014, 0.049, 0.006, black, 0.2)
  }
  if (type === 'Shotgun') {
    barrel(-0.049, -len, 0.41, 0.05, gray)
    for (let j = 0; j < 6; j++) {
      metal(-0.078, 0.001, -0.136 - 0.031 * j, 0.026, 0.081, 0.026, 0x852e1e, body)
      metal(-0.078, 0.041, -0.136 - 0.031 * j, 0.027, 0.013, 0.027, 0xb88d4e, body)
    }
  }
  metal.end()
  const label = texture(512, 128, (ctx) => {
    ctx.fillStyle = '#d6d2bc'
    ctx.font = 'bold 58px monospace'
    ctx.fillText(name.toUpperCase(), 8, 58)
    ctx.font = '30px monospace'
    ctx.fillText('RL   /   SERIES ' + String(index + 1).padStart(2, '0'), 8, 105)
  })
  const mark = new T.Mesh(
    new T.PlaneGeometry(0.132, 0.033),
    new T.MeshBasicMaterial({ map: label, transparent: true, opacity: 0.77 }),
  )
  mark.position.set(-base * 0.57 - 0.005, 0.021, -0.255)
  mark.rotation.y = -pi / 2
  fallback.add(mark)
  const model = { g, magazine, action, flash, index, pistol, scope, ...sight(g, type, display, lighting) }
  model.ready = mount(model, fallback, display, type === 'Shotgun')
  if (display) {
    return model
  }
  // Support arm and articulated glove around the fore-end.
  const grip = pistol ? -0.275 : Math.max(-len * 0.69, -0.55)
  const rig = fieldKit(g, grip, pack, texture, machined, body, index)
  flash.position.set(0, 0.005, -len - 0.295)
  g.add(flash)
  return { ...model, grip, ...rig }
}
