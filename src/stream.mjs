import { SLIDE } from './stance.mjs'
import { classes, validIndex } from './catalog.mjs'

// Only negotiate this format over the ordered, reliable room channel. Every
// packet contains a full pose and scoreboard. Only shot events use a cursor.
export const FORMAT = 'frames-1'
const milli = (x) => Math.round(x * 1000)
const seconds = (x) => x / 1000
const angle = (x) => Math.round(x * 10000)

// Fixed columns avoid repeating field names for eight players every frame.
// Keep guest position exact so rounding never moves it inside a collision box.
function packPlayer(p) {
  return [
    p.id,
    p.name,
    p.gun,
    p.perk,
    +p.bot,
    p.life,
    p.k,
    p.d,
    p.shots,
    p.x,
    p.z,
    angle(p.yaw),
    angle(p.pitch),
    milli(p.hp),
    p.ammo,
    +p.armor,
    milli(p.boost),
    milli(p.cool),
    milli(p.reloading),
    milli(p.shield),
    milli(p.dead),
    milli(p.hurt),
    p.streak,
    milli(p.scan),
    p.correction || 0,
    p.team ?? null,
    p.held == null ? null : milli(p.held),
    p.kit,
    +!!p.away,
    milli(p.duck ?? 0),
    milli(p.slide ?? 0),
    ...(p.under ? [1] : []),
  ]
}
function player([
  id,
  name,
  gun,
  perk,
  bot,
  life,
  k,
  d,
  shots,
  x,
  z,
  yaw,
  pitch,
  hp,
  ammo,
  armor,
  boost,
  cool,
  reloading,
  shield,
  dead,
  hurt,
  streak,
  scan,
  correction,
  team,
  held,
  kit,
  away,
  duck,
  slide,
  under,
]) {
  return {
    ...(under === 1 ? { under: true } : {}),
    id,
    name,
    gun,
    perk,
    kit: validIndex(classes, kit),
    ...(away ? { away: true } : {}),
    ...(Number.isInteger(slide) ? { slide: Math.min(SLIDE, Math.max(0, seconds(slide))) } : {}),
    ...(Number.isInteger(duck) ? { duck: Math.max(0, Math.min(1, seconds(duck))) } : {}),
    bot: !!bot,
    life,
    k,
    d,
    shots,
    x,
    z,
    yaw: yaw / 10000,
    pitch: pitch / 10000,
    hp: seconds(hp),
    ammo,
    armor: !!armor,
    boost: seconds(boost),
    cool: seconds(cool),
    reloading: seconds(reloading),
    shield: seconds(shield),
    dead: seconds(dead),
    hurt: seconds(hurt),
    streak,
    scan: seconds(scan),
    correction,
    ...(team == null ? {} : { team, held: seconds(held) }),
  }
}
function packEvent(e) {
  const row = [e.n, e.volley, e.gun, e.by, milli(e.x), milli(e.y), milli(e.z)]
  if (e.hit) {
    row.push(e.hit, +!!e.head, e.kill ? e.streak : 0)
    if (e.armor) row.push(1)
  }
  if (e.glass) row[11] = e.glass
  return row
}
function event([n, volley, gun, by, x, y, z, hit, head, streak, armor, glass]) {
  const e = { n, volley, gun, by, x: seconds(x), y: seconds(y), z: seconds(z), extra: n !== volley }
  if (Array.isArray(glass) && glass.length <= 6) e.glass = glass
  if (hit) Object.assign(e, { hit, head: !!head })
  if (hit && armor === 1) e.armor = true
  if (streak) Object.assign(e, { kill: true, streak })
  return e
}

export function encodeFrame(game) {
  const { map, mode, time, over, round, serial, players, relay } = game
  const frame = {
    type: FORMAT,
    map,
    mode,
    time: milli(time),
    over: milli(over),
    round,
    serial,
    players: players.map(packPlayer),
  }
  if (game.broken) frame.broken = game.broken
  if (game.warmup) frame.warmup = game.warmup
  if (relay) frame.relay = { ...relay, remaining: seconds(milli(relay.remaining)) }
  return frame
}

export function packet(frame, events, id, after) {
  const fresh = []
  for (const e of events) if (e.n > after) fresh.push(packEvent(e))
  return { ...frame, id, events: fresh }
}

export function decodeFrame(frame) {
  const { map, mode, time, over, round, serial, players, events, relay } = frame
  if (
    !Array.isArray(players) ||
    players.length > 8 ||
    !Array.isArray(events) ||
    events.length > 128 ||
    !players.every(Array.isArray) ||
    !events.every(Array.isArray)
  )
    return
  return {
    map,
    mode,
    time: seconds(time),
    over: seconds(over),
    round,
    serial,
    players: players.map(player),
    ...(Number.isSafeInteger(frame.ack) && frame.ack >= 0 ? { ack: frame.ack } : {}),
    events: events.map(event),
    ...(frame.broken ? { broken: frame.broken } : {}),
    ...(relay ? { relay } : {}),
    ...(frame.warmup ? { warmup: frame.warmup } : {}),
  }
}

// A second snapshot can arrive between two display frames. Preserve any
// unseen events, including kills, while taking poses only from the latest.
export function retainEvents(previous, incoming, seen) {
  if (previous.round !== incoming.round) return
  const first = incoming.events[0]?.n ?? Infinity
  const pending = previous.events.filter((e) => e.n > seen && e.n < first)
  if (pending.length) incoming.events = pending.concat(incoming.events).slice(-128)
}

// Leave space for the newest pose instead of queueing obsolete frames when
// a receiver slows down. Other peers keep their own independent cadence.
export function congested(conn) {
  return conn.dataChannel?.bufferedAmount > 8192 || conn.bufferSize > 0
}
