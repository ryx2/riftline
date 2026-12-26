import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group, Vector2 } from 'three'
import { layout } from '../src/maps.mjs'
import { rainfall, shower, size } from '../src/rain.mjs'
import { ambience, overlap } from '../src/ambience.mjs'

test('phone rain uses a subset of the same drops and sheltered cells have neither streaks nor ripples', () => {
  for (let index = 11; index <= 15; index++) {
    const blocks = layout(index)
    const desktop = rainfall(blocks, index, false),
      phone = rainfall(blocks, index, true)
    assert.ok(phone.cells.length < desktop.cells.length)
    assert.ok(phone.cells.length < 7000 && phone.cells.length > 4000)
    let count = 0
    for (let j = 0; j < size * size; j++) if (phone.data[j * 4 + 2]) count++
    assert.equal(count * 2, phone.cells.length)
    for (let k = 0; k < phone.cells.length; k += 2) {
      const x = phone.cells[k],
        z = phone.cells[k + 1]
      const offset = (z * size + x) * 4
      assert.ok(phone.data[offset + 2] > 0)
      for (let j = offset; j < offset + 4; j++) assert.equal(phone.data[j], desktop.data[j])
      const u = (x + phone.data[offset] / 255) * 0.5 - 24,
        v = (z + phone.data[offset + 1] / 255) * 0.5 - 24
      for (const b of blocks)
        if (b.type === 'stall') {
          assert.ok(
            Math.abs(u - 0.074 * 3.2 - b.x) > b.w / 2 + 0.16 ||
              Math.abs(v + 0.032 * 3.2 - b.z) > 0.61 * b.d + 0.16,
          )
        }
    }
  }
})
test('rain shares the wet street clock and table with one transparent batch', () => {
  const root = new Group(),
    clock = { value: 0 }
  const rainMap = shower(root, layout(12), 12, true, clock, new Vector2())
  assert.equal(root.children.length, 1)
  const { material, geometry } = root.children[0]
  assert.equal(material.uniforms.rainTime, clock)
  assert.equal(material.uniforms.rainMap.value, rainMap)
  assert.equal(material.depthWrite, false)
  assert.equal(geometry.instanceCount, geometry.attributes.cell.count)
  assert.ok(geometry.instanceCount > 0)
})
test('rain overlaps the tail into the first second in each stereo channel', () => {
  const n = 4800
  const channels = [-1, 1].map((value) =>
    Float32Array.from({ length: n * 4 }, (_, i) => (i < n * 2 ? value : -value)),
  )
  const input = { sampleRate: n, length: n * 4, numberOfChannels: 2, getChannelData: (i) => channels[i] }
  assert.equal(overlap(input), input)
  for (const data of channels) {
    assert.equal(data[n * 3], data[n * 3 - 1])
    assert.ok(Math.abs(data.at(-1) - data[n]) < 0.001)
  }
})
test('a late ambience decode cannot start after leaving a room or stack sources on resume', async (t) => {
  let starts = 0,
    stops = 0,
    loads = 0
  const samples = new Float32Array(200)
  t.mock.method(globalThis, 'fetch', async (url) => {
    loads++
    assert.equal(url, 'assets/rain.mp3')
    return new Response()
  })
  const ctx = {
    currentTime: 3,
    createGain: () => ({ gain: { value: 0, setTargetAtTime() {} }, connect() {} }),
    createBufferSource: () => ({
      connect: (n) => n,
      start(t, offset) {
        assert.equal(offset, 1)
        starts++
      },
      stop() {
        stops++
      },
    }),
    decodeAudioData: async () => ({
      length: 200,
      sampleRate: 20,
      numberOfChannels: 1,
      getChannelData: () => samples,
    }),
  }
  const rain = ambience(ctx, {})
  rain(false)
  assert.equal(loads, 0)
  rain(true)
  rain(false)
  await new Promise((resolve) => setImmediate(resolve))
  assert.equal(starts, 0)
  rain(true)
  rain(true)
  assert.equal(starts, 1)
  rain(false)
  rain(true)
  rain(false)
  assert.equal(stops, 2)
  assert.equal(loads, 1)
})
