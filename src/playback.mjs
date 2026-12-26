import { slideBetween } from './stance.mjs'
import { angle, clamp } from './sim.mjs'

// Keep a short, bounded history of remote poses. Host match time determines
// their spacing, so two updates arriving together still play at walking speed.
// Only the render transforms use this timeline. Local movement, hit feedback,
// health and respawns use the newest state immediately.
export function playback() {
  const history = []
  const poses = new Map()
  let anchor = 0,
    stamp = 0,
    last = 0,
    spacing = 0.05,
    jitter = 0,
    cursor = -Infinity,
    lastRender

  function push(game, now) {
    const t = -game.time
    const prev = history.at(-1)
    const interval = t - (prev?.t ?? t)
    const gap = (now - stamp) / 1000
    if (!prev || game.round !== prev.round || interval < 0 || interval > 0.21 || gap > 0.28 || game.over) {
      history.length = 0
      poses.clear()
      spacing = 0.05
      jitter = 0
      anchor = t - spacing
      cursor = anchor
      lastRender = now
    } else if (interval === 0) {
      prev.players = game.players
      return
    } else {
      spacing += 0.16 * (interval - spacing)
      jitter += 0.16 * (Math.abs(gap - interval) - jitter)
      const delay = clamp(spacing + 0.009 + jitter, 0.043, 0.105)
      const drift = t - delay - (anchor + gap)
      // Never rewind a frame when one packet gets held up. Ease the clock
      // back into sync after the channel delivers its queued messages.
      anchor += gap + clamp(drift * 0.22, -0.006, 0.006)
      anchor = clamp(anchor, t - 0.125, t - 0.018)
    }
    stamp = now
    last = t
    history.push({ t, round: game.round, players: game.players })
    if (history.length > 8) history.shift()
  }

  function sample(now) {
    poses.clear()
    if (history.length < 2) return poses
    const elapsed = Math.max(0, (now - lastRender) / 1000)
    lastRender = now
    const goal = anchor + (now - stamp) / 1000
    cursor = Math.min(last, cursor + clamp(goal - cursor, elapsed * 0.86, elapsed * 1.14))
    while (history.length > 2 && history[1].t <= cursor) history.shift()
    const [a, b] = history
    const f = clamp((cursor - a.t) / (b.t - a.t), 0, 1)
    for (const current of history.at(-1).players) {
      const from = a.players.find((p) => p.id === current.id)
      const to = b.players.find((p) => p.id === current.id)
      if (
        !from ||
        !to ||
        !current.hp ||
        from.life !== current.life ||
        to.life !== current.life ||
        from.correction !== current.correction ||
        Math.hypot(from.x - to.x, from.z - to.z) > 2.4
      )
        continue
      poses.set(current.id, {
        x: from.x + (to.x - from.x) * f,
        z: from.z + (to.z - from.z) * f,
        under: from.under || to.under,
        slide: slideBetween(from, to, f),
        duck: (from.duck ?? 0) * (1 - f) + (to.duck ?? 0) * f,
        yaw: from.yaw + angle(to.yaw - from.yaw) * f,
      })
    }
    return poses
  }
  return {
    push,
    sample,
    get remaining() {
      return history.length > 1 ? -Math.max(history[0].t, cursor) : undefined
    },
  }
}
