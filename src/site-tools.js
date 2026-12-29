import { SIDE, STEP, cell, compatible, site, adjacent, groundKey } from './grid.js'
import { cluster, town } from './town.js'
import { settlement } from './settlement.js'

const col = (k) => k % SIDE,
  row = (k) => Math.floor(k / SIDE)
const unit = STEP / 2
const rank = (k, x, z) => (col(k) - x) ** 2 + (row(k) - z) ** 2
const all = Array.from({ length: SIDE ** 2 }, (_, k) => k)
const nearest = (x, z) => all.slice().sort((a, b) => rank(a, x, z) - rank(b, x, z))

// Keep a gap in the generator's room grid between independent houses. The
// visual and exported position on an imported map is accurate to one block.
function free(lots, key, tilt, margin) {
  if (lots[key] || !compatible(lots, key, tilt)) return false
  const x = col(key),
    z = row(key)
  if (margin && (x < 1 || z < 1 || x >= SIDE - 1 || z >= SIDE - 1)) return false
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if (lots[cell(x + a, z + b)]) return false
  return true
}
export function terrainSlot(lots, x, z, tilt, land) {
  const groups = land.plan?.houses || []
  let addition
  for (const h of groups) {
    const [dx, dz] = h.offset,
      u = x - 2 * dx,
      v = z - 2 * dz
    const k = groundKey(lots, u, v, tilt)
    if (h.keys.includes(k)) return { key: k }
    if (k < 0 || lots[k] || !compatible(lots, k, tilt)) continue
    const near = adjacent(k, tilt).filter((n) => lots[n])
    if (
      near.length &&
      near.every(
        (n) =>
          h.keys.includes(n) || ((lots[n].offset?.[0] || 0) === dx && (lots[n].offset?.[1] || 0) === dz),
      )
    )
      addition = { key: k, offset: h.offset }
  }
  if (addition) return addition
  const key = site(x, z, tilt)
  if (key >= 0 && free(lots, key, tilt, true)) return { key }
  const target = nearest(x / STEP - 0.5, z / STEP - 0.5).find((k) => free(lots, k, tilt, true))
  if (target === undefined) return { key: -1 }
  const ax = key >= 0 ? col(key) : Math.floor(x / STEP),
    az = key >= 0 ? row(key) : Math.floor(z / STEP)
  return { key: target, offset: [(ax - col(target)) * unit, (az - row(target)) * unit] }
}

export function previewHouse(state, template, moveKey, land) {
  const moving = moveKey != null
  const keys = moving ? cluster(state.lots, moveKey) : Object.keys(template.lots).map(Number)
  if (!keys.length) throw Error('Выберите дом в редакторе')
  const lots = { ...state.lots },
    source = { seed: state.seed, lots: {} }
  for (const k of keys) {
    const lot = { ...(moving ? state : template).lots[k] }
    delete lot.offset
    source.lots[k] = lot
    if (moving) delete lots[k]
  }
  const anchor = moving ? moveKey : keys.slice().sort((a, b) => rank(a, 7, 7) - rank(b, 7, 7))[0]
  const tilted = !!source.lots[anchor].diagonal
  const world = town(source),
    model = land ? settlement(world) : null
  const taken = new Set()
  if (land?.plan?.w)
    for (const c of land.site.cols) {
      if (!c || (moving && land.site.houses[c.id].keys.includes(anchor))) continue
      taken.add(land.coord.index(2 * c.x, 2 * c.z))
    }
  function keysAt(slot) {
    const dx = col(slot) - col(anchor),
      dz = row(slot) - row(anchor)
    return keys.map((k) => cell(col(k) + dx, row(k) + dz))
  }
  const clear = (slot) =>
    slot >= 0 && keysAt(slot).every((k, i) => free(lots, k, !!source.lots[keys[i]].diagonal, true))
  let slot = moving ? anchor : null
  function at(x, z, median = false) {
    const target = site(x, z, tilted)
    if (land) {
      if (slot == null) slot = nearest(x / STEP - 0.5, z / STEP - 0.5).find(clear)
    } else slot = target
    let error = ''
    const dx = (land ? Math.floor(x / 2) : (col(target) + 0.5) * unit) - (col(anchor) + 0.5) * unit,
      dz = (land ? Math.floor(z / 2) : (row(target) + 0.5) * unit) - (row(anchor) + 0.5) * unit
    const heights = []
    if (land)
      for (const c of model.cols) {
        if (!c) continue
        const j = land.coord.index((c.x + dx) * 2, (c.z + dz) * 2)
        if (j < 0 || (c.foot && land.t.ground[j] < 0)) {
          error = 'Дом выходит за границы участка'
          break
        }
        if (taken.has(j)) {
          error = 'Здесь уже стоит дом'
          break
        }
        if (c.foot) heights.push(land.t.ground[j])
      }
    if (slot == null) error = 'Нет свободной группы секций'
    if (!land && !clear(slot)) error = 'Оставьте место между домами и по краям поля'
    const floor = heights.length
      ? median
        ? heights.sort((a, b) => a - b)[Math.floor(heights.length / 2)]
        : Math.max(...heights)
      : null
    const point = { dx: 2 * dx, dz: 2 * dz, dy: floor === null ? 0 : land.yAt(floor), error, key: slot }
    if (error) return point
    const next = { ...lots }
    const offset = [dx - unit * (col(slot) - col(anchor)), dz - unit * (row(slot) - row(anchor))]
    keysAt(slot).forEach((n, i) => {
      const lot = source.lots[keys[i]]
      next[n] = land && (offset[0] || offset[1]) ? { ...lot, offset } : lot
    })
    return { ...point, state: { ...state, lots: next } }
  }
  return { world, at, moving, keys }
}
