import { windows, pierce } from './windows.mjs'
import { hullHit } from './slipway.mjs'
import { below, crossing, flatSite, ground, setFloors, topAt } from './elevation.mjs'
import { RELAY, RADIUS, allies, hold, relayState, sites, smallerTeam, target } from './relay.mjs'
import { classes, guns, modes, perks, validIndex } from './catalog.mjs'
import { maps, layout, REDOUBT } from './maps.mjs'
import { EYE, eye, lowering, pace, stance, coast, runUp, startSlide } from './stance.mjs'
export { guns, EYE }
export const LIMIT = 15,
  ROUND = 300,
  MAX = 8,
  R = 0.37
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export const angle = (x) => Math.atan2(Math.sin(x), Math.cos(x))
export const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export let blocks
// A crossing has two disjoint paths. Approach from the sides at street
// level, or from the ramp ends on top. Never trust a guest-supplied height.
const inside = (x, z) => crossing && x >= crossing.l && x <= crossing.r && z >= crossing.t && z <= crossing.b
function blocksPath(o, lower) {
  if (o.type === 'deck') return false
  if (o.railing) return !lower
  if (o.downstairs || o.type === 'abutment') return lower
  return !o.base
}
export function free(x, z, r = R, under) {
  const clear = (lower) =>
    !blocks.some(
      (o) =>
        blocksPath(o, lower) &&
        (o.type === 'tower'
          ? (x - o.x) ** 2 + (z - o.z) ** 2 < (o.w / 2 + r) ** 2
          : x > o.l - r && x < o.r + r && z > o.t - r && z < o.b + r),
    )
  return clear(below(z, under, x)) || !!(under == null && inside(x, z) && clear(true))
}
// Sweep the player's full radius along each axis. Checking only the final
// position allowed a long step to pass a thin obstacle or skim a curved wall.
function sweep(start, side, delta, horizontal, lower) {
  if (!delta) return start
  let end = start + delta
  const positive = delta > 0
  for (const o of blocks) {
    if (!blocksPath(o, lower)) continue
    const low = horizontal ? o.t : o.l,
      high = horizontal ? o.b : o.r
    if (side <= low - R || side >= high + R) continue
    let edge
    if (o.type === 'tower') {
      const offset = side - (horizontal ? o.z : o.x)
      const extent = Math.sqrt(Math.max(0, (o.w / 2 + R) ** 2 - offset ** 2))
      edge = (horizontal ? o.x : o.z) + (positive ? -extent : extent)
    } else edge = positive ? (horizontal ? o.l : o.t) - R : (horizontal ? o.r : o.b) + R
    // Leave one micrometre of clearance for floating-point roundoff.
    if (positive && start <= edge && end >= edge) end = Math.max(start, edge - 1e-6)
    if (!positive && start >= edge && end <= edge) end = Math.min(start, edge + 1e-6)
  }
  return end
}
export function move(p, dx, dz) {
  const lower = below(p.z, p.under, p.x)
  p.x = sweep(p.x, p.z, dx, true, lower)
  p.z = sweep(p.z, p.x, dz, false, lower)
  if (crossing) p.under = !!(lower && inside(p.x, p.z))
}
export function walk(p, i, dt) {
  if (p.slide > 0 && i.crouch) {
    const t = Math.min(dt, p.slide),
      length = coast(p.slide, t)
    const x = p.x,
      z = p.z,
      yaw = p.slideYaw ?? p.yaw
    // Sweep in short steps, even after a long phone frame.
    const n = Math.max(1, Math.ceil(length / 0.12))
    for (let j = 0; j < n; j++) move(p, (Math.sin(yaw) * length) / n, (-Math.cos(yaw) * length) / n)
    stance(p, i, t)
    if (Math.hypot(p.x - x, p.z - z) < length * 0.2) p.slide = Math.min(p.slide, 0.12)
    if (dt > t) walk(p, i, dt - t)
    return
  }
  if (p.duck != null || i.crouch) stance(p, i, dt)
  const x = p.x,
    z = p.z
  let v = (dt * speed(p) * pace(i)) / Math.max(1, Math.hypot(i.a, i.f)),
    s = Math.sin(p.yaw),
    c = Math.cos(p.yaw)
  move(p, (i.a * c + i.f * s) * v, (i.a * s - i.f * c) * v)
  runUp(p, i.run && i.f > 0.55 && !i.ads && !i.fire && !i.crouch, (p.x - x) * s - (p.z - z) * c)
}
// Slab intersection shared by hitscan shots, visibility and movement validation.
export function wall(x, y, z, dx, dy, dz, moving = false, lower = below(z, undefined, x)) {
  let best = 110
  dx = dx || 1e-10
  dz = dz || 1e-10
  dy = dy || 1e-10
  for (const o of blocks) {
    if (o.type === 'tower') {
      const a = dx * dx + dz * dz,
        b = (x - o.x) * dx + (z - o.z) * dz
      const c = (x - o.x) ** 2 + (z - o.z) ** 2 - (o.w / 2) ** 2
      const det = b * b - a * c
      if (det >= 0) {
        const offset = Math.sqrt(det)
        const low = -y / dy,
          high = (o.h - y) / dy
        const start = Math.max(0, (-b - offset) / a, Math.min(low, high))
        if (start <= Math.min((-b + offset) / a, Math.max(low, high))) best = Math.min(start, best)
      }
      continue
    }
    if (moving && !blocksPath(o, lower)) continue
    const base = moving ? 0 : o.base || 0
    if (base && y < base && dy <= 1e-10) continue
    // Intersect the footprint first for a sloped surface, then clip the
    // interval against y <= h(x,z). This also covers side hits from below.
    if (o.gx || o.gz) {
      const x0 = (o.l - x) / dx,
        x1 = (o.r - x) / dx,
        z0 = (o.t - z) / dz,
        z1 = (o.b - z) / dz
      let enter = Math.max(0, Math.min(x0, x1), Math.min(z0, z1))
      const exit = Math.min(best, Math.max(x0, x1), Math.max(z0, z1))
      if (exit < enter) continue
      const gap = y - topAt(o, x, z)
      const speed = dy - o.gx * dx - o.gz * dz
      if (gap + enter * speed > 0) {
        if (speed >= 0) continue
        enter = -gap / speed
      }
      if (enter <= exit && y + enter * dy >= 0) best = enter
      continue
    }
    const ax = (o.l - x) / dx,
      bx = (o.r - x) / dx,
      az = (o.t - z) / dz,
      bz = (o.b - z) / dz,
      ay = (base - y) / dy,
      by = ((o.ridge ?? o.h) - y) / dy
    let a = Math.max(Math.min(ax, bx), Math.min(az, bz), Math.min(ay, by), 0)
    let end = Math.min(Math.max(ax, bx), Math.max(az, bz), Math.max(ay, by))
    if (a >= best || a > end) continue
    if (o.ridge) {
      // Clip the slab against both sloping faces above the eaves.
      for (const slope of [-o.grade, o.grade]) {
        const gap = y - o.ridge + slope * (x - o.x)
        const rate = dy + slope * dx
        if (rate < 0) a = Math.max(a, -gap / rate)
        else if (rate > 0) end = Math.min(end, -gap / rate)
        else if (gap > 0) end = -1
      }
      if (a >= best || a > end) continue
    }
    if (o.type === 'rescueHull') {
      best = hullHit(x, y, z, dx, dy, dz, best, a, end)
      continue
    }
    if (o.type === 'arch') {
      // Inside the semicircular opening, only the exit from the cylinder
      // can hit stone. A ray leaving the slab first passes under the arch.
      const along = o.vault || o.w > o.d
      const u = along ? x - o.x : z - o.z
      const du = along ? dx : dz
      const v = y - o.base
      const r = (along ? o.w : o.d) / 2
      const A = du * du + dy * dy,
        B = u * du + v * dy,
        C = u * u + v * v - r * r
      if ((A * a + 2 * B) * a + C < 0) {
        a = (Math.sqrt(Math.max(0, B * B - A * C)) - B) / A
        if (a > end || a >= best) continue
      }
    }
    best = a
  }
  return dy < 0 ? Math.min(best, -y / dy) : best
}
export function sight(p, q) {
  const d = dist(p, q) || 0.001
  const y = eye(p)
  return wall(p.x, y, p.z, (q.x - p.x) / d, (eye(q) - y) / d, (q.z - p.z) / d) > d
}
const originalSpawns = [
  [-20, 14],
  [20, -14],
  [-20, -15],
  [20, 15],
  [-8, -14],
  [8, 14],
  [20, 8],
  [-20, -8],
  [0, -10],
  [0, 10],
  [-15, 9],
  [15, -9],
]
// Bots route around cover on a one-metre grid with clearance for their bodies.
let nav, grid, currentMap, panes
export let spawns
// One active world per tab. Guests activate the host's map on first snapshot.
export function activate(index) {
  if (currentMap === index) return
  blocks = layout(index)
  panes = windows(blocks)
  setFloors(blocks)
  currentMap = index
  spawns =
    index === 0
      ? originalSpawns
      : [
          [-21, 14],
          [21, -14],
          [-21, -14],
          [21, 14],
          [-21, 0],
          [21, 0],
          [0, -16],
          [0, 16],
          [-10, -16],
          [10, 16],
          [-10, 16],
          [10, -16],
          [-21, 7],
          [21, -7],
          [-21, -7],
          [21, 7],
        ]
  nav = []
  for (let x = -21; x <= 21; x++) {
    for (let z = -16; z <= 16; z++) {
      if (free(x, z, 0.49, false)) nav.push({ x, z, near: [] })
      if (inside(x, z) && free(x, z, 0.49, true)) nav.push({ x, z, under: true, near: [] })
    }
  }
  grid = new Map(nav.map((p) => [tileKey(p.x, p.z, p.under), p]))
  for (const p of nav) {
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const x = p.x + dx,
        z = p.z + dz
      const q = grid.get(tileKey(x, z, below(p.z, p.under, p.x) && inside(x, z)))
      if (q) p.near.push(q)
    }
  }
}
function tileKey(x, z, under) {
  return x * 100 + z + (under ? 10000 : 0)
}
activate(0)
function reachable() {
  const seen = new Set([closest({ x: spawns[0][0], z: spawns[0][1] })])
  for (const n of seen) for (const next of n.near) seen.add(next)
  return seen
}
export function connectedSpawns() {
  const seen = reachable()
  return spawns.every(([x, z]) => seen.has(closest({ x, z })))
}
function closest(p) {
  return (
    grid.get(tileKey(Math.round(p.x), Math.round(p.z), p.under)) ||
    nav.reduce((a, b) => {
      // At the edge of an opening the nearest planar tile may be upstairs.
      if (crossing && !!a.under !== !!b.under) return !!a.under === !!p.under ? a : b
      return dist(p, a) < dist(p, b) ? a : b
    })
  )
}
// Treat a teammate's planned route as a cost rather than a closed door.
// A bot can still queue behind a friend at the only available entrance.
function traffic(players, p) {
  const costs = new Map()
  const mark = (node, cost) => {
    if (node) costs.set(node, Math.max(costs.get(node) || 0, cost))
  }
  for (const mate of players) {
    if (mate === p || !mate.hp || mate.away || !allies(mate, p)) continue
    const tile = closest(mate)
    mark(tile, 8)
    for (const n of tile.near) mark(n, 1)
    if (mate.bot) {
      for (let i = 0; i < Math.min(10, mate.path.length); i++) mark(mate.path[i], 2)
    } else {
      // Let a human line up a shot without walking through the sight.
      for (let step = 1; step <= 3; step++) {
        const x = Math.round(mate.x + Math.sin(mate.yaw) * step)
        const z = Math.round(mate.z - Math.cos(mate.yaw) * step)
        mark(grid.get(tileKey(x, z, mate.under)), 6)
      }
    }
  }
  return costs
}
function route(p, q, team) {
  const start = closest(p)
  let end = closest(q)
  const costs = team && traffic(team, p)
  // A small integer bucket queue. Every edge into the same tile has
  // the same cost, so the first predecessor to discover it is optimal.
  const buckets = [[start]],
    prev = new Map([[start, null]])
  search: for (let i = 0; i < buckets.length; i++) {
    if (!buckets[i]) continue
    for (const n of buckets[i]) {
      if (n === end || (team && dist(n, q) < RADIUS * 0.65)) {
        end = n
        break search
      }
      for (const t of n.near)
        if (!prev.has(t)) {
          prev.set(t, n)
          const next = i + 1 + (costs?.get(t) || 0)
          ;(buckets[next] ??= []).push(t)
        }
    }
  }
  const path = []
  for (let n = end; n && n !== start; n = prev.get(n)) path.unshift(n)
  return path
}

// Keep bots apart during firefights and in the last few steps on a point.
// Only adjust the bot itself. A person always retains full movement control.
function squadMove(players, p, dt, stepX, stepZ) {
  let x = 0,
    z = 0
  for (const mate of players) {
    if (mate === p || !mate.hp || mate.away || !allies(mate, p)) continue
    if (crossing && Math.abs(ground(p.x, p.z, p.under) - ground(mate.x, mate.z, mate.under)) > 2) continue
    const dx = p.x - mate.x,
      dz = p.z - mate.z
    if (Math.abs(dx) > 3 || Math.abs(dz) > 3) continue
    const d = Math.hypot(dx, dz)
    const gap = mate.bot ? 1.13 : 1.48
    if (d < gap) {
      const weight = (gap - d) * 5
      x += weight * (d ? dx / d : 1)
      z += weight * (d ? dz / d : 0)
    }
    if (mate.bot) continue
    const c = Math.cos(mate.yaw),
      s = Math.sin(mate.yaw)
    const depth = dx * s - dz * c,
      side = dx * c + dz * s
    if (depth > 0 && depth < 3 && Math.abs(side) < 0.86) {
      const shift = (side < 0 ? -1 : 1) * (0.86 - Math.abs(side)) * 3
      x += shift * c
      z += shift * s
    }
  }
  if (!x && !z) return move(p, stepX, stepZ)
  const rate = dt * Math.min(1, 3 / Math.hypot(x, z))
  const vx = stepX + x * rate,
    vz = stepZ + z * rate
  // Steering can turn the bot or slow it down without adding sprint speed.
  const limit = 3.9 * speed(p) * dt
  const fraction = Math.min(1, limit / Math.max(0.00001, Math.hypot(vx, vz)))
  move(p, vx * fraction, vz * fraction)
}
export function blank() {
  return { a: 0, f: 0, ads: false, crouch: false, run: false, fire: false, reload: false }
}
const speed = (p) => (p.perk === 1 ? 1.18 : p.boost > 0 ? 1.25 : 1)
export const reloadTime = (g, p) => guns[p.gun].reload * (p.perk === 0 ? 0.7 : 1) * (g.mode === 3 ? 0.5 : 1)
export function newGame(map = 0, mode = 0) {
  map = validIndex(maps, map)
  mode = validIndex(modes, mode)
  activate(map)
  return {
    map,
    mode,
    ...(mode === RELAY
      ? {
          relay: relayState(
            sites(
              Array.from(reachable()).filter((p) => flatSite(p, RADIUS)),
              free,
            ),
          ),
        }
      : {}),
    players: [],
    time: modes[mode].time,
    over: 0,
    round: 1,
    events: [],
    serial: 0,
  }
}
// Keep the objective in view. If a direct sprint would run into cover,
// look for the nearest clear gap on either side, only at spawn time.
// The extra 10 cm covers the space between samples and leaves shoulder room.
export function spawnYaw({ x, z }, goal) {
  const facing = Math.atan2((goal?.x ?? 0) - x, z - (goal?.z ?? 0))
  let best = facing,
    longest = 0
  for (let i = 0; i <= 20; i++) {
    const offset = (Math.ceil(i / 2) * (i % 2 ? 1 : -1) * Math.PI) / 45
    const yaw = facing + offset,
      dx = 0.2 * Math.sin(yaw),
      dz = -0.2 * Math.cos(yaw)
    let n = 1
    while (n <= 24 && free(x + n * dx, z + n * dz, R + 0.1)) n++
    if (n > 24) return angle(yaw)
    if (n > longest) {
      best = yaw
      longest = n
    }
  }
  return angle(best)
}

function spawn(g, p) {
  let others = g.players.filter((q) => q !== p && q.hp > 0)
  const enemies = others.filter((q) => !allies(p, q))
  const zone = g.relay && target(g.relay)
  let best = -1e9,
    spot
  for (let [x, z] of spawns) {
    let pos = { x, z },
      score =
        Math.random() * 4 +
        Math.min(40, ...enemies.map((q) => dist(pos, q))) -
        enemies.filter((q) => sight(q, pos)).length * 5
    if (zone) {
      score -= Math.abs(dist(pos, zone) - 16) * 1.65
      if (others.some((q) => dist(pos, q) < 2)) score -= 80
      if (dist(pos, zone) < 6) score -= 80
    }
    if (score > best) {
      best = score
      spot = pos
    }
  }
  const courtyardStart = !zone && !others.length && g.map === REDOUBT && p.life === 0
  if (courtyardStart) spot = { x: -0.36, z: 12.3 }
  if (!zone && !others.length && g.map === 0 && p.life === 0) spot = { x: 0, z: -11.5 }
  delete p.under
  Object.assign(p, spot, {
    hp: 100,
    duck: 0,
    slide: 0,
    runUp: 0,
    travel: 0.52,
    slideYaw: 0,
    ammo: Math.ceil(guns[p.gun].clip * (p.perk === 11 ? 1.25 : 1)),
    armor: p.perk === 8,
    boost: 0,
    cool: 0,
    reloading: 0,
    shield: 1.7,
    dead: 0,
    hurt: 0,
    streak: 0,
    scan: 0,
    life: p.life + 1,
    yaw: spawnYaw(spot, zone),
    pitch: courtyardStart ? 0.063 : 0,
    input: blank(),
    path: [],
    think: 0,
    aimTime: 0,
    focus: null,
  })
}
export function add(g, id, name, gun = 0, bot = false, perk = 0, kit = 0) {
  if (g.players.length >= MAX || g.players.some((p) => p.id === id)) return
  activate(g.map)
  let p = {
    id,
    name,
    gun: g.mode === 1 ? 0 : validIndex(guns, gun),
    kit: validIndex(classes, kit),
    perk: validIndex(perks, perk),
    bot,
    life: 0,
    k: 0,
    d: 0,
    shots: 0,
    ...(g.relay ? { team: smallerTeam(g.players), held: 0 } : {}),
  }
  g.players.push(p)
  spawn(g, p)
  return p
}
export function bots(g, n) {
  g.players = g.players.filter((p) => !p.bot)
  for (let i = 0; i < n; i++)
    add(
      g,
      'bot' + i,
      ['Echo', 'Flint', 'Onyx', 'Volt', 'Drift', 'Juno', 'Wolf'][i],
      Math.floor(Math.random() * guns.length),
      true,
      i % perks.length,
      (i * 5 + g.map) % classes.length,
    )
}
function ai(g, p, dt) {
  const targets = g.players
    .filter((q) => q !== p && !allies(p, q) && q.hp > 0)
    .sort((a, b) => dist(a, p) - dist(b, p))
  let q = targets.find((t) => sight(p, t) && !t.shield),
    i = p.input
  i.fire = false
  // Reload behind low cover if ducking would actually break line of sight.
  if (!p.reloading) i.crouch = false
  else if (q && !i.crouch && !sight({ ...p, duck: 1 }, q)) i.crouch = true
  stance(p, i, dt)
  if (i.crouch) return
  p.think -= dt
  const zone = g.relay && target(g.relay)
  const advance = zone && dist(p, zone) > RADIUS * 0.72
  let dx = 0,
    dz = 0,
    next
  if (q) {
    if (p.focus !== q.id) {
      p.focus = q.id
      p.aimTime = 0
    }
    p.aimTime += dt
    let d = dist(p, q),
      a = Math.atan2(q.x - p.x, p.z - q.z),
      delta = angle(a - p.yaw)
    p.yaw += clamp(delta, -dt * 4, dt * 4)
    // A visible opponent may have cover across their chest. Keep the
    // normal spread and reaction time, but lift the shot to the visible
    // opening when the nominal line would terminate in the sill.
    const y = eye(p),
      rise = eye(q) - y
    const behindSill = d > 0.01 && wall(p.x, y, p.z, (q.x - p.x) / d, (rise - 0.38) / d, (q.z - p.z) / d) < d
    p.pitch = Math.atan2(rise - (behindSill ? 0.11 : 0.38), d)
    i.fire = Math.abs(delta) < 0.11 && p.aimTime > 0.55 && p.aimTime % 2.1 < 1.65
    const side = Math.sin(g.time * 2 + p.gun) * dt * 2,
      step = clamp(d - (guns[p.gun].pellets > 1 ? 3 : 8), -1, 1) * dt * 2.3 * speed(p)
    if (!advance) {
      dx = Math.sin(a) * step + Math.cos(a) * side
      dz = -Math.cos(a) * step + Math.sin(a) * side
    }
  } else p.focus = null
  if (advance || (!zone && !q && targets.length)) {
    if (p.think <= 0) {
      p.path = route(p, zone || targets[0], zone && g.players)
      p.think = 0.68
    }
    next = p.path[0]
    if (next) {
      let a = Math.atan2(next.x - p.x, p.z - next.z)
      if (!q) p.yaw = a
      const step = Math.min(dist(p, next), dt * 3.9 * speed(p))
      dx = Math.sin(a) * step
      dz = -Math.cos(a) * step
    }
  }
  if (zone) squadMove(g.players, p, dt, dx, dz)
  else if (dx || dz) move(p, dx, dz)
  if (next && dist(p, next) < 0.12) p.path.shift()
}
export function spread(p, gun, ads) {
  const scatter = gun.pellets > 1
  return (
    (p.bot ? Math.max(0.092, gun.spread) : gun.spread * (ads ? (scatter ? 0.78 : 0.22) : 1)) *
    (p.perk === 3 ? (scatter ? 0.8 : 0.5) : 1)
  )
}
function shoot(g, p) {
  let gun = guns[p.gun],
    i = p.input
  p.shots++
  p.ammo--
  p.cool = gun.rate * (p.bot ? 1.38 : 1)
  p.shield = 0
  const cone = spread(p, gun, i.ads)
  // Only one weapon advance per trigger pull in Gun Game.
  const kills = p.k
  for (let n = 0; n < gun.pellets; n++) {
    pellet(g, p, gun, cone, n)
    if (g.mode === 1 && p.k > kills) {
      if (p.k < guns.length) {
        p.gun = p.k
        p.ammo = guns[p.gun].clip
        p.cool = 0.38
      }
      break
    }
    if (!g.relay && p.k >= modes[g.mode].limit) break
  }
}
function pellet(g, p, gun, spread, n) {
  let a = p.yaw + (Math.random() - 0.5) * spread * 2,
    b = p.pitch + (Math.random() - 0.5) * spread * 2
  let dx = Math.sin(a),
    dz = -Math.cos(a),
    slope = Math.tan(b)
  const origin = eye(p)
  let reach = wall(p.x, origin, p.z, dx, slope, dz),
    victim = null,
    head = false
  for (let q of g.players) {
    if (q === p || allies(p, q) || q.hp <= 0 || q.shield > 0) continue
    let x = q.x - p.x,
      z = q.z - p.z,
      t = x * dx + z * dz,
      w = Math.abs(x * dz - z * dx)
    const h = origin + slope * t - ground(q.x, q.z, q.under)
    const drop = lowering(q)
    const high = h > 1.46 - drop
    if (t > 0 && t < reach && h >= 0 && h < 1.91 - drop && w < (high ? 0.265 : 0.39)) {
      victim = q
      head = high
      reach = t
    }
  }
  let e = {
    volley: g.serial + 1 - n,
    extra: n > 0,
    gun: p.gun,
    n: ++g.serial,
    by: p.id,
    x: p.x + dx * reach,
    y: origin + slope * reach,
    z: p.z + dz * reach,
  }
  pierce(g, panes, e, p, origin)
  if (victim) {
    let q = victim
    e.hit = q.id
    e.head = head
    q.hurt = q.perk === 2 ? 1.5 : 4
    q.hp =
      g.mode === 2
        ? 0
        : Math.max(0, q.hp - Math.round(gun.dmg * (head ? 2 : 1) * (p.bot ? 0.55 : 1) * (q.armor ? 0.7 : 1)))
    if (q.armor && g.mode !== 2) e.armor = true
    q.armor = false
    if (!q.hp) {
      q.dead = g.mode === 3 ? 0 : 2.6
      p.k++
      q.d++
      p.streak++
      if (p.streak % (p.perk === 9 ? 2 : 3) === 0) p.scan = 8
      if (p.perk === 10) p.boost = 4
      if (p.perk === 4) p.hp = Math.min(100, p.hp + 35)
      if (p.perk === 6) p.ammo = gun.clip
      e.kill = true
      e.streak = p.streak
    }
  }
  g.events.push(e)
  // Retain a simultaneous volley from eight players between network ticks.
  if (g.events.length > 128) g.events.shift()
}
export function tick(g, dt) {
  if (g.warmup) return
  activate(g.map)
  if (g.over > 0) {
    g.over -= dt
    if (g.over <= 0) {
      g.over = 0
      g.time = modes[g.mode].time
      g.round++
      delete g.broken
      if (g.relay) g.relay = relayState(g.relay.zones, g.round)
      g.events = []
      for (let p of g.players) {
        if (g.relay) p.held = 0
        p.k = p.d = 0
        if (g.mode === 1) p.gun = 0
        spawn(g, p)
      }
    }
    return
  }
  dt = Math.min(dt, g.time)
  g.time = Math.max(0, g.time - dt)
  for (let p of g.players) {
    if (p.hp <= 0) {
      if (p.away) continue
      p.dead -= dt
      if (p.dead <= 0) spawn(g, p)
      continue
    }
    p.boost = Math.max(0, p.boost - dt)
    p.scan = Math.max(0, p.scan - dt)
    p.cool = Math.max(0, p.cool - dt)
    p.shield = Math.max(0, p.shield - dt)
    p.hurt = Math.max(0, p.hurt - dt)
    if (!p.hurt) p.hp = Math.min(100, p.hp + dt * 18)
    if (p.bot) ai(g, p, dt)
    else if (!p.remote) walk(p, p.input, dt)
    else stance(p, p.input, dt)
    const gun = guns[p.gun],
      i = p.input
    if (p.reloading > 0) {
      p.reloading = Math.max(0, p.reloading - dt)
      if (!p.reloading) p.ammo = gun.clip
    } else if ((i.reload || !p.ammo) && p.ammo < gun.clip) p.reloading = reloadTime(g, p)
    else if ((i.fire || i.tap) && !p.cool) {
      shoot(g, p)
      if (!g.relay && p.k >= modes[g.mode].limit) {
        g.over = 8
        break
      }
    }
    if (i.command) i.ack = i.command
    i.tap = false
    i.reload = false
  }
  if (g.relay) hold(g, dt, modes[g.mode].limit)
  if (g.time <= 0) g.over = 8
}
export function snapshot(g) {
  return {
    map: g.map,
    ...(g.relay ? { relay: structuredClone(g.relay) } : {}),
    mode: g.mode,
    time: g.time,
    over: g.over,
    round: g.round,
    ...(g.broken ? { broken: g.broken } : {}),
    serial: g.serial,
    events: g.events.slice(-24),
    players: g.players.map(
      ({ path, input, think, aimTime, focus, remote, runUp, slideYaw, travel, ...p }) => p,
    ),
  }
}
// A rejected pose increments a correction counter so the client knows to resync.
export function accept(p, m, elapsed, defer = false) {
  if (!p || !p.hp || m.life !== p.life || ![m.x, m.z, m.yaw, m.pitch].every(Number.isFinite)) return
  const d = dist(p, m)
  // Reliable inputs can arrive back-to-back after a busy frame. Share the
  // last 400 ms of unused movement across the batch instead of granting
  // each message its own allowance. Keep the budget in unboosted metres.
  const earned = 9 * clamp(elapsed, 0, 0.4)
  const travel = Math.min(3.7, p.travel + earned)
  const cost = d / speed(p)
  const lower = below(p.z, p.under, p.x)
  const under = !!(lower && inside(m.x, m.z))
  // A regular update can include one 90 ms frame plus just under 1/30 s
  // accumulated since the previous send, at 8.5 m/s sprint speed.
  if (
    cost <= Math.max(1.06, earned + 0.1) &&
    (cost <= travel || (defer && cost <= 1.06)) &&
    Math.abs(m.x) < 22 &&
    Math.abs(m.z) < 17 &&
    free(m.x, m.z, R, under) &&
    (!d || wall(p.x, 0.5, p.z, (m.x - p.x) / d, 0, (m.z - p.z) / d, true, lower) > d)
  ) {
    // Only a geometrically valid single update may wait for more time.
    // No motion or action is applied until the host can pay for it.
    if (cost > travel) return false
    if (m.sliding === true && m.crouch === true && !p.input.crouch) startSlide(p)
    p.travel = travel - cost
    const forward = (m.x - p.x) * Math.sin(m.yaw) - (m.z - p.z) * Math.cos(m.yaw)
    runUp(p, m.run === true && !m.crouch && !m.ads && !m.fire, forward)
    p.x = m.x
    p.z = m.z
    if (crossing) p.under = under
  } else {
    p.travel = 0
    p.runUp = 0
    p.correction = (p.correction || 0) + 1
  }
  p.yaw = angle(m.yaw)
  p.pitch = clamp(m.pitch, -1.38, 1.38)
  // A touch press and release can both arrive before the next host tick.
  p.input = {
    ...blank(),
    tap: !!m.fire || !!p.input.tap,
    // Keep a short tap for one tick even when release precedes the first
    // packet. Older clients signal release in the next packet instead.
    fire: !!m.fire && m.held !== false,
    command: Number.isSafeInteger(m.command) && m.command > 0 ? m.command : 0,
    ack: p.input.ack,
    ads: !!m.ads,
    crouch: m.crouch === true,
    reload: !!m.reload || p.input.reload,
  }
}
