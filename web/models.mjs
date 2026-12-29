import { buildings } from '../src/buildings.js'
import { example, examples } from '../src/examples.js'
const more = {
  hillsideHouse: [
    'Горная гостиница',
    'Жильё',
    'Семь секций с эркерами, слуховыми окнами и арками при установке на склоне.',
  ],
  crossing: [
    'Дом с переходом',
    'Жильё',
    'Два дома с общей крытой галереей на втором этаже и узкими лестницами.',
  ],
  village: ['Сосновая долина', 'Поселения', 'Семь домов с лавками, верандами и общей сетью дорог.'],
  citadel: ['Северная крепость', 'Поселения', 'Четыре сторожевые башни и ворота во внутренний двор.'],
  bazaar: ['Караванный рынок', 'Поселения', 'Рыночная площадь с торговыми рядами и навесами.'],
  inn: ['Постоялый двор', 'Жильё', 'Гостевые комнаты, пекарня и терраса.'],
  palace: ['Городская усадьба', 'Жильё', 'Большой дом с мастерскими, библиотекой и гостиными.'],
}
export const models = Object.fromEntries(
  [...Object.keys(buildings), ...Object.keys(more)].map((id) => {
    const scene = examples[id]
    const [title, group, description] = more[id] || [scene.title, scene.group, scene.description]
    return [id, { id, title, group, description, scene, state: { version: 1, ...example(id) } }]
  }),
)
// The cover uses these same five editable houses.
const coast = {}
for (const [id, x, z] of [
  ['gables', 5, 3],
  ['copper', 9, 4],
  ['lodge', 2, 7],
  ['bakery', 7, 8],
  ['tavern', 11, 9],
]) {
  for (const [addr, lot] of Object.entries(buildings[id].state.lots)) {
    coast[(z + Math.floor(+addr / 15) - 6) * 15 + (Number(addr) % 15) - 6 + x] = lot
  }
}
models.coast = {
  id: 'coast',
  title: 'Сосновый берег',
  group: 'Поселения',
  description: 'Пять домов с пекарней и трактиром. У каждой постройки свой план и интерьер.',
  state: { version: 1, seed: 42716, lots: coast },
  scene: { pitch: 0.45, angle: 0.28, aim: 14, zoom: 0.36 },
}
