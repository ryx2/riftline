// Run in its own process to give the bot simulation a repeatable seed.
// Both formats sample exactly the same 60 seconds of Switchback Relay.
import assert from 'node:assert/strict'
import { add, bots, newGame, tick, snapshot } from '../src/sim.mjs'
import { encodeFrame, packet } from '../src/stream.mjs'

let seed = 1337
Math.random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
const game = newGame(3, 4)
add(game, 'host', 'Host')
add(game, 'g1', 'Guest')
bots(game, 6)
const bytes = (msg) => Buffer.byteLength(JSON.stringify(msg))
let cursor = 0,
  events = 0,
  legacy = 0,
  compact = 0,
  frames = 0
for (let i = 1; i <= 3600; i++) {
  tick(game, 1 / 60)
  if (i % 3 !== 0) continue
  const next = packet(encodeFrame(game), game.events, 'g1', cursor)
  cursor = game.serial
  events += next.events.length
  legacy += bytes({ type: 'state', id: 'g1', game: snapshot(game) })
  compact += bytes(next)
  frames++
}
assert.equal(events, game.serial)
console.log({ frames, events, legacy, compact, reduction: (100 * (1 - compact / legacy)).toFixed(1) + '%' })
