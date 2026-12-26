import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createSound } from '../src/audio.mjs'
import { guns, reloadTime, newGame } from '../src/sim.mjs'

test('mixed shots and reload sounds stay within the bank and respect mute and repeated snapshots', async (t) => {
  const data = readFileSync('src/assets/field.wav')
  const duration = data.readUInt32LE(data.indexOf('data') + 4) / data.readUInt32LE(28)
  t.mock.method(globalThis, 'fetch', async (url) => {
    assert.equal(url, 'assets/field.wav')
    return new Response(data)
  })
  const node = () => ({ connect: (n) => n })
  const param = () => ({ value: 1 })
  const cues = [],
    pan = [],
    filters = [],
    gains = []
  const sound = createSound({
    state: 'running',
    currentTime: 0,
    createGain: () => {
      const gain = param()
      gains.push(gain)
      return { ...node(), gain }
    },
    createDynamicsCompressor: () => ({
      ...node(),
      threshold: param(),
      knee: param(),
      ratio: param(),
      attack: param(),
      release: param(),
    }),
    createBiquadFilter: () => {
      const frequency = param()
      filters.push(frequency)
      return { ...node(), frequency }
    },
    createStereoPanner: () => {
      const value = param()
      pan.push(value)
      return { ...node(), pan: value }
    },
    decodeAudioData: async (bytes) => ({ bytes }),
    createBufferSource: () => ({
      ...node(),
      playbackRate: param(),
      start(at, offset, length) {
        assert.ok(offset >= 0 && length > 0 && offset + length <= duration)
        assert.ok(Number.isFinite(at) && this.playbackRate.value > 0)
        cues.push(offset)
      },
    }),
  })
  await sound.ready
  const game = { mode: 0 },
    p = { x: 0, z: 0, yaw: 0, life: 1, ammo: 0, hp: 100 }
  sound.shot({ ...p, x: -5 }, p, 0)
  assert.ok(pan[0].value < 0)
  for (const [gun, w] of guns.entries()) {
    p.gun = gun
    sound.shot(p, p, gun)
    cues.length = 0
    for (let step = 0; step <= 50; step++) {
      p.reloading = reloadTime(game, p) * (1 - step / 50)
      sound.update(game, p, {})
      const before = cues.length
      sound.update(game, p, {})
      assert.equal(cues.length, before)
    }
    assert.equal(cues.filter((v) => v === 2.11).length, 1)
    assert.equal(cues.filter((v) => v === 0.53).length, w.type === 'Shotgun' ? w.clip : 1)
  }
  cues.length = 0
  p.id = 'self'
  const e = { by: p.id, volley: 12 }
  sound.impact(e, p, p)
  assert.equal(cues.length, 0)
  sound.impact({ ...e, extra: true, hit: 'other' }, p, p)
  assert.deepEqual(cues, [15.3, 15.3])
  sound.impact({ ...e, extra: true, hit: 'other', kill: true }, p, p)
  assert.equal(cues.length, 2)
  sound.impact({ ...e, volley: 13, hit: 'other' }, p, p)
  assert.equal(cues.length, 4)
  const plate = { ...e, volley: 14, hit: 'other', armor: true }
  cues.length = 0
  sound.impact(plate, p, p)
  sound.impact(plate, p, p)
  assert.deepEqual(cues, [1.4, 0.78, 2.63, 15.3, 15.3])
  cues.length = 0
  sound.impact({ ...plate, by: 'other', hit: p.id }, { id: 'other' }, p)
  assert.deepEqual(cues, [1.4, 0.78, 2.63, 15.3, 15.3])
  cues.length = 0
  newGame(26)
  Object.assign(p, { x: 0, z: 6 })
  const right = { x: 2, z: 6 },
    left = { x: -2, z: 6 }
  sound.step(1, right, p, 6)
  assert.ok(pan.at(-1).value > 0)
  assert.ok(filters.at(-1).value > 5000)
  const clearGain = gains.at(-1).value
  sound.step(1, left, p, 6)
  assert.ok(pan.at(-1).value < 0)
  sound.step(1, { x: 6.86, z: -4 }, p, 6)
  assert.equal(filters.at(-1).value, 870)
  assert.ok(gains.at(-1).value < clearGain * 0.43)
  cues.length = 0
  for (const [region, index] of [3, 1, 2, 0, 2].entries()) {
    sound.step(region, p, p, 3)
    const quiet = gains.at(-1).value
    sound.step(region, p, p, 8)
    assert.ok(gains.at(-1).value > quiet)
    assert.notEqual(cues.at(-1), cues.at(-2))
    const base = 16.09 + index * 1.28
    for (const cue of cues.slice(-2)) assert.ok(cue >= base && cue < base + 1.28)
  }
  cues.length = 0
  newGame(18)
  for (const s of [-1, 1]) {
    const visitor = { x: 7 * s, z: 0, hp: 100 }
    Object.assign(p, { x: 7 * s, z: 3.8 })
    sound.step(3, p, p, 6, false, 18)
    assert.ok(cues[0] >= 16.09 && cues[0] < 17.37)
    sound.step(3, visitor, p, 6, false, 18)
    assert.equal(cues[1], 1.4)
    assert.ok(cues[2] >= 18.65 && cues[2] < 19.93)
    sound.step(3, visitor, visitor, 7, true, 18)
    assert.deepEqual(cues.slice(3, 5), [1.4, 0])
    assert.ok(cues.slice(5).every((t) => t >= 18.65 && t < 19.93))
    cues.length = 0
  }
  Object.assign(p, { x: 0, z: 6 })
  sound.step(0, { x: 20, z: 6 }, p, 8)
  sound.step(0, p, p, 0)
  sound.mute(true)
  sound.step(1, right, p, 6)
  sound.impact({ ...e, volley: 14, hit: 'other' }, p, p)
  sound.shot(p, p, 0)
  assert.equal(cues.length, 0)
})
