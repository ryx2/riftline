import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Texture } from 'three'
import { skyline } from '../src/skyline.mjs'
import { panorama } from '../src/materials.mjs'

function district(index, paint) {
  const arena = new Group(),
    mirror = new Group()
  const canvas = (w, h, draw) => {
    assert.equal(w, 1024)
    assert.equal(h, 1024)
    if (paint) draw({ fillRect() {} })
    return new Texture()
  }
  skyline(arena, mirror, canvas, index, 0xff794e)
  assert.equal(arena.children.length, 1)
  assert.equal(mirror.children.length, 1)
  const tower = arena.children[0]
  assert.equal(mirror.children[0].geometry, tower.geometry)
  assert.equal(mirror.children[0].material, tower.material)
  return tower.geometry
}

test('city silhouettes use one shared batch, stay outside play, and fit the camera and atlas', () => {
  for (let i = 11; i <= 15; i++) {
    const g = district(i, true)
    const { position, uv } = g.attributes
    assert.ok(g.index.count / 3 < 5000)
    assert.ok(uv.array.every((t) => t >= 0 && t <= 1))
    assert.ok(position.array.every(Number.isFinite))
    for (let j = 0; j < position.count; j++) {
      const x = Math.abs(position.getX(j)),
        y = position.getY(j),
        z = Math.abs(position.getZ(j))
      assert.ok(x > 27 || z > 22)
      assert.ok(Math.hypot(x + 22, y, z + 17) < 160)
    }
    assert.deepEqual(position.array, district(i, false).attributes.position.array)
  }
})
test('leaving Metro restores the full sky panorama', () => {
  const scene = new Group()
  scene.backgroundRotation = scene.rotation
  const setSky = panorama(scene)
  const { uniforms } = scene.children[0].material
  setSky(new Texture(), true)
  assert.equal(uniforms.city.value, true)
  setSky(new Texture())
  assert.equal(uniforms.city.value, false)
})
