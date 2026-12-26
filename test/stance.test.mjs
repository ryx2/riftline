import test from 'node:test'
import assert from 'node:assert/strict'
import { maps } from '../src/maps.mjs'
import { RELAY } from '../src/relay.mjs'
import { spawns, newGame, add, blank, walk, accept, tick, sight, snapshot } from '../src/sim.mjs'
import { eye, pace, EYE, DROP, startSlide, SLIDE, skid } from '../src/stance.mjs'
import { encodeFrame, packet, decodeFrame } from '../src/stream.mjs'
import { playback } from '../src/playback.mjs'

function duel(cover = false) {
  const g = newGame(26),
    a = add(g, 'a', 'A'),
    b = add(g, 'b', 'B')
  Object.assign(a, { x: cover ? -18.3 : 0, z: cover ? 14 : 10, yaw: 0, pitch: 0, shield: 0 })
  Object.assign(b, { x: a.x, z: 5.3, yaw: Math.PI, pitch: 0, shield: 0 })
  a.input.ads = b.input.ads = true
  return { g, a, b }
}
function advance(g, n) {
  for (let i = 0; i < n; i++) tick(g, 1 / 60)
}
test('crouch lowers sight and the actual bullet origin behind a supply crate', () => {
  const { g, a, b } = duel(true)
  assert.ok(sight(a, b))
  b.input.crouch = true
  advance(g, 5)
  assert.ok(eye(b) > EYE - DROP && eye(b) < EYE)
  advance(g, 8)
  assert.equal(eye(b), EYE - DROP)
  assert.equal(sight(a, b), false)
  assert.equal(sight(b, a), false)
  a.pitch = Math.atan2(eye(b) - eye(a), a.z - b.z)
  b.pitch = -a.pitch
  a.input.fire = b.input.fire = true
  advance(g, 1)
  assert.equal(g.events.length, 2)
  assert.ok(g.events.every((e) => !e.hit && e.y <= 1.36))
  a.input.fire = b.input.fire = b.input.crouch = false
  advance(g, 16)
  assert.ok(sight(a, b))
  a.pitch = 0
  a.input.fire = true
  advance(g, 1)
  assert.equal(g.events.at(-1).hit, b.id)
})

test('standing-height shots clear a crouched helmet, lower shots register a head hit and respawn resets stance', () => {
  const { g, a, b } = duel()
  b.input.crouch = true
  advance(g, 15)
  a.input.fire = true
  advance(g, 1)
  assert.equal(b.hp, 100)
  assert.ok(!g.events[0].hit)
  a.pitch = Math.atan2(eye(b) - eye(a), a.z - b.z)
  advance(g, 10)
  assert.ok(g.events.at(-1).head)
  assert.ok(b.hp < 100)
  a.input.fire = false
  b.hp = 0
  b.dead = 0.01
  advance(g, 1)
  assert.equal(eye(b), EYE)
  assert.equal(b.input.crouch, false)
})
test('guests send stance intent and the host clocks and serializes the transition', () => {
  const { g, b } = duel()
  b.remote = true
  const wire = () => decodeFrame(JSON.parse(JSON.stringify(packet(encodeFrame(g), [], b.id, 0))))
  const track = playback()
  track.push(wire(), 0)
  accept(b, { ...b, crouch: true, duck: 1 }, 0.04)
  assert.equal(b.duck, 0)
  advance(g, 4)
  const frame = wire()
  assert.ok(Math.abs(frame.players[1].duck - b.duck) < 0.001)
  track.push(frame, 67)
  const pose = track.sample(88).get(b.id)
  assert.ok(pose.duck > 0 && pose.duck < b.duck)
  advance(g, 12)
  assert.equal(b.duck, 1)
  accept(b, { ...b, crouch: 'true' }, 0.04)
  advance(g, 15)
  assert.equal(b.duck, 0)
  const legacy = packet(encodeFrame(g), [], b.id, 0)
  legacy.players[1].length = 28
  const old = decodeFrame(legacy).players[1]
  walk(old, blank(), 1 / 60)
  assert.equal(old.duck, undefined)
  assert.equal(eye(old), EYE)
})
test('crouch has a slower aimed pace, and a bot ducks while reloading behind cover', () => {
  const input = { ...blank(), run: true, crouch: true }
  assert.ok(pace(input) < pace(blank()))
  assert.ok(pace({ ...input, ads: true }) < pace(input))
  const { g, b } = duel(true)
  b.bot = true
  b.reloading = 0.55
  advance(g, 15)
  assert.equal(b.duck, 1)
  advance(g, 40)
  assert.equal(b.duck, 0)
})

const sprint = { ...blank(), run: true, f: 1 }
const low = { ...blank(), crouch: true }
test('a slide coasts the same distance across frame rates while aim turns independently', () => {
  for (const hz of [24, 30, 60, 90, 120, 144]) {
    const { a } = duel()
    assert.equal(startSlide(a), false)
    for (let i = 0; i < Math.ceil(hz * 0.18); i++) walk(a, sprint, 1 / hz)
    const z = a.z
    assert.ok(startSlide(a))
    a.yaw = Math.PI / 2
    for (let i = 0; i < Math.ceil(hz * SLIDE) + 1; i++) walk(a, { ...low, ads: true }, 1 / hz)
    assert.ok(Math.abs(z - a.z - 2.912) < 1e-6)
    assert.equal(a.x, 0)
    assert.equal(a.slide, 0)
    assert.equal(a.duck, 1)
    assert.equal(startSlide(a), false)
  }
})
test('slides stop on the near side of a crate and holding forward against it cannot rebuild momentum', () => {
  const { a } = duel(true)
  a.z = 11.7
  walk(a, sprint, 0.16)
  assert.ok(startSlide(a))
  walk(a, low, 0.6)
  assert.ok(a.z >= 8.52 && a.z < 8.67, String(a.z))
  for (let i = 0; i < 60; i++) walk(a, sprint, 1 / 60)
  assert.equal(a.runUp, 0)
  assert.equal(startSlide(a), false)
})
test('guest slides require sprint travel and play once on the host, then reset on respawn', () => {
  const { g, a } = duel()
  a.remote = true
  const command = { crouch: true, sliding: true, slide: 20, runUp: 20 }
  const send = (data) => accept(a, { ...a, ...data }, 1 / 30)
  send(command)
  assert.equal(a.slide, 0)
  for (let i = 0; i < 5; i++) send({ z: a.z - 0.26, run: true })
  send(command)
  assert.equal(a.slide, SLIDE)
  advance(g, 12)
  const frame = decodeFrame(JSON.parse(JSON.stringify(packet(encodeFrame(g), [], a.id, 0)))).players[0]
  assert.equal(skid(frame), 1)
  assert.equal(frame.slideYaw, undefined)
  assert.equal(frame.runUp, undefined)
  assert.equal(frame.travel, undefined)
  assert.equal(snapshot(g).players[0].travel, undefined)
  assert.ok(Math.abs(frame.slide - a.slide) < 0.001)
  send(command)
  assert.ok(a.slide < SLIDE)
  a.hp = 0
  a.dead = 0.01
  advance(g, 1)
  assert.equal(a.slide, 0)
  assert.equal(a.runUp, 0)
  assert.equal(a.travel, 0.52)
})

// In Redoubt, sprinting from (21,-7) toward the first zone rounds a
// crate just as a slide begins. Previously the host rejected that step
// if a 90 ms frame arrived in the same batch as the preceding sprint.
test('batched sprint and slide frames stay in sync from every Relay spawn', () => {
  for (const [map, site] of maps.entries()) {
    const g = newGame(map, RELAY)
    const target = g.relay.zones[0]
    const guest = add(g, 'guest', 'Guest')
    for (const [x, z] of spawns)
      for (const dt of [1 / 30, 1 / 16, 0.09])
        for (const perk of [0, 1]) {
          const host = { ...guest, x, z, perk, yaw: Math.atan2(target.x - x, z - target.z), input: blank() }
          const predicted = structuredClone(host)
          let sliding = false
          const label = [site.name, x, z, dt, perk].join(' ')
          for (let i = 0; i < 14; i++) {
            if (!sliding && predicted.runUp >= 1) sliding = startSlide(predicted)
            const input = sliding ? low : sprint
            walk(predicted, input, dt)
            const frame = {
              ...input,
              x: predicted.x,
              z: predicted.z,
              life: host.life,
              yaw: predicted.yaw,
              pitch: 0,
              sliding: !!predicted.slide,
            }
            accept(host, frame, i % 3 === 0 ? 3 * dt : 0)
            assert.equal(host.correction ?? 0, 0, label)
            assert.equal(host.x, predicted.x, label)
            assert.equal(host.z, predicted.z, label)
            if (predicted.slide) assert.ok(host.slide, label)
          }
        }
  }
})

test('an ordered turn and sprint use the current direction when building slide momentum', () => {
  const { a } = duel()
  a.yaw = Math.PI
  for (let i = 0; i < 4; i++) accept(a, { ...a, yaw: 0, run: true, z: a.z - 0.26 }, 1 / 30)
  accept(a, { ...a, crouch: true, sliding: true, yaw: 0 }, 1 / 30)
  assert.equal(a.slide, SLIDE)
})
