import { coach, buses } from './bus-plan.mjs'
import { lintel } from './summit-plan.mjs'
import { car } from './mail-plan.mjs'

// The host and renderer use the same layout order. Each bit represents one
// firing port, independent of the solid sill and overhead collision shapes.
export function windows(blocks) {
  const panes = []
  for (const b of blocks) {
    let { x, z, h: bottom } = b,
      top
    switch (b.type) {
      case 'labSill':
        top = lintel
        z += b.lab * 0.2
        break
      case 'highSill':
        top = b.windowTop
        break
      case 'sill':
        top = 2.2
        break
      case 'busSeat': {
        const bus = buses.find((bus) => Math.abs(x - bus.x) < coach.half)
        x += Math.sign(x - bus.x) * (b.w / 2 - 0.05)
        top = coach.ceiling
        break
      }
      case 'carSill':
        top = car.lintel
        break
      default:
        continue
    }
    panes.push({ x, z, bottom, side: b.d > b.w, width: Math.max(b.d, b.w), height: top - bottom })
  }
  return panes
}

// Trace only the part of the shot that survived cover and player tests.
// A hit may pass through both facing panes, without consuming a pellet.
export function pierce(g, panes, e, p, eye) {
  for (let i = 0; i < panes.length; i++) {
    if (g.broken & (1 << i)) continue
    const { side, x, z, bottom, width, height } = panes[i]
    const delta = side ? e.x - p.x : e.z - p.z
    const t = (side ? x - p.x : z - p.z) / delta
    if (!(t > 0 && t <= 1)) continue
    const u = side ? p.z + (e.z - p.z) * t - z : p.x + (e.x - p.x) * t - x
    const v = eye + (e.y - eye) * t - bottom
    if (Math.abs(u) >= width / 2 || v <= 0 || v >= height) continue
    g.broken |= 1 << i
    ;(e.glass ??= []).push([i, Math.round(u * 1000) || 0, Math.round(v * 1000), Math.sign(delta)])
  }
}
