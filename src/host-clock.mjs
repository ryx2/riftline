import { tick } from './sim.mjs'

// Rendering a complex arena can take much longer than a simulation
// step on the host. Data delivery, a timer and painting can all advance this
// one clock. Never grant a second step for the same elapsed time.
export function hostClock(game, members, controls, publish) {
  let last = performance.now(),
    credit = 0,
    snapshots = 0
  function advance() {
    const now = performance.now()
    const elapsed = Math.min(90, now - last)
    last = now
    if (game.warmup || globalThis.document?.hidden) {
      credit = snapshots = 0
      return
    }
    credit += elapsed * 60
    if (credit < 1000) return
    if (!game.over) for (const v of members.values()) v.motion.drain(now)
    const host = game.players[0]
    while (credit >= 1000) {
      host.input = controls()
      tick(game, 1 / 60)
      credit -= 1000
      snapshots += 24
    }
    // Send at 24 Hz. Only the newest frame matters after a long stall.
    if (snapshots >= 60) {
      snapshots %= 60
      publish()
    }
  }
  const timer = setInterval(advance, 1000 / 60)
  return { advance, stop: () => clearInterval(timer) }
}
