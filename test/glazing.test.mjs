import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { activate, blocks, guns, newGame, add, snapshot, tick } from '../src/sim.mjs'
import { encodeFrame, decodeFrame, packet } from '../src/stream.mjs'
import { windows, pierce } from '../src/windows.mjs'
import { glazing } from '../src/glazing.mjs'
import { highlight } from '../src/highlight.mjs'

test('the 22 windows accept shots from either side only inside the aperture', () => {
  const expected = { 0: 2, 13: 4, 17: 4, 18: 6, 22: 6 }
  for (let i = 0; i < 28; i++) {
    activate(i)
    const panes = windows(blocks)
    assert.equal(panes.length, expected[i] || 0)
    for (const [j, p] of panes.entries()) {
      const axis = p.side ? 'x' : 'z'
      for (const sign of [-1, 1]) {
        const g = {},
          start = { ...p, [axis]: p[axis] - sign }
        const shoot = (y, depth = 1) => {
          const e = { ...p, [axis]: p[axis] + sign * depth, y }
          pierce(g, panes, e, start, y)
          return e.glass
        }
        const y = p.bottom + p.height / 2
        assert.equal(shoot(p.bottom - 0.01), undefined)
        assert.equal(shoot(p.bottom + p.height + 0.01), undefined)
        assert.equal(shoot(y, -0.1), undefined)
        assert.deepEqual(shoot(y), [[j, 0, Math.round(p.height * 500), sign]])
        assert.equal(g.broken, 1 << j)
        assert.equal(shoot(y), undefined)
      }
    }
  }
})

function duel() {
  const g = newGame(18)
  const p = add(g, 'a', 'Scout'),
    q = add(g, 'b', 'Ranger')
  Object.assign(p, { x: -6, z: 0, under: true, yaw: Math.PI / 2, pitch: 0.008, shield: 0 })
  Object.assign(q, { x: 6, z: 0, under: true, shield: 0 })
  p.input.ads = true
  return { g, p, q }
}
const remote = (g, n = 0) => decodeFrame(JSON.parse(JSON.stringify(packet(encodeFrame(g), g.events, 'b', n))))

test('one shot through Canopy hits a player and persists both holes across packet loss and rejoin', () => {
  const { g, p, q } = duel()
  p.input.fire = true
  tick(g, 0.03)
  const e = g.events[0]
  assert.equal(e.hit, q.id)
  assert.ok(q.hp < 100)
  assert.equal(e.glass.length, 2)
  assert.deepEqual(remote(g).events[0].glass, e.glass)
  assert.equal(snapshot(g).broken, 48)
  const late = remote(g, e.n)
  assert.equal(late.broken, 48)
  assert.equal(late.events.length, 0)
  p.cool = 0
  tick(g, 0.03)
  assert.equal(g.events[1].glass, undefined)
  g.over = 0.01
  tick(g, 0.03)
  assert.equal(snapshot(g).broken, undefined)
  assert.equal(remote(g).broken, undefined)
})

test('cover and victims truncate the shot, and missed shots still send glass', () => {
  const { g, p, q } = duel()
  p.input.fire = true
  p.input.crouch = true
  p.duck = 1
  tick(g, 0.03)
  assert.equal(g.broken, undefined)
  assert.equal(q.hp, 100)
  p.duck = 0
  p.input.crouch = false
  p.cool = 0
  q.x = 0
  tick(g, 0.03)
  assert.equal(g.broken, 16)
  assert.equal(g.events.at(-1).hit, q.id)
  p.cool = 0
  q.z = 1.2
  tick(g, 0.03)
  const miss = remote(g).events.at(-1)
  assert.equal(miss.hit, undefined)
  assert.equal(miss.glass.length, 1)
  assert.equal(g.broken, 48)
})

test('a shotgun replay restores the panes and breaks them on impact even if a later pellet kills', (t) => {
  t.mock.method(Math, 'random', () => 0.5)
  const { g, p, q } = duel()
  p.gun = guns.findIndex((w) => w.pellets > 1)
  const reel = highlight()
  for (let i = 0; i < 21; i++) {
    tick(g, 0.04)
    reel.sample(g, 0.04, q)
  }
  q.hp = 100
  q.hurt = 2
  p.input.fire = true
  tick(g, 0.04)
  reel.sample(g, 0.04, q)
  assert.ok(g.events.find((e) => e.kill).extra)
  assert.equal(g.events.filter((e) => e.glass).length, 1)
  p.input.fire = false
  let intact = false,
    hit = false
  for (let i = 0; i < 60; i++) {
    tick(g, 0.032)
    const frame = reel.sample(g, 0.032, q)
    if (!frame) continue
    if (!frame.landed) {
      intact = true
      assert.equal(frame.scene.broken, undefined)
    }
    if (frame.hit) {
      hit = true
      assert.equal(frame.scene.broken, 48)
      assert.equal(frame.e.glass.length, 2)
    }
  }
  assert.ok(intact && hit)
})

test('glass is one bounded draw, including overlapping impacts, then drops the fragments', () => {
  for (const mobile of [false, true]) {
    const scene = new T.Scene()
    activate(18)
    const batch = glazing(scene, windows(blocks), mobile)
    const [mesh] = scene.children
    const { geometry, material } = mesh
    assert.equal(scene.children.length, 1)
    const strikes = [
      [4, 0, 180, 1],
      [5, 170, 120, 1],
    ]
    for (let i = 0; i < 8; i++) assert.equal(batch.hit(strikes, { x: 7, z: 0 }).x, 4.44)
    batch.advance(48, 0.03, scene)
    assert.equal(material.uniforms.broken.value, 48)
    assert.ok(geometry.drawRange.count > 36)
    assert.equal(geometry.drawRange.count, geometry.attributes.position.count)
    for (let i = 0; i < 40; i++) batch.advance(48, 0.03, scene)
    assert.ok(geometry.attributes.position.array.every(Number.isFinite))
    assert.equal(geometry.drawRange.count, 36)
    batch.advance(0, 0.01, scene)
    assert.equal(material.uniforms.broken.value, 0)
  }
})
