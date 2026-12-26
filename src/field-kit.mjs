import { glove } from './gloves.mjs'
import * as T from 'three'
import { finish } from './finishes.mjs'

const textile = finish(true)
const pi = Math.PI
const vector = (...coords) => new T.Vector3(...coords)
// A continuous tapered cloth surface with puckered folds around the elbow.
function sleeveMesh() {
  const geo = new T.CylinderGeometry(1, 1, 1, 44, 56, true)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) {
    const angle = Math.atan2(p.getX(i), p.getZ(i))
    const t = p.getY(i) + 0.5
    const fold = t * 36 + Math.sin(angle * 3 + t * 9) * 1.45 + Math.sin(angle - t * 12)
    const gather = 0.007 * Math.sin(fold) - 0.003 * Math.cos(2 * fold) + 0.002 * Math.sin(angle * 13 + t * 14)
    const radius = 0.078 + 0.039 * Math.sqrt(t) + gather * Math.min(1, t * 9)
    p.setXYZ(i, p.getX(i) * radius, p.getY(i), p.getZ(i) * radius * 0.94)
  }
  geo.computeVertexNormals()
  return geo
}
const sleeve = sleeveMesh()
let watchFace
function dial(texture) {
  if (watchFace) return watchFace
  const face = texture(512, 512, (ctx) => {
    ctx.translate(256, 256)
    ctx.fillStyle = '#151c21'
    ctx.fillRect(-256, -256, 512, 512)
    for (let n = 0; n < 60; n++) {
      const major = n % 5 === 0
      ctx.fillStyle = major ? '#eee8cb' : '#929d9a'
      ctx.fillRect(major ? -7 : -2, -237, major ? 14 : 4, major ? 38 : 14)
      ctx.rotate(pi / 30)
    }
    ctx.fillStyle = '#e4eddc'
    ctx.textAlign = 'center'
    ctx.font = 'bold 52px Arial'
    ctx.fillText('12', 0, -140)
    ctx.fillText('6', 0, 179)
    ctx.fillText('9', -162, 16)
    ctx.fillText('3', 162, 16)
    ctx.font = 'bold 28px Arial'
    ctx.fillText('R  /  L', 0, -68)
    ctx.fillStyle = '#fd8844'
    ctx.fillText('200 M', 0, 94)
    ctx.rotate(-1.04)
    ctx.fillStyle = '#eaf5db'
    ctx.fillRect(-9, -132, 18, 156)
    ctx.rotate(1.86)
    ctx.fillRect(-6, -192, 12, 220)
    ctx.rotate(1.58)
    ctx.fillStyle = '#ff6023'
    ctx.fillRect(-4, -209, 8, 265)
    ctx.fillRect(-12, -12, 24, 24)
  })
  watchFace = new T.MeshBasicMaterial({ map: face })
  return watchFace
}
const dialGeo = new T.CircleGeometry(0.052, 48)
// Longitudinal centers of each modeled pistol grip, sampled at the palm.
const handleZ = [
  -124, -157, -114, -108, -127, -129, -129, -124, -138, -114, -108, -93, -163, -127, -119, -172, -115, -110,
  -187, -90, -123, -126, -153, -114, -118, -169, -128, -105,
]
export function fieldKit(parent, grip, pack, texture, machined, body, index) {
  const g = new T.Group()
  parent.add(g)
  const forearm = new T.Group()
  g.add(forearm)
  const metal = pack(forearm, false, machined)
  const fabric = pack(forearm, false, textile)
  const black = 0x191c1c,
    leather = 0x393730,
    canvas = 0x71624d,
    sand = 0x918063
  const wrist = vector(-0.112, -0.118, grip + 0.053)
  forearm.position.copy(wrist)
  const arm = vector(-0.27, -0.239, 0.516)
  const axis = arm.clone().normalize()
  const along = (t) => arm.clone().multiplyScalar(t)
  const orientation = (n) =>
    new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(vector(0, 1, 0), n))
  const rot = orientation(axis)
  function cuff(t, w, d, col, geo = body) {
    const v = along(t)
    fabric(v.x, v.y, v.z, w, d, w, col, geo, rot.x, rot.y, rot.z)
  }
  cuff(0.067, 0.149, 0.128, 0x252522)
  for (let i = 0; i < 7; i++) cuff(0.003 + i * 0.012, 0.151, 0.005, 0x434139)
  cuff(0.184, 0.16, 0.116, black)
  for (let j = 0; j < 3; j++) cuff(0.106 + j * 0.016, 0.16, 0.005, 0x504c41)
  cuff(0.252, 0.167, 0.054, 0x282927)
  cuff(0.282, 0.17, 0.009, sand)
  cuff(0.664, 1, 0.5, canvas, sleeve)
  cuff(0.326, 0.182, 0.036, 0x484839)
  cuff(0.345, 0.18, 0.008, sand)
  // Strap and crown follow the wrist. All bezel teeth share one instanced draw.
  const across = vector(0, 1, 0).cross(axis).normalize()
  const normal = axis.clone().cross(across).normalize().applyAxisAngle(axis, 0.33)
  const faceCenter = along(0.19).addScaledVector(normal, 0.079)
  const right = normal.clone().cross(axis)
  const watchRot = orientation(normal)
  function disc(x, y, z, width, height, col) {
    const v = faceCenter
      .clone()
      .addScaledVector(right, x * 0.89)
      .addScaledVector(normal, y)
      .addScaledVector(axis, z * 0.89)
    metal(v.x, v.y, v.z, width * 0.89, height, width * 0.89, col, body, watchRot.x, watchRot.y, watchRot.z)
  }
  disc(0, -0.003, 0, 0.142, 0.028, black)
  disc(0, 0.012, 0, 0.137, 0.008, 0x77766c)
  disc(0, 0.018, 0, 0.133, 0.008, 0x24272a)
  disc(0, 0.023, 0, 0.108, 0.004, 0x7e817b)
  disc(0.071, 0.003, 0, 0.019, 0.021, 0x565450)
  for (let j = 0; j < 36; j++) {
    const a = (j * pi) / 18
    const mark = j % 3 === 0
    disc(
      Math.sin(a) * 0.061,
      0.022,
      Math.cos(a) * 0.061,
      mark ? 0.005 : 0.002,
      0.002,
      j === 18 ? 0xe56528 : mark ? 0xdad5bb : 0x8a8c86,
    )
  }
  const face = new T.Mesh(dialGeo, dial(texture))
  face.scale.setScalar(0.89)
  face.position.copy(faceCenter).addScaledVector(normal, 0.0254)
  face.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right, axis.clone().negate(), normal))
  forearm.add(face)
  metal.end()
  fabric.end()
  const left = glove(true),
    rightGlove = glove(false)
  left.name = 'Support glove'
  rightGlove.name = 'Trigger glove'
  left.position.z = grip
  g.add(left)
  const firingHand = new T.Group()
  firingHand.position.z = ((handleZ[index] ?? -18) + 18) * 0.001
  rightGlove.position.y = -0.007
  firingHand.add(rightGlove)
  parent.add(firingHand)
  const trigger = pack(firingHand, false, textile)
  const armAxis = vector(0.2, -0.55, 0.49).normalize()
  const elbow = orientation(armAxis)
  for (let i = 0; i < 9; i++) {
    const pos = vector(0.042, -0.183, 0.045).addScaledVector(armAxis, 0.032 + 0.012 * i)
    trigger(
      pos.x,
      pos.y,
      pos.z,
      0.182,
      0.005,
      0.182,
      i === 8 ? sand : 0x494439,
      body,
      elbow.x,
      elbow.y,
      elbow.z,
    )
  }
  for (const [distance, w, d, col, geo] of [
    [0.084, 0.179, 0.157, 0x2d2f2a, body],
    [0.155, 0.19, 0.076, black, body],
    [0.204, 0.196, 0.054, canvas, body],
    [0.23, 0.207, 0.025, leather, body],
    [0.485, 1.16, 0.53, canvas, sleeve],
  ]) {
    const v = vector(0.042, -0.183, 0.045).addScaledVector(armAxis, distance)
    trigger(v.x, v.y, v.z, w, d, w, col, geo, elbow.x, elbow.y, elbow.z)
  }
  trigger.end()
  // Keep the elbow down and out as the gun rolls onto its side.
  const inverse = new T.Quaternion(),
    direction = new T.Vector3()
  function articulate(open, kick) {
    left.morphTargetInfluences[0] = open
    rightGlove.morphTargetInfluences[0] = kick
    inverse.copy(parent.quaternion).multiply(g.quaternion).invert()
    direction.set(-0.32, -0.31, 0.55).normalize().applyQuaternion(inverse)
    forearm.quaternion.setFromUnitVectors(axis, direction)
  }
  return { support: g, articulate }
}
