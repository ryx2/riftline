import { remoteInput } from './remote-input.mjs'
import { layoutVersions } from './maps.mjs'
import { guestLink, grace, send } from './guest-link.mjs'
import { FORMAT, encodeFrame, packet, congested } from './stream.mjs'
import { MAX, add, snapshot, newGame, bots, blank } from './sim.mjs'
export const clean = (s) =>
  String(s || '')
    .replace(/[^a-zA-Z0-9 _-]/g, '')
    .trim()
    .slice(0, 14) || 'Ranger'
export function randomCode() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => alphabet[b % 32]).join('')
}
const prefix = 'riftline-v2-'
export function loadPeer() {
  if (window.Peer) return Promise.resolve(window.Peer)
  return new Promise((resolve, reject) => {
    let el = document.createElement('script')
    el.src = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js'
    el.onload = () => (window.Peer ? resolve(window.Peer) : reject())
    el.onerror = reject
    document.head.appendChild(el)
  })
}
export function room(Peer, code, host, profile, ui) {
  if (!host) return { host, code, switchTeam() {}, ...guestLink(Peer, prefix + code, profile, ui) }
  const peer = new Peer(prefix + code, { debug: 0, secure: true })
  const game = newGame(profile.map, profile.mode),
    members = new Map(),
    seats = new Map()
  let loaded = false,
    deadline = 0,
    launch = 0
  let uid = 0,
    done = false,
    started = false,
    ready = false,
    nBots = 0
  const timer = setTimeout(
    () => fail('Connection timed out. Try a different network or play offline.'),
    18000,
  )
  const stop = () => {
    if (done) return
    done = true
    clearTimeout(timer)
    clearInterval(heartbeat)
    for (const seat of seats.values()) clearTimeout(seat.expiry)
    const flush = seats.size > 0
    seats.clear()
    for (const [c, v] of members) if (v.ticket) send(c, { type: 'ended' })
    const close = () => {
      for (const c of members.keys()) c.close()
      peer.destroy()
    }
    if (flush) setTimeout(close, 200)
    else close()
  }
  function fail(msg) {
    if (!done) {
      stop()
      ui.fail(msg)
    }
  }
  function lobby() {
    if (done || started) return
    nBots = Math.max(0, Math.min(profile.count || 0, MAX - game.players.length))
    let msg = { type: 'lobby', map: game.map, mode: game.mode, names: game.players.map((p) => p.name), nBots }
    if (game.players.some((p) => p.away)) msg.away = game.players.map((p) => !!p.away)
    if (game.relay) msg.teams = game.players.map((p) => p.team)
    ui.lobby(msg)
    for (let c of members.keys()) send(c, msg)
  }
  function enter() {
    ready = true
    clearTimeout(timer)
  }
  function state() {
    let frame, compat
    const now = performance.now()
    for (const [c, v] of members) {
      // Silence a held trigger even while the transport still looks open.
      if (now - v.move > 600) v.player.input.fire = v.player.input.tap = false
      if (v.sent && congested(c)) continue
      const id = v.player.id
      const msg = v.compact
        ? packet((frame ??= encodeFrame(game)), game.events, id, v.serial)
        : { type: 'state', id, game: (compat ??= snapshot(game)) }
      // Acknowledge only inputs consumed by a simulation tick. This field
      // is private to the recipient and never goes on the shared frame.
      if (v.compact) msg.ack = v.player.input.ack ?? 0
      if (send(c, msg)) {
        v.sent = true
        v.serial = game.serial
      }
    }
  }
  // Start the round only after the initial room has drawn the arena. Late
  // joiners never stop a running match. A stalled device cannot block friends
  // indefinitely and an older client can still join without this handshake.
  function staging(rendered, now = performance.now()) {
    const old = game.warmup
    if (!old) return
    if (rendered && !loaded) {
      loaded = true
      deadline = now + 45000
    }
    let total = 1,
      count = Number(loaded)
    for (const v of members.values())
      if (v.wait) {
        total++
        if (v.loaded) count++
      }
    if (!launch && loaded && (count === total || now >= deadline)) launch = now + 3000
    const seconds = launch ? Math.min(3, Math.ceil((launch - now) / 1000)) : 0
    if (launch && seconds <= 0) {
      delete game.warmup
      for (const v of members.values()) v.last = now
    } else {
      if (old.total === total && old.count === count && old.seconds === seconds) return
      game.warmup = { total, count, seconds }
    }
    state()
  }
  function release(v) {
    clearTimeout(v.expiry)
    seats.delete(v.ticket)
    game.players = game.players.filter((p) => p !== v.player)
    lobby()
  }
  function connectClient(c) {
    let closed = false
    const timeout = setTimeout(() => c.close(), 10000)
    function leave(voluntary = false) {
      if (closed) return
      closed = true
      clearTimeout(timeout)
      const v = members.get(c)
      members.delete(c)
      if (!v || done) return
      if (voluntary || !v.ticket) return release(v)
      v.player.input = blank()
      v.player.away = true
      v.channel = null
      v.expires = performance.now() + grace
      v.expiry = setTimeout(() => release(v), grace)
      lobby()
    }
    function reject(type) {
      closed = true
      send(c, { type })
      setTimeout(() => c.close(), 500)
    }
    c.on('data', (m) => {
      if (done || closed || !m || typeof m !== 'object') return
      let v = members.get(c)
      const now = performance.now()
      if (!v && m.type === 'join') {
        clearTimeout(timeout)
        const revision = layoutVersions[game.map]
        if (revision !== m.layouts?.[game.map]) return reject('update')
        if (revision) send(c, { type: 'layout', map: game.map, revision })
        // A private ticket belongs only to the channel that received it.
        // Never use the name, public room code or a frame ID as identity.
        if (m.resume != null) {
          v = seats.get(m.resume)
          if (!v || m.format !== FORMAT || (!v.channel && now >= v.expires)) return reject('expired')
          // A freshly duplicated tab cannot displace an active player.
          if (v.channel && now - v.last < 2500) return reject('busy')
          clearTimeout(v.expiry)
          if (v.channel) {
            // The old channel can still look open after a network switch.
            members.delete(v.channel)
            v.channel.close()
          }
          delete v.player.away
          v.player.input = blank()
          v.loaded = false
          v.sent = false
        } else {
          if (game.players.length >= MAX) {
            const idx = game.players.findIndex((p) => p.bot)
            if (idx < 0) return reject('full')
            game.players.splice(idx, 1)
          }
          const player = add(game, 'g' + ++uid, clean(m.name), m.gun, false, m.perk, m.kit)
          player.remote = true
          const compact = m.format === FORMAT
          v = { player, compact, wait: !started && compact && m.syncStart === true }
          if (compact && m.recover === true) {
            v.ticket = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
              b.toString(16).padStart(2, '0'),
            ).join('')
            seats.set(v.ticket, v)
          }
        }
        // Late joins and page reloads cannot pause a running match. Give
        // only the incoming channel the longer load timeout until it draws.
        v.loading = started && m.syncLoad === true
        Object.assign(v, { channel: c, serial: game.serial, last: now, move: now })
        v.motion = remoteInput(v.player, now)
        members.set(c, v)
        if (v.ticket) send(c, { type: 'ticket', value: v.ticket })
        if (started) state()
        else lobby()
      } else if (v) {
        if (m.type === 'leave') {
          leave(true)
          c.close()
          return
        }
        v.last = now
        if ((game.warmup || v.loading) && m.type === 'loaded') {
          v.loaded = true
          v.loading = false
        }
        if (started && !game.warmup && !game.over && m.type === 'input') {
          v.motion.push(m, now)
          v.move = now
        }
      }
    })
    c.on('close', () => leave())
    c.on('error', () => leave())
  }
  peer.on('open', () => {
    if (done || ready) return
    add(game, 'host', profile.name, profile.gun, false, profile.perk, profile.kit)
    enter()
    lobby()
  })
  peer.on('connection', (c) => {
    if (!done) connectClient(c)
    else c.close()
  })
  peer.on('error', (e) => {
    if (!ready)
      fail(
        e.type === 'peer-unavailable'
          ? 'Room not found. Check the code and make sure the host is online.'
          : 'Room connection failed. Check your internet and try again.',
      )
  })
  peer.on('disconnected', () => {
    if (!done && !peer.destroyed)
      try {
        peer.reconnect()
      } catch {}
  })
  const heartbeat = setInterval(() => {
    if (!ready || done) return
    for (const [c, v] of members) {
      const idle = performance.now() - v.last
      if (idle > (game.warmup || v.loading ? 55000 : v.ticket ? 7000 : 18000)) c.close()
      if (!started || game.warmup) send(c, { type: 'ping' })
    }
  }, 2000)
  return {
    stop,
    game,
    host,
    code,
    state,
    staging,
    drain() {
      if (!started || game.over || game.warmup) return
      const now = performance.now()
      for (const v of members.values()) v.motion.drain(now)
    },
    switchTeam(index) {
      if (started || !game.relay) return
      const p = game.players[index]
      if (!p) return
      const others = game.players.filter((q) => q.team !== p.team)
      if (others.length === MAX / 2) others.at(-1).team = p.team
      p.team = 1 - p.team
      lobby()
    },
    start() {
      if (!started) {
        if (ui.syncStart && members.size && [...members.values()].every((v) => v.wait)) {
          game.warmup = { total: members.size + 1, count: 0, seconds: 0 }
        }
        bots(game, nBots)
        started = true
        state()
      }
    },
  }
}
