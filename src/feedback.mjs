import { angle, clamp, spread } from './sim.mjs'

// Keep only the bearing at the time of impact. Turning changes where the
// warning appears, but it cannot track an attacker after they move away.
export function warnings(nodes) {
  const slots = Array.from(nodes, (node) => ({ node, until: 0 }))
  function clear() {
    for (const slot of slots) {
      slot.until = 0
      if (!slot.node.hidden) slot.node.hidden = true
    }
  }
  function hit(shooter, me, now) {
    const bearing = Math.atan2(shooter.x - me.x, me.z - shooter.z)
    const slot =
      slots.find(
        (s) => s.until > now && (s.id === shooter.id || Math.abs(angle(bearing - s.bearing)) < 0.38),
      ) ?? slots.reduce((a, b) => (a.until <= b.until ? a : b))
    Object.assign(slot, { id: shooter.id, bearing, until: now + 1050 })
  }
  function draw(yaw, now) {
    for (const { node, bearing, until } of slots) {
      const remaining = until - now
      if (remaining <= 0) {
        if (!node.hidden) node.hidden = true
        continue
      }
      if (node.hidden) node.hidden = false
      const alpha = clamp(remaining / 690, 0, 1)
      node.style.opacity = String(alpha)
      node.style.transform =
        'rotate(' + angle(bearing - yaw) + 'rad) scale(' + (1 + Math.max(0, remaining - 900) * 0.00065) + ')'
    }
  }
  return { hit, draw, clear }
}

// Preview the half-angle used by the shot simulation, with readable limits
// for very accurate rifles and the widest shotguns on small screens.
export function reticle(player, gun, width, height) {
  const fov = width < height ? 88 : 73
  const focal = (height * 0.5) / Math.tan((fov * Math.PI) / 360)
  return Math.round(clamp(focal * Math.tan(spread(player, gun, false)), 5, Math.min(52, height * 0.1)))
}
