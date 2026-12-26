import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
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
    scene.traverse((piece) => {
      if (!piece.isMesh) return
      for (const attr of ['position', 'color', 'normal'])
        assert.ok(piece.geometry.hasAttribute(attr), gun.name)
    })
  }
})
