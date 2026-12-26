import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { panels } from '../src/receiver.mjs'
import { guns } from '../src/catalog.mjs'

test('every selectable weapon decodes with a receiver and room for the optic', async () => {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  for (const [index, gun] of guns.entries()) {
    const data = await readFile('src/assets/arm' + index + '.glb')
    const { scene } = await loader.parseAsync(
      data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength),
      '',
    )
    assert.ok(scene.getObjectByName('shell'), gun.name)
    if (gun.type === 'Pistol') {
      assert.ok(scene.getObjectByName('slide'), gun.name)
      assert.ok(scene.getObjectByName('feed'), gun.name)
    }
    const bounds = new T.Box3().setFromObject(scene, true)
    assert.ok(bounds.min.z < -0.3 && bounds.max.y < 0.09, gun.name)
    assert.ok(scene.children.length <= 4, gun.name)
    const stock = scene.getObjectByName('stock')
    const expected = gun.type !== 'Pistol' && gun.name !== 'Blunder'
    assert.equal(Boolean(stock), expected, gun.name)
    if (stock) {
      const body = new T.Box3().setFromObject(scene.getObjectByName('shell'), true)
      const rear = new T.Box3().setFromObject(stock, true)
      assert.ok(body.intersectsBox(rear), gun.name + ' stock joint')
      assert.ok(rear.max.z > 0.2 && rear.max.z < 0.51 && rear.max.y < 0.08, gun.name + ' cheek clearance')
      const triangles = stock.geometry.index.count / 3
      assert.ok(triangles < 7000, gun.name + ' stock triangle count')
      const feed = scene.getObjectByName('feed')
      if (feed) {
        const mag = new T.Box3().setFromObject(feed, true)
        assert.ok(mag.intersectsBox(body), gun.name + ' magazine joint')
      }
    }
    const [z, y, width, depth] = panels[index]
    const target = gun.type === 'Pistol' ? 'slide' : 'shell'
    for (const dx of [-0.4, 0, 0.4])
      for (const dy of [-0.18, 0, 0.18]) {
        const eye = new T.Vector3(-0.3, (y + width * dy) * 0.001, (z + width * dx) * 0.001)
        const ray = new T.Raycaster(eye, new T.Vector3(1, 0, 0))
        const [hit] = ray.intersectObject(scene)
        assert.equal(hit?.object.name, target, gun.name + ' plate')
        assert.ok(Math.abs(hit.point.x + depth * 0.001) < 0.0009, gun.name + ' depth')
      }
    let low = 1,
      high = 0
    scene.traverse((piece) => {
      if (!piece.isMesh) return
      for (const attr of ['position', 'color', 'normal'])
        assert.ok(piece.geometry.hasAttribute(attr), gun.name)
      const surface = piece.geometry.getAttribute('_surface')
      assert.equal(surface.count, piece.geometry.attributes.position.count)
      assert.ok(surface.normalized)
      assert.equal(surface.itemSize, 2)
      for (let j = 0; j < surface.count; j++) {
        low = Math.min(low, surface.getX(j))
        high = Math.max(high, surface.getX(j))
        const value = Math.round(surface.getY(j) * 255)
        assert.ok(value === 0 || value === 128 || value === 255)
      }
    })
    assert.ok(high - low > 0.4, gun.name + ' shadow range')
  }
})
