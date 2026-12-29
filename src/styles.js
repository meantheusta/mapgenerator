import { structures } from './architecture.js'
export const families = ['Деревня', 'Город', 'Восток', 'Север', 'Фэнтези', 'Юг']
const legacy = [
  'Лесной сруб',
  'Гончарная',
  'Фахверк',
  'Медовый двор',
  'Кирпичный дом',
  'Лагуна',
  'Бирюзовый трактир',
]
export const variants = ['Классика', 'Праздничный', 'Зимний', 'Ярмарочный', 'Садовый', 'Вечерний']
const presets = [
  // name, family, covering, wall, timber, cross section, detail overrides
  ['Берёзовая дача', 0, 3, 0, '94704a', 'hip', { post: 31, porch: 1, balcony: 1, skin: 1 }],
  ['Амбар', 0, 7, 5, '542d27', 'gambrel', { trim: 1, porch: 1, frame: 5, skin: 1, depth: 0 }],
  [
    'Мельничный двор',
    0,
    1,
    1,
    '703d26',
    'hip',
    { stall: 1, terrace: 1, depth: 2, chimney: 1, frame: 1 },
  ],
  [
    'Лесничество',
    0,
    8,
    3,
    '493427',
    'steep',
    { porch: 1, balcony: 1, roofMat: 2, frame: 2, trim: 1, chimney: 1 },
  ],
  ['Рыбацкий дом', 0, 4, 0, '775342', 'gable', { shape: 0, stall: 1, skin: 1, terrace: 1, depth: 0 }],
  ['Часовня', 1, 5, 0, '585363', 'spire', { gold: 1, post: 3, wallMat: 1, depth: 0 }],
  ['Гильдия', 1, 9, 1, '542d30', 'gambrel', { dormer: 1, frame: 3, balcony: 1, stall: 1, trim: 1 }],
  [
    'Ратуша',
    1,
    0,
    0,
    '664338',
    'hip',
    { wallMat: 1, frame: 5, balcony: 1, post: 3, chimney: 1, gold: 1 },
  ],
  ['Бастион', 1, 7, 6, '524f59', 'fort', { wallMat: 1, depth: 2, post: 3, frame: 1, balcony: 1 }],
  [
    'Викторианский',
    1,
    10,
    4,
    '533342',
    'steep',
    { skin: 19, dormer: 1, porch: 1, frame: 2, balcony: 1, ridge: 3, chimney: 1 },
  ],
  ['Сакура', 2, 11, 0, '703440', 'pagoda', { balcony: 1, frame: 4, gold: 1 }],
  ['Чайный дом', 2, 8, 1, '522d24', 'pagoda', { porch: 1, frame: 5, depth: 0, stall: 1 }],
  [
    'Императорский',
    2,
    7,
    0,
    'b23325',
    'pagoda',
    { gold: 1, trim: 1, frame: 5, balcony: 1, depth: 2, terrace: 1 },
  ],
  ['Горный храм', 2, 0, 1, '653c25', 'pagoda', { gold: 1, frame: 3, post: 23, trim: 1 }],
  [
    'Шале',
    3,
    6,
    0,
    '553320',
    'gable',
    { shape: 0, balcony: 1, roofMat: 2, trim: 1, chimney: 1, terrace: 1, skin: 1 },
  ],
  [
    'Длинный дом',
    3,
    7,
    3,
    '48342b',
    'steep',
    { trim: 1, ridge: 4, frame: 1, porch: 1, depth: 0, skin: 2 },
  ],
  ['Ледяная башня', 3, 12, 0, '6495ad', 'spire', { skin: 11, post: 11, frame: 3, balcony: 1 }],
  ['Медный форт', 3, 4, 6, '865439', 'fort', { wallMat: 1, post: 4, porch: 1, frame: 2, gold: 1 }],
  ['Дом колдуна', 4, 10, 7, '423040', 'spire', { trim: 1, porch: 1, terrace: 1, balcony: 1, gold: 1 }],
  ['Мухомор', 4, 0, 1, '936751', 'dome', { spots: 1, frame: 3, depth: 0, porch: 1 }],
  [
    'Аметист',
    4,
    13,
    6,
    '533b6b',
    'steep',
    { post: 11, skin: 21, balcony: 1, frame: 3, trim: 1, ridge: 2 },
  ],
  ['Багровая цитадель', 4, 9, 5, '382334', 'fort', { skin: 19, post: 4, frame: 1, gold: 1 }],
  ['Эльфийский', 4, 8, 0, '6f5336', 'spire', { trim: 1, balcony: 1, frame: 2, gold: 1 }],
  ['Оазис', 5, 3, 1, 'c39a68', 'flat', { desert: 1, wallMat: 1, stall: 1 }],
  ['Санторини', 5, 5, 0, '4374a0', 'dome', { wallMat: 1, terrace: 1, porch: 1, frame: 4 }],
  ['Риад', 5, 8, 2, '976044', 'flat', { stall: 1, balcony: 1, frame: 3, gold: 1 }],
  ['Тоскана', 5, 1, 1, '74442d', 'hip', { frame: 0, porch: 1, chimney: 1, skin: 0, depth: 0 }],
  ['Лавка специй', 5, 2, 4, '81392c', 'dome', { stall: 1, balcony: 1, gold: 1, frame: 3 }],
]
export const styleNames = [...legacy, ...presets.map((a) => a[0])]
export const groups = [0, 0, 1, 0, 1, 5, 1, ...presets.map((a) => a[1])]
export const extraLooks = presets.map(([, , color, wall, timber, profile, detail]) => ({
  color,
  wall,
  timber,
  profile,
  depth: 1,
  shape: 1,
  ridge: 1,
  frame: 2,
  ...detail,
}))
export function design(look, custom) {
  const variant = custom.variant || 0
  const details = [
    {},
    { trim: 1, balcony: 1, frame: 3, ridge: 2, gold: 1, shapeVariant: 2 },
    { snow: 1, chimney: 1, porch: 1, frame: 1, shapeVariant: 4 },
    { stall: 1, canopy: 1, frame: 5, dormer: 1, depth: 2, shapeVariant: 1 },
    { terrace: 1, balcony: 1, frame: 4, vines: 1, porch: 1 },
    { trim: 1, dormer: 1, porch: 1, ridge: 3, frame: 2, depth: 0, shapeVariant: 3, extraLamps: 1 },
  ][variant]
  const result = { ...look, ...details, ...custom }
  if (custom.shape !== undefined) result.profile = 'gable'
  if (custom.structure) result.profile = structures[custom.structure][1]
  else if (result.desert) result.profile = 'flat'
  return result
}
