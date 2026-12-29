import { SIDE, links } from './grid.js'

// Resolve both ends before building either wall. Independently generated
// rooms and stairs must agree about the level and side of each opening.
export const slot = (key, level) => key + level * SIDE * SIDE
const order = [2, 3, 0, 1]
const landing = (kind) => kind === 'deck' || kind === 'canopy'
export function accessPlan(lots, layer) {
  const ramps = new Map(),
    doors = new Map()
  const approach = (k, f, side) => doors.get(slot(k, f))?.[side]
  function connect(k, level, side) {
    const id = slot(k, level)
    if (!doors.has(id)) doors.set(id, [])
    doors.get(id)[side] = true
  }
  for (const id of Object.keys(lots)) {
    const key = Number(id),
      lotsAround = links(lots, key)
    for (let level = 0; level < lots[key].h; level++) {
      if (layer(lots[key], level) !== 'stairs') continue
      const at = (d, h) => layer(lots[lotsAround[d]], level + h)
      const above = layer(lots[key], level + 1)
      const preferred = lots[key].stairFaces?.[level]
      const usable = (k) => landing(k) || k === 'build'
      const pin =
        preferred !== undefined && ((!above && usable(at(preferred, 1))) || usable(at(preferred, 0)))
      const directions = pin ? [preferred] : order
      const upper = above
        ? undefined
        : (directions.find((d) => landing(at(d, 1))) ?? directions.find((d) => at(d, 1) === 'build'))
      const lower =
        directions.find((d) => at(d, 0) === 'build') ?? directions.find((d) => landing(at(d, 0)))
      const turn = upper ?? lower ?? 2
      const tall = upper !== undefined || (!above && lower === undefined)
      const to = lotsAround[turn],
        bottom = lotsAround[(turn + 2) % 4]
      const endLevel = level + Number(tall)
      const ramp = { key, level, turn, tall, to, endLevel }
      ramps.set(slot(key, level), ramp)
      if (at(turn, +tall)) connect(to, endLevel, (turn + 2) % 4)
      if (layer(lots[bottom], level)) connect(bottom, level, turn)
    }
  }
  return { ramps, approach }
}
export function stepHeight(ramp, a, floor) {
  return ramp.tall ? Math.max(0, Math.min(floor, floor + 2 - a)) : a < 6 ? 1 : 0
}
export function stepPoint(turn, q, a) {
  return [
    turn === 2 ? q : turn === 0 ? 15 - q : turn === 1 ? 15 - a : a,
    turn === 2 ? a : turn === 0 ? 15 - a : q,
  ]
}

// A top room becomes a gallery only after both ends reach built floors.
// Floor indices and room data stay intact, so undoing the join restores the wing.
export function skybridges(lots, layer) {
  const spans = new Map()
  for (const key of Object.keys(lots).map(Number)) {
    const span = bridgeAt(lots, key, layer)
    if (span) spans.set(key, span)
  }
  return spans
}
export function bridgeAt(lots, key, layer) {
  const lot = lots[key],
    floor = lot.h - 1
  if (floor < 1 || layer(lot, floor) !== 'build' || layer(lot, floor - 1)) return
  const side = links(lots, key)
  const walk = (face) => {
    let k = side[face]
    for (let i = 0; i < SIDE; i++) {
      const next = lots[k]
      if (
        !next ||
        layer(next, floor) !== 'build' ||
        [0, 1].some((j) => (next.offset?.[j] || 0) !== (lot.offset?.[j] || 0))
      )
        return false
      if (layer(next, floor - 1)) return true
      if (next.h !== lot.h) return false
      k = links(lots, k)[face]
    }
    return false
  }
  for (const axis of [0, 1]) {
    if (!walk(axis) || !walk(axis + 2)) continue
    if ([axis ^ 1, (axis ^ 1) + 2].some((i) => layer(lots[side[i]], floor))) continue
    return { axis, floor }
  }
}
export function rampProfile(mode) {
  if (mode === 5) return { first: 6, last: 7, rails: [8] }
  if (mode === 4) return { first: 6, last: 9, rails: [5, 10] }
  return { first: 5, last: 10, rails: [4, 11] }
}
