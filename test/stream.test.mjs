import test from 'node:test'
import assert from 'node:assert/strict'
import * as sim from '../src/sim.mjs'
import { encodeFrame, decodeFrame, packet, retainEvents, congested } from '../src/stream.mjs'
import { playback } from '../src/playback.mjs'

const wire = (msg) => JSON.parse(JSON.stringify(msg))

test('match frames preserve all modes, exact positions and guest corrections', () => {
  for (let mode = 0; mode < 5; mode++) {
    const g = sim.newGame(3, mode)
    const host = sim.add(g, 'host', 'Host')
    const guest = sim.add(g, 'g1', 'Guest', 26, false, 11, 8)
    sim.bots(g, 6)
    guest.correction = 3
    host.input.fire = true
    for (let i = 0; i < 60; i++) sim.tick(g, 1 / 60)
    const msg = wire(packet(encodeFrame(g), g.events, 'g1', 0))
    const decoded = decodeFrame(msg)
    const legacy = sim.snapshot(g)
    assert.equal(decoded.map, g.map)
    assert.equal(decoded.mode, mode)
    assert.equal(decoded.serial, g.serial)
    assert.equal(decoded.round, g.round)
    assert.equal(decoded.players.length, 8)
    assert.deepEqual(decoded.relay?.score, g.relay?.score)
    assert.deepEqual(decoded.relay?.zones, g.relay?.zones)
    for (const [i, p] of legacy.players.entries()) {
      const received = decoded.players[i]
      for (const [key, value] of Object.entries(p)) {
        if (
          [
            'held',
            'dead',
            'cool',
            'hurt',
            'hp',
            'shield',
            'reloading',
            'scan',
            'boost',
            'yaw',
            'pitch',
          ].includes(key)
        )
          assert.ok(Math.abs(received[key] - value) <= 0.00051, key)
        else assert.equal(received[key], value, key)
      }
    }
  }
})

test('eight simultaneous shotgun volleys survive a slow display frame without replaying old shots', () => {
  const game = sim.newGame(3)
  for (let i = 0; i < 8; i++) {
    const p = sim.add(game, 'g' + i, 'Guest', 11)
    p.pitch = 1.1
    p.input.fire = true
  }
  sim.tick(game, 1 / 60)
  assert.equal(game.events.length, 96)
  const frame = encodeFrame(game)
  const message = packet(frame, game.events, 'g1', 0)
  assert.ok(JSON.stringify(message).length < 12000)
  const first = decodeFrame(wire(message))
  assert.equal(first.events.filter((e) => !e.extra).length, 8)
  assert.equal(first.events.at(-1).volley, 85)
  const next = decodeFrame(wire(packet(frame, game.events, 'g1', game.serial)))
  assert.deepEqual(next.events, [])
  retainEvents(first, next, 12)
  assert.equal(next.events[0].n, 13)
  assert.equal(next.events.length, 84)
  const partial = decodeFrame(wire(packet(frame, game.events, 'g1', 88)))
  retainEvents(next, partial, 12)
  assert.deepEqual(partial.events, next.events)
  const later = { round: game.round + 1, events: [] }
  retainEvents(next, later, 12)
  assert.equal(later.events.length, 0)
})

test('a quiet frame after a firefight skips old hits and reduces application payload', () => {
  const game = sim.newGame(3, 4)
  for (let i = 0; i < 8; i++) sim.add(game, 'g' + i, 'Guest' + i, i)
  game.serial = 24
  game.events = Array.from({ length: 24 }, (_, i) => ({
    n: i + 1,
    volley: i + 1,
    extra: false,
    by: 'g1',
    gun: 0,
    x: 1.253,
    z: 2.25,
    y: 1.74,
    hit: 'g0',
    head: true,
    kill: true,
    streak: 3,
  }))
  const old = JSON.stringify({ type: 'state', id: 'g1', game: sim.snapshot(game) })
  const latest = packet(encodeFrame(game), game.events, 'g1', 23)
  assert.deepEqual(decodeFrame(wire(latest)).events, game.events.slice(-1))
  assert.ok(JSON.stringify(latest).length < old.length * 0.3)
  assert.equal(congested({ dataChannel: { bufferedAmount: 10000 } }), true)
  assert.equal(congested({ bufferSize: 3 }), true)
  assert.equal(congested({}), false)
})

const scene = (t, x, yaw = 0, life = 1) => ({
  time: 300 - t,
  round: 1,
  players: [{ id: 'remote', hp: 100, life, x, z: 0, yaw }],
})
test('playback follows the short turn across north and skips respawn, death and round transitions', () => {
  const track = playback()
  track.push(scene(0, 0, 3.13), 0)
  track.push(scene(0.05, 0.3, -3.13), 50)
  const p = track.sample(80).get('remote')
  assert.ok(p.x > 0 && p.x < 0.3)
  assert.ok(Math.abs(p.yaw) > 3.12)
  track.push(scene(0.1, -18, 0, 2), 100)
  assert.equal(track.sample(104).size, 0)
  const dead = scene(0.15, -17.9, 0, 2)
  dead.players[0].hp = 0
  track.push(dead, 150)
  assert.equal(track.sample(155).size, 0)
  track.push({ ...scene(0, 10), round: 2 }, 260)
  assert.equal(track.sample(265).size, 0)
})

test('jittered snapshots play more evenly than smoothing each new pose, without extrapolation', () => {
  const track = playback()
  const arrivals = [0, 72, 82, 164, 194, 301, 302, 358, 391, 450]
  let index = 0,
    latest = 0,
    x = 0,
    old = 0,
    error = 0,
    priorError = 0
  for (let i = 0; i < 300; i++) {
    const now = (i * 1000) / 60
    const arrival = () => Math.floor(index / 10) * 500 + arrivals[index % 10]
    while (now >= arrival()) {
      latest = index * 0.3
      track.push(scene(index * 0.05, latest), arrival())
      index++
    }
    const pose = track.sample(now).get('remote')?.x ?? latest
    const delta = pose - x
    const prior = (latest - old) * (1 - Math.exp(-17 / 60))
    old += prior
    assert.ok(pose <= latest + 1e-8 && delta >= -1e-8)
    if (i >= 10) {
      error += (delta - 0.1) ** 2
      priorError += (prior - 0.1) ** 2
      assert.ok(delta < 0.116)
      assert.ok(now - pose / 0.006 < 125)
    }
    x = pose
  }
  assert.ok(error < priorError * 0.4)
})

test('only the first damaging pellet breaks Fortify, including over the room connection', () => {
  for (const mode of [0, 2]) {
    const game = sim.newGame(0, mode)
    const a = sim.add(game, 'a', 'Shooter', 11)
    const b = sim.add(game, 'b', 'Defender', 0, false, 8)
    Object.assign(a, { x: 19, z: -8, yaw: 0, pitch: -0.18 })
    Object.assign(b, { x: 19, z: -10, shield: 0 })
    a.input.fire = true
    sim.tick(game, 1 / 60)
    const msg = packet(encodeFrame(game), game.events, b.id, 0)
    const hits = decodeFrame(wire(msg)).events.filter((e) => e.hit === b.id)
    assert.ok(hits.length > (mode === 2 ? 0 : 1))
    assert.equal(hits.filter((e) => e.armor).length, mode === 2 ? 0 : 1)
    assert.equal(!!hits[0].armor, mode !== 2)
    assert.equal(b.armor, false)
    for (const row of msg.events) if (row.length > 10) row.pop()
    assert.ok(decodeFrame(wire(msg)).events.every((e) => !e.armor))
  }
})
