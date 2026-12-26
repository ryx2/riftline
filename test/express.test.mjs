import test from 'node:test'
import assert from 'node:assert/strict'
import { passTime, carriageX, trainMix, nextExpress } from '../src/express.mjs'
import { railAudio } from '../src/ambience.mjs'
import { playback } from '../src/playback.mjs'
import { modes } from '../src/catalog.mjs'
import { setImmediate } from 'node:timers/promises'

test('the whole train starts and finishes outside the street before the clock repeats', () => {
  for (const { time } of modes) {
    assert.ok(carriageX(passTime(time)) + 21.35 < -22)
    assert.ok(carriageX(passTime(time - 7.5)) - 21.35 > 22)
    for (const t of [1, 2.5, 5, 8, 14.9]) {
      const x = carriageX(passTime(time - t))
      assert.ok(Math.abs(x - carriageX(passTime(time - t - 15))) < 1e-8)
    }
  }
})
test('the train crosses the listener at the same instant as the closest carriage, with listener-relative stereo', () => {
  for (const x of [-19, 0, 18]) {
    const t = 300 - 3.86 - x / 14
    const player = { x, z: 0, yaw: 0 }
    assert.ok(Math.abs(carriageX(passTime(t)) - x) < 1e-8)
    const mid = trainMix(t, player)
    assert.ok(Math.abs(mid.pan) < 1e-8)
    const left = trainMix(t + 1, player).pan
    assert.ok(left < -0.5)
    assert.ok(trainMix(t - 1, player).pan > 0.5)
    assert.ok(trainMix(t + 1, { ...player, yaw: Math.PI }).pan > 0.5)
    assert.ok(trainMix(t, { ...player, z: 16 }).gain < mid.gain)
  }
})
test('the guest train advances between snapshots and freezes at the newest frame on packet loss', () => {
  const line = playback()
  const send = (t) => line.push({ time: 297 - t / 1000, round: 1, players: [] }, t)
  assert.equal(line.remaining, undefined)
  for (let t = 0; t <= 250; t += 50) {
    send(t)
    line.sample(t)
  }
  const a = carriageX(passTime(line.remaining))
  line.sample(267)
  const b = carriageX(passTime(line.remaining))
  assert.ok(b > a + 0.19 && b < a + 0.29)
  line.sample(569)
  assert.equal(line.remaining, 296.75)
  send(650)
  assert.equal(line.remaining, undefined)
})
test('delayed audio cannot start after leaving, and replay seeking and muting never stack train sources', async (t) => {
  const starts = [],
    stops = []
  let requests = 0
  t.mock.method(globalThis, 'fetch', async (url) => {
    requests++
    assert.equal(url, 'assets/express.mp3')
    return new Response()
  })
  const bus = { gain: { value: 1 } }
  const param = () => ({
    value: 1,
    setTargetAtTime(v) {
      this.value = v
    },
  })
  const ctx = {
    state: 'running',
    currentTime: 0,
    createBufferSource: () => ({
      connect() {},
      playbackRate: param(),
      start(now, offset) {
        starts.push({ source: this, offset })
      },
      stop(when) {
        stops.push(when)
      },
    }),
    createGain: () => ({ connect: (n) => n, gain: param() }),
    createStereoPanner: () => ({ connect: (n) => n, pan: param() }),
    decodeAudioData: async () => ({ duration: 8 }),
  }
  const train = railAudio(ctx, bus)
  const p = { x: 0, z: 0, yaw: 0 }
  train()
  assert.equal(requests, 0)
  train(299, p)
  train()
  await setImmediate()
  assert.equal(starts.length, 0)
  train(298, p)
  assert.equal(starts[0].offset, 2)
  ctx.currentTime = 0.05
  train(297.95, p)
  assert.equal(starts.length, 1)
  train(299, p, 0.36)
  assert.equal(starts.length, 2)
  assert.equal(stops.length, 1)
  assert.equal(starts[1].source.playbackRate.value, 0.36)
  train(299, p, 0)
  assert.equal(stops.length, 2)
  train(290, p)
  assert.equal(starts.length, 2)
  train(284, p)
  bus.gain.value = 0
  train(284, p)
  assert.equal(stops.length, 3)
  assert.equal(requests, 1)
})

test('the ticket board switches to NOW during the crossing and counts down across clock boundaries', () => {
  const digits = new Set()
  for (let i = 0; i < 1500; i++) {
    const t = i / 100,
      eta = nextExpress(t)
    assert.equal(eta === 0, Math.abs(carriageX(t)) <= 21.35)
    digits.add(eta)
    assert.ok(eta >= 0 && eta <= 12)
    if (eta) {
      assert.ok(carriageX((t + eta) % 15) >= -21.35)
      assert.ok(carriageX((t + eta - 1) % 15) < -21.35)
    }
  }
  assert.equal(digits.size, 13)
})
