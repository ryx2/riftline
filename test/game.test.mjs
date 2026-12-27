import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { EventEmitter } from 'node:events'
import * as S from '../src/sim.mjs'
import { room, randomCode } from '../src/room.mjs'
const step = (g, n) => {
  for (let i = 0; i < n; i++) S.tick(g, 1 / 60)
}
test('safe map spawns, player limit, navigation and collisions', () => {
  for (let i = 0; i < 40; i++) {
    let g = S.newGame()
    S.bots(g, 7)
    S.add(g, 'user', 'user')
    assert.equal(S.add(g, 'extra', 'extra'), undefined)
    for (let p of g.players) assert.ok(S.free(p.x, p.z))
    step(g, 120)
    for (let p of g.players) assert.ok(S.free(p.x, p.z))
  }
})
test('headshot, elimination, respawn, reload, win and new round', () => {
  let g = S.newGame(),
    a = S.add(g, 'a', 'a', 2),
    b = S.add(g, 'b', 'b')
  Object.assign(a, { x: 19, z: -8, yaw: 0, pitch: 0, shield: 0 })
  Object.assign(b, { x: 19, z: -13, shield: 0 })
  a.input.fire = true
  step(g, 1)
  a.input.fire = false
  assert.equal(b.hp, 0)
  assert.equal(a.k, 1)
  assert.equal(a.ammo, 11)
  a.input.reload = true
  step(g, 165)
  assert.equal(b.hp, 100)
  assert.equal(a.ammo, 12)
  a.k = S.LIMIT - 1
  Object.assign(b, { x: 19, z: -13, shield: 0 })
  a.input.fire = true
  step(g, 1)
  assert.ok(g.over)
  step(g, 485)
  assert.equal(g.round, 2)
  assert.equal(a.k, 0)
})
test('solid cover, shield and remote movement validation', () => {
  let g = S.newGame(),
    a = S.add(g, 'a', 'a'),
    b = S.add(g, 'b', 'b')
  Object.assign(a, { x: 0, z: 3, yaw: 0, pitch: 0 })
  Object.assign(b, { x: 0, z: -3, shield: 0 })
  a.input.fire = true
  step(g, 60)
  assert.equal(b.hp, 100)
  Object.assign(b, { x: 0, z: 2.1, shield: 2 })
  step(g, 20)
  assert.equal(b.hp, 100)
  S.accept(b, { ...b, x: 20 }, 0.1)
  assert.equal(b.x, 0)
  assert.equal(b.correction, 1)
  S.accept(b, { ...b, x: NaN }, 0.1)
  assert.equal(b.x, 0)
})
test('bot combat across an entire match', () => {
  let g = S.newGame()
  S.bots(g, 5)
  for (let j = 0; j < 18100 && !g.over; j++) step(g, 1)
  assert.ok(g.over)
  assert.ok(g.players.some((p) => p.k > 0))
  assert.doesNotThrow(() => JSON.stringify(S.snapshot(g)))
})
class Pipe extends EventEmitter {
  open = true
  send(msg) {
    let copy = JSON.parse(JSON.stringify(msg))
    queueMicrotask(() => this.other.emit('data', copy))
  }
  close() {
    if (this.open) {
      this.open = false
      this.emit('close')
      this.other.close()
    }
  }
}
let peers = new Map()
class Peer extends EventEmitter {
  constructor(id) {
    super()
    this.id = id || randomCode()
    peers.set(this.id, this)
    queueMicrotask(() => this.emit('open', this.id))
  }
  connect(id) {
    let a = new Pipe(),
      b = new Pipe()
    a.other = b
    b.other = a
    this.c = a
    queueMicrotask(() => {
      peers.get(id).emit('connection', b)
      a.emit('open')
      b.emit('open')
    })
    return a
  }
  destroy() {
    this.c?.close()
    peers.delete(this.id)
  }
}
const wait = () => new Promise((r) => setImmediate(r))
test('host, guest, bot fill, player input, late join, leave and host disconnect', async (t) => {
  let code = randomCode(),
    lobby,
    g,
    id,
    late,
    disconnected = false
  const common = { fail: assert.fail, lobby() {}, state: assert.fail }
  let host = room(
    Peer,
    code,
    true,
    { name: 'Host', kit: 2, gun: 0, map: 25, mode: 3, count: 7 },
    { ...common, lobby: (m) => (lobby = m) },
  )
  t.after(() => host.stop())
  await wait()
  let client = room(
    Peer,
    code,
    false,
    { name: 'Joiner', kit: 11, gun: 24, perk: 7 },
    {
      ...common,
      state: (s, i) => {
        g = s
        id = i
      },
      fail: () => {
        disconnected = true
      },
    },
  )
  t.after(() => client.stop())
  await wait()
  assert.equal(lobby.names.length, 2)
  assert.equal(lobby.nBots, 6)
  host.start()
  await wait()
  assert.equal(g.players.length, 8)
  let p = g.players.find((p) => p.id === id)
  assert.equal(p.name, 'Joiner')
  assert.equal(p.gun, 24)
  assert.equal(p.perk, 7)
  for (const match of [host.game, g]) {
    assert.deepEqual(
      match.players.slice(0, 2).map((p) => p.kit),
      [2, 11],
    )
    assert.equal(new Set(match.players.slice(2).map((p) => p.kit)).size, 6)
  }
  assert.equal(g.map, 25)
  assert.equal(g.mode, 3)
  client.input({ life: p.life, x: p.x, z: p.z, yaw: 0.7, pitch: 0.1, fire: true, held: false, command: 42 })
  await wait()
  host.state()
  await wait()
  assert.equal(g.ack, 0)
  step(host.game, 1)
  host.state()
  await wait()
  assert.equal(g.ack, 42)
  assert.equal(g.players.find((p) => p.id === id).ammo, 4)
  let other = room(
    Peer,
    code,
    false,
    { name: 'Late', kit: -5, gun: 2 },
    { ...common, state: (s) => (late = s) },
  )
  t.after(() => other.stop())
  await wait()
  assert.equal(late.players.length, 8)
  assert.equal(late.ack, 0)
  assert.equal(late.players.find((p) => p.name === 'Late').kit, 0)
  assert.equal(late.players.filter((p) => p.bot).length, 5)
  other.stop()
  await wait()
  assert.equal(host.game.players.length, 7)
  host.stop()
  await wait()
  assert.equal(disconnected, true)
})
test('browser build has embedded cover, script and no unresolved template slots', () => {
  let html = readFileSync('dist/index.html', 'utf8')
  assert.doesNotMatch(html, /cdn\.jsdelivr\.net|<script[^>]+\bsrc=/i)
  assert.match(html, /Michelle Bu and Eric Zhang/)
  assert.match(html, /data:image\/webp;base64/)
  assert.ok(!html.includes('/*GAME*/') && !html.includes('url(COVER)'))
  new Function(html.split('<script>')[1].split('</script>')[0])
})

import { maps, layout, layoutVersions, REDOUBT } from '../src/maps.mjs'
import { modes, perks, classes } from '../src/catalog.mjs'
test('each arena has distinct cover, connected spawns and safe bot navigation', () => {
  assert.equal(maps.length, 28)
  assert.equal(new Set(maps.map((_, i) => JSON.stringify(layout(i)))).size, maps.length)
  maps.forEach((map, i) => {
    const g = S.newGame(i)
    assert.ok(S.connectedSpawns(), map.name)
    assert.ok(
      S.spawns.every(([x, z]) => S.free(x, z, 0.49)),
      map.name,
    )
    S.bots(g, 7)
    step(g, 200)
    assert.ok(
      g.players.every((p) => S.free(p.x, p.z)),
      map.name,
    )
  })
})
test('all weapons fire, spend one round and reload', () => {
  assert.equal(S.guns.length, 28)
  S.guns.forEach((gun, index) => {
    let g = S.newGame(),
      p = S.add(g, 'test', 'Test', index)
    p.input.fire = true
    step(g, 1)
    assert.equal(p.ammo, gun.clip - 1)
    assert.equal(g.events.length, gun.pellets)
    p.input.fire = false
    p.input.reload = true
    step(g, 270)
    assert.equal(p.ammo, gun.clip)
  })
})
test('Gun Game advances through every weapon and resets after victory', () => {
  const g = S.newGame(0, 1),
    p = S.add(g, 'p', 'P', 25),
    q = S.add(g, 'q', 'Q')
  for (let i = 0; i < S.guns.length; i++) {
    assert.equal(p.gun, i)
    Object.assign(p, { x: 19, z: -8, yaw: 0, pitch: 0, cool: 0 })
    Object.assign(q, { x: 19, z: -8.8, hp: 1, shield: 0 })
    p.input.fire = true
    step(g, 1)
    assert.equal(p.k, i + 1)
  }
  assert.ok(g.over)
  step(g, 485)
  assert.equal(p.gun, 0)
  assert.equal(g.time > 590, true)
})
test('mode rules, recovery, radar reward and invalid loadouts', () => {
  assert.equal(perks.length, 12)
  assert.equal(modes.length, 5)
  const g = S.newGame(0, 2),
    p = S.add(g, 'a', 'a', 1, false, 4),
    q = S.add(g, 'b', 'b', 999, false, -1)
  assert.equal(q.gun, 0)
  assert.equal(q.perk, 0)
  Object.assign(p, { x: 19, z: -8, yaw: 0, streak: 2, hp: 55, hurt: 1 })
  Object.assign(q, { x: 19, z: -10, shield: 0 })
  p.input.fire = true
  step(g, 1)
  assert.equal(q.hp, 0)
  assert.equal(p.hp, 90)
  assert.equal(p.scan, 8)
  const blitz = S.newGame(0, 3)
  assert.equal(blitz.time, 90)
  assert.equal(S.reloadTime(blitz, q), S.guns[0].reload * 0.35)
})
test('a guest tap survives a release packet delivered before the next host tick', () => {
  const g = S.newGame(25, 2)
  const p = S.add(g, 'p', 'Touch', 27)
  p.remote = true
  S.accept(p, { ...p, fire: true }, 0.03)
  S.accept(p, { ...p, fire: false }, 0.03)
  step(g, 1)
  assert.equal(p.ammo, 0)
  step(g, 120)
  assert.equal(p.shots, 1)
})

test('Redoubt archways admit players, intercept high shots and match tower sightlines', () => {
  const match = S.newGame(REDOUBT)
  const p = S.add(match, 'p', 'Runner')
  assert.ok(S.free(p.x, p.z))
  for (let offset = -2; offset <= 2; offset += 0.1) {
    assert.ok(S.free(0, offset))
    for (const x of [-14.2, 14.2]) assert.ok(S.free(x + offset, 0))
  }
  assert.ok(S.wall(0, S.EYE, 5, 0, 0, -1) > 10)
  assert.ok(S.wall(0, 4.6, 5, 0, 0, -1) < 5)
  assert.ok(S.wall(6.86, S.EYE, 5, 0, 0, -1) < 2)
  assert.ok(S.free(6.86 + 3, 3))
  assert.ok(!S.free(6.86 + 2, 2))
  assert.ok(S.wall(6.86 + 3, S.EYE, 5, 0, 0, -1) > 3)
})

test('each class has a distinct perk and weapon, with bonuses applied by the host', () => {
  assert.equal(classes.length, 12)
  assert.equal(new Set(classes.map((c) => c.gun)).size, 12)
  assert.equal(new Set(classes.map((c) => c.perk)).size, 12)
  for (const c of classes) {
    assert.ok(perks[c.perk] && S.guns[c.gun])
  }
  for (const perk of [9, 10, 11]) {
    const g = S.newGame(0, 0)
    const p = S.add(g, 'a', 'A', 0, false, perk)
    const q = S.add(g, 'b', 'B', 0, false, 8)
    assert.equal(p.ammo, Math.ceil(S.guns[0].clip * (perk === 11 ? 1.25 : 1)))
    Object.assign(p, { x: 19, z: -8, yaw: 0, streak: 1 })
    Object.assign(q, { x: 19, z: -10, shield: 0 })
    p.input.fire = true
    step(g, 1)
    const damage = S.guns[0].dmg * (g.events[0].head ? 2 : 1)
    assert.equal(q.hp, 100 - Math.round(damage * 0.7))
    assert.equal(q.armor, false)
    q.hp = 1
    p.cool = 0
    step(g, 1)
    assert.equal(q.hp, 0)
    assert.equal(p.boost, perk === 10 ? 4 : 0)
    assert.equal(p.scan, perk === 9 ? 8 : 0)
    p.input.fire = false
    step(g, 250)
    assert.equal(p.boost, 0)
    assert.equal(q.armor, true)
  }
})
test('Relay host can pair friends before start and bots populate the other side', async (t) => {
  const code = randomCode()
  let lobby, game
  const ui = {
    fail: assert.fail,
    lobby: (m) => {
      lobby = m
    },
    state: (g) => {
      game = g
    },
  }
  const h = room(Peer, code, true, { name: 'First', mode: 4, count: 2 }, ui)
  t.after(() => h.stop())
  await wait()
  const c = room(Peer, code, false, { name: 'Second' }, { ...ui, fail() {} })
  t.after(() => c.stop())
  await wait()
  assert.deepEqual(lobby.teams, [0, 1])
  c.switchTeam(1)
  assert.deepEqual(
    h.game.players.map((p) => p.team),
    [0, 1],
  )
  h.switchTeam(1)
  await wait()
  assert.deepEqual(lobby.teams, [0, 0])
  h.start()
  h.switchTeam(0)
  await wait()
  assert.deepEqual(
    game.players.map((p) => p.team),
    [0, 0, 1, 1],
  )
  assert.deepEqual(
    h.game.players.map((p) => p.team),
    [0, 0, 1, 1],
  )
  assert.deepEqual(game.relay.score, [0, 0])
})

test('slow peers skip obsolete states and catch up on shots independently of older clients', async (t) => {
  const code = randomCode()
  const common = { fail: assert.fail, lobby() {}, state: assert.fail }
  // A peer on the current layout can still request full snapshots.
  const host = room(Peer, code, true, { name: 'Host', gun: 0, map: 21 }, common)
  t.after(() => host.stop())
  await wait()
  const join = async (format) => {
    const peer = new Peer()
    t.after(() => peer.destroy())
    const pipe = peer.connect('riftline-v2-' + code)
    const packets = []
    pipe.on('data', (m) => packets.push(m))
    pipe.on('open', () => pipe.send({ name: 'Player', type: 'join', format, layouts: layoutVersions }))
    await wait()
    return { channel: pipe.other, packets }
  }
  const fast = await join('frames-1')
  const slow = await join('frames-1')
  const legacy = await join()
  host.start()
  await wait()
  const count = slow.packets.length
  slow.channel.dataChannel = { bufferedAmount: 16000 }
  const player = host.game.players[0]
  player.input.fire = true
  player.pitch = 1.22
  step(host.game, 1)
  host.state()
  await wait()
  assert.equal(fast.packets.at(-1).events.length, 1)
  assert.equal(slow.packets.length, count)
  assert.equal(legacy.packets.at(-1).type, 'state')
  assert.equal(legacy.packets.at(-1).game.events[0].n, 1)
  slow.channel.dataChannel.bufferedAmount = 0
  host.state()
  await wait()
  assert.equal(fast.packets.at(-1).events.length, 0)
  assert.equal(slow.packets.at(-1).events.length, 1)
  host.state()
  await wait()
  assert.equal(slow.packets.at(-1).events.length, 0)
})

test('host waits for both maps before the match and ignores warmup shots and movement', async (t) => {
  const code = randomCode()
  const ui = { syncStart: true, fail: assert.fail, lobby() {}, state: assert.fail }
  const host = room(Peer, code, true, { name: 'Host', count: 2, mode: 4 }, ui)
  t.after(() => host.stop())
  await wait()
  let game, id
  const guest = room(
    Peer,
    code,
    false,
    { name: 'Guest' },
    {
      ...ui,
      fail() {},
      state(g, key) {
        game = g
        id = key
      },
    },
  )
  t.after(() => guest.stop())
  await wait()
  host.start()
  await wait()
  const start = game.time
  assert.deepEqual(game.warmup, { total: 2, count: 0, seconds: 0 })
  host.staging(true)
  await wait()
  assert.equal(game.warmup.count, 1)
  const p = game.players.find((p) => p.id === id)
  guest.input({ ...p, fire: true, x: p.x + 0.08 })
  await wait()
  step(host.game, 240)
  assert.equal(host.game.time, start)
  assert.equal(host.game.serial, 0)
  assert.equal(host.game.players[1].x, p.x)
  guest.staging(false)
  host.staging(true)
  assert.equal(host.game.warmup.seconds, 0)
  guest.staging(true)
  await wait()
  const now = performance.now()
  host.staging(true, now)
  await wait()
  assert.deepEqual(game.warmup, { total: 2, count: 2, seconds: 3 })
  host.staging(true, now + 1500)
  await wait()
  assert.equal(game.warmup.seconds, 2)
  host.staging(true, now + 3000)
  await wait()
  assert.equal(game.warmup, undefined)
  step(host.game, 2)
  assert.ok(host.game.time < start)
  assert.equal(host.game.players[1].shots, 0)
})

test('late load timeout and leaving players cannot keep a room waiting forever', async (t) => {
  for (const leave of [true, false]) {
    const code = randomCode()
    const ui = { syncStart: true, fail() {}, lobby() {}, state() {} }
    const host = room(Peer, code, true, { name: 'Host' }, ui)
    t.after(() => host.stop())
    await wait()
    const guest = room(Peer, code, false, { name: 'Guest' }, ui)
    t.after(() => guest.stop())
    await wait()
    host.start()
    await wait()
    host.staging(true)
    assert.equal(host.game.warmup.seconds, 0)
    if (leave) guest.stop()
    await wait()
    const now = performance.now() + (leave ? 0 : 45100)
    host.staging(true, now)
    assert.equal(host.game.warmup.seconds, 3)
    host.staging(true, now + 3100)
    assert.equal(host.game.warmup, undefined)
  }
})

async function recoveryFixture(t, syncStart = false) {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  const code = randomCode()
  const log = { retries: [], errors: [], frames: [] }
  const ui = {
    syncStart,
    fail(reason) {
      log.errors.push(reason)
    },
    lobby(msg) {
      log.roster = msg
    },
    reconnecting(attempt) {
      log.retries.push(attempt)
    },
    remember(key) {
      log.key = key
    },
    state(game, id, resumed) {
      log.frames.push({ game, id, resumed })
    },
  }
  const host = room(Peer, code, true, { name: 'Host', mode: 4 }, ui)
  await wait()
  const guest = room(Peer, code, false, { name: 'Guest', kit: 3, perk: 2, gun: 4 }, ui)
  await wait()
  const pipe = [...peers.values()].find((p) => p.c?.open).c
  t.after(() => {
    guest.stop()
    host.stop()
    t.mock.timers.tick(600)
  })
  const request = async (resume) => {
    const p = new Peer(),
      replies = []
    const c = p.connect('riftline-v2-' + code)
    c.on('data', (m) => replies.push(m))
    c.on('open', () =>
      c.send({ type: 'join', name: 'Guest', format: 'frames-1', layouts: layoutVersions, resume }),
    )
    await wait()
    p.destroy()
    return replies.filter((m) => m.type !== 'layout')
  }
  return { host, guest, pipe, log, request, player: host.game.players[1] }
}

test('a dropped guest reclaims their own life, team and score without stale input or Relay points', async (t) => {
  const { host, pipe, log, player, guest } = await recoveryFixture(t)
  host.switchTeam(1)
  host.start()
  await wait()
  Object.assign(player, host.game.relay.zones[0], { k: 4, d: 1, ammo: 7 })
  player.input.fire = true
  pipe.close()
  assert.equal(player.away, true)
  assert.deepEqual(player.input, S.blank())
  assert.deepEqual(log.retries, [1])
  step(host.game, 120)
  assert.equal(player.held, 0)
  assert.equal(player.ammo, 7)
  assert.ok(!JSON.stringify(S.snapshot(host.game)).includes(log.key))
  t.mock.timers.tick(350)
  await wait()
  const { game, id, resumed } = log.frames.at(-1)
  assert.ok(resumed)
  assert.equal(id, player.id)
  assert.equal(game.players.length, 2)
  assert.ok(!player.away)
  const p = game.players[1]
  assert.deepEqual(
    [p.team, p.k, p.d, p.ammo, p.life, p.kit, p.gun, p.perk],
    [0, 4, 1, 7, player.life, 3, 4, 2],
  )
  pipe.send({ type: 'leave' })
  await wait()
  assert.equal(host.game.players.length, 2)
  guest.stop()
  await wait()
  assert.equal(host.game.players.length, 1)
  assert.deepEqual(log.errors, [])
})

test('active, invalid and expired seat requests cannot replace players or consume a slot', async (t) => {
  const { host, pipe, log, request, guest, player } = await recoveryFixture(t)
  assert.match(log.key, /^[a-f0-9]{32}$/)
  assert.ok(!JSON.stringify(log.roster).includes(log.key))
  assert.deepEqual(await request(log.key), [{ type: 'busy' }])
  assert.deepEqual(await request('unknown'), [{ type: 'expired' }])
  assert.equal(host.game.players.length, 2)
  host.start()
  await wait()
  pipe.close()
  guest.stop()
  player.hp = 0
  player.dead = 1
  step(host.game, 180)
  assert.equal(player.hp, 0)
  t.mock.timers.tick(29999)
  assert.equal(host.game.players.length, 2)
  t.mock.timers.tick(1)
  assert.equal(host.game.players.length, 1)
  assert.deepEqual(await request(log.key), [{ type: 'expired' }])
  assert.deepEqual(log.errors, [])
})

test('lobby and warmup survive guest reconnects and host departure stops retries', async (t) => {
  const { host, pipe, log, guest } = await recoveryFixture(t, true)
  pipe.close()
  assert.deepEqual(log.roster.away, [false, true])
  t.mock.timers.tick(350)
  await wait()
  assert.equal(log.roster.away, undefined)
  host.start()
  await wait()
  const next = [...peers.values()].find((p) => p.c?.open).c
  next.close()
  t.mock.timers.tick(350)
  await wait()
  host.staging(true)
  assert.equal(host.game.warmup.count, 1)
  guest.staging(true)
  await wait()
  host.staging(true)
  assert.equal(host.game.warmup.seconds, 3)
  host.stop()
  await wait()
  assert.deepEqual(log.errors, ['The host closed the room.'])
  assert.deepEqual(log.retries, [1, 1])
})

test('Dry Gulch galleries connect both axes and use curved stone hit surfaces', () => {
  S.newGame(6)
  assert.ok(S.connectedSpawns())
  const roofs = S.blocks.filter((o) => o.type === 'gallery')
  assert.equal(roofs.length, 2)
  for (const { x, z } of roofs) {
    for (let i = -50; i <= 50; i++) {
      assert.ok(S.free(x + i / 10, z, 0.49))
      if (Math.abs(i) <= 33) for (const u of [-1.75, 1.75]) assert.ok(S.free(x + u, z + i / 10, 0.49))
    }
    for (const s of [-1, 1]) {
      assert.ok(S.wall(x, S.EYE, z, s, 0, 0) > 5)
      assert.ok(S.wall(x, 3.3, z, s, 0, 0) > 5)
      assert.ok(Math.abs(S.wall(x, 3.3, z + 0.8, s, 0, 0) - 3.15) < 1e-6)
      assert.ok(!S.free(x, z + 2 * s))
      assert.ok(Math.abs(S.wall(x, S.EYE, z, 0, 0, s) - 1.4) < 1e-6)
      for (const u of [-1.75, 1.75]) {
        assert.ok(S.wall(x + u, S.EYE, z, 0, 0, s) > 3)
        assert.ok(S.wall(x + u, 3.3, z, 0, 0, s) > 3)
        assert.ok(Math.abs(S.wall(x + u, 3.5, z, 0, 0, s) - 1.4) < 1e-6)
        // Rising ray enters clear air, then hits the underside within the slab.
        assert.ok(Math.abs(S.wall(x + u, 2, z, 0, 0.6, 0.8 * s) - 1.4 / 0.6) < 1e-6)
        assert.ok(Math.abs(S.wall(x + u, S.EYE, z + 2 * s, 0, 1, 0) - (3.4 - S.EYE)) < 1e-6)
      }
    }
    assert.ok(Math.abs(S.wall(x, S.EYE, z, 0, 1, 0) - (3.8 - S.EYE)) < 1e-6)
  }
})

for (const [map, staleLayouts] of [
  [0, undefined],
  [6, undefined],
  [10, { 10: 2 }],
  [13, { 13: 1 }],
  [21, undefined],
]) {
  test(maps[map].name + ' peers agree on the layout before taking a seat', async (t) => {
    const code = randomCode(),
      ui = { lobby() {}, state() {}, fail: assert.fail }
    const host = room(Peer, code, true, { name: 'Host', map }, ui)
    t.after(() => host.stop())
    await wait()
    const stale = new Peer()
    t.after(() => stale.destroy())
    const c = stale.connect('riftline-v2-' + code)
    let reply
    c.on('data', (m) => (reply = m))
    c.on('open', () => c.send({ type: 'join', name: 'Stale', layouts: staleLayouts }))
    await wait()
    assert.equal(reply.type, 'update')
    assert.equal(host.game.players.length, 1)
    let current
    const guest = room(Peer, code, false, { name: 'Guest' }, { ...ui, lobby: (m) => (current = m) })
    t.after(() => guest.stop())
    await wait()
    assert.equal(current.map, map)
    assert.deepEqual(current.names, ['Host', 'Guest'])
    guest.stop()
  })
}

test('a new guest cannot walk through solid buildings on a legacy host', async (t) => {
  const code = randomCode()
  const legacy = new Peer('riftline-v2-' + code)
  t.after(() => legacy.destroy())
  legacy.on('connection', (c) => c.on('data', () => c.send({ type: 'lobby', map: 6 })))
  let failure
  const guest = room(Peer, code, false, { name: 'Guest' }, { lobby: assert.fail, fail: (m) => (failure = m) })
  t.after(() => guest.stop())
  await wait()
  assert.match(failure, /Refresh both browsers/)
})

test('a rejoining player gets time to draw the arena without pausing a live round', async (t) => {
  const { host, guest, log, pipe } = await recoveryFixture(t, true)
  let now = performance.now()
  t.mock.method(performance, 'now', () => now)
  host.start()
  await wait()
  guest.staging(true)
  await wait()
  host.staging(true)
  now += 3100
  host.staging(true)
  await wait()
  assert.equal(host.game.warmup, undefined)
  pipe.close()
  t.mock.timers.tick(350)
  await wait()
  assert.ok(log.frames.at(-1).resumed)
  // Neither side processes channel traffic while the renderer is busy.
  // The seven-second in-game silence limit must not close this new link.
  now += 47000
  t.mock.timers.tick(47000)
  await wait()
  assert.equal(host.game.warmup, undefined)
  assert.deepEqual(log.retries, [1])
  guest.staging(true)
  await wait()
  // A silent channel after the first fully loaded frame still recovers.
  now += 9000
  t.mock.timers.tick(2000)
  await wait()
  assert.deepEqual(log.retries, [1, 1])
})

test('host consumes a tap between paints, broadcasts at 24 Hz and never advances twice for the same time', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval'] })
  let now = 0
  t.mock.method(performance, 'now', () => now)
  const code = randomCode(),
    frames = []
  const common = { fail: assert.fail, lobby() {}, state: assert.fail }
  const host = room(Peer, code, true, { name: 'Host', map: 17, mode: 4 }, { ...common, controls: S.blank })
  await wait()
  const guest = room(
    Peer,
    code,
    false,
    { name: 'Guest', gun: 6 },
    { ...common, state: (g) => frames.push(g) },
  )
  t.after(() => {
    guest.stop()
    host.stop()
  })
  await wait()
  host.start()
  await wait()
  const g = host.game,
    p = g.players[1],
    start = g.time
  assert.equal(frames.length, 1)
  const fire = { life: p.life, x: p.x, z: p.z, yaw: p.yaw, pitch: 0, fire: true, held: false, command: 1 }
  now = 27
  guest.input(fire)
  await wait()
  assert.equal(p.shots, 1)
  assert.equal(p.input.ack, 1)
  // Extra data channels, paints and timers must all share the same clock.
  for (let n = 0; n < 50; n++) host.advance()
  assert.ok(Math.abs(start - g.time - 1 / 60) < 1e-6)
  for (now = 30; now <= 1000; now += 10) {
    t.mock.timers.tick(10)
    if (now % 80 === 0 || now === 1000) host.advance()
  }
  await wait()
  assert.equal(p.shots, 1)
  assert.ok(Math.abs(start - g.time - 1) < 1e-6)
  assert.equal(frames.length, 25)
  assert.equal(frames.at(-1).players[1].shots, 1)
  // A long idle gap cannot run minutes of simulation, or repeat the shot.
  now += 100000
  host.advance()
  assert.ok(start - g.time <= 1.091)
  assert.equal(p.shots, 1)
  const end = g.time
  guest.stop()
  host.stop()
  now += 200
  t.mock.timers.tick(200)
  assert.equal(g.time, end)
})
