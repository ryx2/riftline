import { guns } from './catalog.mjs'

// Use the host's discrete weapon clock, including the last fractional tick.
// Never run collision, spread or damage calculations on the guest.
const intervals = guns.map(({ rate }) => {
  let ticks = 0
  while (rate > 0) {
    rate -= 1 / 60
    ticks++
  }
  return ticks / 60
})

export function guestFire(initial) {
  let command = 0,
    reload = 0,
    cool = initial.cool,
    shots = initial.shots
  let life = initial.life,
    gun = initial.gun,
    held = false
  // Each entry represents one locally presented volley. Its closing command
  // is the first release that the host must process before it can be rejected.
  const pending = []

  function preview(g, p, input, dt) {
    const cycling = held && cool > 0
    const remaining = cool - dt
    cool = Math.max(0, remaining)
    if (
      g.ack == null ||
      !p.hp ||
      g.warmup ||
      g.over ||
      !input.fire ||
      cool > 1e-8 ||
      p.reloading ||
      reload ||
      (input.reload && p.ammo - pending.length < guns[gun].clip)
    )
      return
    const interval = intervals[gun]
    // Bound speculation when a connection stalls or a host runs slowly.
    if (pending.length >= p.ammo || pending.length * interval >= 0.32) return
    pending.push(Infinity)
    cool = interval + (cycling ? Math.max(-interval * 0.5, remaining) : 0)
    return shots + pending.length
  }

  function sent(down, reloading) {
    command++
    held = down
    if (!down || reloading) {
      for (let i = pending.length - 1; i >= 0 && pending[i] === Infinity; i--) pending[i] = command
    }
    if (reloading) reload = command
    return command
  }

  // Call on fresh packets before merging any previously unseen events. Match
  // by the host's per-player shot count. A shotgun blast counts only once.
  function confirm(g, p) {
    const count = Math.max(0, p.shots - shots)
    const matched = Math.min(count, pending.length)
    if (matched) {
      let ordinal = count
      for (let i = g.events.length - 1; i >= 0 && ordinal > 0; i--) {
        const e = g.events[i]
        if (e.by === p.id && !e.extra) {
          if (ordinal <= matched) e.previewed = true
          ordinal--
        }
      }
      pending.splice(0, matched)
    }
    shots = p.shots
    if (life !== p.life || gun !== p.gun || !p.hp || g.over || g.warmup) {
      life = p.life
      gun = p.gun
      pending.length = 0
      held = false
      reload = 0
      cool = p.cool
      return
    }
    if (g.ack >= reload) reload = 0
    let rejected = false
    while (pending.length && pending[0] <= g.ack) {
      pending.shift()
      rejected = true
    }
    if (count > matched || (rejected && !pending.length)) cool = p.cool
  }

  return {
    preview,
    sent,
    confirm,
    ammo: (p) => Math.max(0, p.ammo - pending.length),
    get held() {
      return held
    },
  }
}
