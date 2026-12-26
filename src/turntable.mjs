import * as T from 'three'
import { weapon } from './weapon.mjs'
import { pack, texture } from './view.mjs'

// Use one transparent canvas in the home button and the full inspection view.
export function turntable(canvas) {
  const scene = new T.Scene(),
    pivot = new T.Group(),
    camera = new T.PerspectiveCamera(27, 1, 0.02, 15)
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'low-power' })
  const cache = new Map()
  scene.add(pivot, new T.HemisphereLight(0xe9f5ff, 0x9bacc7, 1.68))
  function lamp(x, y, z, color, power) {
    const l = new T.DirectionalLight(color, power)
    l.position.set(x, y, z)
    scene.add(l)
  }
  lamp(1, 3, 2, 0xfff3e3, 3.4)
  lamp(-1, 1, -2, 0x8ad8ff, 6.4)
  lamp(-2, -0.4, 2, 0xffdbc4, 0.6)
  lamp(-3, 1, 0.5, 0xafdfff, 1.4)
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.08
  let prev,
    selected,
    rotation = 0,
    spin = true,
    anim = false,
    last = 0
  const compact = () => canvas.parentElement.id === 'mini'
  function frame(now) {
    if (!anim) return
    requestAnimationFrame(frame)
    if (document.hidden || !canvas.clientWidth || now - last < (compact() ? 60 : 30)) return
    const w = canvas.clientWidth,
      h = canvas.clientHeight
    if (!h) return
    const ratio = Math.min(devicePixelRatio, 1.75)
    if (canvas.width !== Math.floor(w * ratio) || canvas.height !== Math.floor(h * ratio)) {
      renderer.setPixelRatio(ratio)
      renderer.setSize(w, h, false)
    }
    camera.aspect = w / h
    camera.position.set(0, 0.28, Math.max(2.35, 4.95 / camera.aspect))
    camera.lookAt(0, 0, 0)
    camera.updateProjectionMatrix()
    const dt = Math.min(0.09, (now - last) / 1000)
    last = now
    if (spin) rotation += dt * (compact() ? 0.42 : 0.56)
    pivot.rotation.y = Math.PI / 2 + (compact() ? 0.48 * Math.sin(rotation) : rotation)
    pivot.rotation.z = 0.1
    pivot.rotation.x = 0.03
    renderer.render(scene, camera)
  }
  return {
    select(index) {
      if (index === selected) return
      if (prev) prev.visible = false
      if (!cache.has(index)) {
        const { g, ready } = weapon(pivot, index, pack, texture, true)
        const fit = () => {
          // Fit in local space even while the turntable is rotating.
          g.scale.setScalar(1)
          g.position.set(0, 0, 0)
          g.removeFromParent()
          const box = new T.Box3().setFromObject(g, true)
          const center = box.getCenter(new T.Vector3()),
            size = box.getSize(new T.Vector3())
          const k = Math.min(1.85 / size.z, 0.92 / size.y)
          g.scale.setScalar(k)
          g.position.copy(center).multiplyScalar(-k)
          pivot.add(g)
          if (selected === index) canvas.dataset.model = g.userData.detailed ? String(index) : 'fallback'
        }
        fit()
        ready.then(fit)
        cache.set(index, g)
      }
      selected = index
      prev = cache.get(index)
      prev.visible = true
      canvas.dataset.model = prev.userData.detailed ? String(index) : 'loading'
      rotation = -0.39
    },
    play(run) {
      if (anim === run) return
      anim = run
      if (run) requestAnimationFrame(frame)
    },
    toggle() {
      spin = !spin
      return spin
    },
    reset() {
      rotation = -0.38
    },
  }
}
