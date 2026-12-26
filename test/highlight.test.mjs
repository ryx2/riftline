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

function duel(mode = 0, guest = false) {
  const g = newGame(26, mode),
    reel = highlight()
  const a = add(g, 'a', 'Sable', 0),
    b = add(g, 'b', 'Me')
  Object.assign(a, { x: 0, z: 11.5, yaw: 0, pitch: 0, shield: 0 })
  Object.assign(b, { x: 0, z: 4.5, hp: 1, hurt: 4, shield: 0 })
  const sample = () => {
    const state = guest ? decodeFrame(packet(encodeFrame(g), g.events, b.id, 0)) : g
    return reel.sample(state, guest ? 0.05 : 1 / 60, state.players[1])
  }
  for (let i = 0; i < 90; i++) {
    tick(g, 1 / 60)
    if (!guest || i % 3 === 0) assert.equal(sample(), undefined)
  }
  a.input.fire = true
  tick(g, 1 / 60)
  a.input.fire = false
  assert.equal(b.hp, mode === 3 ? 100 : 0)
  assert.equal(sample(), undefined)
  return { g, reel, a, b, sample }
}
for (const guest of [true, false])
  test('personal replay plays once before normal respawn on ' + (guest ? 'guest' : 'host'), () => {
    for (const mode of [0, 1, 2, 4]) {
      const { g, b, a, sample } = duel(mode, guest)
      const before = b.life
      let plays = 0,
        hits = 0
      // Live events after the kill must not move the replay camera.
      a.x = 7
      for (let i = 0; i < 170; i++) {
        tick(g, 1 / 60)
        if (guest && i % 3 !== 0) continue
        const clip = sample()
        if (!clip) continue
        assert.equal(clip.personal, true)
        assert.equal(clip.eye.x, 0)
        assert.equal(clip.eye.gun, 0)
        assert.equal(clip.eye.id, 'a')
        assert.equal(clip.victim, 'Me')
        assert.equal(b.life, before)
        assert.ok(b.dead > 0.15)
        if (clip.hit) hits++
        plays++
      }
      assert.ok(plays > (guest ? 24 : 70))
      assert.equal(hits, 1)
      assert.equal(b.life, before + 1)
      assert.equal(a.k, 1)
    }
  })
test('personal clips respect skip, missing history, instant respawn and a new round', () => {
  for (const action of ['skip', 'respawn', 'disabled', 'round', 'instant']) {
    const { g, b, reel, sample } = duel(action === 'instant' ? 3 : 0)
    for (let i = 0; i < 14; i++) tick(g, 1 / 60)
    if (action === 'instant') {
      assert.equal(sample(), undefined)
      continue
    }
    assert.ok(sample())
    if (action === 'skip') reel.skip()
    if (action === 'respawn') b.life++
    if (action === 'round') g.round++
    if (action === 'disabled') assert.equal(reel.sample(g, 0.016, null), undefined)
    for (let i = 0; i < 20; i++) {
      tick(g, 1 / 60)
      assert.equal(sample(), undefined)
    }
  }
})

test('winning shot takes priority even when a personal replay already owns the camera', () => {
  const g = newGame(26),
    reel = highlight()
  const a = add(g, 'a', 'Leader'),
    b = add(g, 'b', 'Me'),
    c = add(g, 'c', 'Other')
  Object.assign(a, { x: 0, z: 11.5, yaw: 0, pitch: 0, shield: 0, k: modes[0].limit - 2 })
  Object.assign(b, { x: 0, z: 7, hp: 1, hurt: 4, shield: 0 })
  Object.assign(c, { x: 0, z: 4.5, hp: 1, hurt: 4, shield: 0 })
  function frame() {
    tick(g, 1 / 60)
    return reel.sample(g, 1 / 60, b)
  }
  for (let i = 0; i < 65; i++) frame()
  a.input.fire = true
  frame()
  a.input.fire = false
  for (let i = 0; i < 26; i++) frame()
  assert.equal(frame().personal, true)
  a.input.fire = true
  const winning = frame()
  assert.equal(winning.personal, false)
  assert.equal(winning.e.hit, 'c')
  assert.equal(g.over, 8)
})

test('joining during a death cannot start a stale personal clip', () => {
  const { g, b } = duel()
  const reel = highlight()
  for (let i = 0; i < 120; i++) {
    tick(g, 1 / 60)
    assert.equal(reel.sample(g, 1 / 60, b), undefined)
  }
})
