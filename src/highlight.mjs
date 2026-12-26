import { eye as eyeHeight, slideBetween } from './stance.mjs'
import { angle, clamp, dist } from './sim.mjs'
import { modes } from './catalog.mjs'

// Each viewer keeps just over a second of poses locally. Never retain mutable
// host objects, control packets, video frames or an entire match.
function pose({
  id,
  name,
  gun,
  kit,
  perk,
  life,
  shots,
  x,
  z,
  yaw,
  pitch,
  hp,
  ammo,
  reloading,
  shield,
  duck = 0,
  slide = 0,
}) {
  return { id, name, gun, kit, perk, life, shots, x, z, yaw, pitch, hp, ammo, reloading, shield, duck, slide }
}
const find = (frame, id) => frame.players.find((p) => p.id === id)
function tween(p, q, t) {
  if (!q || p.life !== q.life || !p.hp) return { ...p }
  return {
    ...p,
    x: p.x + (q.x - p.x) * t,
    z: p.z + (q.z - p.z) * t,
    slide: slideBetween(p, q, t),
    duck: p.duck + (q.duck - p.duck) * t,
    yaw: p.yaw + angle(q.yaw - p.yaw) * t,
    pitch: p.pitch + (q.pitch - p.pitch) * t,
  }
}

export function highlight() {
  let frames = [],
    round,
    finished = false,
    clip
  function skip() {
    clip = undefined
  }
  function record(g) {
    if (g.relay || g.warmup) return
    if (g.round !== round) {
      round = g.round
      frames = []
      finished = false
      skip()
    }
    if (finished) return
    const last = frames[frames.length - 1]
    if (last && !g.over && last.time - g.time < 0.049) return
    // A tab returning from the background should never play across a long gap.
    if (last && last.time - g.time > 0.25) frames = []
    const frame = { time: g.time, players: g.players.map(pose) }
    frames.push(frame)
    while (frames[0].time - g.time > 1.32) frames.shift()
    if (!g.over) return
    finished = true
    const e = g.events[g.events.length - 1]
    if (!e?.kill || e.n !== g.serial || g.over < 7) return
    const winner = g.players.find((p) => p.id === e.by),
      victim = find(frame, e.hit)
    if (!winner || winner.k < modes[g.mode].limit || !victim || victim.hp) return
    // Trim to one continuous life and weapon, especially in Gun Game.
    let start = frames.length - 1
    while (start > 0) {
      const prev = frames[start - 1],
        p = find(prev, e.by),
        q = find(prev, e.hit)
      if (!p?.hp || p.life !== winner.life || p.gun !== e.gun || !q?.hp || q.life !== victim.life) break
      start--
    }
    frames = frames.slice(start)
    const lead = frames[0].time - g.time
    if (lead < 0.32) return
    clip = {
      e: { ...e, extra: false, previewed: false },
      victim: victim.name,
      lead,
      end: g.time,
      at: -lead,
      shots: find(frames[0], e.by).shots,
    }
  }

  function sample(g, dt) {
    record(g)
    if (!clip || !g.over || g.over < 4.35 || clip.at >= 0.54) return skip()
    const { e, lead, end, victim } = clip
    // Slow down through impact and let the existing fall animation finish.
    const step = dt * (clip.at < -0.22 ? 0.86 : clip.at < 0.13 ? 0.36 : 0.68)
    const before = clip.at
    clip.at += step
    const at = clip.at,
      time = end - Math.min(0, at)
    while (frames.length > 1 && frames[1].time >= time) frames.shift()
    const [a, b] = frames,
      t = b ? (a.time - time) / (a.time - b.time) : 0
    const players = a.players.map((p) => tween(p, b && find(b, p.id), t))
    const eye = players.find((p) => p.id === e.by)
    const speed = b ? dist(find(a, e.by), find(b, e.by)) / (a.time - b.time) : 0
    // ADS isn't transmitted. Frame the confirmed hit as the camera moves
    // into the optic, including off-axis pellets and bot spread.
    const focus = clamp(1 + at / 0.29, 0, 1)
    eye.yaw += angle(Math.atan2(e.x - eye.x, eye.z - e.z) - eye.yaw) * focus
    eye.pitch += (Math.atan2(e.y - eyeHeight(eye), dist(eye, e)) - eye.pitch) * focus
    const hit = before < 0 && at >= 0,
      fired = eye.shots !== clip.shots
    clip.shots = eye.shots
    return {
      scene: { map: g.map, mode: g.mode, round: g.round, time, players, replay: true },
      eye,
      input: { a: 0, f: Math.min(speed / 5, 1), crouch: eye.duck > 0.5, ads: at > -0.57 },
      dt: step,
      victim,
      e,
      hit,
      fired,
      elapsed: (lead + at) / (lead + 0.54),
      landed: at >= 0,
    }
  }
  return { sample, skip }
}
