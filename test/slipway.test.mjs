import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Color, Matrix4, Vector3, Raycaster } from 'three'
import { newGame, move, add, tick, wall, EYE, free, accept } from '../src/sim.mjs'
import { harbor } from '../src/harbor.mjs'
import { pack } from '../src/view.mjs'
import { layout, district } from '../src/maps.mjs'
import { zoneColor } from '../src/relay.mjs'

function render(mobile) {
  const scene = new Group()
  const place = () => {}
  place.finish = () => {}
  const packs = { wall: pack(scene), wood: pack(scene), steel: pack(scene) }
  const far = pack(scene, false)
  harbor(scene, 21, layout(21), packs, far, mobile, place)
  for (const batch of [...Object.values(packs), far]) batch.end()
  scene.updateMatrixWorld()
  return scene
}

test('Drydock opens the keel on both axes with hard cover and crouch cover', () => {
  const g = newGame(21, 4)
  assert.deepEqual(g.relay.zones[0], { x: 0, z: 0 })
  const p = add(g, 'guest', 'Guest')
  Object.assign(p, { x: 0, z: -16 })
  move(p, 0, 32)
  assert.equal(p.z, 16)
  Object.assign(p, { x: -8, z: 0 })
  move(p, 16, 0)
  assert.equal(p.x, 8)
  assert.equal(district(21, 0, 0), 'Keel')
  assert.equal(district(21, 0, -6), 'Bow')
  assert.equal(district(21, 0, 6), 'Stern')
  for (const sign of [-1, 1]) {
    assert.equal(wall(sign * 9, EYE, sign * 9, 0, 1, 0), 3.715 - EYE)
    assert.equal(wall(sign * 12, 5, 0, 0, 0, sign), 4)
    assert.ok(wall(sign * 7.35, 5, 0, 0, 0, sign) > 6)
    assert.ok(wall(0, EYE, 0, sign, 0, 0) > 9)
    assert.ok(wall(0, EYE, 1.56, sign, 0, 0) < 3)
    assert.ok(wall(sign * 1.55, EYE, 0, 0, 0, sign) > 5)
    assert.ok(wall(sign * 1.55, 1, 0, 0, 0, sign) < 2.4)
    const start = { x: 0, z: 1.56 }
    move(start, sign * 7, 0)
    assert.ok(Math.abs(start.x) < 2.6 && free(start.x, start.z))
  }
  Object.assign(p, { x: 0, z: 0 })
  tick(g, 0.02)
  assert.equal(g.relay.owner, p.team)
  assert.ok(p.held > 0)
  Object.assign(p, { x: 2.5, z: 1.56 })
  accept(p, { x: 4.6, z: 1.56, life: p.life, yaw: 0, pitch: 0 }, 0.4)
  assert.equal(p.x, 2.5)
  assert.equal(p.correction, 1)
})

test('high shots follow the visible rake at the bow, keel and transom on either graphics path', () => {
  newGame(21)
  for (const mobile of [true, false]) {
    const scene = render(mobile)
    const plates = scene.children.find((m) => m.isMesh && !m.isInstancedMesh && m.castShadow)
    assert.ok(plates)
    for (const x of [-8.05, -7.85, -7.13, -6.16, -4.3, -0.24, 1.98, 4.7, 6.3, 6.89, 7.17]) {
      for (const z of [-2.39, -1.98, -0.71, 0.01, 0.88, 1.81, 2.42]) {
        if (!free(x, z)) continue
        for (const direction of [
          [0, 1, 0],
          [0.35, 1, 0.49],
          [-0.28, 1, -0.13],
        ]) {
          const d = new Vector3(...direction).normalize()
          const ray = new Raycaster(new Vector3(x, EYE, z), d, 0, 4)
          const hit = ray.intersectObject(plates)[0]
          const distance = wall(x, EYE, z, d.x, d.y, d.z)
          if (!hit) {
            assert.ok(distance >= 4, [x, z, distance])
            continue
          }
          // The fluted warehouse siding outside the hull protrudes up to 33 mm.
          const tolerance = Math.abs(hit.point.z) >= 3.96 ? 0.04 : 0.001
          assert.ok(Math.abs(hit.distance - distance) < tolerance, [x, z, hit.distance, distance])
        }
      }
    }
  }
})

test('Drydock signal bars count down for both teams and turn off when Relay rotates', () => {
  const g = newGame(21, 4)
  const scene = render(true)
  const r = g.relay
  const mesh = scene.children.find((o) => o.isInstancedMesh && o.material.isMeshBasicMaterial)
  const pieces = scene.children.filter((o) => o.isInstancedMesh && o.material.isMeshLambertMaterial)
  const matrix = new Matrix4()
  const sweep = () => {
    for (const m of pieces)
      for (let i = 0; i < m.count; i++) {
        m.getMatrixAt(i, matrix)
        if (Math.abs(matrix.elements[13] - 10.47) < 0.001) return matrix.elements[0]
      }
  }
  const count = (tint) => {
    let n = 0
    const c = new Color()
    for (let i = 0; i < mesh.count; i++) {
      mesh.getColorAt(i, c)
      if (c.getHex() === new Color(tint).getHex()) n++
    }
    return n
  }
  const animate = scene.userData.cutter
  r.owner = 0
  animate(0, r, 0)
  assert.equal(count(zoneColor(0, 0)), 60)
  const previous = sweep()
  assert.ok(previous > 2.6)
  r.remaining = 11
  animate(1, r, 1)
  assert.notEqual(sweep(), previous)
  assert.equal(count(zoneColor(0, 1)), 30)
  r.owner = -2
  r.remaining = 4
  animate(2, r, 1)
  assert.equal(count(zoneColor(-2, 1)), 10)
  r.index = 1
  animate(3, r, 1)
  assert.equal(count(zoneColor(-2, 1)), 0)
})
