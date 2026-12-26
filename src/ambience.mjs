import { assetURL } from './materials.mjs'

// Blend the tail into the first second of the decoded recording. Loop from
// the end of that opening second so encoder padding never makes a silent gap.
export function overlap(buffer) {
  const n = buffer.sampleRate
  if (buffer.length < n * 2) throw Error('Incomplete ambience')
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel)
    for (let i = 0; i < n; i++) {
      const angle = (i * Math.PI) / (2 * n)
      const end = samples.length - n + i
      samples[end] = samples[end] * Math.cos(angle) + samples[i] * Math.sin(angle)
    }
  }
  return buffer
}

// A single lazy decode per session. The desired state can change multiple
// times while the asset is loading, including exiting a room altogether.
export function ambience(ctx, bus) {
  let requested = false,
    buffer,
    loading,
    source,
    gain
  function start() {
    if (!requested || source) return
    source = ctx.createBufferSource()
    source.buffer = buffer
    source.loop = true
    source.loopStart = 1
    const level = ctx.createGain()
    gain = level.gain
    gain.value = 0
    source.connect(level).connect(bus)
    gain.setTargetAtTime(0.078, ctx.currentTime, 0.16)
    source.start(ctx.currentTime, source.loopStart)
  }
  return (active) => {
    if (active === requested) return
    requested = active
    if (!active) {
      if (source) {
        gain.setTargetAtTime(0, ctx.currentTime, 0.025)
        source.stop(ctx.currentTime + 0.15)
        source = gain = null
      }
    } else if (buffer) start()
    else if (!loading) {
      loading = fetch(assetURL('rain.mp3'))
        .then((response) => response.arrayBuffer())
        .then((bytes) => ctx.decodeAudioData(bytes))
        .then((sound) => {
          buffer = overlap(sound)
          start()
        })
        .catch(() => {
          loading = null
          console.warn('Rain recording unavailable')
        })
    }
  }
}
