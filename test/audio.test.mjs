import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createSound } from '../src/audio.mjs'
import { guns, reloadTime } from '../src/sim.mjs'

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
    pan = []
  const sound = createSound({
    state: 'running',
    currentTime: 0,
    createGain: () => ({ ...node(), gain: param() }),
    createDynamicsCompressor: () => ({
      ...node(),
      threshold: param(),
      knee: param(),
      ratio: param(),
      attack: param(),
      release: param(),
    }),
    createBiquadFilter: () => ({ ...node(), frequency: param() }),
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
  cues.length = 0
  sound.mute(true)
  sound.impact({ ...e, volley: 14, hit: 'other' }, p, p)
  sound.shot(p, p, 0)
  assert.equal(cues.length, 0)
})
