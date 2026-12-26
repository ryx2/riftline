// The host and the guest advance the same transition locally. Pack the linear
// phase in snapshots so rendering, sight and hit detection share one curve.
export const EYE = 1.56
export const DROP = 0.54
export function bend(p) {
  const t = p.duck ?? 0
  return t * t * (3 - 2 * t)
}
export const eye = (p) => EYE - DROP * bend(p)

export function stance(p, input, dt) {
  p.duck = Math.max(0, Math.min(1, (p.duck ?? 0) + dt * (input.crouch ? 5.8 : -4.9)))
}

export function pace(input) {
  if (input.crouch) return input.ads ? 1.85 : 2.65
  return input.ads ? 3.3 : input.run && !input.fire ? 8.5 : 5.9
}
