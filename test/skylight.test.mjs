import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { maps } from '../src/maps.mjs'
import { atlasPixel, width, depth, layers, columns, sunPosition } from '../src/sky-grid.mjs'
import { unpackSky, skyAt, directAt, shadeArena } from '../src/skylight.mjs'
import { occupancy, bake } from '../tools/sky-field.mjs'

test('all 27 arenas ship a compact sky atlas with matching dimensions', () => {
  for (const [index, map] of maps.entries()) {
    const image = readFileSync('src/assets/sky' + index + '.webp')
    assert.ok(image.length < 150 * 1024, map.name)
    assert.equal(image.toString('ascii', 8, 12), 'WEBP')
    const extended = image.toString('ascii', 12, 16) === 'VP8X'
    assert.equal(extended ? image.readUIntLE(24, 3) + 1 : image.readUInt16LE(26), width * columns)
    assert.equal(extended ? image.readUIntLE(27, 3) + 1 : image.readUInt16LE(28), (depth * layers) / columns)
    assert.ok(sunPosition(index).every(Number.isFinite), map.name)
  }
})

test('an overhang dims the lane below while its direct shadow follows the sun', () => {
  const group = new T.Group()
  const roof = new T.InstancedMesh(new T.BoxGeometry(6, 0.25, 6), new T.MeshStandardMaterial(), 1)
  roof.setMatrixAt(0, new T.Matrix4().makeTranslation(0, 3, 0))
  group.add(roof)
  const grid = occupancy(group, [2, 1, 0])
  const field = bake(grid, 8)
  const rgba = new Uint8Array(width * depth * layers * 4)
  for (let y = 0; y < layers; y++)
    for (let z = 0; z < depth; z++)
      for (let x = 0; x < width; x++) {
        rgba[4 * atlasPixel(x, z, y)] = Math.round((1 - field[(y * depth + z) * width + x]) * 255)
      }
  const volume = new T.Data3DTexture(unpackSky(rgba), width, depth, layers)
  assert.equal(directAt(volume, -4, 0), undefined)
  volume.userData.ready = true
  assert.equal(directAt(volume, -4, 0), 0)
  assert.equal(directAt(volume, 4, 0), 1)
  assert.ok(skyAt(volume, 0, 0) < 0.7)
  assert.ok(skyAt(volume, 12, 0) > 0.95)
  assert.equal(skyAt(volume, 0, 0, 22), 1)
  assert.ok(Math.abs(skyAt(volume, 0, 0) - skyAt(volume, 0.001, 0)) < 0.005)
  assert.equal(skyAt(undefined, 0, 0), 1)
  assert.equal(skyAt(volume, 60, 0), 1)
})

test('cached meshes and late props retain their original shader and use only the current volume', () => {
  const source = new T.MeshStandardMaterial()
  source.onBeforeCompile = (s) => {
    s.uniforms.trim = { value: 7 }
  }
  const first = new T.Group(),
    second = new T.Group()
  const a = new T.Mesh(new T.BoxGeometry(), source)
  first.add(a)
  const one = new T.Data3DTexture(),
    two = new T.Data3DTexture()
  const update = shadeArena(first, one)
  const b = new T.Mesh(a.geometry, source)
  second.add(b)
  shadeArena(second, two)
  const late = new T.Mesh(a.geometry, source)
  first.add(late)
  update()
  assert.equal(late.material, a.material)
  assert.notEqual(a.material, b.material)
  for (const [mesh, light] of [
    [a, one],
    [b, two],
  ]) {
    const shader = { fragmentShader: T.ShaderLib.standard.fragmentShader, uniforms: {} }
    mesh.material.onBeforeCompile(shader)
    assert.equal(shader.uniforms.skyLightGrid.value, light)
    assert.equal(shader.uniforms.trim.value, 7)
    assert.equal(shader.fragmentShader.split('uniform highp sampler3D skyLightGrid').length, 2)
  }
})
