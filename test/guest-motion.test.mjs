import test from 'node:test'
import assert from 'node:assert/strict'
import { guestMotion } from '../src/guest-motion.mjs'
import { newGame, add, accept, tick, blank, walk } from '../src/sim.mjs'
import { encodeFrame, decodeFrame, packet } from '../src/stream.mjs'
import { eye, EYE } from '../src/stance.mjs'

test('delayed replies before the vault cannot rewind a sprint or move the guest upstairs', () => {
  const g = newGame(10)
  const p = add(g, 'g', 'Guest')
  Object.assign(p, { x: 0, z: -12, yaw: Math.PI, remote: true, correction: 0 })
  const local = { ...p },
    prediction = guestMotion(local)
  const input = { ...blank(), run: true, f: 1 }
  const replies = []
  for (let command = 1; command <= 11; command++) {
    walk(local, input, 0.06)
    prediction.remember(command, local)
    accept(p, { ...local, command }, 0.06)
    tick(g, 1 / 60)
    const msg = packet(encodeFrame(g), [], p.id, 0)
    replies.push(decodeFrame({ ...msg, ack: p.input.ack }))
  }
  assert.equal(p.correction, 0)
  assert.ok(!replies[0].players[0].under && local.under)
  assert.ok(local.z - replies[0].players[0].z > 4)
  for (const reply of replies) {
    const host = reply.players[0]
    assert.ok(prediction.reconcile(local, host, reply.ack))
    assert.equal(host.z, p.z)
    assert.equal(host.under, true)
    assert.equal(eye(host), EYE)
  }
})

test('corrections, respawns, unknown levels and replaced command slots still resync', () => {
  const first = { x: 0, z: -7, under: true, life: 1, correction: 0 }
  const prediction = guestMotion(first)
  const local = { ...first, z: -3, under: false }
  prediction.remember(1, first)
  assert.ok(prediction.reconcile(local, { ...first }, 0))
  assert.ok(!prediction.reconcile(local, { ...local, correction: 1 }, 1))
  assert.ok(!prediction.reconcile(local, { ...local, life: 2 }, 1))
  assert.ok(!prediction.reconcile(local, { ...first, under: false }, 1))
  assert.ok(!prediction.reconcile(local, { ...first, x: 0.1 }, 1))
  assert.ok(!prediction.reconcile(local, { ...first }, undefined))
  assert.ok(prediction.reconcile(local, { ...local, x: 0.09 }, undefined))
  prediction.remember(65, first)
  assert.ok(!prediction.reconcile(local, { ...first }, 1))
  assert.ok(prediction.reconcile(local, { ...first }, 65))
  const corrected = { ...first, correction: 1 }
  assert.ok(!prediction.reconcile({ ...local, correction: 1 }, corrected, 65))
})
