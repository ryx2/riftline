import { clean } from './room.mjs'
import { modes } from './catalog.mjs'
import { maps } from './maps.mjs'
import { squads } from './relay.mjs'
import { portrait } from './setup.mjs'
import { weaponMark } from './hud.mjs'
import { modeIcon } from './insignia.mjs'

function duel(a, b) {
  return b.k - a.k || a.d - b.d
}
function objective(a, b) {
  return b.held - a.held || duel(a, b)
}

export function rankings(game, me) {
  const compare = game.relay ? objective : duel
  const rows = []
  const teams = game.relay ? [me.team, 1 - me.team] : [null]
  for (const team of teams) {
    const group = game.players.filter((p) => team === null || p.team === team).sort(compare)
    let rank = 1
    for (const [i, p] of group.entries()) {
      if (i && compare(group[i - 1], p)) rank = i + 1
      rows.push({ p, rank, first: !i })
    }
  }
  return rows
}

export function result(game, rows) {
  if (game.relay) {
    const [a, b] = game.relay.score
    if (a === b) return 'Draw'
    return squads[a > b ? 0 : 1] + ' wins'
  }
  if (!rows.length || rows[1]?.rank === 1) return 'Draw'
  return clean(rows[0].p.name) + ' wins'
}

export function standings(game, me) {
  const rows = rankings(game, me)
  const { relay, round, map, mode, over } = game
  const title = over ? result(game, rows) : maps[map].name
  const top =
    modeIcon(mode) +
    '<div><small>' +
    modes[mode].name +
    ' &nbsp; / &nbsp; Round ' +
    Number(round) +
    '</small><strong>' +
    title +
    '</strong></div>'
  const tally = relay
    ? [me.team, 1 - me.team]
        .map(
          (team) =>
            '<span class="' +
            (team === me.team ? 'ally' : 'hostile') +
            '">' +
            squads[team] +
            ' <b>' +
            Number(relay.score[team]) +
            '</b></span>',
        )
        .join('')
    : ''
  const banner = '<div class="matchTitle">' + top + '<div class="tally">' + tally + '</div></div>'
  const headings =
    '<thead><tr><th>#</th><th>Player</th><th>Weapon</th>' +
    (relay ? '<th>Held</th>' : '') +
    '<th>Kills</th><th>Deaths</th></tr></thead>'
  const body = rows
    .map(({ p, rank, first }) => {
      const own = p.id === me.id
      const side = relay ? (p.team === me.team ? 'ally' : 'hostile') : ''
      const label = p.away ? 'Offline' : own ? 'You' : p.bot ? 'Bot' : ''
      const name =
        portrait(p.kit) + '<span>' + clean(p.name) + '</span>' + (label ? '<small>' + label + '</small>' : '')
      return (
        '<tr class="' +
        (own ? 'current ' : '') +
        (relay && first ? 'groupStart' : '') +
        '"><td class="' +
        side +
        '">' +
        rank +
        '</td><td><div>' +
        name +
        '</div></td><td>' +
        weaponMark(p.gun) +
        '</td>' +
        (relay ? '<td>' + Math.floor(p.held + 1e-8) + 's</td>' : '') +
        '<td>' +
        Number(p.k) +
        '</td><td>' +
        Number(p.d) +
        '</td></tr>'
      )
    })
    .join('')
  return banner + '<table aria-label="Standings">' + headings + '<tbody>' + body + '</tbody></table>'
}
