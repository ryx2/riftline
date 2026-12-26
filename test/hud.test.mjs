import test from 'node:test'
import assert from 'node:assert/strict'
import { scores, visibleOnRadar, viewFan, feedEntry, elimination } from '../src/hud.mjs'
import { newGame, blocks } from '../src/sim.mjs'

test('compare against the best other score even when leading and show own team left', () => {
  const me = { id: 'a', k: 7, team: 1 }
  const g = { players: [{ ...me }, { id: 'b', k: 5 }, { id: 'c', k: 3 }] }
  assert.deepEqual(scores(g, me), ['You', 7, 'Rival', 5])
  g.relay = { score: [30, 60] }
  assert.deepEqual(scores(g, me), ['Ember', 60, 'Cobalt', 30])
})

function tower() {
  newGame(26)
  const { x, z, w } = blocks.find((b) => b.type === 'tower')
  return {
    me: { id: 'a', x, z: z + 4, yaw: 0, team: 0 },
    other: { id: 'b', hp: 100, x, z: z - 4, team: 1 },
    w,
  }
}

test('cover stops the fan at the tower surface, and a narrower lens tightens the fan', () => {
  const { me, w } = tower()
  // Aim just to the side of the projecting grille.
  me.x += 1.3
  const trace = (a) => {
    const points = []
    viewFan(
      {
        beginPath() {},
        moveTo() {},
        lineTo(x, z) {
          points.push({ x, z })
        },
        closePath() {},
        createRadialGradient() {
          return { addColorStop() {} }
        },
        fill() {},
      },
      me,
      a,
    )
    return points
  }
  const wide = trace(1),
    narrow = trace(0.2)
  assert.ok(Math.abs(wide[Math.floor(wide.length / 2)].z - Math.sqrt((w / 2) ** 2 - 1.3 ** 2)) < 1e-5)
  assert.ok(narrow[0].x > wide[0].x)
})

test('contacts behind a tower respect stealth, tracking, scans and disconnects', () => {
  const { me, other } = tower()
  assert.equal(visibleOnRadar(me, other), false)
  assert.ok(visibleOnRadar(me, { ...other, cool: 0.2 }))
  assert.equal(visibleOnRadar(me, { ...other, cool: 0.2, perk: 5 }), false)
  assert.ok(visibleOnRadar({ ...me, perk: 7 }, other))
  assert.ok(visibleOnRadar(me, { ...other, team: 0 }))
  me.scan = 2
  assert.ok(visibleOnRadar(me, other))
  for (const p of [me, { ...other, away: true }, { ...other, hp: 0 }])
    assert.equal(visibleOnRadar(me, p), false)
})

test('feed uses the fired weapon after a promotion and sanitizes player names', () => {
  const me = { id: 'a', name: '<bad>', gun: 1 },
    q = { id: 'b', name: '<b>Q</b>', kit: 0 },
    e = { gun: 0, head: true, streak: 2 }
  const line = feedEntry(me, me, q, e)
  assert.match(line, /Kestrel/)
  assert.doesNotMatch(line, /<bad>|<b>/)
  const notice = elimination(q, e)
  assert.match(notice, /Headshot/)
  assert.doesNotMatch(notice, /<b>/)
})
