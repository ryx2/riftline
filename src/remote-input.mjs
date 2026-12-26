import { accept, blank } from './sim.mjs'

// A busy host may receive a half-second of reliable, ordered inputs in one
// callback batch. Pace the tail of that batch with the host's movement clock.
// No packet supplies its own duration. Each step still goes through accept().
export function remoteInput(p, joined) {
  let last = joined
  const pending = []
  function reset(now) {
    pending.length = 0
    last = now
    p.input = blank()
    p.travel = p.runUp = 0
    p.correction = (p.correction || 0) + 1
  }
  function drain(now) {
    while (pending.length) {
      const { msg, arrival } = pending[0]
      if (!p.hp || msg.life !== p.life) {
        pending.shift()
        continue
      }
      // Don't replay old movement or a stuck trigger after a connection stall.
      if (now - arrival > 600) return reset(now)
      const before = p.correction
      if (accept(p, msg, (now - last) / 1000, true) === false) break
      last = now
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
