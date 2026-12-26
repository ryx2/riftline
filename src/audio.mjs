import { assetURL } from './materials.mjs'
import { guns, dist } from './sim.mjs'
import { progress } from './handling.mjs'

// Offset and duration in the mono sample bank. The 50 ms gaps between
// samples protect against resampling bleed across cue boundaries.
const bank = {
  crack: [0, 0.7],
  snap: [0.75, 0.5],
  boom: [1.3, 1.4],
  cloth: [2.75, 0.48],
  catch: [3.28, 0.2],
  click: [3.53, 0.18],
  draw: [3.76, 0.34],
  clunk: [4.15, 0.39],
  slide: [4.59, 0.22],
  seat: [4.86, 0.47],
  brass: [5.38, 0.62],
}
// Dry report, action pitch and low-frequency outdoor reflection.
const profiles = {
  Rifle: ['crack', 1, 0.52],
  SMG: ['snap', 1.13, 0.24],
  Pistol: ['snap', 0.93, 0.32],
  DMR: ['crack', 0.87, 0.72],
  Sniper: ['crack', 0.76, 1.05],
  LMG: ['snap', 0.77, 0.68],
  Shotgun: ['crack', 0.67, 0.98],
}

export function createSound(ctx) {
  const bus = ctx.createGain(),
    limit = ctx.createDynamicsCompressor()
  limit.threshold.value = -9
  limit.knee.value = 7
  limit.ratio.value = 6
  limit.attack.value = 0.002
  limit.release.value = 0.12
  bus.connect(limit).connect(ctx.destination)
  let buffer
  const ready = fetch(assetURL('field.wav'))
    .then((r) => r.arrayBuffer())
    .then((data) => ctx.decodeAudioData(data))
    .then((decoded) => {
      buffer = decoded
    })
    .catch(() => console.warn('Sound bank unavailable'))
  function play(name, volume, rate = 1, pan = 0, delay = 0, cutoff = 0) {
    if (!buffer || !bus.gain.value || ctx.state !== 'running') return
    const source = ctx.createBufferSource(),
      gain = ctx.createGain()
    source.buffer = buffer
    source.playbackRate.value = rate
    gain.gain.value = volume
    source.connect(gain)
    let last = gain
    if (cutoff) {
      const filter = ctx.createBiquadFilter()
      filter.frequency.value = cutoff
      last = last.connect(filter)
    }
    if (pan && ctx.createStereoPanner) {
      const lr = ctx.createStereoPanner()
      lr.pan.value = pan
      last = last.connect(lr)
    }
    last.connect(bus)
    source.start(ctx.currentTime + delay, ...bank[name])
  }
  function shot(p, me, id) {
    const own = p === me,
      d = own ? 0 : dist(me, p)
    const pan = own
      ? 0
      : (0.89 * ((p.x - me.x) * Math.cos(me.yaw) + (p.z - me.z) * Math.sin(me.yaw))) / Math.max(0.1, d)
    const gun = guns[id]
    const [sample, pitch, bass] = profiles[gun.type]
    const volume = own ? 0.58 : 0.38 / (1 + d * 0.115)
    const rate = pitch * (1.015 - 0.02 * (id % 4) + 0.061 * (Math.random() - 0.5))
    const cutoff = own ? 0 : 14000 / (1 + d * 0.22)
    play(sample, volume, rate, pan, 0, cutoff)
    play('boom', volume * bass, 0.91 + rate * 0.15, pan * 0.68, 0.004, own ? 3400 : cutoff * 0.55)
    if (own) {
      play('click', 0.105, 1.06 / rate, 0.26, 0.032)
      if (gun.rate >= 0.14 || Math.random() < 0.23)
        play('brass', 0.052, 1.2 / rate, 0.62, 0.32 + Math.random() * 0.16)
    }
  }
  let previous = 0,
    aiming = false,
    lastLife,
    lastGun
  function update(game, p, input) {
    const t = progress(game, p),
      gun = guns[p.gun]
    if (lastLife !== p.life || lastGun !== p.gun || !p.hp) {
      previous = 0
      aiming = false
      lastLife = p.life
      lastGun = p.gun
    }
    const next = !!(p.hp && input.ads && !p.reloading)
    if (aiming !== next && p.hp) play('cloth', 0.078, next ? 1.8 : 1.42, -0.15)
    aiming = next
    const crossed = (at) => previous < at && t >= at
    if (t > previous) {
      const pitch = gun.type === 'LMG' ? 0.82 : gun.type === 'Pistol' ? 1.18 : 1
      if (crossed(0.035)) play('cloth', 0.13, 1.32, -0.2)
      if (gun.type === 'Shotgun') {
        const count = Math.max(1, gun.clip - p.ammo)
        for (let j = 0; j < count; j++)
          if (crossed(0.17 + (0.56 * (j + 0.55)) / count))
            play('catch', 0.23, 1.23 + Math.random() * 0.16, -0.16)
      } else {
        if (crossed(0.19)) play('catch', 0.26, pitch, -0.12)
        if (crossed(0.265)) play('draw', 0.2, pitch, -0.32)
        if (crossed(0.4)) play('cloth', 0.15, pitch, -0.43)
        if (crossed(0.57)) play('clunk', 0.18, pitch, -0.23)
        if (crossed(0.685)) play('click', 0.32, pitch, -0.08)
      }
      if (crossed(0.77)) play('slide', 0.22, pitch, 0.08)
      if (crossed(0.812)) play('seat', 0.32, 1.24 * pitch, 0.12)
    }
    previous = t
  }
  return {
    ready,
    play,
    shot,
    update,
    mute(value) {
      bus.gain.value = value ? 0 : 1
    },
  }
}
