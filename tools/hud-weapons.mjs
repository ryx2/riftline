// Run after rebuilding remote.glb. Project each player's actual equipped
// weapon including optics and magazine onto a small transparent HUD tile.
import { readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright-core'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { guns } from '../src/catalog.mjs'
import { remoteWeapons } from '../src/operator.mjs'

const file = readFileSync('src/assets/remote.glb')
const { scene } = await new GLTFLoader()
  .setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '')
const models = remoteWeapons(scene)
const projected = guns.map((gun) => {
  const { geo } = models.get(gun.name)
  geo.computeBoundingBox()
  const { min, max } = geo.boundingBox
  const pos = geo.attributes.position
  const scale = Math.min(244 / (max.z - min.z), 78 / (max.y - min.y))
  const triangles = []
  const x = (i) => 128 + (pos.getZ(i) - (min.z + max.z) / 2) * scale
  const y = (i) => 44 - (pos.getY(i) - (min.y + max.y) / 2) * scale
  for (let j = 0; j < geo.index.count; j += 3) {
    const [a, b, c] = geo.index.array.subarray(j, j + 3)
    const area = (x(b) - x(a)) * (y(c) - y(a)) - (x(c) - x(a)) * (y(b) - y(a))
    if (Math.abs(area) < 0.0001) continue
    for (const i of area > 0 ? [a, b, c] : [a, c, b]) triangles.push(x(i), y(i))
  }
  return triangles
})
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--mute-audio'] })
try {
  const page = await browser.newPage()
  const image = await page.evaluate((data) => {
    const canvas = document.createElement('canvas')
    canvas.width = 4 * 256
    canvas.height = Math.ceil(data.length / 4) * 88
    const c = canvas.getContext('2d')
    c.fillStyle = c.strokeStyle = 'white'
    c.lineJoin = 'round'
    c.lineWidth = 1.5
    for (const [i, points] of data.entries()) {
      c.setTransform(1, 0, 0, 1, (i % 4) * 256, Math.floor(i / 4) * 88)
      c.beginPath()
      for (let j = 0; j < points.length; j += 6) {
        c.moveTo(points[j], points[j + 1])
        c.lineTo(points[j + 2], points[j + 3])
        c.lineTo(points[j + 4], points[j + 5])
        c.closePath()
      }
      c.fill()
      c.stroke()
      const rgba = c.getImageData((i % 4) * 256, Math.floor(i / 4) * 88, 256, 88).data
      if (rgba.filter((v, j) => j % 4 === 3 && v > 128).length < 800) throw Error('Empty weapon tile ' + i)
    }
    return canvas.toDataURL('image/webp', 0.95).split(',')[1]
  }, projected)
  writeFileSync('src/assets/hud-weapons.webp', Buffer.from(image, 'base64'))
} finally {
  await browser.close()
}
