export const RELAY = 4
export const RADIUS = 2.8
export const PERIOD = 30
export const squads = ['Cobalt', 'Ember']
export const allies = (a, b) => a.team != null && a.team === b.team
export const smallerTeam = (players) => (players.reduce((n, p) => n + (p.team === 0 ? 1 : -1), 0) > 0 ? 1 : 0)
export const target = (relay) => relay.zones[relay.index]
export const zoneColor = (owner, team) =>
  owner === -2 ? '#ffd55b' : owner === -1 ? '#ffffff' : owner === team ? '#52e3ff' : '#ff683b'

// Choose a central opener and four flanks from the spawn-connected walkable grid.
// Prefer an unobstructed circle even when the nearest open point is off-axis.
export function sites(nodes, free) {
  const zones = []
  const options = Array.from(nodes, ({ x, z }) => ({
    x,
    z,
    clearance: [RADIUS, 2.3, 1.8, 1.3].find((r) => free(x, z, r)) || 0,
  }))
  for (const [cx, cz] of [
    [0, 0],
    [-11, 6],
    [11, -6],
    [-11, -6],
    [11, 6],
  ]) {
    let best,
      cost = Infinity
    for (const { x, z, clearance } of options) {
      const score = Math.hypot(x - cx, z - cz) - clearance * 4
      if (score >= cost || zones.some((p) => Math.hypot(p.x - x, p.z - z) < 8)) continue
      best = { x, z }
      cost = score
    }
    zones.push(best)
  }
  return zones
}
export function relayState(zones, round = 1) {
  return {
    zones,
    index: (round - 1) % zones.length,
    remaining: PERIOD,
    owner: -1,
    score: [0, 0],
    fraction: [0, 0],
  }
}
export function hold(g, dt, limit) {
  const r = g.relay
  while (dt > 0) {
    const step = Math.min(dt, r.remaining)
    const zone = target(r)
    const inside = g.players.filter(
      (p) => !p.away && p.hp > 0 && Math.hypot(p.x - zone.x, p.z - zone.z) <= RADIUS,
    )
    let team = -1
    for (const p of inside) {
      p.shield = 0
      team = team === -1 || team === p.team ? p.team : -2
    }
    r.owner = team
    if (team >= 0) {
      for (const p of inside) p.held += step
      r.fraction[team] += step
      const earned = Math.floor(r.fraction[team] + 1e-8)
      r.fraction[team] -= earned
      r.score[team] = Math.min(limit, r.score[team] + earned)
      if (r.score[team] === limit) {
        g.over = 8
        return
      }
    }
    dt -= step
    r.remaining -= step
    if (r.remaining < 1e-8) {
      r.index = (r.index + 1) % r.zones.length
      r.owner = -1
      r.remaining = PERIOD
      for (const p of g.players) p.think = 0
    }
  }
}
