// In a portrait-only browser rotate the match clockwise. Both camera axes
// and pointer deltas must use the same basis as the rendered controls.
export function screenSize(touch, width = innerWidth, height = innerHeight) {
  const sideways = touch && width <= 600 && width < height
  return sideways ? { width: height, height: width, sideways } : { width, height, sideways }
}
export function axes(sideways, x, y) {
  return sideways ? [y, -x] : [x, y]
}

export function phoneDisplay(touch) {
  const viewport = window.visualViewport
  if (touch && viewport) {
    const magnified = () => viewport.scale > 1.001
    const syncZoom = () => document.documentElement.classList.toggle('zoomed', magnified())
    viewport.addEventListener('resize', syncZoom)
    window.addEventListener('pageshow', syncZoom)
    syncZoom()
    // WebKit can deliver native pinch gestures independently of pointer events.
    document.addEventListener(
      'gesturestart',
      (event) => {
        if (!magnified()) event.preventDefault()
      },
      { passive: false },
    )
  }
  let active = false,
    requested = false,
    locked = false
  function sync() {
    document.body.classList.toggle('sideways', active && screenSize(touch).sideways)
  }
  async function enter() {
    if (!touch || Math.min(innerWidth, innerHeight) > 600 || active) return
    active = true
    sync()
    const orientation = window.screen?.orientation
    if (!orientation?.lock) return
    try {
      if (!document.fullscreenElement && document.fullscreenEnabled) {
        await document.documentElement.requestFullscreen()
        requested = true
      }
      if (!active) return leave()
      await orientation.lock('landscape')
      locked = true
      if (!active) leave()
    } catch {
      // Some embedded browsers disable either capability. The rotated
      // layout stays in effect until a native landscape resize arrives.
    }
  }
  function leave() {
    active = false
    sync()
    if (locked) window.screen.orientation.unlock?.()
    if (requested && document.fullscreenElement === document.documentElement)
      document.exitFullscreen().catch(() => {})
    requested = locked = false
  }
  window.addEventListener('resize', sync)
  return { enter, leave }
}
