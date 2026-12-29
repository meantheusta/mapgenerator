import { pavements } from './road-blocks.js'
import { roofChoices, wallChoices } from './materials.js'
import { compatible } from './grid.js'
import { structures, windows, axes } from './architecture.js'
import { roomNames, layouts, textiles, flooring } from './rooms.js'
import { variants } from './styles.js'
import { looks, SIDE, LIMIT, paints, layer } from './town.js'

export function readProject(s) {
  const check = (v, min, max) => {
    if (!Number.isInteger(v) || v < min || v > max) throw Error('range')
    return v
  }
  if (!s || s.version !== 1 || !s.lots || Array.isArray(s.lots) || typeof s.lots !== 'object')
    throw Error('format')
  const project = { seed: check(s.seed, 0, 999999999), lots: {} }
  if (s.pavement !== undefined) {
    if (typeof s.pavement !== 'string' || !Object.hasOwn(pavements, s.pavement)) throw Error('pavement')
    project.pavement = s.pavement
  }
  if (s.districts !== undefined) {
    if (!s.districts || Array.isArray(s.districts) || typeof s.districts !== 'object')
      throw Error('districts')
    project.districts = {}
    for (const [id, parcel] of Object.entries(s.districts)) {
      if (typeof parcel?.roads !== 'boolean') throw Error('district roads')
      const { points, roads } = parcel
      if (
        String(check(+id, 1, SIDE * SIDE)) !== id ||
        !Array.isArray(points) ||
        points.length < 3 ||
        points.length > 2048
      )
        throw Error('district')
      project.districts[id] = {
        roads,
        points: points.map((pair) => {
          if (
            !Array.isArray(pair) ||
            pair.length !== 2 ||
            pair.some((v) => !Number.isFinite(v) || Math.abs(v) > 8192)
          )
            throw Error('district point')
          return pair.slice()
        }),
      }
    }
  }
  if (s.survey !== undefined) {
    const loc = s.survey
    if (
      !Array.isArray(loc?.bounds) ||
      loc.bounds.length !== 4 ||
      !Array.isArray(loc.origin) ||
      loc.origin.length !== 2
    )
      throw Error('survey')
    project.survey = {
      bounds: loc.bounds.map((v) => check(v, -61000000, 61000000)),
      origin: loc.origin.map((v) => check(v, -4096, 4096)),
      turn: check(loc.turn, 0, 3),
      width: check(loc.width, 0, 5),
      median: !!loc.median,
    }
    if (![0, 1, 3, 5].includes(project.survey.width)) throw Error('width')
  }
  const allowed = {
    shop: 6,
    carved: 1,
    stairStyle: 5,
    facade: 3,
    foundation: 3,
    structure: structures.length - 1,
    windowType: windows.length - 1,
    axis: axes.length - 1,
    annex: paints.length - 1,
    annexVariant: 2,
    color: paints.length - 1,
    variant: variants.length - 1,
    colorVariant: 2,
    wallVariant: 2,
    shapeVariant: 4,
    ridgeVariant: 2,
    wall: 7,
    frame: 5,
    depth: 2,
    shape: 3,
    ridge: 4,
    trim: 1,
    dormer: 1,
    chimney: 1,
    terrace: 1,
    balcony: 1,
    canopy: 1,
    porch: 1,
    stall: 1,
    roofMat: roofChoices.length - 1,
    wallMat: wallChoices.length - 1,
    desert: 1,
  }
  for (const [k, l] of Object.entries(s.lots)) {
    const index = check(+k, 0, SIDE * SIDE - 1)
    if (String(index) !== k || !l || Array.isArray(l) || typeof l !== 'object') throw Error('lot')
    if (l.custom !== undefined && (!l.custom || Array.isArray(l.custom) || typeof l.custom !== 'object'))
      throw Error('custom')
    const custom = {}
    for (const [prop, max] of Object.entries(allowed))
      if (l.custom?.[prop] !== undefined) custom[prop] = check(l.custom[prop], 0, max)
    const lot = { h: check(l.h, 1, LIMIT), look: check(l.look, 0, looks.length - 1), custom }
    if (l.joinOrder !== undefined) lot.joinOrder = check(l.joinOrder, 1, Number.MAX_SAFE_INTEGER)
    if (l.front !== undefined) lot.front = check(l.front, 0, 3)
    if (l.diagonal !== undefined && typeof l.diagonal !== 'boolean') throw Error('angle')
    if (l.diagonal) lot.diagonal = true
    if (l.district !== undefined) {
      lot.district = check(l.district, 1, SIDE * SIDE)
      if (!project.districts?.[lot.district]) throw Error('district')
    }
    if (l.offset !== undefined) {
      if (!Array.isArray(l.offset) || l.offset.length !== 2) throw Error('offset')
      lot.offset = l.offset.map((v) => check(v, -1024, 1024))
    }
    if (!compatible(project.lots, index, !!lot.diagonal)) throw Error('overlap')
    if (l.kind) {
      if (!['build', 'deck', 'canopy', 'stairs'].includes(l.kind)) throw Error('tool')
      lot.kind = l.kind
    }
    if (l.layers !== undefined) {
      if (
        !Array.isArray(l.layers) ||
        l.layers.length !== lot.h ||
        !l.layers.at(-1) ||
        l.layers.some((x) => ![null, 'build', 'deck', 'canopy', 'stairs'].includes(x))
      )
        throw Error('layers')
      lot.layers = l.layers.slice()
      lot.kind = l.layers.at(-1)
    }
    for (const [prop, max] of [
      ['rooms', roomNames.length],
      ['arrangements', layouts],
      ['stairFaces', 4],
      ['flooring', flooring.length],
      ['textiles', textiles.length],
    ])
      if (l[prop] !== undefined) {
        if (typeof l[prop] !== 'object' || l[prop] === null || Array.isArray(l[prop]))
          throw Error('rooms')
        lot[prop] = {}
        for (const [floor, val] of Object.entries(l[prop])) {
          const f = check(+floor, 0, lot.h - 1)
          if (String(f) !== floor || layer(lot, f) !== (prop === 'stairFaces' ? 'stairs' : 'build'))
            throw Error('room')
          lot[prop][f] = check(val, 0, max - 1)
        }
      }
    project.lots[index] = lot
  }
  return project
}
