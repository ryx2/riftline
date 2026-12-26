import { ground } from './elevation.mjs'
// The host and the guest advance the same transition locally. Pack the linear
// phase in snapshots so rendering, sight and hit detection share one curve.
export const EYE = 1.56
export const DROP = 0.54
export const SLIDE = 0.56
const ease = (t) => t * t * (3 - 2 * t)
export const bend = (p) => ease(p.duck ?? 0)
export function skid(p) {
  if (!p.slide) return 0
  return ease(Math.min(1, p.slide / 0.19, Math.max(0, (SLIDE - p.slide) / 0.18)))
}
// The timer jumps up at launch. Blending from zero would play the
// entire pose backwards between the last sprint and first slide packet.
export function slideBetween(from, to, t) {
  const a = from.slide ?? 0,
    b = to.slide ?? 0
  return (b > a ? SLIDE : a) * (1 - t) + b * t
}
export const lowering = (p) => DROP * bend(p) + 0.135 * skid(p)
export const eye = (p) => ground(p.x, p.z, p.under) + EYE - lowering(p)

export function stance(p, input, dt) {
  p.duck = Math.max(0, Math.min(1, (p.duck ?? 0) + dt * (input.crouch ? 5.8 : -4.9)))
  if (p.slide) p.slide = input.crouch ? Math.max(0, p.slide - dt) : 0
}

export function pace(input) {
  if (input.crouch) return input.ads ? 1.85 : 2.65
  return input.ads ? 3.3 : input.run && !input.fire ? 8.5 : 5.9
}

// Require real travel before sliding. Holding sprint against a wall gives
// no run-up. Guests transmit the action, never a duration or extra speed.
export function runUp(p, running, distance) {
  p.runUp = running && !p.duck && distance > 0.001 ? Math.min(2, (p.runUp ?? 0) + distance) : 0
}
export function startSlide(p) {
  if (!p.hp || p.duck || p.slide !== 0 || !(p.runUp >= 1)) return false
  p.slide = SLIDE
  p.slideYaw = p.yaw
  p.runUp = 0
  return true
}
// Integrate a linear deceleration exactly, independent of frame rate.
export function coast(remaining, dt) {
  const t = Math.min(dt, remaining)
  return t * (1.9 + (6.6 * (remaining - 0.5 * t)) / SLIDE)
}
