import { allies } from './relay.mjs'
import { angle, clamp, dist, wall } from './sim.mjs'
import { eye } from './stance.mjs'

// This scalar is applied only to a real thumb delta. Never manufacture a
// turn, change the direction of a swipe or steer toward a player's chest.
export function dragScale(me, players, yaw, pitch) {
  const step = Math.hypot(yaw, pitch)
  if (!step || me.reloading) return 1
  const origin = eye(me)
  let strongest = 0
  for (const p of players) {
    if (p.id === me.id || allies(me, p) || !p.hp || p.shield || p.away) continue
    const d = dist(me, p)
    if (d < 0.5) continue
    const x = p.x - me.x,
      z = p.z - me.z
    const dx = angle(Math.atan2(x, -z) - me.yaw)
    // At most 2.3 degrees, tighter for distant players. Use the closest
    // height on the upper body so lining up a headshot stays manual.
    const radius = Math.min(0.04, 0.5 / d)
    if (Math.abs(dx) >= radius) continue
    const top = eye(p) - origin
    const height = clamp(d * Math.tan(me.pitch), top - 0.55, top + 0.14)
    const dy = Math.atan2(height, d) - me.pitch
    const offset = Math.hypot(dx, dy)
    if (offset >= radius || offset < 1e-6) continue
    // Swiping away or flicking past the target is unimpeded.
    const approach = (dx * yaw + dy * pitch) / (offset * step)
    if (approach <= 0 || step >= 2 * offset * approach) continue
    const weight = approach * (1 - (offset / radius) ** 2)
    if (weight > strongest && wall(me.x, origin, me.z, x / d, height / d, z / d) > d) strongest = weight
  }
  return 1 - 0.15 * strongest
}
