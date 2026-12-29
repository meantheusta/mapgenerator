// The order is part of the project format (lot.look). These specify the base
// storey, upper storey joinery, window cut, flooring, and the skyline.
export const traditions = [
  // key, description, plinth, surface, trim, window, floor, pitch, projection
  ['cabin', 'Венцы сруба, выпуски брёвен и рубленое крыльцо', '895634', 1, 'cd955d', 1, 1, 1, 3],
  ['kiln', 'Кирпичные своды, полки с горшками и труба горна', 'ba6949', 19, 'f1c697', 2, 4, 0.86, 2],
  ['timber', 'Белые пролёты с раскосами и выступающий эркер', '979195', 3, '986943', 3, 2, 1.12, 3],
  ['hive', 'Глубокая соломенная кровля и навес с ульями', 'd5974c', 1, 'f3b72c', 6, 3, 0.94, 4],
  ['dutch', 'Ступенчатый кирпичный фронтон и белые перемычки', 'ac5339', 19, 'f4e4cb', 3, 1, 0.95, 2],
  ['lagoon', 'Галерея на сваях и открытая беседка над крышей', '5d998e', 1, 'edc990', 5, 9, 0.78, 4],
  ['inn', 'Медная башенка, фигурные опоры и подвесная вывеска', '89736a', 4, 'da8f45', 2, 3, 1.03, 4],
  [
    'dacha',
    'Белая резная веранда, ажурный подзор и голубые ставни',
    'e1c48c',
    1,
    '739faa',
    5,
    2,
    0.81,
    4,
  ],
  [
    'barn',
    'Ломаная кровля, крестовые связи и чердачный подъёмник',
    '984238',
    1,
    'f0d7b4',
    3,
    3,
    1.32,
    2,
  ],
  ['mill', 'Четыре парусных крыла на валу под коньком', 'c7b698', 3, 'efe4bc', 1, 3, 1.22, 3],
  ['ranger', 'Крутые скаты, чердачная лесенка и рога на фронтоне', '797e6e', 4, '7c9951', 3, 1, 1.08, 4],
  [
    'fisher',
    'Сушильная рама, пристань и выносная грузовая стрела',
    '669498',
    1,
    'dfebdb',
    6,
    1,
    0.77,
    3,
  ],
  ['chapel', 'Сводчатые окна, роза и открытая звонница', 'd5d0c3', 3, 'f5dfa4', 2, 6, 0.83, 2],
  ['guild', 'Мансарда с люкарнами и цеховые штандарты', '967662', 3, 'd9a353', 2, 9, 1.1, 3],
  ['clock', 'Часы с четырьмя циферблатами и парадный портик', 'c7b8a4', 3, 'efd28d', 3, 7, 0.8, 2],
  ['bastion', 'Круглые угловые башни, бойницы и навесные зубцы', '757684', 4, 'b0ac9f', 3, 5, 1, 2],
  ['victorian', 'Многогранный эркер и высокая угловая башня', 'ac675c', 19, 'f5d6b3', 5, 9, 0.94, 3],
  ['sakura', 'Розовые загнутые карнизы, решётки и ветви сакуры', 'f1dace', 0, 'efa6bc', 4, 2, 0.79, 4],
  ['tea', 'Низкая крыша со световым фонарём и бамбуковые экраны', 'b79e75', 1, '91a767', 4, 2, 0.5, 5],
  ['palace', 'Двойные золотые карнизы и киноварная колоннада', 'eee0cb', 3, 'f7c051', 4, 9, 1, 5],
  [
    'shrine',
    'Ворота с двумя перекладинами, подвесные колокола и шпиль',
    'bb7542',
    1,
    'ffbe48',
    4,
    3,
    1.47,
    4,
  ],
  ['chalet', 'Широкие свесы, сквозной балкон и резные подкосы', '96938a', 4, 'ce955e', 5, 1, 0.79, 5],
  ['norse', 'Скрещённые коньки, резные носы и круглые щиты', '754a30', 1, 'c38543', 3, 1, 1, 3],
  ['frost', 'Ледяные иглы, голубые грани и бахрома сосулек', 'b8dce2', 3, 'ddf9ff', 2, 6, 1.07, 3],
  ['copper', 'Форт с патинированными коническими башенками', '8e8280', 3, '3d9990', 6, 5, 1, 2],
  [
    'wizard',
    'Изогнутый колпак со звёздным фонарём и арочные окна',
    '695a78',
    3,
    'dbad50',
    6,
    9,
    0.83,
    4,
  ],
  [
    'cap',
    'Округлая пятнистая шляпка, светлые рёбра и грибы у входа',
    'ecdcbd',
    0,
    'c94c39',
    6,
    2,
    1.04,
    5,
  ],
  [
    'quartz',
    'Друза аметиста, гранёный фронтон и светлые прожилки',
    '595269',
    3,
    'c694fa',
    2,
    5,
    0.88,
    2,
  ],
  [
    'citadel',
    'Острые угловые пики, красные знамёна и дозорная вышка',
    '463544',
    4,
    'b51f43',
    3,
    5,
    1,
    2,
  ],
  [
    'grove',
    'Крона из ярусов листвы, живые арки и ветвящиеся опоры',
    'cfca9f',
    0,
    '9bbf58',
    2,
    2,
    0.93,
    4,
  ],
  ['oasis', 'Ветроуловитель, тенистая аркада и наружная пальма', 'e2c283', 59, '5d9c9a', 2, 6, 1, 2],
  ['island', 'Синий полукруглый купол, белёные своды и ставни', 'f4f3e7', 0, '296db6', 2, 6, 1, 2],
  ['riad', 'Терраса с перголой, подковообразные арки и мозаика', 'dbac70', 0, '278778', 2, 10, 1, 2],
  ['villa', 'Тосканская лоджия, терракотовые скаты и кипарисы', 'e5c290', 0, '6d8b54', 2, 4, 0.68, 3],
  ['spice', 'Луковичный купол и полосатые маркизы с пряностями', 'c88a5e', 0, 'b2355c', 2, 11, 1.18, 3],
].map(([key, title, base, skin, accent, window, floor, pitch, eave]) => ({
  key,
  title,
  base,
  skin,
  accent,
  window,
  floor,
  pitch,
  eave,
}))

const pale = 'efe2c4',
  gold = 'efb34d',
  ink = '423337',
  glass = '364757',
  leaf = '628740'

export function styleFloor(lot, level) {
  return lot.flooring?.[level] || traditions[lot.look].floor
}

// Outward distances are local to the current facade, also on a 45° lot.
// Leave the middle four half-blocks of an entrance and all shared faces free.
export function frontage({
  style,
  face,
  level,
  h,
  run,
  p,
  entry,
  stall,
  lantern,
  beams,
  wall,
  stone,
  oak,
  roof,
  roofTex,
  finishRoof,
  porch,
  pot,
  wallTex,
}) {
  const { key: k, accent: a } = style
  const front = face === 0,
    base = level === 0,
    last = level === h - 1
  const sides = (fn, lo = 2, hi = 12) => {
    fn(lo, 1)
    fn(hi, -1)
  }
  const cap = (u, y, v, w, d, c = beams, t = 1) => run(u, y, v, w, 1, d, c, t)
  const column = (u, v, c, t = 2, height = 10) => {
    run(u, 1, v, 2, height, 2, c, t)
    run(u, 0, v, 2, 2, 2, stone, 3)
    run(u, 9, v, 2, 2, 2, c, t)
  }
  const band = (y, c, t = 1, depth = 1) => cap(1, y, 2, 14, depth, c, t)
  const eaves = (depth = 5, c = roof[0], t = roofTex) => {
    for (let j = 2; j <= depth; j++)
      run(1, 11 - Math.floor((j - 1) / 2), j, 14, 1, 2, c, t, c === roof[0] ? finishRoof : null)
  }
  const arch = (v, c, t = 3, lo = 2) => {
    sides(
      (u, s) => {
        run(u, 1, v, 2, 7, 2, c, t)
        run(u, 7, v, 2, 2, 2, c, t)
        run(u + s, 8, v, 2, 2, 2, c, t)
        run(u + 2 * s, 9, v, 2, 2, 2, c, t)
      },
      lo,
      14 - lo,
    )
    cap(lo + 3, 10, v, 10 - 2 * lo, 2, c, t)
  }
  const banner = (u, c, width = 2) => {
    cap(u - 1, 9, 3, width + 2, 1, gold, 11)
    run(u, 3, 3, width, 6, 1, c, 22)
    run(u, 5, 4, width, 2, 1, gold, 11)
    p(u, 2, 3, c, 22)
  }
  const plant = (u, v, hh, c = leaf) => {
    run(u, 0, v, 2, 2, 2, 'a76244', 19)
    for (let n = 0; n < hh; n++) {
      const r = n < 2 || n >= hh - 2 ? 0 : 1
      run(u - r, n + 2, v - r, 2 + r * 2, 1, 2 + r * 2, c, 6)
    }
  }
  const rail = (v, c, wood = 1) => {
    run(1, 0, 2, 14, 1, v - 1, oak, 1)
    for (let u = 1; u < 15; u += 2) run(u, 1, v, 1, 3, 1, c, wood)
    cap(1, 4, v, 14, 1, c, 1)
    for (const u of [1, 14]) cap(u, 4, 2, 1, v - 1, c, 1)
  }
  switch (k) {
    case 'cabin':
      for (const y of [2, 4, 6, 8])
        sides((u, dir) => cap(u, y, 1, 4, 2, dir === 1 ? beams : oak, 1), 0, 12)
      for (let y = 2; y < 10; y += 2)
        sides((u, s) => {
          run(u + (s < 0 ? -1 : 0), y, 1, 3, 1, 2, y % 4 ? beams : oak, 1)
          run(u, y, 3, 2, 2, 1, y % 4 ? a : oak, 5)
        })
      if (entry && base && porch) eaves(5)
      break
    case 'kiln':
      band(10, pale, 0, 2)
      if (entry) arch(2, '9c4932', 19)
      else if (!stall) {
        for (const y of [2, 6]) {
          cap(2, y, 3, 12, 2, beams)
          for (const u of [3, 6, 10, 12]) {
            pot(u, y + 1, 4)
            p(u, y + 1, 3, a, 55)
          }
        }
      }
      break
    case 'timber':
      band(10, beams, 1, 2)
      for (const u of [1, 11]) run(u, 1, 1, 4, 9, 1, 'f6eee0', 0)
      sides((u) => run(u, 1, 2, 1, 9, 1, beams, 2), 1, 14)
      sides((u, s) => {
        for (let y = 1; y <= 8; y++) run(u + s * Math.floor((8 - y) / 3), y, 2, 1, 1, 1, beams, 2)
      })
      if (!entry && !stall) {
        run(4, 2, 2, 8, 7, 2, pale, 0)
        run(5, 3, 3, 6, 5, 1, glass, 7)
        for (const u of [4, 7, 11]) run(u, 2, 4, 1, 7, 1, beams, 2)
        for (const y of [2, 6, 8]) cap(4, y, 4, 8, 1, beams)
        cap(3, 9, 2, 10, 4, ink)
        cap(3, 1, 2, 10, 4, beams)
      }
      break
    case 'hive':
      if (base && !stall) {
        eaves(5, 'edc452', 23)
        sides(
          (u) => {
            run(u, 0, 4, 2, 5, 2, a, 23)
            for (const y of [1, 3]) cap(u, y, 6, 2, 1, beams)
          },
          2,
          12,
        )
      }
      if (!base) {
        band(10, a, 23, 2)
        sides((u) => lantern(u, 7, 3), 3, 12)
      }
      break
    case 'dutch':
      for (const y of entry ? [9, 11] : [2, 9, 11]) band(y, pale, 0)
      if (entry) cap(5, 9, 2, 6, 2, pale, 0)
      sides((u) => {
        for (let y = 1; y < 11; y += 3) run(u, y, 2, 2, 1, 2, pale, 0)
      })
      break
    case 'lagoon':
      if (!entry && !stall) rail(5, pale)
      sides((u) => column(u, 4, '765342'))
      for (const u of [2, 5, 8, 11, 14]) cap(u, 10, 2, 1, 5, pale)
      if (front && entry) lantern(3, 7, 6)
      break
    case 'inn':
      if (!base && !entry) rail(5, beams)
      if (base && front && entry) {
        arch(3, '85654b', 1)
        run(1, 9, 3, 2, 1, 6, beams, 1)
        run(1, 4, 7, 4, 5, 1, '397c71', 11)
        run(2, 5, 8, 2, 3, 1, gold, 11)
        lantern(12, 7, 4)
      }
      break
    case 'dacha':
      band(10, pale, 1, 3)
      sides((u) => {
        column(u, 3, pale, 31)
        run(u, 3, 5, 2, 6, 1, a, 1)
      })
      for (let u = 1; u <= 14; u += 2) p(u, 9, 4, pale, 1)
      if (front && !base && !entry) rail(5, pale)
      break
    case 'barn':
      if (front || face === 2) {
        cap(1, 10, 2, 14, 2, pale)
        if (!entry) {
          run(3, 2, 1, 10, 8, 2, 'ad4938', 1)
          run(7, 2, 3, 2, 8, 1, beams, 2)
        }
        sides(
          (u, s) => {
            run(u, 1, 3, 1, 10, 1, pale, 1)
            for (let j = 0; j < 8; j++) p(u + s * (entry ? Math.min(j, 2) : j), 2 + j, 4, pale, 1)
          },
          3,
          12,
        )
      } else {
        band(9, pale)
        sides((u) => run(u, 1, 3, 1, 9, 1, pale, 1))
      }
      break
    case 'mill':
      sides((u) => column(u, 2, base ? '948877' : beams, base ? 3 : 2))
      if (last) band(9, a, 1, 2)
      if (!base && face % 2) rail(5, beams)
      break
    case 'ranger':
      if (!entry && face % 2) {
        for (const u of [3, 6]) {
          run(u, 0, 4, 1, 12, 1, oak, 2)
          for (const y of [2, 10]) cap(u, y, 1, 1, 4, beams)
        }
        for (let j = 1; j < 12; j += 2) cap(4, j, 4, 2, 1, oak)
      }
      sides((u, s) => {
        for (let q = 0; q < 5; q++) run(u + s * q, 9 - q, 3, 1, 1, 1, beams, 2)
      })
      if (base && front) plant(2, 4, 6)
      break
    case 'fisher':
      if (!entry && !stall) {
        rail(6, '8e6e54')
        sides((u) => column(u, 5, '74614f'))
        for (let i = 3; i < 13; i++)
          for (let y = 5; y < 9; y++) if ((i + y) % 2 === 0) p(i, y, 6, 'd1be92', 22)
      } else if (entry) {
        run(2, 1, 4, 2, 10, 2, beams, 2)
        run(2, 10, 4, 2, 1, 5, beams, 1)
        run(2, 6, 8, 1, 4, 1, ink, 43)
        lantern(2, 5, 8)
      }
      break
    case 'chapel':
      sides(
        (u) => {
          run(u, 0, 2, 2, 11, 2, 'b7b2aa', 3)
          run(u, 0, 4, 2, 5, 2, 'b7b2aa', 3)
          cap(u, 5, 4, 2, 2, pale, 0)
        },
        1,
        13,
      )
      arch(2, pale, 0)
      if (!entry)
        for (let y = 3; y <= 8; y++)
          for (let u = 5; u <= 10; u++)
            if (Math.abs(u - 7.5) + Math.abs(y - 5.5) < 3)
              p(u, y, 2, u === 7 || u === 8 ? gold : '436ab4', 22)
      break
    case 'guild':
      sides((u) => banner(u, '8f2438'), 1, 13)
      if (front && base && !stall) {
        arch(3, '94654b', 1)
        cap(4, 10, 5, 8, 1, gold, 11)
      }
      break
    case 'clock':
      sides(
        (u) => {
          column(u, 3, pale, 0)
          cap(u - 1, 9, 3, 4, 3, stone, 3)
        },
        1,
        13,
      )
      band(10, stone, 3, 4)
      band(11, pale, 0, 4)
      if (!entry) cap(3, 2, 2, 10, 3, pale, 0)
      break
    case 'bastion':
    case 'copper':
    case 'citadel':
      sides(
        (u) => {
          column(u, 2, style.base, 4)
          run(u, 0, 4, 2, base ? 6 : 3, 2, style.base, 3)
        },
        1,
        13,
      )
      if (!entry && !stall) {
        run(4, 2, 1, 8, 8, 2, style.base, 3)
        for (const u of [5, 9]) {
          run(u, 4, 2, 2, 5, 1, glass, 7)
          cap(u - 1, 9, 3, 4, 1, a, k === 'copper' ? 11 : 3)
        }
      } else if (front) arch(3, style.base, 3)
      if (k === 'citadel') {
        sides(
          (u) => {
            run(u, 0, 4, 2, 12, 2, ink, 3)
            banner(u, a)
          },
          1,
          13,
        )
        for (let i = 0; i < 5; i++) sides((u, s) => run(u + s * i, 5 + i, 4, 2, 2, 2, '703142', 19))
        band(11, a, 22, 4)
      }
      if (k === 'copper') {
        band(10, a, 11, 3)
        if (!base) for (let q = 1; q <= 4; q++) cap(0, 12 - q, 2 + q, 16, 2, a, 11)
      }
      if (k === 'bastion') for (let u = 2; u < 15; u += 3) run(u, 9, 3, 2, 2, 2, stone, 3)
      break
    case 'victorian':
      if (!entry && !stall) {
        for (let u = 3; u <= 12; u++) {
          const q = Math.min(5, u, 15 - u)
          run(u, 0, 2, 1, 3, q - 1, wall, wallTex)
          run(
            u,
            3,
            q,
            1,
            6,
            1,
            u === 3 || u === 12 || u === 6 || u === 9 ? a : glass,
            u === 3 || u === 12 || u === 6 || u === 9 ? 1 : 7,
          )
          cap(u, 9, 2, 1, q, a)
        }
        cap(3, 2, 3, 10, 4, a)
        cap(2, 10, 2, 12, 4, beams)
      } else {
        arch(3, a, 1)
        band(10, a, 1, 3)
      }
      break
    case 'sakura':
      sides(
        (u, s) => {
          run(u, 2, 3, 1, 7, 1, beams, 2)
          for (let j = 0; j < 5; j++)
            run(u + s * j, 6 + (j % 3), 4, 2, 2, 2, j % 2 ? 'efa3bd' : 'f9ceda', 22)
        },
        1,
        13,
      )
      if (base && entry) lantern(3, 6, 5)
      break
    case 'tea':
      if (entry && front) {
        for (const u of [4, 10]) run(u, 6, 3, 2, 4, 1, '334958', 22)
      } else if (!stall) for (let u = 3; u <= 12; u += 2) run(u, 2, 3, 1, 7, 1, 'b6884c', 2)
      cap(1, 9, 2, 14, 4, beams)
      band(10, a)
      break
    case 'palace':
      sides(
        (u) => {
          column(u, 4, 'ae3929')
          for (const y of [2, 8, 10]) cap(u, y, 4, 2, 2, gold, 11)
        },
        1,
        13,
      )
      for (const u of [1, 4, 10, 13]) run(u, 9, 3, 2, 2, 3, 'b32420', 1)
      band(11, gold, 11, 4)
      break
    case 'shrine':
      if (!base) {
        for (const u of [1, 4, 11, 14]) run(u, 0, 3, 1, 10, 2, 'a02f24', 1)
        for (let q = 0; q < 4; q++) cap(-1, 11 - q, 3 + q, 18, 2, roof[0], roofTex)
      }
      if (front && base) {
        sides((u) => column(u, 5, 'a02f24'), 2, 12)
        cap(0, 10, 4, 16, 3, ink)
        cap(1, 8, 5, 14, 1, 'ab3524')
        cap(6, 9, 6, 4, 1, gold, 11)
      } else sides((u) => lantern(u, 8, 4))
      break
    case 'chalet':
      if (!base && !entry) rail(6, '754428')
      for (const u of [2, 5, 10, 13]) {
        for (let j = 0; j < 4; j++) p(u, 7 + j, j + 2, beams, 1)
        cap(u, 10, 2, 1, 5, beams)
      }
      if (!entry && base) sides((u) => run(u, 3, 3, 2, 6, 1, '73523c', 10))
      break
    case 'norse':
      sides((u, s) => {
        run(u, 1, 2, 2, 8, 2, beams, 2)
        for (let y = 0; y < 4; y++) run(u + s * y, 7 + y, 3, 2, 1, 1, oak, 1)
        run(u, 4, 4, 2, 4, 1, a, 1)
        run(u - 1, 5, 4, 4, 2, 1, a, 1)
        run(u, 5, 5, 2, 2, 1, ink, 3)
      })
      break
    case 'frost':
      band(11, a, 0, 2)
      for (let u = 1; u < 15; u += 2) {
        const n = ((u * 3 + face) % 5) + 1
        run(u, 11 - n, 3, 1, n, 1, a, 0)
      }
      sides((u) => {
        run(u, 1, 2, 2, 9, 2, '79c3df', 11)
        cap(u, 1, 3, 2, 2, 'ecf8ff', 8)
      })
      break
    case 'wizard':
      arch(3, '4a3a56', 3)
      sides((u) => {
        lantern(u, 6, 5)
        cap(u, 9, 3, 2, 2, a, 11)
      })
      if (!entry) for (const y of [3, 8]) cap(6, y, 1, 4, 3, a, 11)
      break
    case 'cap':
      sides((u) => {
        run(u, 1, 1, 2, 10, 2, pale, 0)
        cap(u, 9, 3, 2, 2, pale, 0)
      })
      if (base)
        for (const [u, y, q] of [
          [2, 3, 5],
          [4, 2, 6],
          [12, 4, 5],
        ]) {
          run(u, 0, q, 1, y, 1, pale, 0)
          run(u - 1, y, q - 1, 3, 1, 3, a, 22)
          p(u, y + 1, q, pale, 0)
        }
      break
    case 'quartz':
      sides((u, s) => {
        for (let j = 0; j < 4; j++) run(u + s * j, j + 2, 2, 1, 7 - j, 2, j % 2 ? '985bc5' : a, 22)
      })
      band(10, '583975', 1, 2)
      break
    case 'grove':
      sides(
        (u, s) => {
          column(u, 2, '937349')
          for (let q = 0; q < 5; q++) {
            run(u + s * q, 6 + q, 3, 2, 1, 2, oak, 1)
            run(u + s * q, 9 - (q % 2), 4, 2, 2, 2, q % 2 ? leaf : a, 6)
          }
          if (base) plant(u, 4, 4)
        },
        1,
        13,
      )
      break
    case 'oasis':
    case 'island':
    case 'riad':
    case 'villa':
      arch(3, k === 'riad' ? 'd8a774' : k === 'villa' ? 'e6ca99' : 'f6edce', 0, 1)
      if (k === 'riad') {
        if (!base && !entry) rail(6, 'cc925a')
        for (let u = 1; u < 15; u++) p(u, 10, 5, u % 2 ? gold : a, 22)
        if (!entry) band(1, a, 54)
        sides(
          (u) => {
            run(u, 2, 5, 1, 8, 1, a, 54)
            cap(u - 1, 8, 5, 3, 2, pale, 0)
          },
          2,
          13,
        )
      }
      if (k === 'oasis') {
        sides((u) => run(u, 0, 2, 2, 10, 5, 'e2c283', 59), 0, 14)
        for (const u of [1, 4, 7, 10, 13]) cap(u, 10, 3, 2, 5, oak, 1)
      }
      if (k === 'island' && !entry) sides((u) => run(u, 3, 3, 2, 6, 1, a, 1), 3, 11)
      if (k === 'villa' && front && base) plant(1, 6, 10, '496735')
      if (k === 'oasis' || k === 'villa') band(11, pale, 0, 3)
      break
    case 'spice':
      if (base && !stall) {
        for (let u = 1; u < 15; u++)
          for (let j = 2; j < 7; j++)
            cap(u, 11 - Math.floor(j / 2), j, 1, 2, (u >> 1) % 2 ? a : gold, 22)
        if (!entry)
          for (let u = 2; u < 14; u++) {
            run(u, 0, 5, 1, 3, 2, oak, 1)
            p(u, 3, 6, ['b52c25', 'efad2d', '8b4c29', '69873e'][u % 4], 22)
          }
      }
      if (!base) sides((u) => banner(u, a))
      break
  }
}

// A landmark belongs to one roof in the connected house. Use the actual
// completed slope as its foundation, not a second hard-coded storey height.
export function skyline({
  style,
  box,
  topAt,
  x,
  z,
  peak,
  roof,
  roofTex,
  finishRoof,
  beams,
  wall,
  stone,
  oak,
  axisX,
  open,
  primary,
}) {
  const { key: k, accent: a } = style
  const at = (u, v) => topAt(x + u, z + v)
  const b = (u, y, v, w, h, d, c, t = 1) =>
    box(x + u, y, z + v, w, h, d, c, t, c === roof[0] && t === roofTex ? finishRoof : null)
  const p = (u, y, v, c, t = 1) => b(u, y, v, 1, 1, 1, c, t)
  const roofBox = (u, y, v, w, h, d) => b(u, y, v, w, h, d, roof[0], roofTex)
  const top = Math.max(peak, at(7, 7), at(8, 8))
  function drum(cx, cz, start, r, h, col, tex = 3, round = true) {
    for (let i = -r; i < r; i++)
      for (let j = -r; j < r; j++)
        if (!round || Math.hypot(i + 0.5, j + 0.5) < r + 0.15)
          b(cx + i, start, cz + j, 1, h, 1, col, tex)
  }
  function cone(cx, cz, y, r, h, round = true, c = roof[0], tex = roofTex) {
    for (let j = 0; j < h; j++)
      drum(cx, cz, y + j, Math.max(1, Math.ceil(r * (1 - j / h))), 1, c, tex, round)
  }
  function vane(u, y, v, c) {
    b(u, y, v, 1, 7, 1, ink, 2)
    b(u + 1, y + 4, v, 4, 3, 1, c, 22)
    b(u + 5, y + 3, v, 2, 3, 1, c, 22)
    p(u, y + 7, v, gold, 11)
  }
  function pavilion(cx, cz, y, r, height, c, t = 2) {
    drum(cx, cz, peak - 1, 2, y - peak + 1, beams, 1, false)
    drum(cx, cz, y, r, 1, c, 1, false)
    for (const i of [-r, r - 2])
      for (const j of [-r, r - 2]) b(cx + i, y + 1, cz + j, 2, height, 2, c, t)
    drum(cx, cz, y + height, r, 1, c, 1, false)
    drum(cx, cz, y + height + 1, r + 1, 1, roof[0], roofTex, false)
    return y + height + 2
  }
  const finial = (u, y, v, n = 4) => {
    b(u - 1, y, v - 1, 2, 2, 2, gold, 11)
    b(u, y + 2, v, 1, n, 1, oak, 2)
    p(u, y + n + 2, v, gold, 11)
  }
  const corners = (fn) => {
    for (const u of [2, 14])
      for (const v of [2, 14]) if (open[u < 8 ? 3 : 1] && open[v < 8 ? 2 : 0]) fn(u, v)
  }
  const jewel = (cx, cz, high, r, dx, colors) => {
    for (let j = 0; j < high; j++) {
      const q = Math.max(1, Math.min(r, Math.ceil((high - j) * 0.6)))
      const tx = cx + Math.round((dx * j) / high)
      for (let i = -q; i < q; i++)
        for (let n = -q; n < q; n++)
          if (Math.abs(i + 0.5) + Math.abs(n + 0.5) <= q + 0.5)
            p(
              tx + i,
              peak + j,
              cz + n,
              colors[j === high - 1 ? 3 : i < 0 && n >= 0 ? 0 : n > i ? 1 : 2],
              22,
            )
    }
  }
  switch (k) {
    case 'kiln': {
      const y = Math.max(peak + 9, at(4, 5) + 6)
      for (let j = peak - 1; j < y; j++)
        drum(4, 5, j, j < y - 5 ? 4 : 3, 1, j === y - 4 ? ink : 'a95c3d', j === y - 4 ? 3 : 19)
      drum(4, 5, y, 4, 2, 'd58957', 19)
      drum(4, 5, y + 1, 2, 1, ink, 3)
      break
    }
    case 'timber':
      // Cantilevered gable, with a continuous two-colour truss.
      if (open[0] && !axisX) {
        for (let u = 0; u < 16; u++) {
          const n = Math.max(0, at(u, 15) - peak - 2)
          if (!n) continue
          b(u, peak, 16, 1, n, 1, wall, 0)
          for (let j = 0; j < n; j++)
            if (u === 7 || u === 8 || j === 0 || j === n - 1 || Math.abs(7.5 - u) - 0.5 === j)
              p(u, peak + j, 17, beams, 2)
          if (u >= 5 && u <= 10 && u !== 7 && u !== 8 && n > 3) b(u, peak + 1, 17, 1, 3, 1, glass, 7)
        }
      }
      break
    case 'hive':
      b(6, peak, 6, 4, top - peak + 1, 4, oak)
      for (const [j, r] of [
        [0, 3],
        [1, 3],
        [2, 2],
        [3, 2],
        [4, 1],
      ])
        drum(8, 8, top + j, r, 1, a, 23)
      break
    case 'dutch':
      if (open[0]) {
        for (let i = 0; i < 16; i++) {
          const q = peak + 1 + 2 * Math.floor(Math.min(i, 15 - i) / 2)
          b(i, peak - 2, 16, 1, q - peak + 3, 2, 'ac5339', 19)
          b(i, q + 1, 16, 1, 1, 3, pale, 0)
        }
        for (const i of [5, 8]) b(i, peak, 18, 2, 4, 1, glass, 7)
        b(4, peak - 1, 18, 8, 1, 1, pale, 0)
      }
      break
    case 'lagoon': {
      const y = pavilion(8, 8, top - 1, 5, 5, 'ceb481')
      cone(8, 8, y, 5, 3, false)
      finial(8, y + 3, 8, 2)
      break
    }
    case 'inn':
    case 'victorian': {
      const tall = k === 'victorian',
        cx = tall ? 12 : 3,
        cz = tall ? 11 : 13
      const y = top + (tall ? 4 : 3)
      drum(cx, cz, peak - 2, 4, y - peak + 2, tall ? 'b56e61' : '906348', tall ? 19 : 1)
      for (const j of [-1, 1]) {
        b(cx - 1, y - 5, cz + (j < 0 ? -4 : 3), 2, 4, 1, glass, 7)
        b(cx + (j < 0 ? -4 : 3), y - 5, cz - 1, 1, 4, 2, glass, 7)
      }
      drum(cx, cz, y, 5, 1, tall ? pale : beams, 1)
      cone(cx, cz, y + 1, 5, tall ? 11 : 6)
      finial(cx, y + (tall ? 12 : 7), cz, 2)
      break
    }
    case 'dacha':
      if (open[0]) {
        for (let i = 0; i < 12; i++) {
          const n = Math.min(i, 11 - i)
          b(i + 2, peak - 1, 11, 1, n + 1, 6, pale, 1)
          roofBox(i + 2, peak + n, 10, 1, 2, 8)
          if (i > 2 && i < 9 && n >= 3) b(i + 2, peak, 17, 1, 2, 1, a, 7)
        }
        b(7, peak + 7, 15, 2, 3, 2, pale)
      }
      break
    case 'barn':
      if (open[0]) {
        b(4, peak - 1, 16, 8, 7, 2, beams)
        b(5, peak, 18, 6, 5, 1, '924238')
        b(7, peak, 19, 2, 5, 1, pale)
        b(7, peak + 6, 15, 2, 2, 7, beams)
        b(7, peak + 2, 21, 1, 4, 1, ink, 43)
        b(7, peak, 21, 2, 2, 1, gold, 11)
      }
      break
    case 'mill': {
      const face = [0, 1, 2, 3].find((f) => open[f])
      if (face == null) break
      const y = peak + 1
      const sail = (u, j, q, w, h, d, c, t = 1) => {
        const m = face >= 2 ? 16 - q - d : q
        if (face % 2) b(m, y + j, u, d, h, w, c, t)
        else b(u, y + j, m, w, h, d, c, t)
      }
      sail(6, -2, 7, 4, 4, 14, beams)
      for (let r = 0; r < 4; r++) {
        const sx = [1, -1, -1, 1][r],
          sy = [1, 1, -1, -1][r]
        for (let j = 1; j <= 9; j++) {
          const u = 7 + sx * j,
            v = sy * j
          sail(u, v, 20, 2, 2, 1, beams)
          if (j >= 3)
            for (let q = 1; q <= 3; q++)
              sail(u - sy * q, v + sx * q, 20, 2, 2, 1, q === 3 ? oak : a, q === 3 ? 1 : 22)
        }
      }
      sail(6, -1, 21, 4, 4, 1, oak, 5)
      sail(7, 0, 22, 2, 2, 1, ink, 3)
      break
    }
    case 'ranger':
      if (open[1]) {
        b(13, peak - 3, 5, 5, 9, 6, beams)
        b(17, peak, 6, 1, 5, 4, glass, 7)
        for (let i = 0; i < 8; i++) {
          const n = Math.min(i, 7 - i)
          b(12, peak + 5, 4 + i, 6, n + 1, 1, beams)
          roofBox(11, peak + 6 + n, 4 + i, 8, 2, 1)
        }
      }
      if (open[0]) {
        for (let j = 0; j < 4; j++) {
          b(3 - j, top - 5 + j, 17, 2, 2, 1, 'ddc39a')
          b(11 + j, top - 5 + j, 17, 2, 2, 1, 'ddc39a')
        }
        b(4, top - 6, 17, 8, 2, 1, 'ddc39a')
        b(6, top - 8, 13, 4, 4, 6, oak)
      }
      break
    case 'fisher':
      b(7, peak, 6, 2, top - peak + 4, 2, beams, 2)
      vane(7, top + 3, 7, 'eae1cf')
      if (open[1]) {
        b(13, peak - 2, 7, 2, 9, 2, beams, 2)
        b(13, peak + 6, 7, 10, 1, 2, oak)
        b(21, peak - 1, 7, 1, 7, 1, ink, 43)
        b(20, peak - 3, 6, 3, 2, 3, a, 22)
        for (let i = 0; i < 6; i++) b(15 + i, peak + i, 7, 1, 2, 2, beams, 1)
      }
      break
    case 'chapel': {
      const y = pavilion(8, 8, top - 3, 4, 7, 'd5d0c3', 3)
      drum(8, 8, y - 6, 1, 4, gold, 11)
      drum(8, 8, y - 5, 2, 1, gold, 11)
      cone(8, 8, y, 4, 8, false)
      finial(8, y + 8, 8, 2)
      break
    }
    case 'guild':
      if (open[0]) {
        for (const cx of [4, 12])
          for (let i = -3; i < 3; i++) {
            const n = 3 - Math.ceil(Math.abs(i + 0.5))
            b(cx + i, peak, 11, 1, 6 + n, 6, 'b7774d', 1)
            roofBox(cx + i, peak + 6 + n, 10, 1, 2, 8)
            if (Math.abs(i + 0.5) < 2) b(cx + i, peak + 1, 17, 1, 4, 1, glass, 7)
          }
        b(7, peak, 16, 2, 9, 2, beams)
        finial(8, peak + 9, 17, 1)
      }
      break
    case 'clock': {
      const y = top + 6
      b(3, peak - 2, 3, 10, y - peak + 2, 10, 'bdab91', 3)
      for (let i = -4; i <= 3; i++)
        for (let j = -4; j <= 3; j++) {
          const r = Math.hypot(i + 0.5, j + 0.5)
          if (r > 4.25) continue
          const hand = (i === 0 && j >= 0 && j <= 2) || (j === 0 && i >= 0 && i < 3)
          const c = hand ? ink : r < 3.25 ? 'fff2d6' : gold
          for (const q of [2, 13]) {
            p(8 + i, y - 4 + j, q, c, hand ? 1 : r < 3.25 ? 0 : 11)
            p(q, y - 4 + j, 8 + i, c, hand ? 1 : r < 3.25 ? 0 : 11)
          }
        }
      b(2, y, 2, 12, 1, 12, beams)
      cone(8, 8, y + 1, 6, 6, false)
      finial(8, y + 7, 8, 1)
      break
    }
    case 'bastion':
    case 'citadel':
    case 'copper':
      corners((u, v) => {
        const y = peak + (k === 'bastion' ? 4 : k === 'copper' ? 6 : 8)
        drum(u, v, peak - 4, 3, y - peak + 4, style.base, 3)
        drum(u, v, y, 4, 2, k === 'copper' ? a : stone, k === 'copper' ? 11 : 3)
        if (k === 'bastion') {
          for (const q of [-3, 1]) for (const t of [-3, 1]) b(u + q, y + 2, v + t, 2, 2, 2, stone, 3)
        } else cone(u, v, y + 2, 4, k === 'copper' ? 6 : 10)
      })
      if (k === 'citadel' && primary) {
        b(5, peak, 5, 6, 12, 6, style.base, 3)
        drum(8, 8, peak + 12, 4, 2, stone, 3, false)
        cone(8, 8, peak + 14, 5, 8, false)
        vane(8, peak + 22, 8, a)
      }
      if (k === 'bastion' && primary) vane(7, peak, 6, '854939')
      break
    case 'sakura':
      if (open[0])
        for (const u of [1, 13]) {
          b(u, peak - 3, 17, 2, 1, 2, beams, 2)
          b(u, peak - 4, 17, 2, 2, 2, 'ef8d92', 22)
          b(u, peak - 5, 17, 2, 1, 2, gold, 11)
        }
      break
    case 'tea':
      b(2, top - 2, 5, 12, 4, 6, beams)
      b(3, top, 11, 10, 1, 1, glass, 7)
      roofBox(0, top + 2, 3, 16, 1, 10)
      roofBox(1, top + 3, 5, 14, 1, 6)
      roofBox(2, top + 4, 7, 12, 1, 2)
      break
    case 'palace': {
      const y = top + 1
      b(3, peak, 3, 10, y - peak + 3, 10, 'a72d22')
      for (let j = 3; j < 13; j += 3) b(j, y - 1, 13, 1, 4, 1, gold, 11)
      for (let i = -1; i <= 16; i++)
        for (let j = -1; j <= 16; j++) {
          const d = Math.min(i, j, 15 - i, 15 - j),
            lift = Math.min(i, 15 - i) < 1 && Math.min(j, 15 - j) < 1 ? 2 : 0
          const q = y + 3 + Math.round(0.09 * d * d) + lift
          roofBox(i, q, j, 1, 2, 1)
          p(i, q - 1, j, d === -1 ? gold : beams, d === -1 ? 11 : 1)
        }
      finial(8, y + 9, 8, 3)
      break
    }
    case 'shrine':
      for (let j = 0; j < 4; j++) {
        drum(8, 8, top + j * 2, (3 - j * 0.5) | 0, 1, gold, 11)
        drum(8, 8, top + j * 2 + 1, 1, 1, beams, 2)
      }
      finial(8, top + 8, 8, 1)
      break
    case 'norse':
      for (const f of axisX ? [1, 3] : [0, 2])
        if (open[f]) {
          for (let j = 0; j < 9; j++)
            for (const q of [-1, 1]) {
              const d = 7 + q * (j - 4),
                end = f < 2 ? 17 : -3
              if (f % 2) b(end, top - 6 + j, d, 2, 2, 2, oak)
              else b(d, top - 6 + j, end, 2, 2, 2, oak)
            }
        }
      break
    case 'frost':
    case 'quartz': {
      const colors =
        k === 'frost'
          ? ['f4ffff', 'a1e4ff', '74a6da', 'ffffff']
          : ['dfa8ff', 'ad72eb', '7140a6', 'f4daff']
      if (k === 'frost') corners((u, v) => jewel(u, v, 13, 2, 0, colors))
      else {
        jewel(4, 8, 18, 3, -4, colors)
        jewel(11, 10, 15, 3, 5, colors)
        jewel(8, 6, 23, 4, 2, colors)
        jewel(6, 13, 10, 2, -1, colors)
      }
      break
    }
    case 'wizard': {
      for (let j = 0; j < 15; j++) {
        const u = 8 + Math.round(8 * (j / 14) ** 2)
        drum(
          u,
          8,
          top - 4 + j,
          Math.max(1, 5 - Math.floor(j / 3)),
          1,
          j === 2 ? gold : roof[0],
          j === 2 ? 11 : roofTex,
        )
      }
      drum(16, 8, top + 11, 2, 2, gold, 11)
      break
    }
    case 'grove':
      for (let j = 0; j < 3; j++) {
        const r = 7 - 2 * j,
          y = top - 7 + 5 * j
        drum(8, 8, y - 1, r, 2, leaf, 6)
        cone(8, 8, y + 1, r, 6, true)
      }
      finial(8, top + 10, 8, 1)
      break
    case 'oasis':
      b(3, peak, 3, 7, 10, 7, 'e8cb97', 59)
      b(2, peak + 9, 2, 9, 2, 9, pale, 0)
      for (const i of [4, 6, 8]) {
        b(i, peak + 4, 9, 1, 5, 1, ink)
        b(9, peak + 4, i, 1, 5, 1, ink)
      }
      if (open[0] && open[1]) {
        b(16, 0, 17, 2, peak + 4, 2, '955d33', 2)
        for (let i = -6; i <= 6; i++)
          for (const q of [-1, 0, 1]) {
            const y = peak + 4 - Math.floor((i * i) / 10)
            p(16 + i, y, 17 + q, leaf, 6)
            p(16 + q, y, 17 + i, leaf, 6)
          }
      }
      break
    case 'island':
      if (open[1]) {
        b(12, peak, 3, 4, 8, 6, 'f8f6e8', 0)
        b(14, peak + 3, 4, 3, 4, 3, ink)
        b(16, peak + 4, 5, 1, 2, 1, gold, 11)
        cone(14, 6, peak + 8, 3, 3)
      }
      break
    case 'riad':
      for (const u of [2, 12]) for (const v of [2, 12]) b(u, peak, v, 2, 7, 2, beams, 2)
      for (const v of [2, 12]) b(0, peak + 7, v, 16, 1, 2, beams)
      for (let u = 1; u < 16; u += 2) b(u, peak + 8, 1, 1, 1, 14, oak)
      for (const u of [2, 11]) b(u, peak + 1, 3, 3, 2, 3, leaf, 6)
      break
    case 'villa':
      b(1, peak - 1, 2, 4, 9, 5, 'd9aa76', 0)
      b(0, peak + 8, 1, 6, 2, 7, 'b95533', 20)
      for (const i of [2, 5]) b(1, peak + 3, i, 1, 4, 1, ink)
      break
    case 'spice':
      for (let j = 0; j < 11; j++)
        drum(
          8,
          8,
          top - 3 + j,
          [3, 4, 5, 6, 6, 5, 4, 3, 2, 2, 1][j],
          1,
          j === 3 ? a : roof[0],
          j === 3 ? 22 : roofTex,
        )
      finial(8, top + 8, 8, 2)
  }
}
