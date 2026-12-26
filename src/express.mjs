// The same remaining match time is available in snapshots and replays.
// A three-car train clears the 44 m viaduct before the next pass.
const center = 3.86,
  speed = 14,
  halfLength = 21.35
export const passTime = (remaining) => (15 - (remaining % 15)) % 15
export const carriageX = (seconds) => (seconds - center) * speed

// Keep the loudest axle crossing close to the listener. A passenger car is
// several metres long, so the stereo image never jumps at the centreline.
export function trainMix(remaining, listener) {
  const time = passTime(remaining + listener.x / speed)
  const x = carriageX(time),
    z = -listener.z
  const range = Math.hypot(x, z, 9)
  return {
    time,
    gain: 0.43 / (1 + 0.037 * Math.abs(z)),
    pan: (0.81 * (Math.cos(listener.yaw) * x + Math.sin(listener.yaw) * z)) / range,
  }
}

// Display NOW while any car is above the middle of the crossing.
export function nextExpress(seconds) {
  const first = center - halfLength / speed,
    last = center + halfLength / speed
  if (seconds >= first && seconds <= last) return 0
  return Math.ceil(first - seconds + (seconds > last ? 15 : 0))
}
