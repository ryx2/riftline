// Compact line art remains legible on both a keycap and a full perk tile.
const paths = {
  crouch: 'M12 5a2 2 0 1 0 4 0 2 2 0 1 0-4 0ZM5 14l5-6 5 4h6M10 8l-3 6 8 1 1 5h4M7 14l3 6H3',
  scope: 'M3 12h6m6 0h6M12 3v6m0 6v6M12 5a7 7 0 1 0 .01 0M12 12h.01',
  run: 'M14 5a1.5 1.5 0 1 0 0-.01 M5 10l4-3 5 2 2 4h5 M12 9l-3 5 5 2-1 5M9 14l-3 5H2',
  bolt: 'M14 2 4 14h7l-1 8 10-13h-7z',
  medic: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  ghost: 'M5 21V10a7 7 0 1 1 14 0v11l-4-3-3 3-3-3zM9 10v2m6-2v2',
  heart: 'M12 20 4 12C-1 6 7 1 12 7c5-6 13-1 8 5zM5 12h4l2-3 2 6 2-3h4',
  ammo: 'M4 20V8l2-4 2 4v12zM10 20V6l2-4 2 4v14zM16 20V8l2-4 2 4v12zM4 17h16',
  radar: 'M12 12 19 5M13 3a9 9 0 1 0 8 8M12 7a5 5 0 1 0 5 5M11 12h2',
  shield: 'M12 2 3 6v5q1 7 9 11 8-4 9-11V6zM8 13l4-4 4 4',
  signal: 'M12 10v11m-3 0h6M8 6a6 6 0 0 0 0 8m8 0a6 6 0 0 0 0-8M5 3a10 10 0 0 0 0 14m14 0a10 10 0 0 0 0-14',
  speed: 'M3 5l7 7-7 7m9-14 7 7-7 7',
  box: 'M2 6h20v14H2zM2 10h20M9 10v3h6v-3M7 6V3h10v3',
  clash: 'M3 3l5 1 12 13-3 3L4 8zM21 3l-5 1-3 4m-5 5-4 4 3 3 4-4M15 20l5-5M4 15l5 5M3 21l3-3m12 0 3 3',
  rank: 'M3 9l9-6 9 6M3 15l9-6 9 6M3 21l9-6 9 6',
  single: 'M12 2v4m0 12v4M2 12h4m12 0h4M12 5a7 7 0 1 0 .01 0M10 12h4m-2-2v4',
  group: 'M8 11a4 4 0 1 0 .01 0M2 21v-2a6 6 0 0 1 12 0v2m1-18a4 4 0 0 1 0 8m2 2a6 6 0 0 1 5 6v2',
  map: 'M2 5l7-3 6 3 7-3v17l-7 3-6-3-7 3zM9 2v17m6-14v17',
  pad: 'M3 5h18v14H3zM7 9h.1m3 0h.1m3 0h.1m3 0h.1M7 12h.1m3 0h.1m3 0h.1m3 0h.1M9 15h6',
  bots: 'M4 7h16v13H4zM12 3v4M9 3h6M8 12v2m8-2v2M9 17h6M2 11v5m20-5v5',
}
export const icon = (name) =>
  '<svg class="sigil" aria-hidden="true" viewBox="0 0 24 24"><path d="' + paths[name] + '"/></svg>'
export const perkIcon = (n) =>
  icon(
    ['bolt', 'run', 'medic', 'scope', 'heart', 'ghost', 'ammo', 'radar', 'shield', 'signal', 'speed', 'box'][
      n
    ],
  )
export const modeIcon = (n) => icon(['clash', 'rank', 'single', 'bolt', 'signal'][n])
