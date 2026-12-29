import { buildings } from './buildings.js'
import { initial, cell, applyTool } from './town.js'

// Rows run back to front. Each string describes a stack from the ground up.
const types = { h: 'build', p: 'deck', c: 'canopy', s: 'stairs', '-': null }
// The palace is a tour of the complete interiors catalogue. Each stack
// contains room type, arrangement, flooring and fabric. Null is a terrace.
function palaceWing(...levels) {
  const layers = levels.map((v) => (v ? 'build' : 'deck'))
  const lot = {
    h: levels.length,
    layers,
    kind: layers.at(-1),
    look: 13,
    custom: { variant: 5, balcony: 1, trim: 1, chimney: 1 },
    rooms: {},
    arrangements: {},
    flooring: {},
    textiles: {},
  }
  levels.forEach((v, f) => {
    if (!v) return
    lot.rooms[f] = v[0]
    lot.arrangements[f] = v[1]
    lot.flooring[f] = v[2]
    lot.textiles[f] = v[3]
  })
  return lot
}
// Same two original wings. The wall used to close the gap selects the style.
function courtyard(from) {
  const state = {
    seed: 42716,
    lots: {
      111: { h: 2, look: 30, custom: {}, rooms: { 0: 11, 1: 3 } },
      113: { h: 2, look: 17, custom: {}, rooms: { 0: 2, 1: 6 } },
      114: { h: 2, look: 17, custom: {}, kind: 'build', layers: [null, 'build'] },
    },
  }
  return {
    state: applyTool(state, 112, 'build', 1, false, undefined, from),
    angle: -0.15,
    pitch: 0.32,
    aim: 16,
    centerX: 8,
    centerZ: 1,
    zoom: 1.12,
  }
}
export const examples = {
  ...buildings,
  blocks: {
    plan: [['c', 'hh', 's']],
    look: 33,
    custom: { ridge: 0, depth: 0, windowType: 1 },
    angle: -0.07,
    pitch: 0.285,
    aim: 14.75,
    zoom: 1.75,
  },
  kiln: {
    houses: [
      [
        6,
        5,
        2,
        ['hh hh hh', 'hh hh hh'],
        {
          color: 1,
          shape: 1,
          ridge: 0,
          depth: 1,
          trim: 0,
          balcony: 0,
          porch: 0,
          stall: 1,
          axis: 2,
          windowType: 2,
        },
      ],
      [
        4,
        7,
        3,
        ['h h', 'h h'],
        {
          color: 2,
          shape: 1,
          ridge: 0,
          depth: 1,
          trim: 0,
          balcony: 0,
          porch: 0,
          canopy: 0,
          dormer: 0,
          stall: 1,
          axis: 2,
          windowType: 2,
        },
      ],
    ],
    pitch: 1.34,
    angle: -0.032,
    aim: 22,
    zoom: 0.927,
    centerX: -13,
    centerZ: -9,
  },
  porch: {
    plan: [
      ['h', 'hh'],
      ['', 's'],
    ],
    look: 16,
    custom: {
      color: 10,
      ridge: 1,
      depth: 1,
      balcony: 0,
      stall: 0,
      dormer: 1,
      chimney: 1,
      windowType: 3,
    },
    pitch: 0.29,
    angle: 0.18,
    aim: 17,
    zoom: 1.28,
    centerZ: -4,
  },
  diagonal: {
    state: {
      seed: 42716,
      lots: Object.fromEntries(
        [
          [96, 1],
          [112, 2],
          [128, 2],
          [98, 1],
        ].map(([k, h]) => [
          k,
          {
            diagonal: true,
            h,
            look: 2,
            custom: {
              color: 1,
              annex: 2,
              shape: 1,
              ridge: 1,
              balcony: 1,
              windowType: 2,
              trim: 1,
              porch: 1,
              stall: 1,
            },
          },
        ]),
      ),
    },
    pitch: 0.76,
    angle: -0.13,
    aim: 11,
    zoom: 0.8,
    centerZ: 3,
  },
  mill: {
    plan: [
      ['h', 'h', 'h'],
      ['', '', ''],
    ],
    look: 3,
    custom: {
      shape: 1,
      ridge: 1,
      trim: 0,
      stall: 1,
      porch: 1,
      balcony: 1,
      frame: 2,
      depth: 1,
      dormer: 0,
      windowType: 2,
    },
    pitch: 0.84,
    angle: 0.34,
    aim: 11,
    zoom: 1.02,
  },
  inn: {
    plan: [
      ['', 'hh', 'hh'],
      ['h', 'hh', 'hh'],
      ['h', '', ''],
    ],
    look: 2,
    custom: {
      color: 1,
      annex: 2,
      depth: 1,
      trim: 1,
      porch: 1,
      stall: 1,
      balcony: 1,
      terrace: 0,
      frame: 2,
      windowType: 2,
      chimney: 1,
      dormer: 1,
      ridge: 0,
    },
    rooms: { 97: [1, 3], 98: [10, 6], 111: [2], 112: [0, 7], 113: [13, 6], 126: [11] },
    angle: 0.45,
    pitch: 0.43,
    aim: 15,
    zoom: 0.9,
  },
  palace: {
    state: {
      seed: 42716,
      lots: {
        96: palaceWing([9, 0, 5, 9], [12, 4, 11, 10]),
        97: palaceWing([10, 1, 1, 5], [3, 2, 1, 4], [8, 5, 7, 6]),
        98: palaceWing([4, 3, 3, 5], [7, 1, 9, 11]),
        111: palaceWing([1, 0, 8, 2], [14, 2, 2, 7]),
        112: palaceWing([0, 0, 9, 11], [15, 0, 6, 1]),
        113: palaceWing([2, 4, 10, 5], [6, 0, 2, 2]),
        126: palaceWing([11, 1, 4, 1], null),
        127: palaceWing([13, 5, 3, 6]),
        128: palaceWing([5, 2, 11, 3], null),
      },
    },
    angle: 0.43,
    pitch: 0.35,
    zoom: 0.78,
    aim: 18,
  },
  cottage: { state: initial },
  manor: {
    plan: [
      ['hh', 'hhh', 'hh'],
      ['h', 'hh', 'h'],
      ['hp', 'p', 'hp'],
    ],
    look: 16,
    custom: { variant: 4, chimney: 1 },
    rooms: {
      96: [3, 7],
      97: [5, 13, 8],
      98: [4, 14],
      111: [1],
      112: [0, 6],
      113: [2],
      126: [11],
      128: [10],
    },
    angle: 0.48,
    pitch: 0.35,
    zoom: 0.8,
    aim: 19,
  },
  shrine: {
    plan: [
      ['hh', 'hhh', 'hh'],
      ['h', 'hhhh', 'h'],
      ['p', 'hh', 'p'],
    ],
    look: 19,
    custom: { variant: 1, shapeVariant: 0 },
    rooms: {
      96: [5, 6],
      97: [3, 7, 8],
      98: [13, 6],
      111: [1],
      112: [15, 3, 7, 6],
      113: [2],
      127: [0, 13],
    },
    angle: 0.46,
    pitch: 0.27,
    zoom: 0.79,
    aim: 24,
  },
  citadel: {
    plan: [
      ['hhh', 'hh', 'hh', 'hh', 'hhh'],
      ['hh', '', '', '', 'hh'],
      ['hhh', 'hh', '-h', 'hh', 'hhh'],
    ],
    look: 24,
    custom: { variant: 2 },
    angle: 0.43,
    pitch: 0.44,
    zoom: 0.63,
    aim: 18,
  },
  bazaar: {
    angle: 0.33,
    pitch: 0.52,
    zoom: 0.395,
    aim: 14,
    houses: [
      [3, 3, 21, ['hh hhh h', 'h hp h'], { variant: 2 }],
      [7, 3, 25, ['hh hhh', 'p hh'], { variant: 1 }],
      [10, 3, 29, ['hhh hh', 'hh hp'], { variant: 4 }],
      [3, 7, 26, ['hh h', 'p h'], {}],
      [7, 7, 17, ['hhh hh', 'hh p'], { variant: 3 }],
      [11, 7, 31, ['hh h', 'p hh'], {}],
      [4, 11, 8, ['h hh h'], {}],
      [8, 11, 34, ['hp hh h'], { variant: 3 }],
    ],
  },
  village: {
    angle: 0.41,
    pitch: 0.56,
    zoom: 0.374,
    aim: 12,
    houses: [
      [3, 3, 3, ['hhh hh', 'hp h'], { dormer: 1 }],
      [7, 3, 4, ['h hh h', '- hhp -'], { color: 0, wall: 0 }],
      [10, 4, 0, ['hh h', '- hp'], { stall: 1 }],
      [5, 7, 6, ['hh hhh hh', 'h hh h'], {}],
      [10, 8, 2, ['hh hh', 'hp h'], { color: 7, wall: 0 }],
      [3, 10, 1, ['hh h'], { color: 1, wall: 0 }],
      [7, 11, 5, ['h hh hp'], { wall: 0, frame: 2 }],
    ],
  },
  forest: {
    plan: [
      ['', 'hh', 'hh'],
      ['hh', 'hhh', 'hhh'],
      ['hh', 'hp', 'hp'],
    ],
    look: 2,
    custom: { wall: 3, color: 7, wallMat: 2, roofMat: 1, depth: 2, frame: 1, canopy: 1, terrace: 0 },
    pitch: 0.25,
    angle: -0.55,
    aim: 21,
    zoom: 0.9,
  },
  terrace: {
    plan: [
      ['hh', 'hh', 'hh', 'hh'],
      ['hp', '', '', 'hh'],
      ['hp', 'hp', 'hp', 'hp'],
      ['', '', 's', ''],
    ],
    look: 0,
    custom: { wall: 0, frame: 0, porch: 0, depth: 1, balcony: 0, trim: 0 },
    pitch: 0.44,
    angle: -0.39,
    aim: 15,
    zoom: 0.86,
  },
  stilts: {
    plan: [
      ['hh', 'hhhh', '--hh'],
      ['h', 'hh', '-p'],
    ],
    look: 0,
    custom: { wall: 2, frame: 1, depth: 1, trim: 1, balcony: 0 },
    pitch: 0.19,
    angle: 0.76,
    aim: 25,
    zoom: 0.83,
  },
  hillsideHouse: {
    plan: [['h', 'h', 'h', 'h', 'h', 'h', 'h']],
    look: 2,
    custom: { color: 0, foundation: 1 },
    pitch: 0.3,
    angle: 0.25,
    aim: 14,
    zoom: 0.49,
  },
  sakuraGates: courtyard(113),
  oasisGates: courtyard(111),
  twinGates: {
    state: {
      seed: 42716,
      lots: {
        111: { h: 2, kind: 'build', front: 1, look: 19, custom: {}, rooms: { 0: 11, 1: 3 } },
        112: { h: 2, layers: [null, 'build'], kind: 'build', look: 19, custom: {} },
        113: { h: 2, kind: 'build', front: 3, look: 19, custom: {}, rooms: { 0: 4, 1: 7 } },
      },
    },
    angle: -0.19,
    pitch: 0.39,
    aim: 21,
    centerZ: 0,
    zoom: 1.14,
  },
  crossing: {
    state: {
      seed: 42716,
      lots: {
        111: { h: 2, kind: 'build', look: 0, custom: { stairStyle: 4 }, rooms: { 0: 11, 1: 3 } },
        112: { h: 2, layers: [null, 'build'], kind: 'build', look: 0, custom: {} },
        113: { h: 2, kind: 'build', look: 3, custom: { stairStyle: 5 }, rooms: { 0: 4, 1: 7 } },
        126: { h: 1, kind: 'stairs', look: 0, custom: { stairStyle: 4 } },
        128: { h: 1, kind: 'stairs', look: 3, custom: { stairStyle: 5 } },
      },
    },
    angle: 0.25,
    pitch: 0.26,
    aim: 15,
    zoom: 0.96,
  },
  arch: {
    plan: [
      ['hhh', '--h', 'hhh'],
      ['hp', '', 'hp'],
    ],
    look: 1,
    custom: { desert: 1, wall: 1, wallMat: 1, trim: 0, porch: 1, stall: 1 },
    pitch: 0.165,
    angle: 0.19,
    aim: 17,
    zoom: 1,
  },
}
export function example(name) {
  const model = examples[name]
  if (model.state) return model.state
  const lots = {}
  if (model.houses) {
    for (const [x0, z0, look, rows, custom] of model.houses)
      rows.forEach((row, z) =>
        row.split(' ').forEach((stack, x) => {
          if (stack === '-') return
          const layers = [...stack].map((c) => types[c])
          lots[cell(x + x0, z + z0)] = { h: layers.length, layers, kind: layers.at(-1), look, custom }
        }),
      )
    return { seed: 42716, lots }
  }
  const x0 = 7 - Math.floor(model.plan[0].length / 2),
    z0 = 7 - Math.floor(model.plan.length / 2)
  model.plan.forEach((row, z) =>
    row.forEach((stack, x) => {
      if (!stack) return
      const layers = [...stack].map((c) => types[c])
      const key = cell(x + x0, z + z0)
      const rooms = model.rooms?.[key]
      lots[key] = {
        ...(rooms ? { rooms: { ...rooms } } : {}),
        h: stack.length,
        layers,
        kind: layers.at(-1),
        look: model.look,
        custom: model.custom,
      }
    }),
  )
  return { lots, seed: 42716 }
}
