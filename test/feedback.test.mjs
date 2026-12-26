import { test } from 'node:test'
import assert from 'node:assert/strict'
import { warnings, reticle } from '../src/feedback.mjs'
import { guns, spread } from '../src/sim.mjs'

test('directional warnings rotate with the player and never follow an attacker', () => {
  const nodes = Array.from({ length: 3 }, () => ({ style: {}, hidden: true }))
  const incoming = warnings(nodes)
  const me = { x: 1, z: 2 }
  const right = { id: 'a', x: 5, z: 2 }
  const rotation = (node) => Number(node.style.transform.match(/rotate\((.+?)rad/)[1])
  incoming.hit(right, me, 20)
  right.x = -6
  incoming.draw(0, 20)
  assert.equal(rotation(nodes[0]), Math.PI / 2)
  incoming.draw(Math.PI / 2, 240)
  assert.equal(rotation(nodes[0]), 0)
  incoming.hit(right, me, 300)
  incoming.draw(0, 300)
  assert.equal(rotation(nodes[0]), -Math.PI / 2)
  assert.equal(nodes.filter((n) => !n.hidden).length, 1)
  incoming.draw(0, 990)
  assert.ok(+nodes[0].style.opacity > 0 && +nodes[0].style.opacity < 1)
  incoming.draw(0, 1350)
  assert.ok(nodes.every((n) => n.hidden))
})

test('overlapping bearings merge across the angle seam and the oldest warning is replaced', () => {
  const nodes = Array.from({ length: 3 }, () => ({ style: {}, hidden: true }))
  const incoming = warnings(nodes)
  const me = { x: 0, z: 0 }
  let t = 0
  for (const [x, z] of [
    [0.01, 5],
    [-0.01, 5],
    [3, 0],
    [-3, 0],
    [0, -1],
  ]) {
    incoming.hit({ id: ++t, x, z }, me, t)
    incoming.draw(0, t)
    assert.equal(nodes.filter((n) => !n.hidden).length, Math.min(3, Math.max(t - 1, 1)))
  }
  assert.ok(nodes[0].style.transform.includes('rotate(0rad)'))
  incoming.clear()
  assert.ok(nodes.every((n) => n.hidden))
})

test('hip indicators follow weapon spread and the Focus perk at desktop and touch sizes', () => {
  const regular = { perk: 0 },
    focus = { perk: 3 }
  for (const gun of guns) {
    assert.ok(spread(regular, gun, true) < spread(regular, gun, false))
    assert.equal(spread(focus, gun, false), gun.spread * (gun.pellets > 1 ? 0.8 : 0.5))
    for (const [w, h] of [
      [1280, 720],
      [844, 390],
      [390, 844],
    ]) {
      const gap = reticle(regular, gun, w, h)
      assert.ok(gap >= 5 && gap <= 52)
      assert.ok(reticle(focus, gun, w, h) <= gap)
    }
  }
  assert.ok(reticle(regular, guns[4], 844, 390) > reticle(regular, guns[0], 844, 390))
  assert.ok(reticle(focus, guns[4], 844, 390) < reticle(regular, guns[4], 844, 390))
})
