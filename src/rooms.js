import { POST, RAIL_Z } from './details.js'
// One lot contains one room on each built level. Keep the two centre lanes
// of each doorway open. All dimensions below are in the town's half-blocks.
export const roomNames = [
  'Гостиная',
  'Кухня',
  'Столовая',
  'Библиотека',
  'Мастерская',
  'Зимний сад',
  'Спальня',
  'Кабинет',
  'Алхимическая',
  'Кузница',
  'Кладовая',
  'Пекарня',
  'Ванная',
  'Музыкальная',
  'Детская',
  'Тронный зал',
  'Без мебели',
]
export const textiles = [
  ['В тон крыше', null],
  ['Киноварь', 'c7473b'],
  ['Индиго', '475595'],
  ['Шалфей', '79995b'],
  ['Морская волна', '278988'],
  ['Охра', 'dd962e'],
  ['Слива', '854c86'],
  ['Сакура', 'd88e98'],
  ['Лён', 'efdfbc'],
  ['Графит', '45495b'],
  ['Небо', '61b1dc'],
  ['Вишня', '922944'],
]
export const flooring = [
  ['Авто', null, 1],
  ['Орех', '815133', 1],
  ['Берёза', 'ddbb82', 1],
  ['Дуб', 'b8834d', 1],
  ['Терракота', 'ffffff', 55],
  ['Сланец', 'ffffff', 57],
  ['Кварц', 'ffffff', 56],
  ['Шахматы', 'ffffff', 59],
  ['Изразцы', 'ffffff', 51],
  ['Паркет', 'cf925d', 52],
  ['Мозаика', 'ffffff', 53],
  ['Бирюза', 'ffffff', 54],
]
export function dress(state, key, level, patch) {
  const lot = state.lots[key]
  const next = { ...lot }
  for (const [prop, val] of Object.entries(patch)) {
    next[prop] = { ...lot[prop] }
    if (val === 0) delete next[prop][level]
    else next[prop][level] = val
    if (!Object.keys(next[prop]).length) delete next[prop]
  }
  return { ...state, lots: { ...state.lots, [key]: next } }
}

export const layouts = 6
export function roomType(lot, key, level, seed) {
  const plan = level
    ? [6, 6, 8, 6, 14, 12, 3, 5, 13, 6]
    : [0, 1, 0, 2, 4, 3, 5, 7, 9, 11, 0, 10, 2, 3, 15, 0, 4, 1, 2]
  return lot.rooms?.[level] ?? plan[(key + seed + level * 13) % plan.length]
}
export function changeRoom(state, key, level, id, variant) {
  const lot = state.lots[key]
  if (!lot || level < 0 || level >= lot.h) return state
  const next = { ...lot }
  for (const [prop, value] of [
    ['rooms', id],
    ['arrangements', variant],
  ]) {
    if (value === undefined) continue
    next[prop] = { ...lot[prop] }
    if (value === -1) delete next[prop][level]
    else next[prop][level] = value
    if (!Object.keys(next[prop]).length) delete next[prop]
  }
  return { ...state, lots: { ...state.lots, [key]: next } }
}
export function furnish({
  box,
  x,
  y,
  z,
  near,
  level,
  lot,
  key,
  s,
  lights,
  up,
  down,
  cut,
  solo,
  wood,
  timber,
  accent,
  seed,
}) {
  const type = roomType(lot, key, level, seed)
  const variant = lot.arrangements?.[level] ?? (s.variant || 0) % layouts
  const stairs = up || down
  const mirror = variant % 2 === 1 && !stairs
  const sideways = (variant === 2 || variant === 3) && !stairs
  const flipDepth = variant >= 4 && !stairs
  const cloth =
    textiles[lot.textiles?.[level] || 0][1] ??
    [accent, 'ce4d42', '4987a0', 'e6ae49', '799f52', 'ad6793'][variant]
  const white = 'fff3d8',
    stone = '99989a',
    gold = 'ebb044',
    black = '363038',
    nut = '805134',
    leaf = '77b14d',
    ink = 'ffffff'
  function raw(a, b, c, w, h, d, color, tex = 1) {
    box(x + a, y + b, z + c, w, h, d, color, tex)
  }
  function B(a, b, c, w, h, d, color, tex = 1) {
    if (stairs && a <= 5) {
      w -= 6 - a
      a = 6
    }
    if (w <= 0) return
    if (mirror) a = 16 - a - w
    if (flipDepth) c = 16 - c - d
    if (sideways) raw(c, b, a, d, h, w, color, tex)
    else raw(a, b, c, w, h, d, color, tex)
  }
  function glow(a, b, c) {
    if (mirror) a = 16 - a
    if (flipDepth) c = 16 - c
    if (sideways) [a, c] = [c, a]
    lights.push([x + a, y + b, z + c])
  }
  function lamp(a, b, c) {
    if (stairs && a < 6) return
    B(a, b, c, 1, 1, 1, ink, 38)
    glow(a + 0.5, b + 0.5, c + 0.5)
  }
  function pot(a, b, c, tall = false) {
    B(a, b, c, 1, 1, 1, ink, 42)
    if (tall) {
      B(a, b + 1, c, 1, 2, 1, nut, 2)
      B(a - 1, b + 3, c, 3, 2, 1, leaf, 6)
      B(a, b + 2, c - 1, 1, 3, 3, '82ad47', 6)
      B(a, b + 5, c, 1, 1, 1, leaf, 6)
    } else {
      B(a, b + 1, c, 1, 1, 1, ink, 27 + ((a + c) % 3))
    }
  }
  function shelf(a, c, w = 4, h = 6, d = 1) {
    B(a, 1, c, w, 1, d, nut)
    B(a, 2, c, w, h, d, ink, 13)
    B(a, h + 2, c, w, 1, d, wood)
  }
  function table(a, c, w, d, h = 3) {
    for (const u of [a, a + w - 1]) for (const v of [c, c + d - 1]) B(u, 1, v, 1, h - 1, 1, timber, 2)
    B(a, h, c, w, 1, d, wood)
  }
  function trunk(a, c, b = 1) {
    B(a, b, c, 2, 1, 2, timber)
    B(a, b + 1, c, 2, 2, 2, ink, 15)
    B(a, b + 3, c, 2, 1, 2, 'be7f38', 10)
  }
  function chair(a, c, right = false) {
    B(a, 1, c, 2, 1, 2, nut, 10)
    B(a, 2, c, 2, 1, 2, cloth, 8)
    B(a + (right ? 1 : 0), 2, c, 1, 3, 2, wood)
  }
  function hearth(a, c) {
    B(a - 1, 1, c, 6, 1, 3, stone, 3)
    B(a, 2, c, 4, 5, 2, 'b36447', 19)
    B(a + 1, 2, c + 1, 2, 3, 1, black, 4)
    B(a + 1, 2, c + 1, 2, 2, 1, ink, 17)
    B(a + 1, 6, c, 2, cut ? 3 : 6, 1, 'ac5b41', 19)
    B(a - 1, 5, c, 6, 1, 2, timber)
    lamp(a, 6, c + 1)
    pot(a + 3, 6, c + 1)
    glow(a + 2, 2.7, c + 2)
  }
  function sofa(a, c, n = 5) {
    B(a, 1, c, 3, 1, n, timber)
    B(a, 2, c, 3, 1, n, cloth, 8)
    B(a, 3, c, 1, 2, n, cloth, 8)
    for (const u of [c, c + n - 1]) {
      B(a, 3, u, 3, 1, 1, nut)
      B(a + 1, 3, u + (u === c ? 1 : -1), 1, 1, 1, white, 36)
    }
  }
  function bed(a, c, w) {
    B(a, 1, c, w, 1, 6, wood)
    B(a, 1, c, w, 4, 1, timber, 10)
    B(a, 2, c + 1, w, 1, 5, white, 8)
    B(a, 3, c + 1, w, 1, 1, white, 8)
    B(a, 2, c + 3, w, 2, 3, cloth, 45)
    B(a, 3, c + 3, w, 1, 1, white, 8)
    for (const u of [a, a + w - 1]) B(u, 1, c, 1, 5, 1, nut, 2)
  }
  function oven(a, c) {
    B(a, 1, c, 2, 1, 2, black, 4)
    B(a, 2, c, 2, 2, 2, ink, 14)
    B(a, 4, c, 2, 1, 2, ink, type === 9 ? 43 : 40)
  }
  function bottle(a, b, c, col) {
    B(a, b, c, 1, 1, 1, col, 11)
    B(a, b + 1, c, 1, 1, 1, 'f3da9e', 7)
  }
  // Timber door surrounds shared by adjacent rooms. Leave the lintels
  // and the front half of each partition out of the dollhouse view.
  for (let face = 0; face < 4; face++) {
    if (near[face] !== 'build') continue
    const edge = face < 2 ? 15 : 0
    function wall(a, b, w, h, col, tex) {
      if (face % 2) raw(edge, b, a, 1, h, w, col, tex)
      else raw(a, b, edge, w, h, 1, col, tex)
    }
    for (let p of [0, 10]) {
      const height = cut ? (face < 2 ? 1 : solo ? 11 : 4) : 11
      wall(p, 1, 6, height, 'e0c393', 0)
      wall(p, 1, 6, 1, wood, 1)
      wall(p === 0 ? 5 : 10, 1, 1, cut ? (face < 2 ? 1 : solo ? 11 : 5) : 11, timber, 2)
      if (cut) wall(p, height, 6, 1, timber, 1)
    }
    if (!cut || (solo && face >= 2)) {
      wall(6, 8, 4, 4, wood, 1)
      wall(0, 10, 16, 2, timber, 2)
      wall(6, 7, 1, 1, timber, 1)
      wall(9, 7, 1, 1, timber, 1)
      for (const u of [1, 13]) wall(u, 1, 1, 10, timber, 2)
    }
  }
  const wet = type === 12 || type === 9 || type === 1
  if (!lot.flooring?.[level] && !down && wet) raw(3, 0, 3, 10, 1, 10, 'bdbdbc', 3)
  // Long woven runners keep the stairwell clear. A small washable mat
  // carries the textile colour into the rooms with tiled or bare floors.
  if (stairs && type !== 16) {
    const border = [white, gold, 'b6dce8', gold, 'daeea9', 'c4b0d7'][variant]
    raw(7, 0, 3, 2, 1, 10, cloth, 12)
    for (let c = 3; c <= 12; c++) {
      if (c === 3 || c === 12) raw(7, 0, c, 2, 1, 1, border, 8)
      else if (variant % 3 === 0) raw(7, 0, c, 2, 1, 1, cloth, 62)
      else if (variant % 3 === 1) raw(7 + (c % 2), 0, c, 1, 1, 1, border, 12)
      else if (c === 5 || c === 10) raw(7, 0, c, 2, 1, 1, border, 62)
    }
  } else if ([5, 9, 10, 12].includes(type)) {
    B(6, 0, 11, 4, 1, 2, cloth, variant % 2 ? 12 : 62)
    for (const a of [6, 9]) B(a, 0, 11, 1, 1, 2, white, 8)
  } else if (type !== 16) {
    const col = variant === 0 || lot.textiles?.[level] ? cloth : variant < 4 ? 'ae3740' : '327777'
    B(5, 0, 5, 6, 1, 7, white, 8)
    B(5, 0, 6, 6, 1, 5, col, 12)
    B(6, 0, 7, 4, 1, 3, cloth, 62)
    for (const a of [5, 10]) for (const c of [5, 11]) B(a, 0, c, 1, 1, 1, col, 8)
  }
  const rear = !!near[sideways ? 3 : flipDepth ? 0 : 2]
  // Alcoves and furniture are full model geometry, including the hidden sides.
  // Each room with a staircase uses a dedicated arrangement. The clear
  // strip at x=7,8 connects both landings with the other three doorways.
  function landingRoom() {
    const back = variant % 2 ? 10 : 3,
      other = variant % 2 ? 3 : 10
    const cabinet = (z) => {
      B(10, 1, z, 3, 3, 2, wood, 37)
      B(10, 4, z, 3, 1, 2, white, 3)
    }
    const desk = (z) => {
      table(9, z, 4, 2, 2)
      B(10, 3, z, 1, 1, 1, ink, 32)
      lamp(12, 3, z)
    }
    switch (type) {
      case 0:
        hearth(9, back)
        sofa(9, other, 3)
        table(12, other, 1, 2, 2)
        B(12, 3, other, 1, 1, 1, ink, 41)
        break
      case 1:
      case 11:
        cabinet(other)
        oven(10, back)
        B(10, 5, back, 2, 4, 1, stone, 4)
        B(12, 1, back, 1, 4, 2, wood, 10)
        lamp(12, 5, back)
        B(10, 5, other, 1, 1, 1, ink, type === 1 ? 33 : 34)
        B(12, 5, other, 1, 1, 1, ink, 41)
        B(11, 4, other + 1, 1, 1, 1, ink, 47)
        break
      case 2:
        table(9, 4, 3, 3)
        B(10, 3, 4, 1, 1, 3, cloth, 12)
        B(10, 4, 5, 1, 1, 1, ink, 33)
        lamp(11, 4, 4)
        chair(11, 9, true)
        chair(9, 9)
        pot(11, 1, 12)
        break
      case 3:
      case 7:
        desk(other)
        // The landing has a four-half-cell bay. A continuous shelf here
        // avoids cutting the last bookcase in half on the window return.
        if (type === 3) shelf(9, back, 4, 6, 2)
        else {
          shelf(10, back, 2, 6, 2)
          pot(12, 1, back + 1, true)
        }
        break
      case 4:
      case 9:
        oven(10, back)
        B(10, 5, back, 2, 5, 1, '9e6142', 19)
        B(12, 1, back, 1, 3, 2, wood, 10)
        lamp(12, 4, back)
        if (type === 9) {
          B(10, 1, other, 3, 1, 2, black, 4)
          B(11, 2, other, 1, 1, 2, stone, 3)
          B(10, 3, other, 3, 1, 2, black, 3)
        } else {
          table(9, other, 4, 2)
          B(10, 4, other, 2, 1, 1, ink, 43)
        }
        break
      case 5:
        B(9, 1, back, 4, 1, 3, stone, 3)
        B(10, 1, back + 1, 2, 1, 1, ink, 47)
        pot(11, 2, back + 1, true)
        pot(10, 1, other + 1, true)
        pot(12, 1, other)
        break
      case 6:
      case 14:
        bed(9, 3, type === 14 ? 2 : 3)
        B(12, 1, 3, 1, 2, 2, wood, 37)
        lamp(12, 3, 3)
        if (type === 14) {
          shelf(10, 11, 2, 2)
          for (let a = 0; a < 3; a++) B(9 + a, 1, 10, 1, 1 + (a % 2), 1, [cloth, gold, leaf][a], 8)
        } else {
          trunk(10, 10)
          pot(12, 1, 11)
        }
        break
      case 8:
        shelf(10, back, 2)
        table(9, other, 4, 2)
        for (let i = 0; i < 3; i++) bottle(9 + i, 4, other + (i % 2), ['51bc9b', 'b54879', '8374d9'][i])
        lamp(12, 4, other)
        break
      case 10:
        for (const z of [back, other]) {
          trunk(10, z)
          if (z === back) trunk(10, z, 5)
        }
        B(12, 1, other, 1, 2, 2, ink, 44)
        lamp(12, 3, other)
        break
      case 12:
        cabinet(other)
        lamp(12, 5, other)
        B(9, 1, back, 4, 2, 3, white, 3)
        B(10, 2, back + 1, 2, 1, 1, ink, 47)
        B(12, 3, back + 1, 1, 1, 1, gold, 3)
        break
      case 13:
        table(9, 3, 4, 3)
        B(9, 2, 3, 4, 3, 2, black, 1)
        for (let a = 9; a <= 12; a++) B(a, 3, 5, 1, 1, 1, a % 2 ? white : black, 8)
        lamp(12, 5, 4)
        shelf(10, 11, 2, 4)
        pot(12, 1, 10)
        break
      case 15:
        B(9, 1, 3, 4, 1, 4, stone, 3)
        B(10, 2, 3, 2, 2, 3, cloth, 8)
        B(10, 3, 3, 2, 5, 1, cloth, 22)
        for (const a of [9, 12]) {
          B(a, 2, 3, 1, 6, 1, gold, 3)
          B(a, 2, 4, 1, 3, 2, wood, 10)
          lamp(a, 8, 3)
        }
        pot(11, 1, 11, true)
    }
  }
  if (stairs) landingRoom()
  else
    switch (type) {
      case 0:
        hearth(rear ? 9 : 6, 3)
        sofa(3, 6)
        table(7, 7, 2, 3, 2)
        B(7, 3, 8, 1, 1, 1, ink, 41)
        if (!stairs) {
          chair(11, 9, true)
          pot(4, 1, 4, true)
        }
        if (!rear) {
          shelf(10, 3, 2, 4)
          lamp(11, 7, 3)
        }
        break
      case 1:
      case 11:
        B(3, 1, 3, rear ? 3 : 10, 3, 2, 'c89058', 37)
        B(3, 4, 3, rear ? 3 : 10, 1, 2, white, 3)
        B(11, 1, 3, 2, 3, 4, 'c7975f', 37)
        B(11, 4, 3, 2, 1, 4, white, 3)
        B(11, 4, 5, 1, 1, 1, ink, 47)
        B(12, 5, 5, 1, 1, 1, stone, 4)
        for (let a of [4, 10]) {
          oven(a, 3)
          B(a, 7, 3, 2, 2, 1, wood, 10)
        }
        B(10, 6, 3, 3, 1, 2, wood)
        B(12, 5, 3, 1, 1, 1, nut, 2)
        B(4, 5, 3, 2, 2, 1, stone, 4)
        lamp(12, 7, 4)
        pot(4, 5, 4)
        table(6, 8, 4, 2)
        B(6, 4, 8, 1, 1, 1, ink, type === 11 ? 34 : 33)
        B(9, 4, 8, 1, 1, 1, ink, 41)
        if (type === 11) {
          B(11, 1, 10, 2, 2, 2, wood, 37)
          B(11, 3, 10, 2, 1, 2, 'd9924d', 1)
          B(11, 4, 10, 2, 1, 2, white, 8)
          B(11, 5, 10, 1, 1, 1, 'c43235', 8)
        } else trunk(10, 11)
        break
      case 2:
        table(6, 5, 4, 6)
        for (const c of [5, 9]) {
          chair(4, c)
          chair(10, c, true)
          for (const a of [6, 9]) B(a, 4, c + 1, 1, 1, 1, ink, 41)
        }
        B(7, 3, 5, 2, 1, 6, cloth, 12)
        B(7, 4, 7, 1, 1, 1, ink, 33)
        B(8, 4, 8, 1, 1, 1, ink, 34)
        for (const a of [7, 8]) lamp(a, 4, a === 7 ? 5 : 10)
        pot(11, 1, 3)
        trunk(4, 11)
        break
      case 3:
      case 7:
        for (let a of [4, 10]) shelf(a, 3, 2, type === 3 ? 6 : 4, 2)
        if (!rear && type === 3) shelf(6, 3, 4, 6)
        if (type === 3) {
          shelf(3, 4, 1, 6, 2)
          shelf(3, 10, 1, 6, 2)
          shelf(12, 4, 1, 4, 3)
        }
        table(6, 6, 5, 2)
        chair(4, 6)
        B(7, 4, 6, 1, 1, 1, ink, 32)
        lamp(10, 4, 6)
        B(9, 4, 7, 1, 1, 1, '466888', 8)
        trunk(10, 10)
        pot(4, 1, 11, true)
        if (type === 7) {
          B(10, 7, 4, 2, 1, 1, nut)
          pot(10, 8, 4)
        }
        break
      case 4:
      case 9:
        for (const a of [4, 10]) {
          oven(a, 3)
          if (type === 9) oven(a, 5)
        }
        table(6, 8, 4, 2)
        B(6, 4, 8, 2, 1, 1, stone, 4)
        B(8, 4, 8, 1, 1, 2, nut, 2)
        B(10, 1, 10, 3, 1, 2, black, 3)
        B(11, 2, 10, 1, 1, 2, black, 3)
        B(10, 3, 10, 3, 1, 2, '615b60', 4)
        if (type === 9) {
          B(10, 5, 3, 2, 6, 1, '915643', 19)
          B(11, 1, 7, 2, 2, 2, 'b7c8ce', 21)
        } else {
          trunk(4, 10)
          shelf(10, 3, 2, 2)
          B(11, 5, 3, 2, 1, 1, wood)
        }
        lamp(12, 5, 4)
        break
      case 5:
        for (const a of [3, 11]) {
          for (const c of [3, 10]) {
            B(a, 1, c, 2, 1, 3, nut, 10)
            pot(a, 2, c + 1, true)
            pot(a + 1, 2, c + 2)
          }
        }
        B(6, 1, 6, 4, 1, 4, stone, 3)
        B(7, 1, 7, 2, 1, 2, ink, 47)
        B(7, 2, 7, 1, 2, 1, '52bde6', 11)
        lamp(9, 2, 9)
        break
      case 6:
      case 14: {
        const a = rear ? 9 : 6
        bed(a, 3, type === 14 ? 3 : 4)
        if (type === 14 && !rear) bed(10, 3, 3)
        if (!rear && !stairs) {
          B(4, 1, 3, 2, 2, 2, wood, 37)
          lamp(4, 3, 4)
        } else {
          B(7, 1, 10, 2, 2, 2, wood, 37)
          lamp(7, 3, 10)
        }
        if (!rear && type === 6) {
          B(10, 1, 3, 2, 2, 2, wood, 37)
          pot(11, 3, 4)
        }
        if (type === 14) {
          for (let i = 0; i < 3; i++)
            B(9 + i, 1, 11 - (i % 2), 1, 1 + (i % 2), 1, ['c6473b', gold, '539eb5'][i], 8)
        } else trunk(10, 10)
        shelf(3, 4, 1, 4, 2)
        pot(4, 1, 11, true)
        break
      }
      case 8:
        shelf(3, 4, 1, 6, 8)
        shelf(10, 3, 2)
        table(6, 8, 4, 2)
        for (let i = 0; i < 3; i++) bottle(6 + i, 4, 8 + (i % 2), ['51bc9b', 'b54879', '8374d9'][i])
        lamp(9, 4, 9)
        B(10, 1, 10, 3, 3, 3, black, 4)
        B(11, 3, 11, 1, 1, 1, '80e6b5', 11)
        pot(4, 1, 3, true)
        break
      case 10:
        for (const a of [4, 10])
          for (const c of [3, 5, 10]) {
            trunk(a, c)
            if (c === 3) trunk(a, c, 5)
          }
        B(11, 1, 7, 2, 2, 2, ink, 63)
        lamp(11, 3, 7)
        break
      case 12:
        B(6, 1, 6, 6, 2, 5, white, 3)
        B(7, 2, 7, 4, 1, 3, ink, 47)
        B(11, 3, 7, 1, 1, 1, gold, 3)
        table(3, 4, 3, 2)
        B(3, 4, 4, 3, 1, 2, white, 3)
        B(10, 1, 3, 3, 3, 2, wood, 10)
        B(10, 4, 3, 3, 1, 2, white, 3)
        B(10, 5, 3, 2, 2, 1, 'a2baca', 7)
        lamp(12, 5, 3)
        pot(4, 1, 11, true)
        break
      case 13:
        table(6, 5, 6, 3)
        B(6, 2, 5, 6, 3, 2, black, 1)
        for (let a = 6; a < 12; a++) B(a, 3, 7, 1, 1, 1, a % 2 ? white : black, 8)
        B(7, 1, 9, 3, 2, 1, cloth, 8)
        lamp(11, 5, 6)
        shelf(3, 4, 1, 4, 6)
        pot(11, 1, 11, true)
        break
      case 15:
        B(6, 1, 3, 5, 1, 4, stone, 3)
        B(7, 2, 3, 3, 2, 3, cloth, 8)
        B(7, 3, 3, 3, 5, 1, cloth, 22)
        B(8, 8, 3, 1, 1, 1, gold, 11)
        for (let a of [6, 10]) {
          B(a, 2, 3, 1, 6, 1, gold, 3)
          B(a, 2, 4, 1, 3, 2, wood, 10)
          lamp(a, 8, 3)
        }
        B(7, 0, 7, 3, 1, 6, cloth, 12)
        break
    }
  // Small fittings specific to each trade, hung above head height.
  // Stop at the ends of the shelves to keep daylight in the middle bay.
  if (type !== 16 && (!cut || solo || !near[2])) {
    const rearWall = near[2] ? 1 : level === 0 ? 3 : 3 - (s.depth || 0)
    if (!near[2] && [1, 4, 8, 9, 10, 11].includes(type)) {
      raw(9, 7, rearWall, 4, 1, 2, nut, 1)
      for (const a of [9, 12]) raw(a, 6, rearWall, 1, 1, 1, timber, 2)
      const rack = {
        1: [42, 33, 41],
        4: [32, 37, 41],
        8: [11, 11, 11],
        9: [4, 43, 3],
        10: [37, 37, 10],
        11: [34, 34, 41],
      }[type]
      rack.forEach((texture, j) => {
        raw(
          9 + j,
          8,
          rearWall + 1,
          1,
          1,
          1,
          type === 8 ? ['45a7a7', 'dc6a87', '835fc8'][j] : ink,
          texture,
        )
        if (type === 8) raw(9 + j, 9, rearWall + 1, 1, 1, 1, gold, 7)
      })
    }
    if (!near[2] && [3, 7, 13].includes(type)) {
      raw(9, 8, rearWall, 4, 1, 2, timber, 1)
      raw(10, 6, rearWall, 2, 2, 1, ink, 13)
      raw(9, 6, rearWall, 1, 2, 1, nut, 2)
      raw(12, 6, rearWall, 1, 2, 1, nut, 2)
      raw(10, 5, rearWall, 2, 1, 1, wood, 1)
    }
    if (!near[2] && [6, 14, 15].includes(type)) {
      for (const a of [9, 10, 11, 12]) {
        const len = a === 9 || a === 12 ? 3 : 2
        raw(a, 9 - len, rearWall, 1, len, 1, cloth, 8)
        raw(a, 9 - len, rearWall, 1, 1, 1, variant % 2 ? white : gold, 8)
      }
      raw(9, 9, rearWall, 4, 1, 1, timber, 2)
    }
  }
  if (type !== 16) {
    // Hang art at the actual wall plane. At the cut plane remove the
    // fixtures along with the wall that supports them.
    if (!near[3] && !stairs) {
      const xWall = level === 0 ? 2 : 2 - s.depth
      if (type !== 3 && type !== 8 && type !== 13) raw(xWall + 1, 6, 10, 1, 2, 2, ink, 39)
    }
    if (!near[2] && ![0, 3, 4, 7, 8, 9, 10, 11, 12, 15].includes(type)) {
      const zWall = level === 0 ? 2 : 2 - s.depth
      raw(4, 6, zWall + 1, 2, 2, 1, ink, type === 1 || type === 2 ? 60 : 16)
    }
    if (!cut || solo || !near[2]) {
      const zWall = near[2] ? 0 : level === 0 ? 2 : 2 - s.depth
      raw(11, 9, zWall + 1, 1, 1, 2, timber)
      raw(11, 8, zWall + 2, 1, 1, 1, ink, 38)
      lights.push([x + 11.5, y + 8.5, z + zWall + 2.5])
    }
    if (!near[3] && !stairs && [0, 2, 6, 7, 14, 15].includes(type)) {
      const u = level === 0 ? 3 : 3 - s.depth
      for (const c of [5, 10]) {
        raw(u, 3, c, 1, 6, 1, cloth, 8)
        raw(u, 5, c, 1, 1, 1, gold, 1)
      }
      raw(u, 9, 5, 1, 1, 6, timber)
    }
  }
  if (!cut) {
    // A timber ceiling under the roof, with an open bay for the stairwell.
    if (!up) {
      const wallEdge = level ? 2 - (s.depth || 0) : 2
      raw(wallEdge, 11, wallEdge, 16 - wallEdge * 2, 1, 16 - wallEdge * 2, wood, 1)
    } else raw(8, 11, 4, 1, 1, 8, timber, 2)
    for (const z of [4, 11]) raw(up ? 6 : 3, 10, z, up ? 7 : 10, 1, 1, timber, 2)
    if (type !== 16) {
      const chandelier = [0, 2, 3, 13, 15].includes(type)
      const metal = [8, 9, 4].includes(type)
      const beam = metal ? black : timber
      const lamp = (a, b, c) => {
        raw(a, b, c, 1, 1, 1, ink, 38)
        lights.push([x + a + 0.5, y + b + 0.5, z + c + 0.5])
      }
      raw(8, 9, 8, 1, 3, 1, beam, POST)
      if (chandelier) {
        raw(6, 9, 8, 5, 1, 1, beam, 1)
        raw(8, 9, 6, 1, 1, 5, beam, 1)
        for (const [a, c] of [
          [6, 8],
          [10, 8],
          [8, 6],
          [8, 10],
        ]) {
          raw(a, 9, c, 1, 1, 1, gold, 5)
          lamp(a, 8, c)
        }
        raw(8, 8, 8, 1, 1, 1, cloth, 12)
      } else {
        lamp(8, 8, 8)
        if ([5, 12].includes(type)) {
          for (const a of [6, 10]) {
            raw(a, 9, 8, 1, 2, 1, leaf, 6)
            raw(a, 8, 8, 1, 1, 1, ink, 27 + (a % 3))
          }
        }
      }
    }
  }
  if (down) {
    for (let c of [5, 7, 9, 11]) raw(6, 1, c, 1, 2, 1, timber, POST)
    for (let c of [6, 8, 10]) raw(6, 1, c, 1, 2, 1, timber, RAIL_Z)
  }
  if (up) {
    for (let t = 0; t < 10; t++) {
      const c = 12 - t,
        height = 1 + Math.round((t * 10) / 9)
      raw(3, Math.max(1, height - 1), c, 3, Math.min(2, height), 1, wood)
      if (!down && height > 2) raw(3, 1, c, 1, height - 2, 1, nut, 2)
      if (t > 0 && t % 2 === 0) raw(3, height, c, 1, Math.min(3, 12 - height), 1, timber, POST)
      if (t > 0 && t % 2 && height < 10) raw(3, height + 1, c, 1, 2, 1, timber, RAIL_Z)
    }
  }
}
