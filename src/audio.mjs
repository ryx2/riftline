import { inLab } from './summit-plan.mjs'
import { floorAt } from './elevation.mjs'
import { eye } from './stance.mjs'
import { inLodge } from './maps.mjs'
import { ambience, railAudio } from './ambience.mjs'
import { assetURL } from './materials.mjs'
import { guns, dist, sight, wall } from './sim.mjs'
import { progress } from './handling.mjs'

// All offsets in seconds at the original rate. Include a gap after each
// sample so resampling never brings the next attack into this cue.
const bank = {
  cloth: [0, 0.48],
  catch: [0.53, 0.2],
  click: [0.78, 0.18],
  draw: [1.01, 0.34],
  clunk: [1.4, 0.39],
  slide: [1.84, 0.22],
  seat: [2.11, 0.47],
  brass: [2.63, 0.62],
  carbine0: [3.3, 0.42],
  carbine1: [3.74, 0.42],
  smg0: [4.18, 0.42],
  smg1: [4.62, 0.42],
  precision0: [5.06, 0.74],
  precision1: [5.82, 0.74],
  pistol0: [6.58, 0.42],
  pistol1: [7.02, 0.42],
  shotgun0: [7.46, 0.74],
  shotgun1: [8.22, 0.74],
  heavy0: [8.98, 0.42],
  heavy1: [9.42, 0.42],
  sniper0: [9.86, 0.74],
  sniper1: [10.62, 0.74],
  sidearm0: [11.38, 0.42],
  sidearm1: [11.82, 0.42],
  far0: [12.26, 0.74],
  far1: [13.02, 0.74],
  long0: [13.78, 0.74],
  long1: [14.54, 0.74],
  impact: [15.3, 0.31],
  low: [15.63, 0.44],
  glass: [21.25, 1.24],
}
// Four independent contacts per surface, with a 20ms safety gap per take.
const floor = ['snow', 'gravel', 'stone', 'grass', 'stone']
for (const [index, name] of ['grass', 'gravel', 'stone', 'snow'].entries())
  for (let i = 0; i < 4; i++) bank[name + i] = [16.09 + 0.32 * (index * 4 + i), 0.3]

function direction(p, me, d) {
  return (0.89 * ((p.x - me.x) * Math.cos(me.yaw) + (p.z - me.z) * Math.sin(me.yaw))) / Math.max(0.1, d)
}

// Recording, alternate take, base pitch, low-end weight.
const profiles = [
  ['carbine0', 'carbine1', 1, 0.42],
  ['smg0', 'smg1', 1.04, 0.23],
  ['precision0', 'long1', 0.98, 0.46],
  ['pistol0', 'sidearm0', 1.02, 0.27],
  ['shotgun0', 'shotgun1', 0.9, 0.62],
  ['heavy0', 'heavy1', 0.85, 0.51],
  ['sniper0', 'long0', 0.81, 0.72],
  ['carbine1', 'heavy1', 0.92, 0.43],
  ['smg1', 'pistol1', 1.13, 0.21],
  ['precision1', 'long1', 0.87, 0.56],
  ['sidearm1', 'sidearm0', 0.85, 0.44],
  ['shotgun1', 'shotgun0', 0.81, 0.65],
  ['heavy1', 'carbine1', 0.91, 0.51],
  ['sniper1', 'precision1', 0.94, 0.62],
  ['carbine1', 'carbine0', 0.83, 0.46],
  ['smg0', 'pistol1', 0.96, 0.25],
  ['long1', 'precision0', 0.88, 0.52],
  ['pistol1', 'pistol0', 1.09, 0.24],
  ['shotgun0', 'heavy1', 1.05, 0.5],
  ['heavy0', 'precision0', 0.79, 0.58],
  ['long0', 'sniper1', 0.72, 0.8],
  ['carbine0', 'precision1', 1.07, 0.37],
  ['smg1', 'smg0', 1.09, 0.22],
  ['precision0', 'heavy1', 0.97, 0.52],
  ['shotgun1', 'shotgun0', 0.95, 0.6],
  ['heavy0', 'carbine0', 1.02, 0.43],
  ['sniper1', 'long1', 0.9, 0.56],
  ['sidearm1', 'long0', 0.76, 0.56],
]
export function createSound(ctx) {
  const bus = ctx.createGain(),
    limit = ctx.createDynamicsCompressor()
  limit.threshold.value = -9
  limit.knee.value = 7
  limit.ratio.value = 6
  limit.attack.value = 0.002
  limit.release.value = 0.12
  bus.connect(limit).connect(ctx.destination)
  let buffer, loading
  async function decode(retry) {
    const response = await fetch(assetURL('field.wav'), retry ? { cache: 'reload' } : {})
    if (!response.ok) throw Error('Sound download failed')
    const data = await response.arrayBuffer()
    const decoded = await ctx.decodeAudioData(data)
    if (decoded.duration < 21.18) throw Error('Sound download incomplete')
    buffer = decoded
    return true
  }
  // Coalesce simultaneous gestures. A failed attempt can be retried in place
  // without making a second audio graph or replaying a backlog of old shots.
  function load() {
    if (buffer) return Promise.resolve(true)
    if (!loading)
      loading = decode(false)
        .catch(() => decode(true))
        .catch(() => {
          console.warn('Sound bank unavailable')
          return false
        })
        .finally(() => {
          loading = null
        })
    return loading
  }
  const ready = load()
  function play(name, volume, rate = 1, pan = 0, delay = 0, cutoff = 0, decay = 0) {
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
    const start = ctx.currentTime + delay
    if (decay) {
      gain.gain.setTargetAtTime(0, start + 0.009, decay)
      source.start(start, bank[name][0], Math.min(bank[name][1], (0.009 + 7 * decay) * rate))
    } else source.start(start, ...bank[name])
  }
  // A tap can both resume Web Audio and fire. The first simulation tick
  // can arrive before the resume promise resolves. Retain just the latest
  // local shot briefly, never a burst or a queue of other players' sounds.
  let waiting
  function resumed() {
    if (ctx.state === 'closed') return cancelWaiting()
    if (ctx.state !== 'running' || !waiting) return
    const { player, gun, at } = waiting
    waiting = undefined
    ctx.removeEventListener('statechange', resumed)
    if (performance.now() - at <= 200) shot(player, player, gun)
  }
  function cancelWaiting() {
    if (!waiting) return
    ctx.removeEventListener('statechange', resumed)
    waiting = undefined
  }
  function shot(p, me, id) {
    if (p === me) {
      cancelWaiting()
      if (ctx.state !== 'running') {
        if (ctx.state !== 'closed' && bus.gain.value && buffer) {
          waiting = { player: me, gun: id, at: performance.now() }
          ctx.addEventListener('statechange', resumed)
        }
        return
      }
    }
    const own = p === me,
      d = own ? 0 : dist(me, p)
    const pan = own ? 0 : direction(p, me, d)
    const [main, alternate, pitch, bass] = profiles[id]
    const take = Math.random() < 0.72 ? main : alternate
    const volume = own ? 0.56 : 0.38 / (1 + d * 0.14)
    const rate = pitch * (0.965 + Math.random() * 0.07)
    const cutoff = own ? 0 : 15000 / (1 + d * 0.24)
    const distant = d > 13
    const echo = Math.random() > 0.5 ? 'far0' : 'far1'
    const travel = Math.min(d / 343, 0.095)
    play(distant ? echo : take, volume, rate, pan, travel, cutoff)
    if (!distant) {
      const y = eye(p) - 0.16
      const roof = wall(p.x, y, p.z, 0, 1, 0)
      if (roof > 0 && roof < 4.5) {
        // A ceiling return and two lateral reflections replace the long
        // outdoor tail. Open doors let the side reflection escape.
        play(take, volume * 0.24, rate, pan * 0.68, travel + (2 * roof) / 343, 4400, 0.026)
        const rightX = Math.cos(me.yaw),
          rightZ = Math.sin(me.yaw)
        for (const side of [-1, 1]) {
          const gap = wall(p.x, y, p.z, rightX * side, 0, rightZ * side)
          if (gap <= 0 || gap > 6) continue
          const delay = travel + (2 * gap) / 343
          play(
            take,
            (volume * 0.29) / (1 + gap * 0.36),
            rate,
            pan * 0.55 + side * 0.41,
            delay,
            3800 / (1 + gap * 0.13),
            0.038,
          )
        }
      } else
        play(
          echo,
          volume * (own ? 0.34 : 0.61),
          rate * 0.87,
          pan * 0.62,
          travel + 0.007,
          own ? 6100 : cutoff * 0.64,
        )
    }
    if (own) {
      play('low', volume * bass, 0.88 + rate * 0.14, 0, 0.004)
      play('click', 0.076, 1.06 / rate, 0.26, 0.032)
      if (guns[id].rate >= 0.14 || Math.random() < 0.23)
        play('brass', 0.048, 1.2 / rate, 0.62, 0.32 + Math.random() * 0.16)
    }
  }
  // A shotgun can connect on the second or later pellet. Keep the first
  // confirmed impact for each trigger pull even when its first pellet missed.
  const heard = new Map()
  function impact(e, p, me) {
    if (!e.hit || (me.id !== e.hit && p !== me)) return
    if (heard.get(e.by) === e.volley && e.volley != null) return
    if (heard.size > 16) heard.clear()
    heard.set(e.by, e.volley)
    const out = p === me
    const rate = (e.head ? 1.11 : e.kill ? 0.8 : 0.94) * (0.91 + Math.random() * 0.18)
    const delay = out ? 0.046 : 0
    if (e.armor) {
      // A short, hard attack over the weight of the ordinary body hit.
      play('clunk', 0.46, 1.65 * rate, 0, delay)
      play('click', 0.32, 1.28 * rate, -0.09, delay + 0.008)
      play('brass', 0.12, 1.92 * rate, 0.18, delay + 0.025)
    }
    play('impact', out ? 0.66 : 0.45, rate, 0, delay, out ? 0 : 2600)
    play('impact', e.kill ? 0.39 : 0.25, rate * 0.68, 0, delay + 0.013, 680)
  }
  const takes = new WeakMap()
  function step(region, p, me, speed, slide = false, map, under = p.under, landing = false) {
    const own = p === me,
      d = own ? 0 : dist(p, me)
    if (!me.hp || d >= 16 || speed < 0.5 || !buffer || !bus.gain.value) return
    const behindCover = !own && !sight(me, under ? { ...p, under } : p)
    const weight = Math.min(1, speed / 8.5)
    const volume = (own ? 0.16 : 0.29 / (1 + 0.29 * d)) * (0.36 + 0.64 * weight)
    const fade = own ? 1 : Math.min(1, (16 - d) / 6)
    // Never play the same take on consecutive steps by the same mover.
    // A guest's own pose is replaced by each snapshot. The bus and the
    // renderer’s remote position objects stay stable between frames.
    const mover = own ? bus : p
    const index = ((takes.get(mover) ?? 0) + 1 + Math.floor(Math.random() * 3)) % 4
    takes.set(mover, index)
    const cutoff = behindCover ? 870 : 10500 / (1 + 0.12 * d)
    const boards = inLodge(map, p.x, p.z) || ((map === 17 || map === 18) && !!floorAt(p.x, p.z, under))
    const masonry = map === 10 && floorAt(p.x, p.z)?.bridge
    const surface = boards || masonry || inLab(map, p.x, p.z) ? 'stone' : floor[region]
    const pan = own ? 0 : direction(p, me, d)
    const level = volume * fade * (behindCover ? 0.43 : 1)
    // Layer a low, hollow knock beneath the heel on wooden boards.
    if (boards) play('clunk', level * 0.49, 0.84 + index * 0.04, pan, d / 343 + 0.005, 600)
    if (map === 22 && floorAt(p.x, p.z)?.mail) {
      // Steel loading plates ring just after the heel strikes.
      play('clunk', level * 0.67, 0.72 + index * 0.045, pan, d / 343, Math.min(cutoff, 2600))
      play('brass', level * 0.22, 0.68 + index * 0.04, pan, d / 343 + 0.014, Math.min(cutoff, 3700), 0.043)
    }
    if (landing) {
      // A low shoulder impact, followed by the vest and a short gear rattle.
      // Keep them quieter behind cover and use the same surface as footsteps.
      const start = d / 343
      play(surface + index, level * 1.8, 0.6, pan, start, cutoff * 0.68)
      play('impact', level * 1.57, 0.62, pan, start, Math.min(390, cutoff))
      play('cloth', level * 1.18, 0.88, pan, start + 0.032, cutoff)
      play('clunk', level * 0.69, 1.08, pan, start + 0.089, Math.min(4300, cutoff))
      return
    }
    if (slide) {
      play('cloth', level * 1.16, 0.84, pan, d / 343, cutoff)
      play(surface + index, level * 0.92, 0.76, pan, d / 343, cutoff * 0.64)
      play(surface + ((index + 1) % 4), level * 0.61, 0.54, pan, d / 343 + 0.13, cutoff * 0.55)
      return
    }
    play(
      surface + index,
      boards ? level * 0.85 : level,
      (boards ? 0.78 : 0.88) + 0.16 * weight + 0.08 * Math.random(),
      pan,
      d / 343,
      boards ? Math.min(cutoff, 3900) : cutoff,
    )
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
    load,
    rain: ambience(ctx, bus),
    train: railAudio(ctx, bus),
    play,
    shot,
    shatter(p, me) {
      if (!buffer || buffer.duration < bank.glass[0] + bank.glass[1] - 0.001) return
      const d = dist(p, me)
      if (d > 28) return
      play(
        'glass',
        0.93 / (1 + d * 0.14),
        0.94 + Math.random() * 0.12,
        direction(p, me, d),
        d / 343 + 0.016,
        Math.max(3600, 16000 - d * 500),
      )
    },
    impact,
    step,
    update,
    mute(value) {
      if (value) cancelWaiting()
      bus.gain.value = value ? 0 : 1
    },
  }
}
