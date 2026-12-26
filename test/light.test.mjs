import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { activate, free } from '../src/sim.mjs'
import { handLight } from '../src/hand-light.mjs'
import { resolution, adjustQuality } from '../src/view.mjs'
import { REDOUBT } from '../src/maps.mjs'
import { lighting, sunlight } from '../src/light.mjs'

test('the first person light follows the sun and nearby cover', () => {
  activate(REDOUBT)
  const sun = new T.DirectionalLight()
  sun.position.set(-28, 26, 20)
  assert.ok(free(-2, 10) && free(0, 10))
  assert.equal(sunlight(-2, 10, sun), 0)
  assert.equal(sunlight(0, 10, sun), 1)
  sun.position.set(0, 26, 0)
  assert.equal(sunlight(0, 10, sun), 1)
})
test('touch and devices without HDR support keep tone mapping without offscreen targets', () => {
  for (const mobile of [false, true]) {
    const device = { extensions: { has: () => mobile } }
    assert.equal(lighting(device, mobile, new T.PerspectiveCamera()), undefined)
    assert.equal(device.toneMapping, T.ACESFilmicToneMapping)
  }
})

test('hands follow a moving world camera across atlas changes without changing the armory', () => {
  const sun = new T.DirectionalLight()
  sun.position.set(-28, 26, 20)
  const camera = new T.PerspectiveCamera()
  camera.position.set(3, 1.56, -1)
  camera.rotation.set(0.5, -0.82, 0.15, 'YXZ')
  const source = new T.MeshStandardMaterial()
  source.onBeforeCompile = (shader) => (shader.uniforms.custom = { value: 1 })
  for (const touch of [false, true]) {
    const key = new T.DirectionalLight()
    const light = handLight(key, touch)
    const gun = new T.Mesh(new T.BoxGeometry(), source)
    const glass = new T.Mesh(new T.PlaneGeometry(), new T.MeshStandardMaterial({ transparent: true }))
    gun.add(glass)
    light.bind(gun)
    const material = gun.material
    light.bind(gun)
    assert.equal(gun.material, material)
    assert.equal(glass.castShadow, false)
    assert.equal(gun.receiveShadow, true)
    assert.equal(gun.castShadow, !touch)
    assert.equal(key.shadow.autoUpdate, !touch)
    assert.equal(material === source, touch)
    const shader = { ...T.ShaderLib.standard, uniforms: {} }
    material.onBeforeCompile(shader)
    assert.equal(shader.uniforms.custom.value, 1)
    if (!touch) assert.match(shader.fragmentShader, /getShadow\(outdoorMap/)
    for (const size of [1024, 2048]) {
      camera.position.z += 1
      camera.updateMatrixWorld()
      sun.shadow.mapSize.setScalar(size)
      sun.shadow.map = new T.WebGLRenderTarget(1, 1)
      sun.position.x *= -1
      sun.updateMatrixWorld()
      sun.shadow.updateMatrices(sun)
      const original = sun.shadow.matrix.clone()
      light.sync(sun, camera)
      assert.ok(sun.shadow.matrix.equals(original))
      const direction = key.position
        .clone()
        .sub(key.target.position)
        .normalize()
        .applyQuaternion(camera.quaternion)
      assert.ok(direction.distanceTo(sun.position.clone().normalize()) < 1e-6)
      if (touch) assert.equal(key.shadow.map, sun.shadow.map)
      else assert.equal(shader.uniforms.outdoorMap.value, sun.shadow.map.texture)
      const transform = touch ? key.shadow.matrix : shader.uniforms.toOutdoor.value
      const p = new T.Vector3(0.21, -0.08, -0.97)
      const expected = p.clone().multiplyScalar(0.78).applyMatrix4(camera.matrixWorld).applyMatrix4(original)
      assert.ok(expected.distanceTo(p.applyMatrix4(transform)) < 1e-6)
    }
  }
})

test('mobile sharpness increases only with sustained frame headroom and never exceeds native resolution', () => {
  for (const [width, height, dpr] of [
    [844, 390, 1],
    [926, 428, 3],
    [1366, 1024, 2],
    [390, 844, 1.5],
  ]) {
    const { base, limit } = resolution(width, height, dpr, true)
    let q = 1
    assert.ok(base * base * width * height <= 1100001)
    assert.equal(adjustQuality(q, 55, limit), q)
    for (let i = 0; i < 12; i++) q = adjustQuality(q, 60, limit)
    assert.equal(q, limit)
    assert.ok(q * base <= dpr + 1e-7)
    assert.ok(q * base * q * base * width * height <= 1691400)
    if (dpr >= 2) assert.ok(q > 1)
    assert.equal(adjustQuality(q, 50, limit), q)
    for (let i = 0; i < 12; i++) q = adjustQuality(q, 40, limit)
    assert.equal(q, 1)
    for (let i = 0; i < 12; i++) q = adjustQuality(q, 24, limit)
    assert.equal(q, 0.63)
  }
  assert.equal(resolution(1280, 720, 2, false).limit, 1)
})
