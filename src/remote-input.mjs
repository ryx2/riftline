import { accept, blank } from './sim.mjs'

// Discrete actions have a shorter lifetime than the ordered positions
// needed to check a path around corners. Never replay a stale action.
const actionAge = 600
const pathAge = 1500

// A busy host may receive a half-second of reliable, ordered inputs in one
// callback batch. Pace the tail of that batch with the host's movement clock.
// No packet supplies its own duration. Each step still goes through accept().
export function remoteInput(p, joined) {
  let last = joined,
    lastAction = joined
  const pending = []
  function reset(now) {
    pending.length = 0
    last = now
    p.input = blank()
    p.travel = p.runUp = 0
    p.correction = (p.correction || 0) + 1
  }
  function drain(now) {
    if (now - lastAction > actionAge) {
      p.input.fire = p.input.tap = p.input.reload = false
    }
    while (pending.length) {
      const { msg, arrival } = pending[0]
      if (!p.hp || msg.life !== p.life) {
        pending.shift()
        continue
      }
      const age = now - arrival
      if (age > pathAge) return reset(now)
      // Freeze on silence. Only a fresh update can confirm that we still
      // need this older segment. Do not shortcut it across cover.
      if (now - pending.at(-1).arrival > actionAge) return
      const step =
        age <= actionAge
          ? msg
          : {
              life: msg.life,
              command: msg.command,
              x: msg.x,
              z: msg.z,
              yaw: msg.yaw,
              pitch: msg.pitch,
            }
      const before = p.correction
      if (accept(p, step, (now - last) / 1000, true) === false) break
      last = now
      lastAction = arrival
      pending.shift()
      if (before !== p.correction) {
        pending.length = 0
        break
      }
    }
    // Silence held fire even when the release is behind a waiting move.
    const latest = pending.at(-1)?.msg
    if (latest && (!latest.fire || latest.held === false)) p.input.fire = false
  }
  function push(msg, now) {
    if (!p.hp || p.life !== msg.life) return
    // Once corrected, ignore packets still in flight from the old path.
    // Older guests do not echo the counter and still use the pose checks.
    if (msg.correction !== undefined && msg.correction !== (p.correction || 0)) return
    if (pending.length >= 32) return reset(now)
    pending.push({ msg, arrival: now })
    drain(now)
  }
  return { push, drain }
}
