import assert from 'node:assert/strict'
import test from 'node:test'
import { guestFire } from '../src/guest-fire.mjs'
import { add, newGame, guns, tick, accept } from '../src/sim.mjs'
import { encodeFrame, decodeFrame, packet, retainEvents } from '../src/stream.mjs'

const dt = 1 / 60
const fire = { fire: true }
const idle = { fire: false }

function link(gun = 0, mode = 0) {
  const g = newGame(0, mode)
  const player = add(g, 'guest', 'Guest', gun)
  player.remote = true
  let serial = 0
  const update = () => {
    const msg = packet(encodeFrame(g), g.events, player.id, serial)
    serial = g.serial
    return decodeFrame({ ...msg, ack: player.input.ack ?? 0 })
  }
  let game = update()
  const fx = guestFire(game.players[0])
  const receive = (frame = update()) => {
    fx.confirm(frame, frame.players[0])
    game = frame
    return game.events
  }
  return {
    g,
    player,
    fx,
    update,
    receive,
    get game() {
      return game
    },
    get me() {
      return game.players[0]
    },
    preview: (input = fire, delay = dt) => fx.preview(game, game.players[0], input, delay),
  }
}

test('a guest tap presents the first frame, a later host pellet can still award a kill', () => {
  const t = link(4, 2)
  const target = add(t.g, 'b', 'Enemy')
  Object.assign(t.player, { x: 19, z: -8, yaw: 0, pitch: -0.14 })
  Object.assign(target, { x: 19, z: -10, shield: 0 })
  const before = structuredClone(t.game)
  assert.equal(t.preview(), 1)
  assert.deepEqual(t.game, before)
  assert.equal(t.fx.ammo(t.me), guns[4].clip - 1)
  assert.equal(target.hp, 100)
  const command = t.fx.sent(false, false)
  accept(t.player, { ...t.player, fire: true, held: false, command }, dt)
  // The packet has arrived but the host has not simulated the input yet.
  t.receive()
  assert.equal(t.fx.ammo(t.me), guns[4].clip - 1)
  tick(t.g, dt)
  const events = t.receive()
  assert.equal(events[0].previewed, true)
  assert.equal(events[0].kill, true)
  assert.equal(t.me.k, 1)
  assert.equal(t.fx.ammo(t.me), t.me.ammo)
  for (let i = 0; i < 60; i++) tick(t.g, dt)
  assert.equal(t.player.shots, 1)
})

test('all weapons stay in step with a 60 Hz host under round-trip delay, without replaying effects', () => {
  for (const [gun, spec] of guns.entries()) {
    const t = link(gun)
    const outbound = [],
      inbound = []
    let cues = 0,
      confirmed = 0
    const send = (firing) =>
      outbound.push({ ...t.me, fire: firing, held: firing, command: t.fx.sent(firing, false) })
    for (let i = 0; i < 150; i++) {
      if (i >= 6) accept(t.player, outbound.shift(), dt)
      tick(t.g, dt)
      if (i % 3 === 0) inbound.push(t.update())
      if (i >= 12 && i % 3 === 0) {
        for (const e of t.receive(inbound.shift())) {
          if (e.extra) continue
          confirmed++
          assert.equal(e.previewed, true, spec.name + ' duplicate ' + i)
        }
      }
      const firing = i < Math.min(105, Math.floor((spec.clip - 1) * spec.rate * 60) + 1)
      if (t.preview(firing ? fire : idle) != null) cues++
      send(firing)
      assert.ok(t.fx.ammo(t.me) >= 0)
    }
    assert.ok(confirmed > 0)
    assert.equal(cues, confirmed, spec.name)
    assert.equal(t.fx.ammo(t.me), t.player.ammo, spec.name)
  }
})

test('only rejected trigger pulls roll back when multiple releases are in flight', () => {
  const t = link(0)
  t.preview()
  const first = t.fx.sent(false, false)
  for (let j = 0; j < 10; j++) t.preview(idle)
  assert.equal(t.preview(), 2)
  const second = t.fx.sent(false, false)
  const full = t.me.ammo
  assert.equal(t.fx.ammo(t.me), full - 2)
  t.receive({ ...t.update(), ack: first })
  assert.equal(t.fx.ammo(t.me), full - 1)
  t.receive({ ...t.update(), ack: second })
  assert.equal(t.fx.ammo(t.me), full)
  assert.equal(t.preview(), 1)
})

test('an unpredicted volley plays normally and a later snapshot preserves matched events', () => {
  const t = link(11)
  t.preview()
  t.fx.sent(true, false)
  t.player.input.fire = true
  for (let n = 0; n < 15; n++) tick(t.g, dt)
  t.receive()
  const first = t.game
  const second = t.update()
  t.receive(second)
  retainEvents(first, second, 0)
  assert.equal(second.events.length, 24)
  assert.equal(second.events.filter((e) => e.previewed).length, 1)
  assert.equal(second.events.filter((e) => !e.previewed && !e.extra).length, 1)
  assert.equal(t.fx.ammo(t.me), 0)
  assert.equal(t.preview(), undefined)
})

test('guest suppresses speculation across reload, empty magazines, respawns, round end and legacy hosts', () => {
  const t = link()
  for (const state of [{ over: 1 }, { warmup: {} }, { ack: undefined }]) {
    t.receive({ ...t.update(), ...state })
    assert.equal(t.preview(), undefined)
  }
  t.receive()
  for (const state of [{ ammo: 0 }, { hp: 0 }, { reloading: 0.2 }]) {
    const original = { ...t.me }
    Object.assign(t.me, state)
    assert.equal(t.preview(), undefined)
    Object.assign(t.me, original)
  }
  const id = t.fx.sent(false, true)
  assert.equal(t.preview(), undefined)
  t.receive({ ...t.update(), ack: id })
  assert.equal(t.preview(), 1)
  t.fx.sent(true, false)
  t.player.life++
  t.receive()
  assert.equal(t.fx.ammo(t.me), t.me.ammo)
  assert.equal(t.preview(), 1)
  t.player.gun = 7
  t.player.cool = 0.38
  t.receive()
  assert.equal(t.preview(), undefined)
  assert.equal(t.fx.ammo(t.me), t.me.ammo)
})

test('a stalled host bounds speculative fire and never creates damage or ammo', () => {
  const t = link(8)
  let cues = 0
  for (let i = 0; i < 240; i++) {
    if (t.preview()) cues++
    t.fx.sent(true, false)
  }
  assert.ok(cues > 0 && cues <= 7)
  assert.equal(t.player.shots, 0)
  assert.equal(t.g.serial, 0)
  const command = t.fx.sent(false, false)
  t.receive({ ...t.update(), ack: command })
  assert.equal(t.fx.ammo(t.me), t.me.ammo)
})
