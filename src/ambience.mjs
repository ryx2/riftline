import { trainMix } from './express.mjs'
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

// One lazy decode per session. Source playback follows the local pass
// instead of restarting each time a network snapshot advances the clock.
export function railAudio(ctx, bus) {
  let loading,
    buffer,
    voice,
    retryAt = 0
  function stop() {
    if (!voice) return
    voice.level.setTargetAtTime(0, ctx.currentTime, 0.015)
    voice.source.stop(ctx.currentTime + 0.085)
    voice = null
  }
  return (remaining, listener, rate = 1) => {
    if (!listener || !rate || ctx.state !== 'running' || !bus.gain.value) return stop()
    if (!buffer) {
      if (ctx.currentTime < retryAt) return
      loading ??= fetch(assetURL('express.mp3'))
        .then((response) => response.arrayBuffer())
        .then((bytes) => ctx.decodeAudioData(bytes))
        .then((sound) => (buffer = sound))
        .catch(() => {
          console.warn('Train sound unavailable')
          loading = null
          retryAt = ctx.currentTime + 15
        })
      return
    }
    const { time, gain, pan } = trainMix(remaining, listener)
    if (time >= buffer.duration) return stop()
    const now = ctx.currentTime
    if (voice) {
      voice.cursor += (now - voice.at) * voice.source.playbackRate.value
      voice.at = now
      if (Math.abs(voice.cursor - time) > 0.36 || voice.cursor >= buffer.duration) stop()
    }
    if (!voice) {
      const source = ctx.createBufferSource()
      const volume = ctx.createGain(),
        stereo = ctx.createStereoPanner?.()
      source.buffer = buffer
      volume.gain.value = 0
      source.connect(volume)
      if (stereo) volume.connect(stereo).connect(bus)
      else volume.connect(bus)
      source.start(now, time)
      voice = { source, level: volume.gain, pan: stereo?.pan, at: now, cursor: time }
    }
    voice.pan?.setTargetAtTime(pan, now, 0.047)
    voice.level.setTargetAtTime(gain, now, 0.045)
    voice.source.playbackRate.value = rate * Math.min(1.55, Math.max(0.45, 1 + (time - voice.cursor) * 3))
  }
}
