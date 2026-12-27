import { lightField } from '../src/air.mjs'
import { windborne } from '../src/windborne.mjs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { lumberMaterial } from '../src/sawyer.mjs'
import { panoramas } from '../src/materials.mjs'
import { maps } from '../src/maps.mjs'
import { atlasPixel, width, depth, layers, columns, sunPosition } from '../src/sky-grid.mjs'
import { unpackSky, skyAt, directAt, shadeArena } from '../src/skylight.mjs'
import { w, d, h, fixtureAt, hasLights } from '../src/fixtures.mjs'
import { illuminate } from '../tools/bake-fixtures.mjs'
import { occupancy, bake } from '../tools/sky-field.mjs'

function checkWebP(image, expectedWidth, expectedHeight) {
  assert.equal(image.toString('ascii', 8, 12), 'WEBP')
  const extended = image.toString('ascii', 12, 16) === 'VP8X'
  assert.equal(extended ? image.readUIntLE(24, 3) + 1 : image.readUInt16LE(26), expectedWidth)
  assert.equal(extended ? image.readUIntLE(27, 3) + 1 : image.readUInt16LE(28), expectedHeight)
}

test('all arenas ship a compact sky atlas with matching dimensions', () => {
  for (const [index, map] of maps.entries()) {
    const image = readFileSync('src/assets/sky' + index + '.webp')
    assert.ok(image.length < 150 * 1024, map.name)
    checkWebP(image, width * columns, (depth * layers) / columns)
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

test('the arenas with artificial lighting ship compact color volumes', () => {
  assert.deepEqual(
    [...maps.keys()].filter(hasLights),
    [0, 1, 2, 4, 5, 6, 7, 8, 10, 11, 12, 13, 14, 15, 16, 17, 18, 21, 22, 24, 26, 27],
  )
  for (const i of maps.keys()) {
    if (!hasLights(i)) continue
    const data = readFileSync('src/assets/lights' + i + '.webp')
    assert.ok(data.length < 65536, maps[i].name)
    checkWebP(data, w * 4, d * 4)
  }
})
test('fixture falloff preserves tint, fades with distance and stops behind a wall', () => {
  const root = new T.Group()
  root.add(new T.Mesh(new T.BoxGeometry(0.32, 6, 6), new T.MeshStandardMaterial()))
  const { grid } = occupancy(root, [2, 1, 0])
  const field = illuminate(grid, [[-1.4, 1.4, 0.2, 0xff8000, 0.9, 5.7]])
  const bytes = new Uint8ClampedArray(w * d * h * 4)
  for (let i = 0; i < field.length; i++) bytes[Math.floor(i / 3) * 4 + (i % 3)] = Math.sqrt(field[i]) * 255
  const volume = new T.Data3DTexture(bytes, w, d, h)
  const sample = (x) => fixtureAt(volume, x, 0.2, new T.Color())
  const hot = sample(-1.4)
  assert.ok(hot.r > 0.8 && hot.g > 0.15 && hot.g < 0.24 && hot.b === 0)
  assert.ok(sample(-3).r > 0 && sample(-3).r < hot.r * 0.3)
  assert.ok(Math.abs(sample(-1.201).r - sample(-1.199).r) < 0.002)
  assert.equal(sample(1.4).r, 0)
  assert.equal(sample(55).r, 0)
  assert.equal(fixtureAt(undefined, 1, 1, hot).getHex(), 0)
})

test('each sky has a 128-pixel CubeUV probe with all roughness bands', () => {
  for (const name of panoramas) {
    const image = readFileSync('src/assets/' + name + '_probe.webp')
    checkWebP(image, 384, 512)
    assert.ok(image.length < 64 * 1024, name)
  }
})

test('air lighting preserves timber hooks and separates both climates and resolutions in the program cache', () => {
  const keys = new Set()
  const bark = new T.Texture()
  const source = lumberMaterial(bark)
  for (const air of [
    undefined,
    lightField(true, false),
    lightField(false, false),
    lightField(true, true),
    lightField(false, true),
  ]) {
    const root = new T.Group()
    root.userData.air = air
    const mesh = new T.Mesh(new T.CylinderGeometry(), source)
    root.add(mesh)
    const refresh = shadeArena(root, new T.Data3DTexture())
    refresh()
    const shader = { ...T.ShaderLib.lambert, uniforms: {} }
    mesh.material.onBeforeCompile(shader)
    keys.add(mesh.material.customProgramCacheKey())
    assert.equal(shader.uniforms.timber.value, bark)
    assert.equal(shader.fragmentShader.split('uniform sampler2D timber').length, 2)
    assert.equal(!!shader.uniforms.sunlitAir, !!air)
    assert.equal(shader.fragmentShader.includes('texture2D(sunlitAir,'), !!air)
    air?.dispose()
  }
  assert.equal(keys.size, 5)
})

test('wind particles share one stable buffer and release the field without disposing the sun atlas', () => {
  const sun = new T.DirectionalLight()
  const atlas = (sun.shadow.map = new T.WebGLRenderTarget(16, 16))
  let released = 0
  atlas.texture.addEventListener('dispose', () => released++)
  for (const [region, mobile] of [
    [1, true],
    [1, false],
    [3, true],
    [3, false],
    [2, false],
    [0, true],
    [4, true],
  ]) {
    const root = new T.Group()
    windborne(root, sun, region, mobile)
    if (region !== 1 && region !== 3) {
      assert.equal(root.children.length, 0)
      assert.equal(root.userData.air, undefined)
      continue
    }
    assert.equal(root.children.length, 1)
    const points = root.children[0]
    const camera = new T.PerspectiveCamera(75, 2.2, 0.035, 160)
    const position = points.geometry.attributes.position
    assert.equal(position.count, mobile ? 780 : 1620)
    const version = position.version
    let target,
      disposed = 0
    const renderer = {
      getDrawingBufferSize: (v) => v.set(1688, 780),
      getRenderTarget: () => null,
      setRenderTarget: (t) => {
        target = t
      },
      render: (scene) => {
        assert.ok(target.width * target.height * 4 <= (mobile ? 82300 : 222000))
        target.addEventListener('dispose', () => disposed++)
        assert.equal(scene.children[0].material.uniforms.lightDepth.value, atlas.texture)
      },
    }
    points.geometry.addEventListener('dispose', () => disposed++)
    points.material.addEventListener('dispose', () => disposed++)
    for (const time of [-250, -248, -249]) {
      root.userData.airborne(time)
      points.onBeforeRender(renderer, root, camera)
      assert.equal(points.material.uniforms.clock.value, time)
      assert.equal(points.material.uniforms.sunDepth.value, atlas.texture)
    }
    root.userData.air.update(renderer, camera, sun)
    root.userData.air.update(renderer, camera, sun)
    assert.equal(target, null)
    assert.equal(position.version, version)
    root.userData.disposeAir()
    assert.equal(points.material.uniforms.sunDepth.value, null)
    assert.equal(disposed, 3)
    assert.equal(released, 0)
  }
  atlas.dispose()
})

test('lighting for players and weapons blends between fixture layers on ramps', () => {
  const layer = w * d * 4
  const bytes = new Uint8Array(layer * h)
  bytes.fill(255, 6 * layer, 7 * layer)
  const tex = new T.Data3DTexture(bytes, w, d, h)
  const sample = (y) => fixtureAt(tex, 7.9, 0.7, new T.Color(), y).r
  assert.equal(sample(1.4), 0)
  assert.ok(Math.abs(sample(2.6) - 1) < 1e-6)
  assert.ok(Math.abs(sample(2.4) - 0.25) < 1e-6)
  assert.ok(Math.abs(sample(2.8) - 0.25) < 1e-6)
  assert.equal(sample(12), 0)
  assert.equal(sample(-1), 0)
})
