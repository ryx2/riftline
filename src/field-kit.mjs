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
export function fieldKit(parent, grip, pack, texture, machined, body, oval, bevel) {
  const g = new T.Group()
  parent.add(g)
  const metal = pack(g, false, machined)
  const fabric = pack(g, false, textile)
  const black = 0x191c1c,
    leather = 0x393730,
    canvas = 0x88765b,
    sand = 0xa39477
  const wrist = vector(-0.112, -0.118, grip + 0.053)
  const arm = vector(-0.27, -0.239, 0.516)
  const axis = arm.clone().normalize()
  const along = (t) => wrist.clone().addScaledVector(arm, t)
  const orientation = (n) =>
    new T.Euler().setFromQuaternion(new T.Quaternion().setFromUnitVectors(vector(0, 1, 0), n))
  const rot = orientation(axis)
  function cuff(t, w, d, col, geo = body) {
    const v = along(t)
    fabric(v.x, v.y, v.z, w, d, w, col, geo, rot.x, rot.y, rot.z)
  }
  cuff(0.079, 0.148, 0.16, leather)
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
  const faceCenter = along(0.211).addScaledVector(normal, 0.079)
  const right = normal.clone().cross(axis)
  const watchRot = orientation(normal)
  function disc(x, y, z, width, height, col) {
    const v = faceCenter.clone().addScaledVector(right, x).addScaledVector(normal, y).addScaledVector(axis, z)
    metal(v.x, v.y, v.z, width, height, width, col, body, watchRot.x, watchRot.y, watchRot.z)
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
  face.position.copy(faceCenter).addScaledVector(normal, 0.0254)
  face.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(right, axis.clone().negate(), normal))
  g.add(face)
  // Reinforced glove, with independent finger segments curving under the guard.
  const pad = (x, y, z, w, h, d, c, shape = oval, rx = 0, ry = 0, rz = 0) =>
    fabric(x, y, grip + z, w, h, d, c, shape, rx, ry, rz)
  pad(-0.093, -0.076, 0.005, 0.118, 0.154, 0.218, leather, oval, -0.32)
  pad(-0.119, -0.065, 0.01, 0.081, 0.129, 0.188, canvas, oval, -0.34)
  pad(-0.146, -0.063, 0.015, 0.036, 0.097, 0.148, black, bevel, -0.235, 0.16, 0.1)
  pad(-0.155, -0.063, 0.025, 0.026, 0.077, 0.109, 0x494738, bevel, -0.235, 0.16, 0.1)
  for (let j = 0; j < 5; j++)
    pad(-0.171, -0.05 - 0.008 * j, 0.047 - 0.015 * j, 0.006, 0.046, 0.005, black, oval, -0.235, 0.16, 0.1)
  pad(-0.087, -0.009, 0.022, 0.076, 0.077, 0.169, leather, oval, 0.48)
  pad(-0.093, 0.004, 0.017, 0.073, 0.067, 0.156, canvas, oval, 0.45)
  pad(-0.071, 0.027, -0.039, 0.052, 0.061, 0.088, black, oval, 0.18)
  pad(-0.087, 0.041, -0.023, 0.042, 0.033, 0.064, 0x484634, oval, 0.28)
  for (let j = 0; j < 4; j++) {
    const z = -0.078 + j * 0.041
    pad(-0.104, -0.1, z, 0.106, 0.074, 0.046, canvas, oval, 0, 0, 0.48)
    pad(-0.013, -0.093, z, 0.151, 0.067, 0.045, leather, oval, 0, 0, 0.28)
    pad(0.055, -0.056, z, 0.047, 0.107, 0.041, black, oval, 0, 0, -0.18)
    pad(-0.148, -0.087, z, 0.035, 0.073, 0.036, black, oval, 0.16, 0, 0.3)
    pad(-0.156, -0.089, z, 0.029, 0.044, 0.027, 0x5a5446, oval, 0.16, 0, 0.3)
  }
  metal.end()
  fabric.end()
  const trigger = pack(parent, false, textile)
  trigger(0.042, -0.157, -0.027, 0.148, 0.209, 0.203, leather, oval, -0.36)
  for (let i = 0; i < 3; i++) {
    trigger(-0.012, -0.142 - i * 0.037, -0.067 + 0.009 * i, 0.126, 0.049, 0.09, black, oval, -0.21, 0, 0.15)
    trigger(-0.039, -0.138 - i * 0.037, -0.062 + 0.009 * i, 0.081, 0.04, 0.083, leather, oval, -0.21)
  }
  trigger(0.035, -0.108, -0.124, 0.045, 0.042, 0.142, leather, oval, 0.045, -0.28)
  // The firing hand stays attached to the frame as the other hand moves.
  trigger(0.031, -0.171, 0.034, 0.19, 0.19, 0.17, leather, oval, -0.25)
  trigger(-0.039, -0.106, -0.005, 0.085, 0.08, 0.178, canvas, oval, -0.23, 0.13, 0.26)
  trigger(-0.067, -0.091, -0.068, 0.066, 0.063, 0.104, black, oval, 0.17, 0.29)
  for (let i = 0; i < 3; i++) {
    trigger(-0.072, -0.139 - i * 0.037, -0.048 + 0.01 * i, 0.043, 0.041, 0.102, leather, oval, -0.16, 0.25)
    trigger(-0.089, -0.143 - i * 0.037, -0.064 + 0.01 * i, 0.014, 0.026, 0.051, black, oval, -0.22, 0.25)
  }
  const armAxis = vector(0.2, -0.55, 0.49).normalize()
  const elbow = orientation(armAxis)
  for (const [distance, w, d, col, geo] of [
    [0.084, 0.179, 0.157, leather, body],
    [0.155, 0.19, 0.076, black, body],
    [0.204, 0.196, 0.054, canvas, body],
    [0.23, 0.207, 0.025, leather, body],
    [0.47, 1, 0.51, canvas, sleeve],
  ]) {
    const v = vector(0.042, -0.183, 0.045).addScaledVector(armAxis, distance)
    trigger(v.x, v.y, v.z, w, d, w, col, geo, elbow.x, elbow.y, elbow.z)
  }
  trigger.end()
  return g
}
