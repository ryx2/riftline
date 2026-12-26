import test from 'node:test'
import assert from 'node:assert/strict'
import { ground, flatSite } from '../src/elevation.mjs'
import { newGame, add, tick, free, wall, accept, move, sight, snapshot } from '../src/sim.mjs'
import { eye, EYE } from '../src/stance.mjs'
import { RADIUS, RELAY } from '../src/relay.mjs'
import { layoutVersions } from '../src/maps.mjs'

const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, a + ' != ' + b)
test('the deck meets both ramps and the street at grade on each axis', () => {
  for (const i of [23, 25]) {
    const g = newGame(i, RELAY)
    assert.ok(layoutVersions[i])
    assert.ok(g.relay.zones.every((zone) => flatSite(zone, RADIUS)))
    const half = i === 23 ? 4 : 5,
      run = i === 23 ? 6.8 : 7.5,
      height = i === 23 ? 2.46 : 2.78
    const point = (t) => (i === 23 ? { x: -10, z: t } : { x: t, z: 6.5 })
    for (const end of [-1, 1]) {
      for (let j = -10; j <= 110; j++) {
        const p = point(end * (half + (run * j) / 100))
        assert.ok(free(p.x, p.z))
        const y = height * Math.min(1, Math.max(0, 1 - j / 100))
        near(ground(p.x, p.z), y)
        near(eye(p), EYE + y)
        near(wall(p.x, y + 3, p.z, 0, -1, 0), 3)
      }
    }
  }
  newGame(0)
  assert.equal(ground(0, 6.5), 0)
})

test('a guest crosses a ramp without corrections but cannot skip over the side rail', () => {
  const g = newGame(23)
  const p = add(g, 'guest', 'Guest')
  Object.assign(p, { x: -10, z: 12 })
  const corrections = p.correction || 0
  for (let j = 1; j <= 24; j++) {
    accept(p, { ...p, z: 12 - j / 2, y: 1000 }, 0.08)
    near(p.z, 12 - j / 2)
    near(eye(p), eye(snapshot(g).players[0]))
  }
  near(eye(p), 2.46 + EYE)
  assert.equal(p.correction || 0, corrections)
  assert.ok(free(-7, 0))
  accept(p, { ...p, x: -7 }, 0.4)
  assert.equal(p.correction, corrections + 1)
  assert.equal(p.x, -10)
  move(p, 4, 0)
  near(p.x, -10 + 2.25 - 0.34 - 0.37 - 1e-6)
})

test('ramp faces intercept shots and the high plate shields crouched operators', () => {
  newGame(23)
  near(wall(-10, 1.23, 12, 0, 0, -1), 4.6)
  near(wall(-10, 1.23, -12, 0, 0, 1), 4.6)
  assert.ok(wall(-10, 3.8, 2, 1, 0, 0) > 5)
  assert.ok(wall(-10, 3.48, 2, 1, 0, 0) < 2)
  assert.ok(wall(-10, 3.48, -2, 1, 0, 0) > 5)
  assert.ok(!sight({ x: -10, z: 12 }, { x: -10, z: -12 }))
  newGame(25)
  near(wall(13, 1.39, 6.5, -1, 0, 0), 4.25)
  near(wall(-13, 1.39, 6.5, 1, 0, 0), 4.25)
})

test('uphill and downhill shots use the target’s own ground level', () => {
  for (const uphill of [true, false]) {
    const g = newGame(23),
      a = add(g, 'a', 'A'),
      b = add(g, 'b', 'B')
    const [low, high] = uphill ? [a, b] : [b, a]
    Object.assign(low, { x: -10, z: 11, yaw: 0, shield: 0 })
    Object.assign(high, { x: -10, z: 4, yaw: Math.PI, shield: 0 })
    assert.ok(sight(a, b))
    a.pitch = Math.atan2(eye(b) - 0.35 - eye(a), 7)
    a.input.fire = a.input.ads = true
    tick(g, 1 / 60)
    assert.equal(g.events[0].hit, b.id)
    assert.equal(g.events[0].head, false)
  }
})
