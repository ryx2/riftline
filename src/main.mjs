import { phoneDisplay, axes } from './phone.mjs'
import { dragScale } from './touch-aim.mjs'
import { standings } from './standings.mjs'
import { fieldHUD, feedEntry, elimination, updateMarkup, weaponMark } from './hud.mjs'
import { startSlide } from './stance.mjs'
import { warnings, reticle } from './feedback.mjs'
import { highlight } from './highlight.mjs'
import { guestMotion } from './guest-motion.mjs'
import { guestFire } from './guest-fire.mjs'
import { playback } from './playback.mjs'
import { retainEvents } from './stream.mjs'
import { squads, target, RADIUS, zoneColor } from './relay.mjs'
import { invitation, inviteCard } from './invites.mjs'
import { icon, modeIcon } from './insignia.mjs'
import { createSound } from './audio.mjs'
import { setup, selections, mapImage, briefing, portrait } from './setup.mjs'
import { modes, perks } from './catalog.mjs'
import { maps, district } from './maps.mjs'
import { newGame, add, bots, tick, walk, dist, clamp, angle, blank, guns, MAX, activate } from './sim.mjs'
import { grace } from './guest-link.mjs'
import { room, randomCode, clean, loadPeer } from './room.mjs'
import { createView } from './view.mjs'
const $ = (id) => document.getElementById(id),
  touch = matchMedia('(pointer:coarse)').matches || (navigator.maxTouchPoints > 0 && innerWidth < 1150)
const display = phoneDisplay(touch)
let highlights,
  timeline,
  prediction,
  trigger,
  view,
  game,
  me,
  net,
  session = 0,
  prev = 0,
  seq = 0,
  acc = 0,
  netTime = 0,
  lastLife = 0
let input = blank(),
  keys = new Set(),
  feed = [],
  plateUntil = 0,
  brokenUntil = 0,
  hitUntil = 0,
  lethalUntil = 0,
  killUntil = 0,
  hurtUntil = 0,
  radarTime = 0,
  toastTimer,
  paused = false,
  reconnecting = false,
  manual = false,
  held = false,
  tap = false
let context,
  sound,
  muted = false
const instruments = fieldHUD($)
const incoming = warnings($('incoming').children)
const hud = $('hud'),
  canvas = $('world'),
  menu = $('menu')
const read = (key, def) => {
  try {
    return localStorage.getItem('rift-' + key) || def
  } catch {
    return def
  }
}
function save(k, v) {
  try {
    localStorage.setItem('rift-' + k, v)
  } catch {}
}
$('name').value = read('name', 'Ranger' + (10 + Math.floor(Math.random() * 90)))
const preview = setup(read, save, show)
$('sens').value = read('sens', '100')
function sensitivity() {
  $('sensLabel').textContent = $('sens').value + '%'
}
sensitivity()
$('sens').oninput = () => {
  sensitivity()
  save('sens', $('sens').value)
}
if (touch) $('hint').textContent = 'Drag to move and aim • Matches open in landscape'
let mouseAim = false,
  keyAim = false,
  tapAim = false,
  hintsUntil = 0
$('bindings').hidden = touch
$('assistSettings').hidden = !touch
for (const [id, choices] of Object.entries({
  aimKey: ['KeyQ', 'KeyE', 'KeyF', 'KeyC', 'Space'],
  aimMode: ['toggle', 'hold'],
  aimAssist: ['light', 'off'],
  replayMode: ['on', 'off'],
})) {
  const control = $(id)
  const saved = read(id, '')
  const buttons = choices.map((value) => {
    const button = document.createElement('button')
    button.dataset.value = value
    button.textContent = value.replace('Key', '') + (id === 'aimMode' ? ' to aim' : '')
    button.onclick = () => {
      select(value)
      save(id, value)
      describeAim()
    }
    $(id + 'Choices').appendChild(button)
    return button
  })
  function select(value) {
    control.value = value
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.value === value)))
  }
  select(choices.includes(saved) ? saved : choices[0])
}
for (const [section, symbol] of Object.entries({
  options: touch ? 'scope' : 'pad',
  setup: 'group',
  wait: 'signal',
  lobby: 'group',
})) {
  const marker = document.createElement('span')
  marker.innerHTML = icon(symbol)
  $(section).querySelector('h2').prepend(marker)
}
const crouchKey = () => ($('aimKey').value === 'KeyC' ? 'KeyV' : 'KeyC')
function describeAim() {
  const crouch = crouchKey().slice(-1)
  $('crouchHint').textContent = crouch
  const key = $('aimKey').value.replace('Key', '')
  const action = $('aimMode').value === 'hold' ? 'Hold' : 'Tap'
  $('aimHint').textContent = action + ' ' + key + ' / RMB'
  const hints = touch
    ? [
        ['run', 'Left stick', 'Edge to sprint'],
        ['map', 'Look', 'Drag right side'],
        ['ammo', 'Fire', 'Drag to track'],
        ['scope', 'Aim', 'Tap to toggle'],
        ['box', 'Reload', 'Circular arrow'],
        ['crouch', 'Crouch', 'Tap to toggle'],
        ['speed', 'Slide', 'Sprint + crouch'],
        ['rank', 'Standings', 'Tap the score'],
      ]
    : [
        ['WASD', 'Move'],
        ['Shift', 'Sprint'],
        [action + ' ' + key, 'Aim'],
        ['Hold RMB', 'Aim'],
        ['Click', 'Lock & fire'],
        ['R', 'Reload'],
        [crouch, 'Crouch'],
        ['Sprint + ' + crouch, 'Slide'],
        ['Tab', 'Standings'],
        ['Esc', 'Unlock & pause'],
      ]
  $('briefControls').innerHTML = hints
    .filter((_, n) => (touch ? n < 6 : [0, 1, 2, 4, 5, 6].includes(n)))
    .map(([id, label, tip]) =>
      touch
        ? '<span>' + icon(id) + (id === 'run' ? 'Move' : label) + '</span>'
        : '<span><kbd>' + id + '</kbd>' + label + '</span>',
    )
    .join('')
  $('guide').innerHTML = hints
    .map(([id, label, tip]) =>
      touch
        ? '<span>' + icon(id) + '<b>' + label + '</b>' + tip + '</span>'
        : '<span><kbd>' + id + '</kbd>' + label + '</span>',
    )
    .join('')
}
describeAim()
function syncAim() {
  input.ads = keyAim || mouseAim || tapAim
  $('aim').classList.toggle('on', input.ads)
  $('aim').setAttribute('aria-pressed', String(input.ads))
}
function spawnHints(now) {
  if (hintsUntil === 0 && $('loading').hidden && !paused) hintsUntil = now + 5000
  const visible =
    now < hintsUntil &&
    me.hp > 0 &&
    !game.over &&
    !paused &&
    !input.ads &&
    !input.fire &&
    !keys.has('Tab') &&
    $('toast').hidden
  $('reminder').hidden = touch || !visible
  $('touch').classList.toggle('labels', touch && visible)
}
function profile() {
  let name = clean($('name').value)
  $('name').value = name
  save('name', name)
  return { name, kit: Number($('armory').dataset.kit), ...selections() }
}
function show(id) {
  menu.hidden = !id
  for (let el of menu.children) el.hidden = el.id !== id
}
function toast(s) {
  $('toast').textContent = s
  $('toast').hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => ($('toast').hidden = true), 4200)
}
let audioFailed = false,
  failureAt = 0
function audioFailure() {
  audioFailed = true
  failureAt = performance.now()
  audioUI()
}
function soundSetup(check = false) {
  if (muted) return
  try {
    const fresh = !sound || !context || context.state === 'closed'
    if (fresh) {
      const next = new (window.AudioContext || window.webkitAudioContext)()
      sound = createSound(next)
      context = next
    }
    const current = context
    const bank = fresh ? sound.ready : sound.load()
    const resumed = current.state === 'running' ? true : current.resume()
    Promise.all([bank, resumed])
      .then(([ok]) => {
        if (context !== current || muted) return
        if (!ok || current.state !== 'running') return audioFailure()
        audioFailed = false
        audioUI()
        if (check || fresh) sound.play('click', 0.16)
      })
      .catch(() => {
        if (context === current) audioFailure()
      })
  } catch {
    audioFailure()
  }
}
// Some browsers suspend or interrupt the audio graph on a tab switch,
// a phone call, or screen lock. The next real gesture may be needed to resume.
function wakeAudio() {
  if (muted || !game || document.hidden) return
  if (audioFailed && performance.now() - failureAt < 3000) return
  if (audioFailed || context?.state !== 'running') soundSetup()
}
for (const event of ['pointerdown', 'pointerup', 'touchend', 'keydown', 'pageshow'])
  window.addEventListener(event, wakeAudio, { capture: true, passive: true })
document.addEventListener('visibilitychange', wakeAudio)
function audioUI() {
  const quiet = muted || audioFailed
  $('waves').setAttribute('d', quiet ? 'M17 9l5 6m-5 0 5-6' : 'M16 8q4 4 0 8m3-11q7 7 0 14')
  $('mute').textContent = muted ? 'Sound off' : audioFailed ? 'Sound unavailable · Mute' : 'Sound on'
  $('sound').setAttribute('aria-label', muted ? 'Enable sound' : audioFailed ? 'Retry sound' : 'Mute sound')
  $('audioRetry').hidden = muted || !audioFailed
}
muted = read('mute', '0') === '1'
audioUI()
$('audioRetry').onclick = () => soundSetup(true)
$('sound').onclick = $('mute').onclick = (e) => {
  if (e.currentTarget === $('sound') && audioFailed && !muted) return soundSetup(true)
  muted = !muted
  save('mute', +muted)
  audioUI()
  sound?.mute(muted)
  if (!muted) soundSetup(true)
}
function ensure() {
  soundSetup()
  if (view) return true
  try {
    view = createView(canvas, touch, (...args) => sound?.step(...args))
    return true
  } catch (e) {
    console.error(e)
    toast('3D unavailable. Enable hardware acceleration or try a WebGL 2 browser.')
    return false
  }
}
function reset() {
  if ($('toast').textContent === mouseHint) $('toast').hidden = true
  points.clear()
  keys.clear()
  held = tap = manual = false
  input = blank()
  syncStance()
  stickId = lookId = fireId = null
  $('nub').style.transform = ''
  keyAim = mouseAim = tapAim = false
  syncAim()
}
// Keep the private seat in this tab only. A shared invitation carries
// the public room code and never contains the rejoin ticket.
const seatKey = 'rift-rejoin'
function rememberSeat(code, ticket) {
  try {
    if (ticket) sessionStorage.setItem(seatKey, JSON.stringify({ code, ticket, until: Date.now() + grace }))
    else sessionStorage.removeItem(seatKey)
  } catch {}
}
function recentSeat() {
  try {
    const seat = JSON.parse(sessionStorage.getItem(seatKey))
    if (seat?.until > Date.now() && /^[A-Z0-9]{6}$/.test(seat.code) && /^[a-f0-9]{32}$/.test(seat.ticket))
      return seat
    rememberSeat()
  } catch {}
}
function exit(msg) {
  if (net) rememberSeat()
  reconnecting = false
  ++session
  display.leave()
  game = me = null
  highlights = timeline = prediction = trigger = null
  paused = false
  net?.stop()
  net = null
  document.exitPointerLock?.()
  reset()
  show()
  hud.hidden = true
  preview?.play(true)
  $('home').hidden = false
  if (msg) toast(msg)
}
document.querySelectorAll('.back').forEach((b) => (b.onclick = () => exit()))
function options() {
  paused = !!game
  reset()
  document.exitPointerLock?.()
  $('invite').hidden = !net
  $('leave').hidden = !game
  if (net) $('invite').textContent = 'Copy invite • ' + net.code
  $('settingsTitle').textContent = game ? (net ? 'Match menu' : 'Paused') : 'Controls'
  $('resume').textContent = game ? 'Resume' : 'Done'
  show('options')
}
$('pause').onclick = $('help').onclick = options
$('resume').onclick = () => {
  show()
  paused = false
  if (game) {
    soundSetup()
    if (!touch) toast(mouseHint)
  }
}
const mouseHint = 'Click the arena to capture the mouse. Esc releases it.'
function lock() {
  if (touch || paused || !game || document.pointerLockElement || !canvas.requestPointerLock) return
  try {
    canvas.requestPointerLock()?.catch(() => {})
  } catch {}
}
function begin(g, id) {
  highlights = highlight()
  hud.classList.remove('replaying')
  $('highlight').hidden = true
  view.clearImpacts()
  activate(g.map)
  game = g
  me = g.players.find((p) => p.id === id)
  $('loading').hidden = view.prepare(g.map, me.gun)
  if (!$('loading').hidden) briefing(g, me)
  $('staging').hidden = true
  lastLife = me.life
  hintsUntil = 0
  seq = g.serial
  timeline = net && !net.host ? playback() : null
  trigger = timeline ? guestFire(me) : null
  prediction = timeline ? guestMotion(me) : null
  timeline?.push(g, performance.now())
  feed = []
  incoming.clear()
  plateUntil = brokenUntil = lethalUntil = hitUntil = killUntil = hurtUntil = acc = netTime = 0
  prev = performance.now()
  preview?.play(false)
  $('home').hidden = true
  hud.hidden = false
  $('touch').hidden = !touch
  $('board').hidden = true
  $('scorebar').setAttribute('aria-expanded', 'false')
  $('board').style.setProperty('--arena', mapImage(g.map))
  $('toast').hidden = true
  show()
  paused = false
  reset()
}
$('solo').onclick = () => {
  if (!ensure()) return
  display.enter()
  const p = profile(),
    g = newGame(p.map, p.mode)
  add(g, 'you', p.name, p.gun, false, p.perk, p.kit)
  bots(g, p.count)
  begin(g, 'you')
}
function updateLobby({ names, nBots, map, mode, teams, away }) {
  reconnecting = paused = false
  $('roomBanner').style.backgroundImage = mapImage(map)
  $('roomRules').innerHTML = modeIcon(mode) + maps[map].name + ' / ' + modes[mode].name
  show('lobby')
  $('code').textContent = net.code
  if (!$('roomQR').hidden) {
    const link = invitation(location, net.code)
    try {
      inviteCard($('roomQR'), link)
    } catch {
      hideQR()
    }
  }
  $('players').innerHTML = icon('group') + names.length + ' / ' + MAX + icon('bots') + nBots + ' bots'
  const roster = document.createElement('div')
  roster.id = 'roster'
  names.forEach((name, i) => {
    const member = document.createElement(teams && net.host ? 'button' : 'span')
    member.textContent = clean(name)
    if (!i || away?.[i]) {
      const badge = document.createElement('b')
      badge.textContent = i ? 'Reconnecting' : 'Host'
      member.appendChild(badge)
    }
    if (teams) {
      const side = document.createElement('strong')
      side.textContent = squads[teams[i]]
      member.dataset.squad = teams[i]
      if (net.host) {
        member.setAttribute('aria-label', 'Switch ' + clean(name) + ' from ' + side.textContent)
        member.onclick = () => net.switchTeam(i)
      }
      member.appendChild(side)
    }
    roster.appendChild(member)
  })
  $('players').appendChild(roster)
  $('start').hidden = !net.host
  $('note').textContent = net.host
    ? teams
      ? 'Tap a player to switch teams. Bots fill the smaller team.'
      : 'Keep this tab active while hosting. Friends can also join mid-match.'
    : 'Waiting for the host to start.'
}
$('start').onclick = () => {
  net.start()
  begin(net.game, 'host')
  if (net.game.players.length === 1) toast('Waiting for opponents. Share your room from the match menu.')
}
function receive(g, id, resumed) {
  if (!game || resumed) {
    // Discard stale prediction, buffered shots and the pre-drop viewpoint.
    reconnecting = false
    begin(g, id)
    if (resumed) toast('Reconnected • ' + maps[g.map].name)
    return
  }
  let p = g.players.find((p) => p.id === id)
  trigger.confirm(g, p)
  retainEvents(game, g, seq)
  timeline.push(g, performance.now())
  if (me.life === p.life && p.hp && me.hp && !g.over) {
    const keep = prediction.reconcile(me, p, g.ack)
    if (keep && p.duck != null && me.duck != null) p.duck = me.duck
    if (keep && p.slide != null && me.slide != null) {
      p.slide = me.slide
      p.slideYaw = me.slideYaw
      p.runUp = me.runUp
    } else {
      p.runUp = 0
      if (p.slide) p.slideYaw = p.yaw
    }
    p.yaw = me.yaw
    p.pitch = me.pitch
  }
  game = g
  me = p
}
function retryRoom(attempt) {
  if (!reconnecting) {
    reconnecting = true
    paused = true
    reset()
    document.exitPointerLock?.()
    $('status').textContent = 'Reconnecting'
    $('retryInfo').hidden = false
    show('wait')
  }
  $('retryCount').textContent = 'Attempt ' + attempt
}
async function connect(host, resume) {
  let code = host ? randomCode() : $('roomInput').value.trim().toUpperCase()
  if (!/^[A-Z0-9]{6}$/.test(code)) return toast('Enter a six-character room code.')
  if (!ensure()) return
  display.enter()
  let attempt = ++session
  $('retryInfo').hidden = true
  $('status').textContent = host ? 'Creating room…' : resume ? 'Rejoining room…' : 'Joining room…'
  show('wait')
  let timeout = setTimeout(() => {
    if (session === attempt) exit('Matchmaking did not load. Check your connection.')
  }, 12000)
  try {
    const Peer = await loadPeer()
    if (session !== attempt) return
    net = room(Peer, code, host, profile(), {
      syncStart: true,
      resume,
      remember: (ticket) => rememberSeat(code, ticket),
      reconnecting: retryRoom,
      fail: exit,
      lobby: updateLobby,
      state: receive,
    })
  } catch {
    if (session === attempt) exit('Matchmaking unavailable. Check your internet or practice offline.')
  } finally {
    clearTimeout(timeout)
  }
}
$('host').onclick = () => connect(true)
$('join').onclick = () => {
  show('setup')
  $('roomInput').focus()
}
$('connect').onclick = () => connect(false)
$('roomInput').onkeydown = (e) => {
  if (e.key === 'Enter') connect(false)
}
const offline = location.protocol === 'file:'
function hideQR() {
  $('roomQR').hidden = true
  $('joinHint').textContent = 'Enter room code'
}
async function copyInvite() {
  if (!net) return
  const v = invitation(location, net.code)
  try {
    await navigator.clipboard.writeText(v)
    toast(offline ? 'Room code copied. Friends need their own copy of the game.' : 'Invite link copied.')
  } catch {
    prompt('Copy this invite', v)
  }
}
$('copy').onclick = $('invite').onclick = copyInvite
if (offline) {
  hideQR()
  $('copy').textContent = 'Copy code'
} else if (typeof navigator.share === 'function') {
  $('shareRoom').hidden = false
  $('shareRoom').onclick = async () => {
    if (!net) return
    try {
      await navigator.share({
        title: 'Riftline',
        text: 'Join my private match',
        url: invitation(location, net.code),
      })
    } catch (error) {
      if (error.name !== 'AbortError') toast('Sharing unavailable. Use Copy link instead.')
    }
  }
}
const saved = recentSeat()
let hash = location.hash.slice(1).toUpperCase()
if (!hash && saved) hash = saved.code
if (/^[A-Z0-9]{6}$/.test(hash)) {
  $('roomInput').value = hash
  const invite = document.createElement('button')
  invite.className = 'primary'
  invite.id = 'acceptInvite'
  const seat = saved?.code === hash ? saved : null
  invite.textContent = (seat ? 'Rejoin ' : 'Join room ') + hash
  $('join').textContent = 'Join another room'
  $('join').parentNode.insertBefore(invite, $('host'))
  $('host').hidden = true
  const expiry = seat ? setTimeout(() => restore(), seat.until - Date.now()) : null
  const restore = () => {
    clearTimeout(expiry)
    if (seat) rememberSeat()
    invite.remove()
    if (!offline) history.replaceState(history.state, '', location.pathname + location.search)
    $('host').hidden = false
    $('host').className = 'primary'
    $('join').textContent = 'Join room'
  }
  $('join').onclick = () => {
    restore()
    $('roomInput').value = ''
    show('setup')
    $('roomInput').focus()
  }
  invite.onclick = () => {
    restore()
    $('roomInput').value = hash
    connect(false, seat?.until > Date.now() ? seat.ticket : undefined)
  }
}
function look(x, y, finger = false) {
  if (!me || paused || !me.hp || game.over) return
  const s = (((touch ? 0.0054 : 0.0023) * $('sens').value) / 100) * (input.ads ? 0.48 : 1)
  const scale =
    finger && input.ads && $('aimAssist').value === 'light' ? dragScale(me, game.players, x * s, -y * s) : 1
  me.yaw = angle(me.yaw + x * s * scale)
  me.pitch = clamp(me.pitch - y * s * scale, -1.35, 1.35)
}
window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && !e.repeat) {
    if (document.pointerLockElement) return
    if (!menu.hidden) {
      if (!$('armory').hidden) $('done').click()
      else if (!$('options').hidden) $('resume').click()
      else exit()
    } else if (game) options()
    return
  }
  if (!game || paused || !$('loading').hidden) return
  if (!$('highlight').hidden) {
    if (['Space', 'Enter', 'Tab'].includes(e.code)) {
      e.preventDefault()
      if (!e.repeat) highlights.skip()
    }
    return
  }
  if (['Tab', 'Space', 'ArrowUp', 'ArrowDown'].includes(e.code)) e.preventDefault()
  if (e.code === $('aimKey').value && !e.repeat && me.hp) {
    keyAim = $('aimMode').value === 'hold' || !keyAim
    syncAim()
  }
  if (e.code === crouchKey() && !e.repeat) toggleStance()
  keys.add(e.code)
  if (e.code === 'KeyR') input.reload = true
})
window.addEventListener('keyup', (e) => {
  keys.delete(e.code)
  if (e.code === $('aimKey').value && $('aimMode').value === 'hold') {
    keyAim = false
    syncAim()
  }
})
document.addEventListener('pointerlockchange', () => {
  if (!document.pointerLockElement && game && !paused) options()
})
window.addEventListener('blur', () => {
  reset()
  if (game && !net) options()
  else if (document.pointerLockElement === canvas) document.exitPointerLock?.()
})
canvas.oncontextmenu = (e) => e.preventDefault()
window.addEventListener('mousemove', (e) => {
  if (document.pointerLockElement === canvas || manual) look(e.movementX, e.movementY)
})
canvas.onmousedown = (e) => {
  if (!game || paused || touch) return
  if (!$('highlight').hidden) {
    if (e.button === 0) highlights.skip()
    return
  }
  manual = true
  if (e.button === 0) {
    if ($('toast').textContent === mouseHint) $('toast').hidden = true
    lock()
    held = tap = true
  }
  if (e.button === 2) {
    mouseAim = true
    syncAim()
  }
}
window.addEventListener('mouseup', (e) => {
  if (touch) return
  if (e.button === 0) held = false
  if (e.button === 2) {
    mouseAim = false
    syncAim()
  }
  if (!e.buttons) manual = false
})
let stickId = null,
  lookId = null,
  fireId = null,
  points = new Map()
function stick(e) {
  let box = $('stick').getBoundingClientRect(),
    r = box.width * 0.35,
    x = e.clientX - box.left - box.width / 2,
    y = e.clientY - box.top - box.height / 2
  ;[x, y] = axes(view.viewport().sideways, x, y)
  let scale = Math.max(1, Math.hypot(x, y) / r)
  x /= scale
  y /= scale
  input.a = x / r
  input.f = -y / r
  input.run = input.f > 0.92
  $('nub').style.transform = 'translate(' + x + 'px,' + y + 'px)'
}
window.addEventListener('pointerdown', (e) => {
  if (!touch || !game || paused || !$('highlight').hidden) return
  const id = e.pointerId
  if (e.target.closest('#stick')) {
    stickId = id
    stick(e)
  } else if (e.target === $('shoot')) {
    fireId = id
    tap = held = true
  } else if (e.target === canvas) lookId = id
  else return
  points.set(id, e)
  e.target.setPointerCapture?.(id)
  e.preventDefault()
})
window.addEventListener('pointermove', (e) => {
  const id = e.pointerId,
    old = points.get(id)
  if (!old) return
  if (stickId === id) stick(e)
  if (lookId === id || fireId === id) {
    const [x, y] = axes(view.viewport().sideways, e.clientX - old.clientX, e.clientY - old.clientY)
    look(x, y, e.pointerType === 'touch')
  }
  points.set(id, e)
})
function endPointer(e) {
  let id = e.pointerId
  points.delete(id)
  if (stickId === id) {
    input.a = input.f = 0
    input.run = false
    stickId = null
    $('nub').style.transform = ''
  }
  if (fireId === id) {
    held = false
    fireId = null
  }
  if (lookId === id) lookId = null
}
window.addEventListener('pointerup', endPointer)
window.addEventListener('pointercancel', endPointer)
function syncStance() {
  $('crouch').classList.toggle('on', input.crouch)
  $('crouch').setAttribute('aria-pressed', String(input.crouch))
}
function toggleStance() {
  if (!me?.hp || paused || game.over || game.warmup) return
  if (me.duck == null) return toast('Host needs to refresh to enable crouching')
  if (me.slide > 0) return
  input.crouch = !input.crouch
  const sliding = input.crouch && input.run && input.f > 0.55 && !input.fire && !input.ads && startSlide(me)
  if (!sliding) sound?.play('cloth', 0.12, input.crouch ? 1.31 : 1.6)
  syncStance()
}
$('crouch').innerHTML = icon('crouch')
// A second thumb may never produce a synthetic click while the first
// holds the stick. Act on contact and retain keyboard activation.
$('crouch').onpointerdown = (e) => {
  if (e.button === 0) toggleStance()
}
$('crouch').onclick = (e) => {
  if (!e.detail) toggleStance()
}
$('aim').onclick = () => {
  tapAim = !tapAim
  syncAim()
}
$('mag').onclick = () => (input.reload = true)
$('closeBoard').onclick = () => keys.delete('Tab')
$('scorebar').onclick = () => (keys.has('Tab') ? keys.delete('Tab') : keys.add('Tab'))
function event(e, now) {
  let p = game.players.find((p) => p.id === e.by),
    q = game.players.find((p) => p.id === e.hit)
  if (!p) return
  // Keep the feed current without mixing live gunshots and tracers into a replay.
  if (!$('highlight').hidden && !me.hp) {
    if (e.kill && q) feed.unshift({ t: now + 3900, html: feedEntry(me, p, q, e) })
    return
  }
  if (e.kill && q === me && me.dead > 1.9 && $('replayMode').value === 'on') view.prepare(game.map, e.gun)
  const glass = view.shot(p, e, p === me, me)
  if (glass) sound?.shatter(glass, me)
  if (!e.extra && !e.previewed) sound?.shot(p, me, e.gun)
  if (!q) return
  sound?.impact(e, p, me)
  if (q === me) {
    incoming.hit(p, me, now)
    if (e.armor) brokenUntil = now + 1150
    hurtUntil = now + 210
  }
  if (p === me) {
    if (e.armor) plateUntil = now + 445
    if (e.kill) lethalUntil = now + 275
    hitUntil = Math.max(lethalUntil, now + 165)
    if (e.kill) {
      killUntil = now + 1400
      $('kill').innerHTML = elimination(q, e)
    }
  }
  // Start loading a potential winner's detailed first-person rig at match point.
  if (e.kill && !game.relay && p.k === modes[game.mode].limit - 1) view.prepare(game.map, p.gun)
  if (e.kill) feed.unshift({ t: now + 3900, html: feedEntry(me, p, q, e) })
}
function str(id, s) {
  if ($(id).textContent !== s) $(id).textContent = s
}
function heading() {
  const scale = $('compass').getContext('2d')
  const degrees = (360 + (me.yaw * 180) / Math.PI) % 360
  scale.clearRect(0, 0, 800, 66)
  scale.textAlign = 'center'
  scale.shadowBlur = 4
  scale.shadowColor = 'black'
  for (let n = -12; n <= 12; n++) {
    const bearing = (Math.round(degrees / 5) + n) * 5
    const label = (bearing + 360) % 360,
      x = 400 + (bearing - degrees) * 6.5
    scale.fillStyle = '#ffffffcc'
    const major = label % 45 === 0
    scale.fillRect(x, 40, 2, major ? 18 : label % 15 ? 6 : 12)
    if (major || label % 15 === 0) {
      scale.font = major ? 'bold 24px Arial' : '18px Arial'
      scale.fillText(major ? ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'][label / 45] : String(label), x, 33)
    }
  }
  scale.fillStyle = '#ffbb60'
  scale.fillRect(398, 37, 4, 27)
}
function ui(now) {
  const gun = guns[me.gun],
    t = Math.ceil(game.time),
    dead = !me.hp,
    over = game.over > 0
  if (over || dead) incoming.clear()
  else incoming.draw(me.yaw, now)
  $('damage').style.opacity = over ? '0' : now < hurtUntil ? '.76' : me.hp < 35 ? '.32' : '0'
  $('kill').hidden = now >= killUntil || dead || over
  const plate = $('plate')
  plate.hidden = now >= plateUntil || dead || over
  if (!plate.hidden) {
    const t = (plateUntil - now) / 445
    plate.style.opacity = String(Math.min(1, t * 2.6))
    plate.style.transform = 'translateY(-50%) scale(' + (1 + 0.44 * t ** 7) + ')'
  }
  const hit = $('hit'),
    cross = $('cross')
  hit.hidden = now >= hitUntil || dead || over
  if (!hit.hidden) {
    const lethal = now < lethalUntil
    const t = (hitUntil - now) / (lethal ? 275 : 165)
    hit.style.color = lethal ? '#ff542f' : 'white'
    hit.style.opacity = String(Math.min(1, t * 2.6))
    hit.style.transform =
      'translate(-50%,-50%) rotate(45deg) scale(' + ((lethal ? 1.28 : 1) + 0.39 * t * t * t) + ')'
  }
  cross.hidden = dead || over || input.ads
  if (!cross.hidden) {
    cross.classList.toggle('confirmed', !hit.hidden)
    const diameter = (reticle(me, gun, view.viewport().width, view.viewport().height) + 6) * 2 + 'px'
    if (cross.style.width !== diameter) cross.style.width = cross.style.height = diameter
  }
  const clock = Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0')
  const relay = game.relay
  $('waypoint').hidden = !relay || over
  if (relay) {
    const zone = target(relay),
      distance = dist(me, zone)
    const direction = angle(Math.atan2(zone.x - me.x, me.z - zone.z) - me.yaw)
    $('bearing').style.transform = 'rotate(' + direction + 'rad)'
    $('bearing').hidden = distance <= RADIUS
    $('waypoint').style.color = zoneColor(relay.owner, me.team)
    const task =
      relay.owner === -2
        ? 'Contested'
        : relay.owner === me.team
          ? distance <= RADIUS
            ? 'Holding'
            : 'Defend'
          : relay.owner === -1
            ? 'Capture'
            : 'Retake'
    str(
      'orders',
      task +
        ' ' +
        String.fromCharCode(65 + relay.index) +
        '  ·  ' +
        Math.ceil(relay.remaining) +
        's' +
        (distance > RADIUS ? '  ·  ' + Math.ceil(distance) + 'm' : ''),
    )
  }
  instruments.score(game, me, clock)
  str(
    'intel',
    now < brokenUntil && !dead
      ? 'Fortify • Plate broken'
      : me.scan > 0 && !dead
        ? 'Radar scan • ' + Math.ceil(me.scan) + 's'
        : me.boost > 0
          ? 'Overdrive • ' + Math.ceil(me.boost) + 's'
          : me.armor
            ? 'Fortify • Ready'
            : district(game.map, me.z, me.x, me.under) + ' / ' + perks[me.perk].name,
  )
  str('stance', me.slide > 0 ? 'Sliding' : 'Crouched')
  const slideReady = me.slide === 0 && !input.crouch && me.runUp >= 1
  const action = me.slide > 0 ? 'Sliding' : slideReady ? 'Slide' : input.crouch ? 'Stand' : 'Crouch'
  if ($('crouch').getAttribute('aria-label') !== action) $('crouch').setAttribute('aria-label', action)
  $('stance').hidden = !input.crouch || dead || over
  str('hptext', me.shield ? '◆ Protected' : '+  ' + Math.ceil(me.hp) + ' HP')
  $('hp').style.width = me.hp + '%'
  $('hp').style.background = me.shield ? '#74eeff' : me.hp < 35 ? '#ff643c' : 'white'
  const rounds = trigger ? trigger.ammo(me) : me.ammo
  instruments.equipment(game, me, rounds)
  str(
    'reload',
    dead
      ? ''
      : me.reloading
        ? 'Reloading…'
        : rounds <= Math.floor(gun.clip * 0.2)
          ? touch
            ? 'Reload'
            : 'R  /  Reload'
          : '',
  )
  str('center', dead && !over ? 'Respawning in ' + Math.ceil(me.dead) : '')
  const board = $('board'),
    showBoard = over || keys.has('Tab')
  if (board.hidden === showBoard) {
    board.hidden = !showBoard
    $('scorebar').setAttribute('aria-expanded', String(showBoard))
    if (showBoard) board.scrollTop = 0
    radarTime = 0
  }
  if (showBoard && (now > radarTime || $('closeBoard').hidden !== over)) {
    updateMarkup($('results'), standings(game, me))
    $('closeBoard').hidden = over
    $('nextRound').hidden = !over
    if (over) str('nextRound', 'Next round in ' + Math.ceil(game.over) + 's')
  }
  if (now > radarTime) {
    radarTime = now + 85
    instruments.radar(game, me, view.halfAngle(), now)
    heading()
    feed = feed.filter((f) => f.t > now).slice(0, 3)
    updateMarkup($('feed'), feed.map((f) => f.html).join(''))
  }
}
$('skipReplay').onclick = () => highlights?.skip()
function replay(dt) {
  const clip = highlights.sample(game, dt, $('replayMode').value === 'on' ? me : null)
  if (!clip) {
    if (!$('highlight').hidden) {
      hud.classList.remove('replaying')
      $('highlight').hidden = true
    }
    return false
  }
  const { e, scene, eye, input: camera, hit, fired, landed, elapsed, victim } = clip
  if ($('highlight').hidden || $('highlight').dataset.event !== String(e.n)) {
    reset()
    $('highlight').dataset.event = String(e.n)
    $('replayTimer').hidden = !clip.personal
    $('replayPhoto').innerHTML = portrait(eye.kit ?? 0)
    $('replayWeapon').innerHTML = weaponMark(e.gun)
    hud.classList.add('replaying')
    $('highlight').hidden = false
    str('replayName', clean(eye.name))
    str('replayDetail', guns[e.gun].name + (clip.personal ? '' : '  /  ' + clean(victim)))
    str('skipReplay', touch ? 'Skip  »' : 'Space  /  Skip')
  }
  $('replayLine').style.transform = 'scaleX(' + Math.min(1, elapsed) + ')'
  if (clip.personal) str('replayTime', me.dead.toFixed(1) + 's')
  str(
    'replayTitle',
    landed ? (e.head ? 'Headshot' : 'Elimination') : clip.personal ? 'Kill replay' : 'Winning shot',
  )
  if (hit) {
    const glass = view.shot(eye, e, true)
    if (glass) sound?.shatter(glass, eye)
    sound?.impact({ ...e, volley: -e.n }, eye, eye)
  } else if (fired) view.fire(eye.gun, eye.shots)
  if (hit || fired) sound?.shot(eye, eye, eye.gun)
  if (scene.map === 11 && streetAudio) sound?.train(scene.time, eye, landed ? 0 : clip.dt / dt)
  view.draw(scene, eye, camera, clip.dt)
  return true
}
let streetAudio = false
function updateStreetAudio() {
  streetAudio =
    !!game &&
    !document.hidden &&
    !reconnecting &&
    !paused &&
    !muted &&
    maps[game.map].region === 2 &&
    $('loading').hidden
  sound?.rain(streetAudio)
  if (!streetAudio || game.map !== 11 || game.warmup) sound?.train()
}
document.addEventListener('visibilitychange', updateStreetAudio)
function frame(now) {
  requestAnimationFrame(frame)
  updateStreetAudio()
  if (!game || reconnecting || (paused && !net)) {
    prev = now
    return
  }
  const dt = clamp((now - prev) / 1000, 0, 0.09)
  prev = now
  // Keep the briefing up through the first real draw. Practice bots and
  // the solo clock wait too. A connecting guest never pauses the host.
  if (!$('loading').hidden && (!net?.host || game.warmup)) {
    if (!view.draw(game, me, blank(), dt)) return
    $('loading').hidden = true
    ui(performance.now())
    prev = performance.now()
    net?.staging(true)
    return
  }
  if (lastLife !== me.life) {
    lastLife = me.life
    incoming.clear()
    plateUntil = brokenUntil = hitUntil = lethalUntil = hurtUntil = killUntil = 0
    hintsUntil = 0
    reset()
  }
  if (!touch) {
    input.f = +keys.has('KeyW') - keys.has('KeyS')
    input.a = +keys.has('KeyD') - keys.has('KeyA')
    input.run = keys.has('ShiftLeft') || keys.has('ShiftRight')
  }
  if (game.warmup) {
    const { seconds, count, total } = game.warmup
    $('staging').hidden = false
    $('touch').hidden = true
    $('reminder').hidden = true
    input.fire = tap = held = input.reload = false
    ui(now)
    $('cross').hidden = true
    str('stageTitle', seconds ? 'Match starts in' : 'Waiting for players')
    str('stageValue', seconds ? String(seconds) : count + ' / ' + total)
    str('stageMap', maps[game.map].name + '  /  ' + modes[game.mode].name)
    $('stageProgress').style.transform = 'scaleX(' + (seconds ? (4 - seconds) / 3 : count / total) + ')'
    view.draw(game, me, blank(), dt)
    net.staging($('loading').hidden)
    return
  }
  if (!$('staging').hidden) {
    $('staging').hidden = true
    $('touch').hidden = !touch
    hintsUntil = 0
  }
  input.fire = held || tap
  netTime += dt
  if (net && !net.host) {
    const hadRunUp = me.runUp >= 1
    if (me.hp && !game.over) walk(me, input, dt)
    const shot = trigger.preview(game, me, input, dt)
    if (shot != null) {
      view.fire(me.gun, shot)
      sound?.shot(me, me, me.gun)
    }
    // Report crossing the sprint threshold before a slide can be requested.
    if ((!hadRunUp && me.runUp >= 1) || netTime >= 1 / 30 || tap || input.reload || held !== trigger.held) {
      const command = trigger.sent(held, input.reload)
      prediction.remember(command, me)
      net.input({
        command,
        held,
        x: me.x,
        z: me.z,
        yaw: me.yaw,
        pitch: me.pitch,
        life: me.life,
        correction: me.correction || 0,
        fire: input.fire,
        ads: input.ads,
        crouch: input.crouch,
        ...(input.run && input.f > 0.55 && !input.crouch ? { run: true } : {}),
        ...(me.slide ? { sliding: true } : {}),
        reload: input.reload,
      })
      tap = input.reload = false
      netTime = 0
    }
  } else {
    me.input = input
    net?.drain()
    acc += dt
    while (acc >= 1 / 60) {
      tick(game, 1 / 60)
      acc -= 1 / 60
      tap = false
    }
    if (net && netTime >= 1 / 24) {
      net.state()
      netTime = 0
    }
  }
  for (let e of game.events)
    if (e.n > seq) {
      event(e, now)
      seq = e.n
    }
  if (replay(dt)) return
  const poses = timeline?.sample(performance.now())
  const remaining = timeline?.remaining ?? game.time
  if (streetAudio && game.map === 11) sound?.train(remaining, me, game.over ? 0 : 1)
  sound?.update(game, me, input)
  ui(now)
  const rendered = view.draw(game, me, input, dt, poses, remaining)
  if (rendered && !$('loading').hidden) $('loading').hidden = true
  if (net && !net.host) net.staging($('loading').hidden)
  spawnHints(now)
}
requestAnimationFrame(frame)
