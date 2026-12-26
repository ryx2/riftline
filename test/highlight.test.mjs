import test from 'node:test'
import assert from 'node:assert/strict'
import { highlight } from '../src/highlight.mjs'
import { add, newGame, tick, EYE, dist } from '../src/sim.mjs'
import { modes, guns } from '../src/catalog.mjs'
import { encodeFrame, decodeFrame, packet } from '../src/stream.mjs'

function finish(mode = 0, guest = false, duration = 90) {
  const g = newGame(26, mode),
    reel = highlight()
  const p = add(g, 'a', 'Winner', 2),
    q = add(g, 'b', 'Runner')
  if (mode === 1) p.gun = guns.length - 1
  Object.assign(p, { x: 0, z: 11.5, yaw: 0, pitch: 0, shield: 0, k: modes[mode].limit - 1 })
  Object.assign(q, { x: 0, z: 4.5, hp: 1, hurt: 4, shield: 0 })
  const snapshot = () => (guest ? decodeFrame(packet(encodeFrame(g), g.events, 'b', 0)) : g)
  for (let i = 0; i < duration; i++) {
    p.x = (i - duration) / duration
    tick(g, 1 / 60)
    if (!guest || i % 3 === 0) assert.equal(reel.sample(snapshot(), 1 / 60), undefined)
  }
  p.x = 0
  p.input.fire = true
  tick(g, 1 / 60)
  assert.equal(g.over, 8)
  return { g: snapshot(), reel }
}
for (const guest of [false, true]) {
  test(
    'winning shot captures the final elimination once across four modes on ' +
      (guest ? 'the room stream' : 'the host'),
    () => {
      for (let mode = 0; mode < 4; mode++) {
        const { g, reel } = finish(mode, guest)
        const saved = structuredClone(g)
        let hit = 0,
          frames = 0
        for (let i = 0; i < 240; i++) {
          const clip = reel.sample(g, 1 / 60)
          if (!clip) continue
          if (!frames++) assert.ok(clip.eye.x < -0.6)
          const { eye, e } = clip
          assert.equal(eye.id, 'a')
          assert.equal(eye.gun, e.gun)
          assert.equal(clip.scene.players[1].hp > 0, !clip.landed)
          assert.equal(eye.input, undefined)
          if (clip.hit) {
            hit++
            assert.ok(clip.fired)
            assert.equal(eye.pitch, Math.atan2(e.y - EYE, dist(eye, e)))
          }
        }
        assert.equal(hit, 1)
        assert.ok(frames > 100 && frames < 200)
        assert.deepEqual(g, saved)
      }
    },
  )
}
test('a local skip leaves the standings and round clock intact', () => {
  const { g, reel } = finish()
  assert.ok(reel.sample(g, 1 / 60))
  reel.skip()
  assert.equal(reel.sample(g, 1 / 60), undefined)
  assert.equal(g.over, 8)
  assert.equal(g.players[0].k, modes[0].limit)
  for (let i = 0; i < 481; i++) tick(g, 1 / 60)
  assert.equal(g.round, 2)
  assert.equal(reel.sample(g, 1 / 60), undefined)
})
test('skip timelimits, Relay, missing events, late arrivals, long gaps and short clips', () => {
  for (const change of [
    (g) => g.players[0].k--,
    (g) => (g.relay = {}),
    (g) => (g.events = []),
    (g) => (g.over = 5),
    (g) => g.time--,
    (g) => g.players[0].life++,
  ]) {
    const { g, reel } = finish()
    change(g)
    assert.equal(reel.sample(g, 0.016), undefined)
  }
  const { g, reel } = finish(0, false, 5)
  assert.equal(reel.sample(g, 0.016), undefined)
})
