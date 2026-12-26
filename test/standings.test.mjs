import test from 'node:test'
import assert from 'node:assert/strict'
import { rankings, result, standings } from '../src/standings.mjs'
import { newGame, add, bots } from '../src/sim.mjs'
import { parseHTML } from 'linkedom'

test('standings share places on ties and break them by deaths without reordering players', () => {
  const game = newGame(26)
  const me = add(game, 'a', 'Raven')
  bots(game, 2)
  const order = [...game.players]
  me.d++
  game.over = 4
  const rows = rankings(game, me)
  assert.deepEqual(
    rows.map((r) => r.rank),
    [1, 1, 3],
  )
  assert.deepEqual(order, game.players)
  assert.equal(result(game, rows), 'Draw')
  me.k = 1
  assert.equal(result(game, rankings(game, me)), 'Raven wins')
})

test('relay standings rank by hold time within each squad and use the team score for victory', () => {
  const game = newGame(15, 4)
  add(game, 'first', '<b>name</b>')
  const me = add(game, 'second', 'Iris')
  bots(game, 6)
  me.held = 12
  game.players[3].k = 9
  game.relay.score = [3, 1]
  game.over = 8
  const rows = rankings(game, me)
  assert.equal(rows[0].p, me)
  assert.equal(rows[4].rank, 1)
  assert.equal(result(game, rows), 'Cobalt wins')
  const { document } = parseHTML(standings(game, me))
  assert.equal(document.querySelectorAll('tbody tr').length, 8)
  assert.equal(document.querySelectorAll('tr.current').length, 1)
  assert.match(document.querySelector('tr.current').textContent, /IrisYou12s/)
  assert.equal(document.querySelectorAll('tbody b').length, 0)
  game.relay.score[1] = 3
  assert.equal(result(game, rows), 'Draw')
})
