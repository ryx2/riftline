import test from 'node:test'
import assert from 'node:assert/strict'
import { maps } from '../src/maps.mjs'
import { RELAY, PERIOD, target } from '../src/relay.mjs'
import { add, bots, newGame, tick, snapshot, free, dist, accept } from '../src/sim.mjs'
const advance = (g, seconds) => {
  for (let i = 0; i < seconds * 60; i++) tick(g, 1 / 60)
}
test('every arena has five distinct clear objectives that a bot can reach', () => {
  for (const [i, map] of maps.entries()) {
    const g = newGame(i, RELAY)
    const zones = g.relay.zones
    assert.equal(zones.length, 5)
    bots(g, 1)
    const p = g.players[0]
    for (const [n, zone] of zones.entries()) {
      assert.ok(free(zone.x, zone.z, 1.3), map.name)
      assert.ok(zones.every((other) => zone === other || dist(zone, other) >= 8))
      g.relay.index = n
      p.think = 0
      g.relay.remaining = PERIOD
      const before = p.held
      for (let j = 0; j < 1200 && p.held === before; j++) tick(g, 1 / 60)
      assert.ok(p.held > before, map.name + ' zone ' + n)
    }
  }
})
test('only uncontested time scores and extra teammates do not multiply points', () => {
  const g = newGame(12, RELAY)
  const a = add(g, 'a', 'A'),
    b = add(g, 'b', 'B'),
    c = add(g, 'c', 'C')
  const zone = target(g.relay)
  Object.assign(a, zone)
  Object.assign(c, zone)
  advance(g, 1)
  assert.equal(a.shield, 0)
  assert.deepEqual(g.relay.score, [1, 0])
  const snap = snapshot(g)
  Object.assign(b, zone)
  advance(g, 2)
  assert.equal(g.relay.owner, -2)
  assert.deepEqual(g.relay.score, [1, 0])
  assert.ok(Math.abs(c.held - 1) < 1e-6)
  a.hp = c.hp = 0
  a.dead = c.dead = 30
  advance(g, 27)
  assert.deepEqual(g.relay.score, [1, 27])
  assert.deepEqual(snap.relay.score, [1, 0])
  assert.equal(g.relay.index, 1)
  assert.equal(g.relay.remaining, PERIOD)
  assert.equal(g.relay.owner, -1)
  Object.assign(b, target(g.relay))
  g.relay.score[1] = 99
  advance(g, 1)
  assert.equal(g.over, 8)
  assert.equal(g.relay.score[1], 100)
  tick(g, 8)
  assert.equal(g.round, 2)
  assert.equal(g.relay.index, 1)
  assert.equal(b.team, 1)
  assert.equal(b.held, 0)
  assert.deepEqual(g.relay.score, [0, 0])
})
test('shots pass through allies and guests cannot award points or change teams', () => {
  const g = newGame(12, RELAY)
  const a = add(g, 'a', 'A'),
    b = add(g, 'b', 'B'),
    c = add(g, 'c', 'C')
  for (const [i, p] of [a, c, b].entries()) Object.assign(p, { x: 0, z: 1 - i, shield: 0, yaw: 0, pitch: 0 })
  accept(a, { ...a, team: 1, held: 999, fire: true }, 0.01)
  tick(g, 1 / 60)
  assert.equal(a.team, 0)
  assert.ok(a.held < 1)
  assert.equal(c.hp, 100)
  assert.ok(b.hp < 100)
})

test('a squad can take the Pier Nine concourse together without crowding a human shooter', () => {
  const g = newGame(24, RELAY)
  const me = add(g, 'host', 'Host')
  Object.assign(me, { x: 0, z: 2.5, yaw: 0 })
  bots(g, 3)
  const squad = g.players.slice(1)
  for (const [i, p] of squad.entries()) Object.assign(p, { team: me.team, x: 0, z: 13 + i, perk: 0, gun: 0 })
  for (let frame = 0; frame < 360; frame++) {
    const before = squad.map(({ x, z }) => ({ x, z }))
    tick(g, 1 / 60)
    for (const [i, p] of squad.entries()) {
      assert.ok(free(p.x, p.z))
      assert.ok(dist(p, before[i]) <= 3.9 / 60 + 1e-6)
    }
  }
  assert.deepEqual([me.x, me.z, me.yaw], [0, 2.5, 0])
  for (const p of squad) {
    assert.ok(p.held > 1)
    assert.ok(Math.abs(p.x) > 0.75)
    assert.ok(g.players.every((q) => q === p || dist(q, p) > 0.95))
  }
})

test('a teammate steps aside when a human aims past them, even after reaching the point', () => {
  const g = newGame(24, RELAY)
  const me = add(g, 'host', 'Host')
  const bot = add(g, 'wing', 'Wing', 0, true)
  Object.assign(me, { x: 0, z: 2, yaw: 0 })
  Object.assign(bot, { team: me.team, x: 0, z: 0 })
  advance(g, 1)
  assert.ok(Math.abs(bot.x) > 0.75)
  assert.ok(bot.held > 0.9)
  assert.deepEqual([me.x, me.z, me.yaw], [0, 2, 0])
})
