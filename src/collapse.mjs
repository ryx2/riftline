import { Euler, Quaternion, Vector3, MathUtils } from 'three'
import { floorAt } from './elevation.mjs'
import { free } from './sim.mjs'

const { smoothstep, clamp } = MathUtils
const up = new Vector3(0, 1, 0)
const V = Vector3,
  Q = Quaternion
const gravity = 9.81

// Pick a corridor in the actual floor of the arena. Try the direction of
// travel first, then turn along a wall before shortening the pose in a corner.
export function landingSpace(root, under, dx, dz) {
  const want = Math.atan2(dx, dz),
    { x, z } = root.position
  function clear(a, b, r) {
    const turn = root.rotation.y
    return free(
      x + a * Math.cos(turn) + b * Math.sin(turn),
      z - a * Math.sin(turn) + b * Math.cos(turn),
      r,
      under,
    )
  }
  for (const length of [1, 0.72, 0.44]) {
    for (const offset of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6]) {
      const angle = want + (offset * Math.PI) / 12
      const sign = Math.cos(angle) < -1e-5 ? -1 : 1
      const yaw = Math.atan2(Math.sin(angle) * sign, Math.cos(angle) * sign)
      const sin = Math.sin(yaw),
        cos = Math.cos(yaw)
      const fits = (u, v, r) => clear(u * cos + v * sin, v * cos - u * sin, r)
      if (!fits(0, sign * 0.42 * length, 0.33) || !fits(0, sign * 0.88 * length, 0.245)) continue
      if (!fits(0.21, -sign * 0.72 * length, 0.16) || !fits(-0.21, -sign * 0.72 * length, 0.16)) continue
      const sideClear = (side) =>
        fits(side * 0.72, 0.12 * sign, 0.18) &&
        fits(side * 0.64, -0.71 + 0.12 * sign, 0.18) &&
        fits(side * 0.68, -0.36 + 0.12 * sign, 0.18) &&
        fits(side * 0.73, 0.45 + 0.12 * sign, 0.17) &&
        fits(side * 0.55, 0.66 * sign, 0.14)
      const left = sideClear(-1),
        right = sideClear(1)
      return { sign, yaw, length, left, right }
    }
  }
  return { sign: 1, yaw: 0, length: 0.24, left: false, right: false }
}

// Capture the actual running, crouched or sliding pose. Solve in the rig's
// frame so the same animation works during replay and network interpolation.
export function collapse(root, contact, arms, legs, chest, weapon, under, side, front, vx, vz, high) {
  const { pelvis, head } = contact
  const space = landingSpace(root, !!under, side + vx * 0.135, front + vz * 0.135)
  const { sign, yaw, length, left, right } = space
  const floor = floorAt(root.position.x, root.position.z, under)
  const sn = Math.sin(root.rotation.y),
    cs = Math.cos(root.rotation.y)
  const gx = floor ? floor.gx * cs - floor.gz * sn : 0
  const gz = floor ? floor.gx * sn + floor.gz * cs : 0
  const grade = new Q().setFromUnitVectors(up, new V(-gx, 1, -gz).normalize())
  const frame = grade.clone().multiply(new Q().setFromAxisAngle(up, yaw))
  const spot = (u, y, v) => new V(u, y, v).applyQuaternion(frame)
  const orient = (pitch, yaw, roll) => new Q().setFromEuler(new Euler(pitch, yaw, roll, 'YXZ'))
  const slope = (v) => gx * v.x + gz * v.z
  const local = (node) => {
    const v = new V()
    for (; node !== root; node = node.parent) v.applyQuaternion(node.quaternion).add(node.position)
    return v
  }
  const rotation = (node) => {
    const q = new Q()
    for (; node !== root; node = node.parent) q.premultiply(node.quaternion)
    return q
  }
  const start = pelvis.position.clone(),
    hip = pelvis.quaternion.clone()
  const spine = chest.quaternion.clone(),
    neck = head.quaternion.clone()
  const recoil = spine.clone().multiply(orient(0.16 * front, 0, -0.22 * side))
  const turn = neck.clone().multiply(orient(0.13 * front * high, 0, -0.15 * side))
  const compact = 1 - length
  const targetHip = frame.clone().multiply(orient(sign * (1.16 - 0.83 * compact), 0, 0))
  const targetSpine = orient(sign * (0.48 - 0.15 * compact), 0.26 * side + 0.13, sign * 0.043)
  const targetHead = orient(-0.1 * sign, 0.4 * sign - 0.23 * side, 0.17)
  const carry = clamp(Math.hypot(vx, vz) * 0.021, 0, 0.159)
  const end = spot(0, 0.181 + compact * 0.13, sign * (0.108 + carry) * length)
  const drop = Math.max(0, start.y - slope(start) - end.y + slope(end))
  const seat = Math.sqrt((2 * drop) / gravity)
  const impact = Math.max(0.31, seat + 0.113)
  const limbs = contact.legs.map(({ boot, knee, hand, elbow }, i) => {
    const s = i ? 1 : -1
    const reach = (i ? right : left) ? 1 : 0.53
    const ankle = spot(s * (i ? 0.235 : 0.282), 0.143, -sign * length * (i ? 0.56 : 0.709))
    const palm = spot(s * (i ? 0.6 : 0.54) * reach, 0.09, sign * (i ? 0.31 : 0.68) * length)
    return {
      leg: [local(knee), local(boot)],
      arm: [local(elbow), local(hand)],
      boot: local(boot),
      foot: rotation(boot),
      knee: local(knee),
      hand: local(hand),
      grip: rotation(hand),
      elbow: local(elbow),
      ankle,
      palm,
      toe: frame.clone().multiply(orient(sign > 0 ? (i ? 0.34 : 1.07) : -0.26, -s * 0.33, s * 0.23)),
      wrist: frame.clone().multiply(orient(0.18, -s * 0.51, s * sign * 1.16)),
      bend: spot(s * 0.86, sign === 1 ? 0.79 : 0.17, -0.08),
      brace: spot(s * 0.84, 0.06, sign * (i ? 0.33 : -0.58)),
    }
  })
  // The receiver has its own trajectory once both hands release it. Keep
  // it on the open side and lay it along the body in tight passages.
  const startGun = local(weapon),
    gunQ = rotation(weapon)
  const gunSide = right ? 1 : left ? -1 : 1
  const open = left || right
  const dropped = spot(gunSide * (open ? 0.735 : 0.245), open ? 0.065 : 0.29, sign * 0.12 * length)
  const flat = frame.clone().multiply(orient(0, open ? 0.15 * gunSide : -0.15, gunSide * 1.54))
  const speed = 1.18
  const distance = Math.max(0, startGun.y - slope(startGun) - dropped.y + slope(dropped))
  const fallTime = (Math.sqrt(speed * speed + 2 * distance * gravity) - speed) / gravity
  const point = new V(),
    pole = new V(),
    rot = new Q(),
    inv = new Q(),
    parent = new V()
  const bounce = (t, velocity) => (t <= 0 ? 0 : Math.max(0, t * (velocity - 0.5 * gravity * t)))
  const startPole = new V(),
    normal = up.clone().applyQuaternion(grade)
  const origin = new V(),
    previous = new V(),
    basis = new Q(),
    turning = new Q(),
    identity = new Q()
  let chain,
    elapsed = 0,
    dt = 0
  // A folding limb can pass through a singularity where either bend is
  // valid. Bound the change from its last direction and enforce sole and
  // pad clearance in the slope frame, keeping the original bone lengths.
  function constrain(vector, base, length, distal) {
    const last = chain[+distal]
    origin.copy(base).applyQuaternion(basis).add(parent)
    previous.subVectors(last, origin).normalize()
    vector.normalize().applyQuaternion(basis)
    const angle = previous.angleTo(vector)
    const limit = (distal ? 15 : 11) * dt
    if (angle > limit) {
      turning.setFromUnitVectors(previous, vector)
      turning.slerp(identity, 1 - limit / angle)
      vector.copy(previous).applyQuaternion(turning)
    }
    const height = vector.dot(normal)
    const min = Math.min(0.999, ((distal ? 0.1 : 0.085) - origin.dot(normal)) / length)
    if (height < min) {
      vector.addScaledVector(normal, -height).normalize()
      vector.multiplyScalar(Math.sqrt(1 - min * min)).addScaledVector(normal, min)
    }
    last.copy(origin).addScaledVector(vector, length)
    vector.applyQuaternion(inv)
    if (!distal) vector.multiplyScalar(length)
  }
  function limb(solve, points, from, to, bend, q0, q1, t, lift) {
    chain = points
    basis.copy(inv).invert()
    point.lerpVectors(from, to, t)
    point.y += lift
    pole.copy(startPole).lerp(bend, t).applyQuaternion(inv)
    point.sub(parent).applyQuaternion(inv)
    rot.slerpQuaternions(q0, q1, t).premultiply(inv)
    solve(point, pole, rot, constrain)
  }
  function pose(time) {
    dt = time - elapsed
    elapsed = time
    // The knees buckle first. Pelvis and shoulders make separate contacts.
    const pivot = smoothstep(time, 0, impact)
    const torso = smoothstep(time, 0.078, impact + 0.013)
    const shock = smoothstep(time, 0, 0.071)
    const rebound = bounce(time - impact, 0.83)
    pelvis.position.lerpVectors(start, end, pivot)
    pelvis.position.y =
      slope(pelvis.position) +
      end.y -
      slope(end) +
      Math.max(0, drop - gravity * time * time * 0.5) +
      bounce(time - seat, 0.54)
    pelvis.quaternion.slerpQuaternions(hip, targetHip, pivot)
    chest.quaternion.slerpQuaternions(spine, recoil, shock).slerp(targetSpine, torso)
    chest.rotateX(-sign * rebound * 2.45)
    head.quaternion
      .slerpQuaternions(neck, turn, shock)
      .slerp(targetHead, smoothstep(time, 0.138, impact + 0.097))
    parent.copy(pelvis.position)
    inv.copy(pelvis.quaternion).invert()
    for (const [i, m] of limbs.entries()) {
      const t = smoothstep(time, 0.074 + i * 0.048, impact + 0.022 + i * 0.052)
      startPole.copy(m.knee).sub(start)
      limb(
        legs[i],
        m.leg,
        m.boot,
        m.ankle,
        m.bend,
        m.foot,
        m.toe,
        t,
        Math.sin(Math.PI * t) * (i ? 0.103 : 0.043),
      )
    }
    parent.copy(chest.position).applyQuaternion(pelvis.quaternion).add(pelvis.position)
    inv.multiplyQuaternions(pelvis.quaternion, chest.quaternion).invert()
    for (const [i, m] of limbs.entries()) {
      const land = impact + (i ? 0.056 : -0.049)
      const t = smoothstep(time, i ? 0.058 : 0.011, land)
      startPole.copy(m.elbow).sub(start)
      limb(arms[i], m.arm, m.hand, m.palm, m.brace, m.grip, m.wrist, t, bounce(time - land, 0.76))
    }
    const flight = Math.max(0, time - 0.047)
    const t = smoothstep(flight, 0, fallTime + 0.104)
    point.lerpVectors(startGun, dropped, t)
    point.y =
      slope(point) +
      dropped.y -
      slope(dropped) +
      Math.max(0, distance - speed * flight - gravity * flight * flight * 0.5) +
      bounce(flight - fallTime, 0.89)
    weapon.position.copy(point).sub(parent).applyQuaternion(inv)
    weapon.quaternion.slerpQuaternions(gunQ, flat, smoothstep(flight, 0, fallTime)).premultiply(inv)
    weapon.rotateZ(0.135 * Math.sin(Math.PI * t * 2) + gunSide * bounce(flight - fallTime, 1.15) * 2)
  }
  return { pose, impact }
}
