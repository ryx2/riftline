import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { landscape, unload } from '../src/materials.mjs'
import { pack } from '../src/view.mjs'
import { markProfile } from '../src/patina.mjs'
import { shadeArena } from '../src/skylight.mjs'

test('cylinder grain wraps the barrel and leaves planar end caps intact', () => {
  const tube = new T.CylinderGeometry(0.5, 0.36, 1, 16)
  markProfile(tube)
  const { siteProfile, normal } = tube.attributes
  assert.equal(siteProfile.count, normal.count)
  assert.equal(siteProfile.array.filter((x) => x === 2).length, 34)
  for (let i = 0; i < normal.count; i++)
    assert.equal(siteProfile.getX(i), Math.abs(normal.getY(i)) === 1 ? 0 : 2)
  markProfile(tube)
  assert.equal(tube.attributes.siteProfile, siteProfile)
})
test('wear is confined to architectural materials and preserves batching and skylight', () => {
  const arena = new T.Group()
  const { steel, floor } = landscape(arena, 0, true)
  const beam = pack(arena, true, steel)
  for (const y of [1, 2]) beam(1, y, 2, 2, 3, 0.2, 0x338844)
  beam(2, 0, 1, 0.4, 1, 0.5, 0xffffff, new RoundedBoxGeometry())
  beam.end()
  assert.equal(arena.children.length, 2)
  const [square, round] = arena.children
  assert.equal(square.count, 2)
  assert.ok(square.geometry.attributes.siteProfile.array.every((x) => x === 1))
  assert.ok(round.geometry.attributes.siteProfile.array.every((x) => x === 0))
  const sky = new T.Data3DTexture()
  shadeArena(arena, sky)
  const shader = { ...T.ShaderLib.standard, uniforms: {} }
  square.material.onBeforeCompile(shader)
  assert.equal(shader.uniforms.skyLightGrid.value, sky)
  assert.ok(shader.uniforms.siteWear.value.isDataTexture)
  assert.match(shader.vertexShader, /uv.x\*arc/)
  assert.match(shader.fragmentShader, /sign\(vEdge.xy\)/)
  const ground = { ...T.ShaderLib.standard, uniforms: {} }
  floor.onBeforeCompile(ground)
  assert.ok(!ground.uniforms.siteWear)
  unload(arena)
})
