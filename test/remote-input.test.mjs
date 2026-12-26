import test from 'node:test'
import assert from 'node:assert/strict'
import { add, newGame, tick } from '../src/sim.mjs'
import { remoteInput } from '../src/remote-input.mjs'
function fixture() {
  const g = newGame(10)
  const p = add(g, 'g', 'Guest')
  Object.assign(p, { remote: true, x: 0, z: -15, yaw: Math.PI })
  const queue = remoteInput(p, 0)
  const send = (command, z, time, extra = {}) =>
    queue.push({ command, z, x: 0, life: p.life, yaw: Math.PI, pitch: 0, ...extra }, time)
  return { g, p, queue, send }
}

test('buffered guest steps reach the vault in order without granting travel or acknowledging early', () => {
  const { g, p, queue, send } = fixture()
  for (let n = 1; n <= 14; n++) send(n, -15 + 0.55 * n, 500, { fire: n === 14, held: false })
  assert.ok(p.z <= -15 + 3.7)
  assert.equal(p.input.command, 6)
  tick(g, 1 / 60)
  assert.equal(p.input.ack, 6)
  for (let now = 510; now <= 1000; now += 10) {
    queue.drain(now)
    tick(g, 1 / 60)
    assert.ok(p.z <= -15 + 3.7 + 0.009 * (now - 500) + 1e-6)
    if (p.z < -7.31) assert.equal(p.shots, 0)
  }
  assert.equal(p.input.ack, 14)
  assert.equal(p.z, -15 + 0.55 * 14)
  assert.ok(p.under)
  assert.equal(p.shots, 1)
  assert.ok(!p.correction)
})

test('only valid single steps can wait, including when an older move crosses a floor boundary', () => {
  const { p, queue, send } = fixture()
  Object.assign(p, { z: -4.5, travel: 0 })
  send(1, -5.2, 0)
  send(2, -5.2, 0, { x: 1.03 })
  send(3, -5.9, 0)
  assert.equal(p.z, -4.5)
  queue.drain(240)
  assert.ok(p.under)
  assert.equal(p.z, -5.2)
  assert.equal(p.x, 0)
  assert.equal(p.correction, 1)
  queue.drain(500)
  assert.equal(p.z, -5.2)
  send(4, -9, 500)
  assert.equal(p.correction, 2)
})

test('life changes, overflow and timeouts never play stale input or a queued trigger', () => {
  for (const condition of ['respawn', 'timeout', 'overflow']) {
    const { p, queue, send } = fixture()
    p.travel = 0
    p.input.fire = true
    send(1, -14.3, 0, { fire: true })
    send(2, -13.6, 0)
    assert.equal(p.input.fire, false)
    if (condition === 'respawn') p.life++
    if (condition === 'overflow') for (let i = 3; i <= 33; i++) send(i, -13.6, 0)
    queue.drain(condition === 'timeout' ? 601 : 200)
    assert.equal(p.z, -15)
    assert.ok(!p.input.fire && !p.input.tap)
    assert.equal(p.correction ?? 0, condition === 'respawn' ? 0 : 1)
  }
})

test('one correction discards the rest of an obsolete path until the guest resyncs', () => {
  const { p, send } = fixture()
  send(1, -6, 500, { correction: 0 })
  for (let i = 2; i < 100; i++) send(i, -5, 501, { correction: 0, fire: true })
  assert.equal(p.correction, 1)
  assert.equal(p.z, -15)
  assert.ok(!p.input.tap && !p.input.fire)
  send(100, -14.5, 600, { correction: 1 })
  assert.equal(p.z, -14.5)
  assert.equal(p.correction, 1)
})
