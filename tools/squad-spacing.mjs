// Repeat the same 24-second Relay openings under two player input patterns.
// Run manually so the aggregate counts stay separate from correctness tests.
import { maps } from '../src/maps.mjs'
import { RELAY, allies } from '../src/relay.mjs'
import { newGame, add, bots, dist, sight, tick, free } from '../src/sim.mjs'

function simulate(moving) {
  let overlap = 0,
    samples = 0,
    front = 0,
    score = 0,
    inWall = 0
  const rounds = 2 * maps.length
  for (let n = 0; n < rounds; n++) {
    let seed = 9179 * (n + 1)
    Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    const g = newGame(n % maps.length, RELAY)
    const me = add(g, 'human', 'You')
    bots(g, 7)
    for (let j = 0; j < 60 * 24; j++) {
      if (moving) {
        const center = g.relay.zones[0]
        me.yaw = Math.atan2(center.x - me.x, me.z - center.z) + 0.4 * Math.sin(j / 57)
        me.input.f = dist(me, center) > 2 ? 0.87 : 0
        me.input.run = j % 420 < 114
        me.input.ads = j % 420 > 180
        me.input.fire = me.input.ads && j % 100 < 60
        me.input.a = 0.76 * Math.sin(j / 45)
      }
      tick(g, 1 / 60)
      for (const p of g.players) {
        if (!free(p.x, p.z)) inWall++
        if (!p.hp || !p.bot) continue
        samples++
        if (g.players.some((q) => q !== p && q.hp && allies(p, q) && dist(p, q) < 0.76)) overlap++
        // Count nearby allies within a broad forward cone. This does not
        // measure how many pixels of the crosshair are actually obstructed.
        if (!me.hp || !allies(me, p) || dist(p, me) >= 3) continue
        const angle = Math.atan2(p.x - me.x, me.z - p.z)
        if (Math.cos(angle - me.yaw) > 0.9 && sight(p, me)) front++
      }
    }
    score += g.relay.score[0] + g.relay.score[1]
  }
  return {
    moving,
    rounds,
    samples,
    overlap,
    percent: ((100 * overlap) / samples).toFixed(2),
    front,
    score,
    inWall,
  }
}

const random = Math.random
try {
  console.table([simulate(false), simulate(true)])
} finally {
  Math.random = random
}
