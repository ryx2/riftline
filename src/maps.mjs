import { lookout } from './lookout-plan.mjs'
import { trestle } from './trestle-plan.mjs'
import { slipway } from './slipway.mjs'
import { labs, wings, inLab, ceiling } from './summit-plan.mjs'
import { airstrip } from './airstrip.mjs'
import { buses, coach } from './bus-plan.mjs'
import { desertPlan } from './desert-plan.mjs'
import { forestPlan } from './forest-plan.mjs'
import { alpinePlan } from './alpine-plan.mjs'
import { portPlan } from './port-plan.mjs'
import { cityPlan } from './lanes.mjs'
export const regions = [
  {
    name: 'Alpine',
    trim: 0xe3491c,
    cargo: 0x255471,
    roof: 0xebf3fc,
  },
  {
    name: 'Badlands',
    trim: 0xaa3020,
    cargo: 0x197078,
    roof: 0xeece9a,
  },
  {
    name: 'Metro',
    trim: 0xff3e92,
    cargo: 0x147ca1,
    roof: 0x87dced,
  },
  {
    name: 'Woodlands',
    trim: 0xe7a130,
    cargo: 0x335544,
    roof: 0xc9cc9d,
  },
  {
    name: 'Harbor',
    trim: 0xef5e29,
    cargo: 0x174db0,
    roof: 0xc6d3dd,
  },
]
export const REDOUBT = 26
export const MAYDAY = 27
export const maps = [
  ['Summit Station', 0],
  ['Icebreaker', 0],
  ['North Pass', 0],
  ['Switchback', 0],
  ['Avalanche', 0],
  ['Whiteout', 0],
  ['Dry Gulch', 1],
  ['Kiln', 1],
  ['Scorpion', 1],
  ['Sun Dial', 1],
  ['Dust Bowl', 1],
  ['Skyline', 2],
  ['Night Market', 2],
  ['Crosswalk', 2],
  ['Afterglow', 2],
  ['The Grid', 2],
  ['Timberline', 3],
  ['Firewatch', 3],
  ['Canopy', 3],
  ['Ridgeline', 3],
  ['Lookout', 3],
  ['Drydock', 4],
  ['Freight', 4],
  ['High Tide', 4],
  ['Pier Nine', 4],
  ['Breakwater', 4],
  ['Redoubt', 1],
  ['Mayday', 1],
].map(([name, region]) => ({ name, region }))
// Bump a map's revision when passages or cover move. Unchanged maps
// still accept guests from before the layout handshake.
export const layoutVersions = {
  0: 1,
  1: 1,
  2: 1,
  3: 1,
  4: 1,
  5: 1,
  6: 2,
  7: 2,
  8: 2,
  9: 2,
  10: 3,
  11: 1,
  12: 1,
  13: 2,
  14: 2,
  15: 1,
  16: 1,
  17: 2,
  18: 4,
  19: 1,
  20: 1,
  21: 1,
  22: 2,
  23: 1,
  24: 1,
  25: 1,
  [REDOUBT]: 1,
  [MAYDAY]: 1,
}

export function canopy(index, side) {
  if (index === 10) return { x: side * 12, z: 9.2 }
  return { x: side * [12, 10, 10.6, 11][index - 6], z: side * [11.6, 6, 7, -8][index - 6] }
}

export function layout(index) {
  const blocks = []
  function box(x, z, w, d, h, type = 'crate') {
    blocks.push({ x, z, w, d, h, type, l: x - w / 2, r: x + w / 2, t: z - d / 2, b: z + d / 2 })
  }
  box(-23, 0, 2, 38, 3, 'wall')
  box(23, 0, 2, 38, 3, 'wall')
  box(0, -18, 44, 2, 3, 'wall')
  box(0, 18, 44, 2, 3, 'wall')
  if (index === MAYDAY) {
    airstrip(box, blocks)
    return blocks
  }
  if (index === REDOUBT) {
    // Overhead stonework only obstructs high shots.
    function lintel(x, z, w, d, h) {
      box(x, z, w, d, h, 'lintel')
      blocks.at(-1).base = h * 0.59
    }
    lintel(0, 0, 3.32, 1.92, 6.4)
    // Center passage and two side gates. The arch lintels are above walking height.
    for (const s of [-1, 1]) {
      const B = (x, z, ...a) => box(x * s, z * s, ...a)
      lintel(14.2 * s, 0, 1.92, 3.32, 5.6)
      B(2.68, 0, 2.06, 1.92, 6.4, 'jamb')
      B(6.86, 0, 6.62, 6.62, 8.4, 'tower')
      B(14.2, 2.68, 1.92, 2.06, 5.6, 'jamb')
      B(14.2, -2.68, 1.92, 2.06, 5.6, 'jamb')
      B(14.2, 6.7, 1.78, 6, 4.4, 'rampart')
      B(18, 4.4, 2.9, 2.7, 2.3, 'rock')
      B(18.3, -7, 3.1, 2.3, 1.36, 'supply')
      B(11.2, -10.4, 5.6, 1.8, 3.75, 'parapet')
      B(7.9, -6.1, 2.2, 1.5, 1.21, 'supply')
      B(3.95, -8.5, 2.5, 4.4, 2.54, 'rock')
      B(-4.7, -10.2, 1.68, 5.6, 4.3, 'rampart')
      B(-4.7, -6.2, 1.7, 1.6, 1.21, 'supply')
      B(-9.4, -12.2, 3.7, 2.95, 2.25, 'rock')
      B(-16, -12.9, 2.6, 2.1, 1.35, 'supply')
      B(0.85, -13.8, 2.7, 1.04, 1.12, 'barrier')
    }
    // The four corner drums overlap the outer walls. Their crenellations
    // project beyond the playable masonry at ground level.
    for (const s of [-1, 1]) {
      for (const j of [-1, 1]) {
        box(s * 22.6, j * 18.5, 8.4, 8.4, 8.25, 'tower')
        blocks.at(-1).outer = true
        box(s * 6.86, j * 3.55, 1.15, 0.46, 2.43, 'grille')
      }
      box(s * 3.57, s * 7.6, 0.52, 0.45, 3.5, 'trunk')
      box(-s * 8.95, s * 11.7, 0.54, 0.5, 3.5, 'trunk')
    }
  } else if (index === 0) {
    for (const { x, z, w, d, h, front: s } of wings) {
      const B = (x, z, ...a) => box(x * s, z * s, ...a)
      box(x, z, w, d, h, 'station')
      blocks.at(-1).base = ceiling
      B(-18, 1, 3, 6, 2.6, 'red')
      B(-11, 4, 5.8, 2.8, 2.6, 'blue')
      B(-13.1, 6.4, 1.5, 1.5, 1.45)
      B(-12, 12.8, 3.6, 1.9, 1.1)
      B(-4, 10, 4, 5, 3.7, 'station')
      B(-3, -6, 2.3, 5.6, 2.6, 'red')
      B(-6.1, -4.3, 1.6, 1.6, 1.6)
      B(0, 14.5, 2.4, 1.8, 1.5)
      B(-18.8, -5.8, 1.8, 1.8, 1.8)
      B(-7.5, 0, 2, 2, 1.2)
    }
    box(0, 0, 4.6, 3.5, 3.2, 'relay')
    labs(box, blocks)
  } else if (index < 6) {
    alpinePlan(index, box, blocks)
  } else if (index === 6) {
    // Dry Gulch. Six ways into each gallery. Keep the posts and openings
    // separate so movement, radar, bots and the visible arches share a plan.
    for (const s of [-1, 1]) {
      const B = (x, z, ...args) => box(x * s, z * s, ...args)
      B(-13, -5.5, 8, 5, 4.36, 'gallery')
      blocks.at(-1).base = 3.8
      B(-12, -12.5, 4.3, 2.1, 2.7, 'blue')
      B(-4.8, -10.2, 2.5, 6.4, 2.6, 'red')
      B(2, -5.4, 4.8, 2.3, 2.6, 'blue')
      B(11, -10, 5, 5, 4.2, 'station')
      B(-10, 1.2, 3.3, 1.35, 1.07)
      B(19, -3.4, 2.4, 2.5, 1.24)
      B(0.8, -12, 1.9, 1.9, 1.22)
      B(-17, 11.6, 2.2, 2.3, 1.4)
    }
  } else if (index < 11) {
    desertPlan(index, box, blocks)
  } else if (index === 12) {
    // Night Market. Four offset entrances turn clockwise around the
    // pavilion. Each approach has both a full screen and a low firing rest.
    box(0, 0, 8.4, 8.4, 5.85, 'festivalRoof')
    blocks.at(-1).base = 3.66
    for (let face = 0; face < 4; face++) {
      const [nx, nz] = [
        [0, 1],
        [1, 0],
        [0, -1],
        [-1, 0],
      ][face]
      const section = (u, width, depth, height, type) => {
        box(nx * 3.2 + nz * u, nz * 3.2 - nx * u, nx ? depth : width, nx ? width : depth, height, type)
        blocks.at(-1).face = face
      }
      section(-3.2, 0.52, 0.52, 3.66, 'festivalPost')
      section(-2.16, 1.56, 0.32, 3.66, 'festivalScreen')
      section(-0.49, 1.78, 0.32, 1.15, 'festivalRail')
    }
    for (const s of [-1, 1]) {
      const B = (x, z, ...args) => box(x * s, z * s, ...args)
      B(-15, -8.8, 7.8, 5.4, 5.3, 'station')
      B(-6, -6.25, 4.1, 2, 1.25, 'stall')
      B(-5, -11.5, 5.6, 1.8, 1.24, 'stall')
      B(3, -9.7, 3.4, 5.5, 5.2, 'station')
      B(10, -4.6, 6.2, 2.8, 1.1, 'stall')
      B(15, -11.9, 5, 2.4, 2.6, 'blue')
      B(-16, -0.3, 2, 4.4, 2.6, 'red')
      B(7.1, 0.5, 2, 2, 1.18)
      B(17, -7, 2, 1.7, 1.24)
    }
  } else if (maps[index].region === 2) {
    cityPlan(index, box, blocks)
  } else if (maps[index].region === 3) {
    forestPlan(index, box, blocks)
  } else if (index === 21) {
    // Drydock. Cross the basin or rotate through the two loading sheds.
    for (const s of [-1, 1]) {
      const B = (x, z, ...args) => box(x * s, z * s, ...args)
      for (const [z, d] of [
        [-13, 1.8],
        [-5, 2],
      ]) {
        B(-12, z, 10, d, 4.7, 'station')
        const shed = blocks.at(-1)
        shed.pitch = 0.18
        shed.grade = Math.tan(shed.pitch)
        // Include half of the 135 mm roof panel in the ridge height.
        shed.ridge = shed.h + shed.grade * shed.w * 0.5 + 0.0675 / Math.cos(shed.pitch)
      }
      B(-12, -9, 9, 7, 3.925, 'catwalk')
      blocks.at(-1).base = 3.715
      B(-12, -9, 2.4, 1.8, 1.25)
      B(-3, -10, 2.2, 6, 2.6, 'red')
      B(6, -12, 6, 2.8, 2.6, 'blue')
      B(14, -7.6, 2.5, 6, 2.6, 'red')
      B(-10.2, 0, 2.35, 2, 1.08)
      B(17, -1, 1.8, 2.2, 1.32)
      B(4.7, -4.8, 2, 1.8, 1.24)
    }
    slipway(box, blocks)
  } else if (maps[index].region === 4) {
    portPlan(index, box, blocks)
  }
  if (maps[index].region === 1 && index !== REDOUBT) {
    function arch(x, z, w, d) {
      box(x, z, w, d, 3.8, 'arch')
      blocks.at(-1).base = 2
    }
    for (const { x, z } of blocks.filter((o) => o.type === 'gallery')) {
      for (const s of [-1, 1]) {
        const line = z + s * 1.95
        box(x, line, 0.7, 1.1, 3.8, 'pier')
        for (const side of [-1, 1]) {
          box(x + side * 3.575, line, 0.85, 1.1, 3.8, 'pier')
          arch(x + side * 1.75, line, 2.8, 1.1)
        }
        arch(x + s * 3.575, z, 0.85, 2.8)
      }
    }
    for (const side of [-1, 1]) {
      const { x, z } = canopy(index, side)
      const roof = Math.max(
        4.6,
        ...blocks
          .filter(
            (o) =>
              o.type !== 'post' && Math.abs(x - o.x) < 4.6 + o.w / 2 && Math.abs(z - o.z) < 3.1 + o.d / 2,
          )
          .map((o) => o.h + 1.45),
      )
      for (const a of [-1, 1])
        for (const b of [-1, 1]) {
          box(x + a * 4.5, z + b * 3, 0.098, 0.098, roof + 0.34 * a * b, 'post')
          Object.assign(blocks.at(-1), { roof, side })
        }
    }
  }
  return blocks
}

const districts = {
  [REDOUBT]: ['North battery', 'Citadel', 'South court'],
  0: ['North apron', 'Uplink', 'South apron'],
  1: ['Lift yard', 'Ice crossing', 'Patrol post'],
  2: ['North lodge', 'Pass road', 'Lower station'],
  3: ['Upper switch', 'Cable run', 'Lower switch'],
  4: ['High camp', 'Rescue lane', 'Low camp'],
  5: ['North pines', 'Snowfield', 'South pines'],
  6: ['North awnings', 'Main road', 'South court'],
  7: ['North gate', 'Kiln square', 'Lower lane'],
  8: ['High street', 'Scorpion pass', 'South lane'],
  9: ['North row', 'Dial court', 'South row'],
  10: ['Upper court', 'Dust Bowl', 'Lower court'],
  11: ['North market', 'Express line', 'Ticket lane'],
  12: ['Silk row', 'Lantern square', 'Tea houses'],
  13: ['North terminal', 'Junction', 'Bus bays'],
  14: ['Club entrance', 'Dance floor', 'Service road'],
  15: ['Loading dock', 'Switching hall', 'South market'],
  16: ['Timber yard', 'Old trail', 'South lodge'],
  17: ['North lookout', 'Crossing', 'South lookout'],
  18: ['High grove', 'Twin lodges', 'Low grove'],
  19: ['North ridge', 'Cut line', 'South ridge'],
  20: ['North post', 'Logging road', 'South post'],
  21: ['North shed', 'Slipway', 'South shed'],
}
export const inLodge = (index, x, z) =>
  index === 18 && Math.abs(z) <= 3 && Math.abs(x) >= 4.3 && Math.abs(x) <= 9.7

export function district(index, z, x = 0, under = false) {
  if (inLab(index, x, z)) return x < 0 ? 'Array lab' : 'Operations'
  if (index === 0 && x >= -2.28 && x <= 9.5 && Math.abs(z - 9.5) < 1.355) return 'Skybridge'
  if (index === MAYDAY) {
    if (Math.abs(z) < 3) return x < -8 ? 'Flight deck' : x > 11 ? 'Tail break' : 'Cargo hold'
    if (Math.abs(x) < 7) return z < 0 ? 'North turbine' : 'South turbine'
    return x * z < 0 ? 'Hangars' : 'Apron'
  }
  if (index === 1 && Math.abs(z) < 3) return Math.abs(x) < 8 ? 'Chiller plant' : 'Service yard'
  if (index === 2 && Math.abs(z) < 8.7) return Math.abs(x) < 4 ? 'Tunnel' : x < 0 ? 'West pass' : 'East pass'
  if (index === 3 && Math.abs(z - 6) < 2.13 && Math.abs(x) < 14) return 'Slalom'
  if (index === 4 && Math.abs(x) < 6 && Math.abs(z) < 5) return 'Snowcat'
  if (index === 5 && Math.abs(z + 2.5) < 3.4) return x < -4 ? 'Radar dome' : x > 4 ? 'Lab' : 'Link bridge'
  if (index === 7 && Math.abs(x) < 8 && Math.abs(z) < 3) return 'Furnaces'
  if (index === 8 && Math.abs(x) < 10 && Math.abs(z) > 2 && Math.abs(z) < 7.2 && x * z < 0)
    return z < 0 ? 'East arcade' : 'West arcade'
  if (index === 9 && Math.abs(x) < 5 && Math.abs(Math.abs(z) - 7.3) < 1.83)
    return z < 0 ? 'North portico' : 'South portico'
  if (index === 10 && Math.abs(z + 7) < 2.4 && Math.abs(x) < 13.3) return under ? 'Vaults' : 'Aqueduct'
  if (index === 12 && Math.max(Math.abs(x), Math.abs(z)) < 4.2) return 'Lantern court'
  if (index === 16 && Math.abs(x) < 7 && Math.abs(z) < 4) return 'Sawmill'
  if (index === 17) {
    if (Math.max(Math.abs(x), Math.abs(z)) <= lookout.edge) return under ? 'Tower trail' : 'Fire lookout'
    if (Math.abs(x) < lookout.edge + lookout.run && Math.abs(z) < lookout.width / 2)
      return x < 0 ? 'West climb' : 'East climb'
  }
  if (index === 18 && Math.abs(z) <= 3) {
    if (!under && Math.abs(x) <= trestle.end)
      return Math.abs(x) < 4.3 ? 'Trestle' : x > 0 ? 'Dispatch loft' : 'Rescue loft'
    if (
      Math.abs(x) > trestle.end &&
      Math.abs(x) < trestle.end + trestle.run &&
      Math.abs(z - Math.sign(x) * trestle.offset) < trestle.width / 2
    )
      return x > 0 ? 'Dispatch ramp' : 'Rescue ramp'
    if (inLodge(index, x, z)) return x > 0 ? 'Dispatch' : 'Rescue'
    if (Math.abs(x) < 4.3 && Math.abs(z) < 1.65) return 'Underbridge'
  }
  if (index === 19 && Math.abs(x - 6) < 2.4 && Math.abs(z) < 11.25) return 'Ridge crossing'
  if (index === 20 && Math.abs(x + 3) < 3 && Math.abs(z - 1) < 3) return 'Water tower'
  if (index === 21 && Math.abs(z) < 2.8 && x >= -8.25 && x <= 7.35)
    return x < -4.2 ? 'Bow' : x > 4.2 ? 'Stern' : 'Keel'
  if (index === 22) {
    if (Math.abs(z) < 3.5) return x < -2 ? 'Locomotive' : x > 2 ? 'Mail car' : 'Rail crossing'
    return z < 0 ? 'North siding' : 'Loading bay'
  }
  if (index === 24) {
    if (Math.abs(x) > 9) return x < 0 ? 'West pier' : 'East pier'
    return Math.abs(z) < 5.2
      ? Math.abs(x) < 3
        ? 'Concourse'
        : 'Ticket gates'
      : z < 0
        ? 'Departures'
        : 'Arrivals'
  }
  if (index === 23) {
    if (Math.abs(x + 10) <= 2.25 && Math.abs(z) <= 10.8) return 'Sea wall'
    return x < -10 ? 'West quay' : x > 7 ? 'Reefer yard' : 'Customs'
  }
  if (index === 25) {
    if (Math.abs(z - 6.5) <= 2.1 && Math.abs(x) <= 12.5) return 'Causeway'
    return z > 6.5 ? 'Maintenance' : z < -9 ? 'North depot' : 'Tank farm'
  }
  if (index === 13) {
    if (Math.abs(z) < 3.5 && x > 9 && x < 13.2) return 'Bus shelter'
    for (const bus of buses)
      if (Math.abs(x - bus.x) < coach.half && Math.abs(z - bus.z) < coach.cabin) return bus.route
  }
  if (index === 14 && Math.abs(z) <= 5.25) {
    if (Math.abs(x) > 7.8) return x < 0 ? 'West alley' : 'East alley'
    return Math.abs(x) < 2 ? 'Dance floor' : 'Club booths'
  }
  if (index === 15 && Math.abs(z) <= 5.4) {
    if (x < -11) return 'West alley'
    return x > 7 ? 'East alley' : 'Switching hall'
  }
  const areas = districts[index]
  return areas ? areas[z < -4 ? 0 : z > 4 ? 2 : 1] : maps[index].name
}
