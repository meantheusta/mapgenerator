import { bridgeAt } from './access.js'
import { gridKey, gridPoint, compatible, links } from './grid.js'
import { layer, LIMIT, linkedLots } from './town.js'
import { styleNames } from './styles.js'

const labels = { build: 'Комната', deck: 'Терраса', canopy: 'Навес', stairs: 'Лестница' }
export function planeHit(lots, key, action, pinned = -1) {
  const lot = lots[key]
  let level = pinned
  if (level < 0) {
    level = lot?.h || 0
    if (
      level &&
      (action === 'remove' || action === 'repaint' || ['deck', 'stairs'].includes(layer(lot, level - 1)))
    )
      level--
  }
  return { key, level }
}
export function description(lots, { key, level, diagonal = false, from }, action) {
  const lot = lots[key],
    part = layer(lot, level)
  if (level >= LIMIT) return 'Максимум 7 этажей'
  const floor = ' · ' + (level + 1) + ' этаж'
  if (action === 'remove')
    return part ? 'Убрать · ' + labels[part].toLowerCase() + floor : 'Здесь пусто' + floor
  if (part === action) return 'Уже построено' + floor
  if (part) return 'Заменить · ' + labels[action].toLowerCase() + floor
  if (action === 'stairs') {
    const around = links(lots, key, diagonal).map((k) => lots[k])
    const accepts = (kind) => ['build', 'deck', 'canopy'].includes(kind)
    if (around.some((n) => accepts(layer(n, level + 1)))) return 'Лестница на ' + (level + 2) + ' этаж'
    if (around.some((n) => accepts(layer(n, level)))) return 'Крыльцо' + floor
  }
  if (action !== 'build') return labels[action] + floor
  if (level > 0 && !layer(lot, level - 1)) {
    if (!lot) {
      const ref = links(lots, key, diagonal)
        .map((k) => lots[k])
        .find(Boolean)
      const layers = Array(level).fill(null).concat('build')
      const next = { ...lots, [key]: { h: level + 1, layers, diagonal, offset: ref?.offset } }
      if (bridgeAt(next, key, layer)) {
        const name = lots[from] && styleNames[linkedLots(lots)[from].look]
        return 'Крытый переход' + floor + (name ? ' · ' + name : '')
      }
    }
    return 'На опорах' + floor
  }
  if (level > 0) return 'Надстроить' + floor
  const attached = links(lots, key, diagonal).some((k) => lots[k])
  return (attached ? 'Пристроить' : 'Новый дом') + floor
}

// Keep the first corner as an anchor. Re-evaluate the complete area against
// the pre-drag state, even if the pointer reverses direction or crosses it.
export function rectangle(lots, first, last, level, tool, diagonal = false) {
  const [x0, z0] = gridPoint(first, diagonal),
    [x1, z1] = gridPoint(last, diagonal)
  const dx = x1 - x0,
    dz = z1 - z0
  const width = Math.abs(dx) + 1,
    depth = Math.abs(dz) + 1
  const keys = []
  for (let j = 0; j < depth; j++)
    for (let i = 0; i < width; i++) {
      const k = gridKey(x0 + i * Math.sign(dx), z0 + j * Math.sign(dz), diagonal)
      if (!compatible(lots, k, diagonal)) continue
      const exists = !!layer(lots[k], level)
      if (level < LIMIT && (tool === 'remove' ? exists : !exists)) keys.push(k)
    }
  return { keys, width, depth, x: Math.min(x0, x0 + dx), z: Math.min(z0, z0 + dz) }
}
