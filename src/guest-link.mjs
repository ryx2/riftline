import { layoutVersions } from './maps.mjs'
import { FORMAT, decodeFrame } from './stream.mjs'

export const grace = 30000
export function send(c, msg) {
  if (c?.open)
    try {
      c.send(msg)
      return true
    } catch {}
}

// Each attempt gets a fresh signaling connection as well as a fresh WebRTC
// channel. A dropped phone network can invalidate both at the same time.
export function guestLink(Peer, address, profile, ui) {
  let peer, server, timeout, retry, deadline, heartbeat
  let stopped = false,
    active = false,
    started = false,
    waiting = false,
    loaded = false
  let ticket = ui.resume,
    last = 0,
    tries = 0

  function dispose() {
    clearTimeout(timeout)
    clearTimeout(retry)
    const old = peer
    server = peer = null
    active = false
    old?.destroy()
  }
  function stop() {
    if (stopped) return
    stopped = true
    clearInterval(heartbeat)
    clearTimeout(deadline)
    if (ticket && send(server, { type: 'leave' })) {
      // Allow the ordered channel to deliver an intentional departure.
      clearTimeout(timeout)
      setTimeout(dispose, 200)
    } else dispose()
  }
  function fail(reason) {
    if (stopped) return
    stop()
    ui.fail(reason)
  }
  function dropped(reason) {
    if (stopped) return
    if (!ticket) return fail(reason)
    dispose()
    if (!tries)
      deadline = setTimeout(() => fail('Could not reconnect. Join again with the room code.'), grace)
    tries++
    ui.reconnecting?.(tries)
    retry = setTimeout(dial, Math.min(3000, 350 * 2 ** (tries - 1)))
  }
  let layout
  function receive(m) {
    if (!m || typeof m !== 'object') return
    if (m.type === 'update')
      return fail('Different map versions. Refresh both browsers and create a new room.')
    if (m.type === 'layout') {
      layout = m
      return
    }
    if (m.type === 'full') return fail('Room full. Ask the host for a new match.')
    if (m.type === 'busy') return dropped('A player is still connected in another tab.')
    if (m.type === 'expired') return fail('Rejoin window expired. Join again with the room code.')
    if (m.type === 'ended') return fail('The host closed the room.')
    if (m.type === 'ticket') {
      if (ui.reconnecting && typeof m.value === 'string' && /^[a-f0-9]{32}$/.test(m.value)) {
        ticket = m.value
        ui.remember?.(ticket)
      }
      return
    }
    last = performance.now()
    if (m.type === 'ping') return
    const lobby = m.type === 'lobby' && !started
    const current = m.type === FORMAT ? decodeFrame(m) : m.type === 'state' ? m.game : null
    if (!lobby && !current?.players?.some((p) => p.id === m.id)) return
    const map = lobby ? m.map : current.map
    if (layoutVersions[map] && (layout?.map !== map || layout.revision !== layoutVersions[map]))
      return fail('Different map versions. Refresh both browsers and create a new room.')
    const resumed = tries > 0 || (!active && !!ui.resume)
    active = true
    tries = 0
    clearTimeout(timeout)
    clearTimeout(deadline)
    if (lobby) return ui.lobby(m)
    started = true
    waiting = !!current.warmup
    ui.state(current, m.id, resumed)
  }
  function dial() {
    if (stopped) return
    loaded = false
    layout = undefined
    timeout = setTimeout(
      () => dropped('Connection timed out. Try a different network or play offline.'),
      tries ? 5000 : 18000,
    )
    let attempt
    try {
      attempt = peer = new Peer(undefined, { debug: 0, secure: true })
    } catch {
      return dropped('Room connection failed. Check your internet and try again.')
    }
    const live = () => !stopped && attempt === peer
    attempt.on('open', () => {
      if (!live() || server) return
      let c
      try {
        c = attempt.connect(address, { reliable: true, serialization: 'json' })
      } catch {}
      if (!live()) return
      server = c
      if (!c) return dropped('Could not reach the host. Check the room code.')
      c.on('open', () => {
        if (!live()) return
        send(c, {
          name: profile.name,
          gun: profile.gun,
          perk: profile.perk,
          kit: profile.kit,
          type: 'join',
          layouts: layoutVersions,
          format: FORMAT,
          syncStart: !!ui.syncStart,
          syncLoad: !!ui.syncStart,
          recover: !!ui.reconnecting,
          resume: ticket,
        })
      })
      c.on('data', (m) => {
        if (live()) receive(m)
      })
      c.on('close', () => {
        if (live()) dropped('The host left or the connection closed.')
      })
      c.on('error', () => {
        if (live()) dropped('Could not reach the host. Check the room code.')
      })
    })
    attempt.on('connection', (c) => c.close())
    attempt.on('error', (e) => {
      // A live data channel can outlast signaling. Only retry on loss
      // of the game channel or if signaling fails during the handshake.
      if (!live() || active) return
      dropped(
        e.type === 'peer-unavailable'
          ? 'Room not found. Check the code and make sure the host is online.'
          : 'Room connection failed. Check your internet and try again.',
      )
    })
  }
  heartbeat = setInterval(() => {
    if (!active || stopped) return
    // Compiling an arena after a reload can stall both rendering and WebRTC
    // callbacks. Preserve the normal in-game timeout once the first frame lands.
    const slow = ui.syncStart && ((!started && !ticket) || waiting || (started && !loaded))
    if (performance.now() - last > (slow ? 55000 : ticket ? 7000 : 18000))
      return dropped('Host connection lost. Keep the host tab in front.')
    send(server, { type: 'ping' })
    if (ticket) ui.remember?.(ticket)
  }, 2000)
  dial()
  return {
    stop,
    staging(rendered) {
      if (active && rendered && !loaded) {
        loaded = send(server, { type: 'loaded' })
        if (loaded) last = performance.now()
      }
    },
    input(p) {
      if (active && !stopped) send(server, { type: 'input', ...p })
    },
  }
}
