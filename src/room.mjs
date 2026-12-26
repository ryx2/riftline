import { FORMAT, encodeFrame, decodeFrame, packet, congested } from './stream.mjs'
import { MAX, add, accept, snapshot, newGame, bots } from './sim.mjs'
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
function send(c, msg) {
  if (c?.open)
    try {
      c.send(msg)
      return true
    } catch {}
}
export function room(Peer, code, host, profile, ui) {
  const peer = new Peer(host ? prefix + code : undefined, { debug: 0, secure: true })
  const game = newGame(profile.map, profile.mode),
    members = new Map()
  let loaded = false,
    deadline = 0,
    launch = 0,
    waiting = false
  let uid = 0,
    done = false,
    started = false,
    server,
    ready = false,
    nBots = 0,
    last = 0
  const timer = setTimeout(
    () => fail('Connection timed out. Try a different network or play offline.'),
    18000,
  )
  const stop = () => {
    done = true
    clearTimeout(timer)
    clearInterval(heartbeat)
    for (let c of members.keys()) c.close()
    peer.destroy()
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
    if (game.relay) msg.teams = game.players.map((p) => p.team)
    ui.lobby(msg)
    for (let c of members.keys()) send(c, msg)
  }
  function enter() {
    ready = true
    last = performance.now()
    clearTimeout(timer)
  }
  function state() {
    let frame, compat
    for (const [c, v] of members) {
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
    if (!host) {
      if (rendered && !loaded) loaded = send(server, { type: 'loaded' })
      return
    }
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
    const seconds = launch ? Math.ceil((launch - now) / 1000) : 0
    if (launch && seconds <= 0) {
      delete game.warmup
      for (const v of members.values()) v.last = now
    } else {
      if (old.total === total && old.count === count && old.seconds === seconds) return
      game.warmup = { total, count, seconds }
    }
    state()
  }
  function connectClient(c) {
    let joined = false
    const timeout = setTimeout(() => {
      if (!joined) c.close()
    }, 10000)
    c.on('data', (m) => {
      if (done || !m || typeof m !== 'object') return
      if (!joined && m.type === 'join') {
        clearTimeout(timeout)
        if (game.players.length >= MAX) {
          let idx = game.players.findIndex((p) => p.bot)
          if (idx < 0) {
            send(c, { type: 'full' })
            setTimeout(() => c.close(), 500)
            return
          }
          game.players.splice(idx, 1)
        }
        let player = add(game, 'g' + ++uid, clean(m.name), m.gun, false, m.perk, m.kit)
        player.remote = true
        joined = true
        members.set(c, {
          player,
          compact: m.format === FORMAT,
          wait: !started && m.format === FORMAT && m.syncStart === true,
          serial: game.serial,
          last: performance.now(),
          move: performance.now(),
        })
        if (started) state()
        else lobby()
      } else if (joined) {
        const v = members.get(c)
        if (!v) return
        let now = performance.now()
        v.last = now
        if (game.warmup && m.type === 'loaded') v.loaded = true
        if (started && !game.warmup && !game.over && m.type === 'input') {
          accept(v.player, m, (now - v.move) / 1000)
          v.move = now
        }
      }
    })
    const leave = () => {
      clearTimeout(timeout)
      let v = members.get(c)
      if (!v) return
      game.players = game.players.filter((p) => p !== v.player)
      members.delete(c)
      lobby()
    }
    c.on('close', leave)
    c.on('error', leave)
  }
  function connectHost() {
    const c = (server = peer.connect(prefix + code, { reliable: true, serialization: 'json' }))
    c.on('open', () =>
      send(c, {
        name: profile.name,
        gun: profile.gun,
        perk: profile.perk,
        kit: profile.kit,
        type: 'join',
        format: FORMAT,
        syncStart: !!ui.syncStart,
      }),
    )
    c.on('data', (m) => {
      if (done || !m) return
      if (m.type === 'full') return fail('Room full. Ask the host for a new match.')
      if (!ready) enter()
      last = performance.now()
      if (m.type === 'lobby' && !started) ui.lobby(m)
      const current = m.type === FORMAT ? decodeFrame(m) : m.type === 'state' ? m.game : null
      if (current?.players?.some((p) => p.id === m.id)) {
        started = true
        waiting = !!current.warmup
        ui.state(current, m.id)
      }
    })
    c.on('close', () => fail('The host left or the connection closed.'))
    c.on('error', () => fail('Could not reach the host. Check the room code.'))
  }
  peer.on('open', () => {
    if (done || ready || server) return
    if (host) {
      add(game, 'host', profile.name, profile.gun, false, profile.perk, profile.kit)
      enter()
      lobby()
    } else connectHost()
  })
  peer.on('connection', (c) => {
    if (host && !done) connectClient(c)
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
    if (host) {
      for (let [c, v] of members) {
        if (performance.now() - v.last > (game.warmup ? 55000 : 18000)) c.close()
        else if (performance.now() - v.move > 600) v.player.input.fire = false
        if (!started || game.warmup) send(c, { type: 'ping' })
      }
    } else {
      if (performance.now() - last > (ui.syncStart && (!started || waiting) ? 55000 : 18000))
        return fail('Host connection lost. Keep the host tab in front.')
      send(server, { type: 'ping' })
    }
  }, 2000)
  return {
    stop,
    game,
    host,
    code,
    state,
    staging,
    switchTeam(index) {
      if (!host || started || !game.relay) return
      const p = game.players[index]
      if (!p) return
      const others = game.players.filter((q) => q.team !== p.team)
      if (others.length === MAX / 2) others.at(-1).team = p.team
      p.team = 1 - p.team
      lobby()
    },
    start() {
      if (host && !started) {
        if (ui.syncStart && members.size && [...members.values()].every((v) => v.wait)) {
          game.warmup = { total: members.size + 1, count: 0, seconds: 0 }
        }
        bots(game, nBots)
        started = true
        state()
      }
    },
    input: (p) => send(server, { type: 'input', ...p }),
  }
}
