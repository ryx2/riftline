// Compare a delayed host pose with the move that produced it. At sprint
// speed the guest can already be several metres ahead of a valid echo.
// Only remember scalar copies. Movement mutates the local player every frame.
export function guestMotion(initial) {
  const sent = new Array(64)
  function remember(command, p) {
    const slot = command % sent.length
    const row = sent[slot] ?? (sent[slot] = {})
    row.command = command
    row.life = p.life
    row.correction = p.correction
    row.x = p.x
    row.z = p.z
    row.under = !!p.under
  }
  remember(0, initial)

  function reconcile(local, host, ack) {
    if (local.life !== host.life || local.correction !== host.correction) return false
    const row = sent[ack % sent.length]
    // Ordered frames carry exact coordinates. A correction invalidates all
    // earlier predictions, even if the player later visits the same spot.
    const matched =
      row &&
      row.command === ack &&
      row.life === host.life &&
      row.correction === host.correction &&
      row.x === host.x &&
      row.z === host.z &&
      row.under === !!host.under
    // Bound drift for older hosts, expired history or unknown positions.
    if (!matched && Math.hypot(local.x - host.x, local.z - host.z) >= 2.4) return false
    host.x = local.x
    host.z = local.z
    host.under = local.under
    return true
  }
  return { remember, reconcile }
}
