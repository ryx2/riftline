import * as T from 'three'
import { RADIUS, target, zoneColor } from './relay.mjs'

// One shared gradient around the perimeter. Stay depth-tested so the objective
// never paints over players, near walls or the interior of a building.
export function beacon(scene) {
  const group = new T.Group()
  scene.add(group)
  const material = new T.MeshBasicMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide })
  material.forceSinglePass = true
  const ring = new T.Mesh(new T.RingGeometry(RADIUS - 0.09, RADIUS, 80), material)
  ring.rotation.x = -Math.PI / 2
  group.add(ring)
  const wall = new T.CylinderGeometry(RADIUS, RADIUS, 0.65, 96, 1, true)
  const uv = wall.attributes.uv,
    rgba = []
  for (let i = 0; i < uv.count; i++) {
    const alpha = uv.getY(i) ? 0 : i % 8 === 1 ? 0.79 : 0.34
    rgba.push(1, 1, 1, alpha)
  }
  wall.setAttribute('color', new T.Float32BufferAttribute(rgba, 4))
  const fade = material.clone()
  fade.vertexColors = true
  const curtain = new T.Mesh(wall, fade)
  curtain.position.y = 0.325
  group.add(curtain)
  return (relay, me) => {
    group.visible = !!relay
    if (!relay) return
    const zone = target(relay)
    group.position.set(zone.x, 0.021, zone.z)
    material.color.set(zoneColor(relay.owner, me.team))
    fade.color.copy(material.color)
    fade.opacity = 0.73 + 0.25 * Math.cos(relay.remaining * (relay.remaining < 5 ? 8 : 3))
  }
}
