import { eye as eyeHeight, slideBetween } from './stance.mjs'
import { angle, clamp, dist } from './sim.mjs'
import { modes } from './catalog.mjs'

// Each viewer keeps just over a second of poses locally. Never retain mutable
// host objects, control packets, video frames or an entire match.
function pose({
  id,
  name,
  team,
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
  under,
  slide = 0,
}) {
  return {
    id,
    name,
    team,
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
    duck,
    under,
    slide,
  }
}
const find = (frame, id) => frame.players.find((p) => p.id === id)
function tween(p, q, t) {
  if (!q || p.life !== q.life || !p.hp) return { ...p }
  return {
    ...p,
    x: p.x + (q.x - p.x) * t,
    z: p.z + (q.z - p.z) * t,
    under: p.under || q.under,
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
  // Freeze a slice for playback, keeping the recorder live. A winning
  // shot can interrupt a personal replay during the same respawn window.
  function capture(g, frame, e, personal) {
    const shooter = find(frame, e.by),
      victim = find(frame, e.hit)
    if (!shooter || !victim || victim.hp || !shooter.hp) return
    if (personal && victim.id === shooter.id) return
    let start = frames.length - 1
    while (start > 0) {
      const prev = frames[start - 1],
        p = find(prev, e.by),
        q = find(prev, e.hit)
      if (!p?.hp || p.life !== shooter.life || p.gun !== e.gun || !q?.hp || q.life !== victim.life) break
      if (personal && prev.time - g.time > 1.06) break
      start--
    }
    const lead = frames[start].time - g.time
    if (lead < 0.32) return
    const tape = frames.slice(start)
    // Gun Game promotes the shooter on the very tick of the kill.
    // Display the weapon that fired, including on the impact frame.
    if (shooter.gun !== e.gun) {
      tape[tape.length - 1] = {
        ...frame,
        players: frame.players.map((p) => (p === shooter ? { ...p, gun: e.gun } : p)),
      }
    }
    // The pellet that killed the player can follow the one that broke the
    // glass. Replay all the breaks from this trigger pull on the same frame.
    const glass =
      e.volley == null
        ? e.glass
        : g.events.filter((shot) => shot.volley === e.volley && shot.glass).flatMap((shot) => shot.glass)
    clip = {
      tape,
      personal,
      life: victim.life,
      e: { ...e, ...(glass?.length ? { glass } : {}), extra: false, previewed: false },
      victim: victim.name,
      lead,
      end: g.time,
      at: -lead,
      shots: find(tape[0], e.by).shots,
    }
  }
  function record(g, me) {
    if (g.warmup) return
    if (g.round !== round) {
      round = g.round
      frames = []
      finished = false
      skip()
    }
    if (finished) return
    const last = frames.at(-1)
    const killed = last && me && !me.hp && me.dead > 1.9 && find(last, me.id)?.hp
    if (last && !g.over && !killed && last.time - g.time < 0.049) return
    if (last && last.time - g.time > 0.25) frames = []
    const frame = { time: g.time, broken: g.broken, serial: g.serial, players: g.players.map(pose) }
    frames.push(frame)
    while (frames[0].time - g.time > 1.32) frames.shift()
    if (g.over) {
      finished = true
      skip()
      const e = g.events.at(-1)
      if (g.relay || !e?.kill || e.n !== g.serial || g.over < 7) return
      const winner = g.players.find((p) => p.id === e.by)
      if (winner?.k >= modes[g.mode].limit) capture(g, frame, e, false)
    } else if (killed) {
      const event = g.events.find((e) => e.kill && e.hit === me.id && e.n > last.serial)
      if (event) capture(g, frame, event, true)
    }
  }

  function sample(g, dt, me) {
    record(g, me)
    if (!clip) return
    const { e, lead, end, victim, personal, tape } = clip
    if (personal) {
      if (!me || me.hp || me.life !== clip.life || me.dead <= 0.16 || g.over) return skip()
      // Give the incoming hit a beat before cutting to the opponent.
      if (end - g.time < 0.19) return
    } else if (!g.over || g.over < 4.35) return skip()
    if (clip.at >= 0.54) return skip()
    const rate = clip.at < -0.22 ? 0.86 : clip.at < 0.13 ? 0.36 : 0.68
    const step = dt * rate * (personal ? 1.12 : 1)
    const before = clip.at
    clip.at += step
    const at = clip.at,
      time = end - Math.min(0, at)
    while (tape.length > 1 && tape[1].time >= time) tape.shift()
    const [a, b] = tape,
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
      personal,
      scene: { map: g.map, mode: g.mode, round: g.round, time, players, broken: a.broken, replay: true },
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
