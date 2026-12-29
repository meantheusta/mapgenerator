import { bridgeFrame, buildGallery } from './skybridge.js'
import { bayFor, dressBay, crossGable } from './elevations.js'
import { traditions, frontage, skyline, styleFloor } from './traditions.js'
import { roofSurface, wallSurface } from './materials.js'
import {
  flower,
  isFlower,
  isRail,
  POST,
  RAIL_X,
  RAIL_Z,
  RAIL_CORNER,
  BRACKET,
  CROWN,
  iron,
  POT,
} from './details.js'
import { accessPlan, slot, stepPoint, stepHeight, bridgeAt, skybridges, rampProfile } from './access.js'
import { windowFor, windowBay, roofPalette, patch, gableEnd, dormer } from './architecture.js'
import { furnish, changeRoom, dress, flooring } from './rooms.js'
import { extraLooks, design } from './styles.js'
import { planRoofs } from './roofs.js'
import { N, H, random } from './world.js'
import {
  SIDE,
  STEP,
  adjacent,
  roomTurn,
  cell,
  corner,
  local,
  links,
  groundKey,
  compatible,
  gridPoint,
} from './grid.js'
export { SIDE, STEP, adjacent, cell }
export const START = 0,
  GROUND = -1,
  FLOOR = 12,
  LIMIT = 7
export const paints = [
  ['b93436', '732020', 'ee5650'],
  ['b85f37', '773623', 'ec9563'],
  ['f4c639', 'c37628', 'ffe081'],
  ['c8a05b', '926734', 'f2ce86'],
  ['278988', '16535e', '55b4a0'],
  ['239ed2', '126389', '65d8ed'],
  ['a87149', '895233', 'b8805b'],
  ['484352', '302b39', '6c697b'],
  ['4a7950', '234737', '8eb455'],
  ['932344', '4c1c38', 'cf5a51'],
  ['63466f', '3b2945', '9675ad'],
  ['d0798e', '823a54', 'efb2bf'],
  ['87caea', '4575a0', 'c0edfa'],
  ['8955bc', '503174', 'c091ef'],
]
export const walls = ['ebeade', 'f5dea3', 'c9803d', 'ba915f', 'd7aba0', 'a5553c', '91939a', '757840']
export const looks = [
  {
    color: 6,
    wall: 3,
    frame: 1,
    depth: 1,
    shape: 1,
    ridge: 1,
    chimney: 0,
    porch: 1,
    balcony: 1,
    trim: 1,
    stall: 0,
  },
  { color: 1, wall: 4, frame: 0, depth: 1, shape: 0, ridge: 3, stall: 1 },
  {
    color: 7,
    wall: 0,
    frame: 2,
    depth: 2,
    shape: 1,
    ridge: 1,
    terrace: 1,
    balcony: 1,
    porch: 1,
    trim: 1,
  },
  {
    color: 2,
    wall: 1,
    frame: 3,
    depth: 2,
    shape: 2,
    ridge: 2,
    canopy: 1,
    balcony: 1,
    stall: 1,
    dormer: 1,
  },
  { color: 0, wall: 5, frame: 1, depth: 0, shape: 1, ridge: 0, chimney: 1, porch: 1, trim: 1 },
  { color: 5, wall: 7, frame: 4, depth: 1, shape: 3, ridge: 4, terrace: 1, balcony: 1, canopy: 1 },
  {
    color: 4,
    wall: 1,
    frame: 2,
    depth: 1,
    shape: 1,
    ridge: 1,
    porch: 1,
    trim: 1,
    balcony: 1,
    chimney: 1,
  },
  ...extraLooks,
]
export const initial = {
  seed: 42716,
  lots: Object.fromEntries(
    [
      [96, 2],
      [97, 3],
      [98, 2],
      [111, 1],
      [112, 2],
      [113, 1],
    ].map(([k, h]) => [
      k,
      {
        h,
        look: 6,
        custom: {},
        ...(k === 96 ? { h: 3, kind: 'deck', layers: ['build', 'build', 'deck'] } : {}),
      },
    ]),
  ),
}
export function cluster(lots, key, separators) {
  const keys = new Set()
  if (lots[key]) keys.add(key)
  for (const i of keys) {
    if (separators?.has(i)) continue
    for (const n of links(lots, i)) if (lots[n] && !separators?.has(n)) keys.add(n)
  }
  return [...keys]
}
// A gallery carries the common architecture. Keep the unlinked facades in
// the project so removing the span also works after a save / reopen.
const localDetails = ['stairStyle', 'shop', 'foundation']
function sharedExterior(lot, source, preserve = localDetails) {
  const custom = { ...source.custom }
  for (const prop of preserve) {
    if (lot.custom[prop] === undefined) delete custom[prop]
    else custom[prop] = lot.custom[prop]
  }
  if (lot.custom.shop && preserve.includes('shop')) custom.stall = lot.custom.stall ?? 1
  return { ...lot, look: source.look, custom }
}

export function linkedLots(lots, spans = skybridges(lots, layer)) {
  if (!spans.size) return lots
  const result = { ...lots }
  const seen = new Set()
  for (const key of spans.keys()) {
    if (seen.has(key)) continue
    const keys = cluster(lots, key)
    // The last completed span wins, even when it connects two older groups.
    // In older saves the existing gallery already carries the chosen style.
    let lead = key
    for (const k of keys) {
      seen.add(k)
      if (spans.has(k) && (lots[k].joinOrder || 0) > (lots[lead].joinOrder || 0)) lead = k
    }
    for (const k of keys) result[k] = sharedExterior(lots[k], lots[lead])
  }
  return result
}

export function restyle(state, key, look, custom, separators) {
  const lots = { ...state.lots }
  const keys = cluster(lots, key, separators)
  // Repainting e.g. a roof must not copy one wing's stairs and shops to all others.
  const linked = !separators && keys.some((k) => bridgeAt(lots, k, layer))
  const preserve = linked && localDetails.filter((prop) => lots[key].custom[prop] === custom[prop])
  for (const k of keys) {
    lots[k] = linked ? sharedExterior(lots[k], { look, custom }, preserve) : { ...lots[k], look, custom }
  }
  return { ...state, lots }
}
// Levels are indexed from ground. A null is an open span, not a room.
export function layer(lot, level) {
  if (!lot || level < 0 || level >= lot.h) return null
  if (lot.layers) return lot.layers[level]
  return level === lot.h - 1 && lot.kind ? lot.kind : 'build'
}
function clearRoom(state, key, level) {
  return dress(changeRoom(state, key, level, -1, -1), key, level, { textiles: 0, flooring: 0 })
}
function stairDirection(lot, level, face) {
  if (!lot || (!lot.stairFaces && face === undefined)) return
  const dirs = { ...lot.stairFaces }
  if (face === undefined) delete dirs[level]
  else dirs[level] = face
  if (Object.keys(dirs).length) lot.stairFaces = dirs
  else delete lot.stairFaces
}
export function applyTool(state, key, tool, at, diagonal = false, stairFace, from) {
  if (key < 0 || key >= SIDE * SIDE) return state
  const lots = { ...state.lots },
    old = lots[key]
  const layers = Array.from({ length: old?.h || 0 }, (_, i) => layer(old, i))
  if (tool === 'remove') {
    const level = at ?? layers.length - 1
    if (!layers[level]) return state
    layers[level] = null
    while (layers.length && !layers.at(-1)) layers.pop()
    if (!layers.length) delete lots[key]
    else lots[key] = { ...old, layers, h: layers.length, kind: layers.at(-1) }
    stairDirection(lots[key], level)
    return lots[key] ? clearRoom({ ...state, lots }, key, level) : { ...state, lots }
  }
  if (!['build', 'deck', 'canopy', 'stairs'].includes(tool)) return state
  diagonal = old ? !!old.diagonal : diagonal
  if (!old && !compatible(lots, key, diagonal)) return state
  let level = at ?? layers.length
  if (at === undefined && ['deck', 'stairs'].includes(layers.at(-1))) level--
  if (level >= LIMIT || level < 0 || layers[level] === tool) return state
  while (layers.length < level) layers.push(null)
  layers[level] = tool
  let ref = old,
    source = key
  if (!ref) {
    const seen = new Set()
    let largest = 0
    for (const n of links(lots, key, diagonal)) {
      if (!lots[n] || seen.has(n)) continue
      const group = cluster(lots, n)
      for (const member of group) seen.add(member)
      if (group.length > largest) {
        ref = lots[n]
        source = n
        largest = group.length
      }
    }
  }
  const look = ref?.look ?? (key * 11 + state.seed) % looks.length,
    custom = ref?.custom || {}
  lots[key] = {
    ...old,
    ...(diagonal ? { diagonal: true } : {}),
    ...(ref?.front !== undefined ? { front: ref.front } : {}),
    ...(ref?.district ? { district: ref.district } : {}),
    ...(ref?.offset ? { offset: ref.offset } : {}),
    h: layers.length,
    kind: layers.at(-1),
    layers,
    look,
    custom,
  }
  stairDirection(lots[key], level, tool === 'stairs' ? stairFace : undefined)
  if (old && tool !== 'build') lots[key] = clearRoom({ ...state, lots }, key, level).lots[key]
  const spans = skybridges(lots, layer)
  if (spans.has(key)) {
    // At a two-sided opening, a facade click is more specific than the
    // largest-neighbour rule used when placing a cell in plan view.
    if (links(lots, key).includes(from) && layer(lots[from], level) === 'build') source = from
    const before = linkedLots(state.lots)
    const lead = before[source] ?? lots[key]
    const latest = Math.max(0, ...Object.values(lots).map((l) => l.joinOrder || 0))
    lots[key] = { ...sharedExterior(lots[key], lead), joinOrder: latest + 1 }
    return { ...state, lots }
  }
  // An addition to one wing must not erase the opposite wing's saved facade.
  return restyle({ ...state, lots }, key, look, custom, spans)
}
export function tint(color, variant) {
  if (!variant) return color
  const mult = variant === 1 ? 0.79 : 1.19
  return color
    .match(/../g)
    .map((c) =>
      Math.min(255, Math.round(parseInt(c, 16) * mult))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')
}
export function town({ lots, seed, districts, pavement }, cut = -1, isolate = -1, exteriorOnly = false) {
  const spans = skybridges(lots, layer)
  lots = linkedLots(lots, spans)
  const { ramps, approach } = accessPlan(lots, layer)
  const size = N * N,
    data = new Uint16Array(size * H),
    top = new Uint8Array(size),
    heights = new Uint8Array(size)
  // Half-block grid for stepped overhangs. Each rendered block carries a swatch and a surface pattern.
  const owners = new Uint8Array(size * H)
  let owner = 0
  const palette = ['000000'],
    patterns = [0],
    finishes = [null],
    ids = new Map(),
    lights = [],
    facades = [],
    lightOwners = [],
    facadeOwners = []
  function color(c, tex, finish) {
    // Surface shading is local, but a material choice applies to a whole roof.
    // Keep that choice per palette entry, including diagonal and animated cells.
    const code = c + ':' + tex + (finish ? ':' + finish.hex : '')
    if (!ids.has(code)) {
      ids.set(code, palette.length)
      palette.push(c)
      patterns.push(tex)
      finishes.push(finish ?? null)
    }
    return ids.get(code)
  }
  function write(x, y, z, c, t, finish) {
    if (x < 0 || x >= N || z < 0 || z >= N || y < 0 || y >= H) return
    const k = x + z * N
    if (c === null) {
      data[k + y * size] = 0
      owners[k + y * size] = 0
      if (top[k] === y) while (top[k] && !data[k + top[k] * size]) top[k]--
      return
    }
    data[k + y * size] = color(c, t, finish)
    owners[k + y * size] = owner + 1
    if (top[k] < y) top[k] = y
  }
  // The integer transform has determinant two. Give each source voxel both
  // output columns so even a one-block-wide window, floor or stair remains solid.
  function put(x, y, z, c, t = 0, finish) {
    if (!lots[owner].diagonal) return write(x, y, z, c, t, finish)
    const ox = (owner % SIDE) * STEP,
      oz = Math.floor(owner / SIDE) * STEP
    const a = ox + 8 + (x - ox) - (z - oz),
      b = oz - 7 + (x - ox) + (z - oz)
    // Rotated timbers span both half columns of a diagonal step.
    if (isRail(t)) t = RAIL_CORNER
    if (t === POST) t = 2
    write(a - 1, y, b, isFlower(t) ? null : c, t, finish)
    write(a, y, b, c, t, finish)
  }
  function topAt(x, z) {
    if (!lots[owner].diagonal) return top[x + z * N]
    const ox = (owner % SIDE) * STEP,
      oz = Math.floor(owner / SIDE) * STEP
    const [a, b] = corner(owner, x - ox + 0.5, z - oz + 0.5, true)
    return top[a + b * N]
  }
  function box(x, y, z, w, h, d, c, t, finish) {
    for (let j = 0; j < d; j++)
      for (let i = 0; i < w; i++) for (let k = 0; k < h; k++) put(x + i, y + k, z + j, c, t, finish)
  }
  const stone = '9c9b9b',
    rock = '838383',
    dark = '50352a',
    walnut = '674632',
    oak = 'bc9259',
    leaf = '77a142'
  const bridgeLots = new Set([...spans.keys()].map((k) => lots[k]))
  const covered = (n) => n && !bridgeLots.has(n) && n.kind !== 'deck' && n.kind !== 'stairs'
  const neighborsOf = (k) => links(lots, k)
  const plans = planRoofs(lots, SIDE, neighborsOf, covered, (k) => gridPoint(k, !!lots[k].diagonal))
  const groups = new Map()
  const entrances = [],
    doorways = []
  for (const key of Object.keys(lots).map(Number)) {
    if (groups.has(key)) continue
    // Movement still uses the entire connected structure. Entrance orientation,
    // roof ornaments and the main staircase belong to each house separately.
    const keys = cluster(lots, key, spans)
    const facing = lots[key].front ?? 0
    const fronts = keys.filter(
      (k) => layer(lots[neighborsOf(k)[facing]], 0) !== 'build' && layer(lots[k], 0) === 'build',
    )
    const across = (k) => gridPoint(k, !!lots[k].diagonal)[facing % 2]
    const depth = (k) => gridPoint(k, !!lots[k].diagonal)[1 - (facing % 2)] * (facing < 2 ? 1 : -1)
    const mid = keys.reduce((sum, k) => sum + across(k), 0) / keys.length
    const order = (a, b) =>
      Math.abs(across(a) - mid) - Math.abs(across(b) - mid) || depth(b) - depth(a) || b - a
    const door =
      fronts.filter((k) => layer(lots[neighborsOf(k)[facing]], 0) !== 'stairs').sort(order)[0] ??
      fronts.sort(order)[0] ??
      keys[0]
    const high = keys
      .filter((k) => covered(lots[k]))
      .sort((a, b) => lots[b].h - lots[a].h || order(a, b))[0]
    for (const k of keys) groups.set(k, { door, high, facing })
    if (layer(lots[door], 0) === 'build') entrances.push(door)
  }
  // A single wing can itself have disconnected ground floors below a cantilever.
  if (spans.size) {
    const seen = new Set()
    for (const k of groups.keys()) {
      if (seen.has(k) || layer(lots[k], 0) !== 'build') continue
      const part = new Set([k])
      for (const id of part) {
        seen.add(id)
        for (const n of neighborsOf(id)) if (layer(lots[n], 0) === 'build') part.add(n)
      }
      if (![...part].some((id) => entrances.includes(id))) {
        const face = lots[k].front ?? 0
        const door = [...part].find((id) => !layer(lots[neighborsOf(id)[face]], 0)) ?? k
        for (const id of part) groups.set(id, { ...groups.get(id), facing: face, door })
        entrances.push(door)
      }
    }
  }
  // Build all room shells before projecting eaves onto the adjoining cells.
  // Each continuous upper floor gets a staircase where the two levels overlap.
  const flights = Array.from({ length: LIMIT }, () => new Set())
  for (let n = 1; n < LIMIT; n++) {
    const visited = new Set()
    for (const k of groups.keys()) {
      if (visited.has(k) || layer(lots[k], n) !== 'build') continue
      const upper = new Set([k])
      for (const a of upper) {
        visited.add(a)
        for (const b of neighborsOf(a)) if (layer(lots[b], n) === 'build') upper.add(b)
      }
      const candidates = [...upper].filter((a) => layer(lots[a], n - 1) === 'build')
      const score = (a) =>
        (a === groups.get(a).high ? 8 : 0) +
        (a !== groups.get(a).door ? 4 : 0) +
        Number(flights[n - 1].has(a)) * 2
      // A skybridge may join towers whose lower floors are disconnected.
      // Give each of those components a way to reach the bridge.
      const linked = new Set()
      for (const id of candidates.sort((a, b) => score(b) - score(a))) {
        if (linked.has(id)) continue
        flights[n].add(id)
        const lower = new Set([id])
        for (const a of lower) {
          linked.add(a)
          for (const b of neighborsOf(a)) if (layer(lots[b], n - 1) === 'build') lower.add(b)
        }
      }
    }
  }
  const roofs = [],
    openings = []
  for (const k of Object.keys(lots).map(Number)) {
    if (isolate >= 0 && k !== isolate) continue
    const lot = lots[k],
      i = k % SIDE,
      j = Math.floor(k / SIDE),
      x = i * STEP,
      z = j * STEP
    owner = k
    const { h } = lot,
      s = design(looks[lot.look], lot.custom)
    const { door, high, facing } = groups.get(k)
    const style = traditions[lot.look]
    const nativeRoof = !lot.custom.structure && lot.custom.shape === undefined
    const naturalWall = !lot.custom.wallMat && lot.custom.wall === undefined
    const signature = style.key
    const windows = s.windowType || style.window
    const masonry = [
      'chapel',
      'bastion',
      'clock',
      'oasis',
      'island',
      'villa',
      'riad',
      'citadel',
      'copper',
      'frost',
      'cap',
    ].includes(signature)
    const planters =
      s.vines ||
      ![
        'barn',
        'mill',
        'kiln',
        'ranger',
        'fisher',
        'chapel',
        'bastion',
        'citadel',
        'copper',
        'shrine',
        'palace',
        'tea',
        'norse',
        'frost',
        'cap',
        'quartz',
        'wizard',
        'spice',
      ].includes(signature)
    const showPiece =
      nativeRoof &&
      (k === high || ['bastion', 'citadel', 'copper'].includes(signature)) &&
      lot.kind !== 'canopy'

    const secondary = high !== undefined && h < lots[high].h && s.annex !== undefined
    const roofId = secondary ? s.annex : s.color
    const shadeVariant = secondary ? s.annexVariant : s.colorVariant
    const roof = paints[roofId].map((c) => tint(c, shadeVariant))
    const finishRoof = { paint: roofId, hex: roof[0], variant: shadeVariant || 0 }
    const wall = tint(walls[s.wall], s.wallVariant)
    const plan = plans.get(k)
    const rng = random(seed + k)
    const beams =
        masonry && naturalWall
          ? style.base
          : (s.timber ?? (s.desert ? 'c39a68' : s.wallMat === 1 ? '67636a' : dark)),
      postTex = masonry && naturalWall ? style.skin : (s.post ?? (s.wallMat === 1 ? 4 : 2))
    const wallTex = wallSurface(s),
      roofTex = roofSurface(s, roofId)
    const neighbors = neighborsOf(k).map((a) => lots[a])
    const desert = s.desert === 1
    const heightsAt = neighbors.map((n) =>
      !n ? 0 : covered(n) ? n.h : layer(n, n.h - 2) === 'build' ? n.h - 1 : 0,
    )
    const lightsStart = lights.length,
      facadesStart = facades.length
    const frame = spans.has(k) ? bridgeFrame(s, style) : null
    const peak = h * FLOOR
    for (let level = 0; level < h; level++) {
      if (cut >= 0 && level > cut) break
      const y = level * FLOOR,
        isBase = !level
      const kind = layer(lot, level),
        near = neighbors.map((n) => layer(n, level))
      const access = near.map((n, face) => !!approach(k, level, face) || n === 'deck' || n === 'canopy')
      const inset = isBase ? 2 : s.depth === 2 ? 0 : s.depth === 1 ? 1 : 2
      const [front, right, back, left] = near.map((n, face) => (n || access[face] ? 0 : inset))
      const w = STEP - left - right,
        d = STEP - front - back
      if (!kind) {
        // An empty run below a cantilever is supported once, from its foot to the next floor.
        if (level && !layer(lot, level - 1)) continue
        let end = level + 1
        while (!layer(lot, end)) end++
        if (cut >= 0 && end > cut) continue
        const tall = (end - level) * FLOOR
        const passage = spans.get(k)?.floor === end
        const attached = neighbors.map((n) => !!layer(n, end))
        const archX = attached[1] && attached[3],
          archZ = attached[0] && attached[2]
        const thick = desert || archX || archZ
        const col = passage ? frame.color : desert ? 'dfbd83' : thick ? stone : walnut,
          tex = passage ? frame.tile : thick ? 3 : 2
        const supports = archX || archZ ? 2 : thick ? 3 : 2
        for (let a of [0, 1])
          for (let b of [0, 1]) {
            let u = a ? 15 - supports : 1,
              v = b ? 15 - supports : 1
            if (archX) u = a ? 14 : 0
            if (archZ) v = b ? 14 : 0
            if (!archX && !archZ && attached[a ? 1 : 3] && attached[b ? 0 : 2]) continue
            box(x + u, y, z + v, supports, tall, supports, col, tex)
            box(x + u - 1, y, z + v - 1, supports + 2, 2, supports + 2, desert ? 'b48d61' : rock, 3)
            for (let q = 0; q < 3; q++) {
              box(x + u + (a ? -q : q), y + tall - 4 + q, z + v, supports, 2, supports, col, tex)
              box(x + u, y + tall - 4 + q, z + v + (b ? -q : q), supports, 2, supports, col, tex)
            }
          }
        if (archX || archZ)
          for (let q = 0; q < 16; q++) {
            // Keep the outside arch, but raise the soffit between the piers.
            // Opposing ground-floor doors need a clear route to the street.
            const t = 1 + Math.floor(Math.pow(Math.abs(7.5 - q) / 7.5, 1.55) * (passage ? 4 : 7))
            const archTex = passage && !frame.stone ? 1 : tex
            if (archX) box(x + q, y + tall - t, z, 1, t, 16, col, archTex)
            else box(x + 1, y + tall - t, z + q, 14, t, 1, col, archTex)
          }
        for (let a of [1, 13]) {
          const beam = passage || desert ? col : beams
          const trim = passage && frame.stone ? tex : 1
          box(x + a, y + tall - 2, z, 2, 2, 16, beam, trim)
          box(x, y + tall - 2, z + a, 16, 2, 2, beam, trim)
        }
        continue
      }
      const span = spans.get(k)
      if (span?.floor === level) {
        buildGallery({
          frame,
          s,
          span,
          cut: level === cut,
          put,
          x,
          y,
          z,
          roof,
          roofTex,
          finishRoof,
          lights,
        })
        continue
      }
      if (kind === 'stairs') {
        const ramp = ramps.get(slot(k, level))
        const { turn, tall } = ramp
        const mode = s.stairStyle || (desert ? 2 : 1)
        const masonry = mode === 2
        const c = masonry ? (desert ? 'e5c992' : stone) : 'a37347'
        const border = masonry ? (desert ? 'c4a372' : '686766') : walnut
        const tex = masonry ? 3 : 1
        const at = (q, a, dy, color, pattern = tex) => {
          const [u, v] = stepPoint(turn, q, a)
          put(x + u, y + dy, z + v, color, pattern)
        }
        if (mode >= 4) {
          const profile = rampProfile(mode)
          for (let a = 0; a < 16; a++) {
            const t = stepHeight(ramp, a, FLOOR)
            for (let q = profile.first; q <= profile.last; q++) {
              at(q, a, t, !tall && a >= 6 ? stone : c, !tall && a >= 6 ? 3 : 1)
              if (t > 0) at(q, a, t - 1, beams)
            }
            if (!tall && a > 5) continue
            for (const q of profile.rails) {
              at(q, a, t, beams, 1)
              const landing = a === 1 || a === (tall ? 14 : 5)
              if (tall && (a === 1 || a === 10))
                for (let j = 0; j < t; j++) at(q, a, j, j ? beams : stone, j ? 2 : 3)
              if (landing || a % 3 === 1) at(q, a, t + 1, beams, POST)
              at(q, a, t + 2, beams, landing ? POST : turn % 2 ? RAIL_X : RAIL_Z)
              if (landing) at(q, a, t + 3, 'fff1aa', 9)
            }
          }
          continue
        }
        // Keep the landing, the supports and the two stringers on the same
        // profile in all directions. Leave a three-block clear walking lane.
        for (let a = 0; a < 16; a++) {
          const t = stepHeight(ramp, a, FLOOR)
          const edging = tall || a <= 7
          for (let q = edging ? 4 : 5; q <= (edging ? 11 : 10); q++) {
            const edge = q === 4 || q === 11
            const path = !tall && a >= 6
            if (t > 0) at(q, a, t - 1, edge ? border : c)
            at(q, a, t, path ? stone : edge ? border : c, path ? 3 : tex)
          }
          if (!edging) continue
          for (const q of [4, 11]) {
            const outer = q === 4 ? 3 : 12
            if (tall && [2, 7, 12].includes(a)) {
              for (const i of [outer, q]) {
                for (let h = 0; h < t; h++)
                  at(i, a, h, h < 2 ? stone : border, h < 2 ? 4 : masonry ? 3 : 2)
                for (const da of [-1, 1]) {
                  const top = stepHeight(ramp, a + da, FLOOR)
                  if (top >= 3) at(i, a + da, top - 2, border)
                }
              }
              at(outer, a, t - 1, border)
            }
            const post = a === 1 || a === (tall ? 14 : 5)
            if (post) {
              at(q, a, t + 1, border, masonry ? 3 : 2)
              at(q, a, t + 2, border, masonry ? 3 : 5)
              at(q, a, t + 3, 'fff1aa', 9)
              at(q, a, t + 4, iron, CROWN)
              const [u, v] = stepPoint(turn, q, a)
              lights.push([x + u + 0.5, y + t + 3.5, z + v + 0.5])
            } else if (a > 1 && a < (tall ? 14 : 5)) {
              if (mode === 1) {
                // The two-height posts meet the top and bottom rails
                // of both adjoining steps, even on a 1:1 slope.
                if (a % 2 === 1) {
                  at(q, a, t + 1, walnut, POST)
                  at(q, a, t + 2, walnut, POST)
                  at(q, a, t + 3, walnut, POST)
                } else {
                  for (const offset of [1, 2]) at(q, a, t + offset, walnut, turn % 2 ? RAIL_X : RAIL_Z)
                }
              } else if (masonry) at(q, a, t + 1, border)
            }
            if (!tall && a === 7) {
              for (const i of [outer, q])
                for (const j of [7, 8]) {
                  at(i, j, 0, walnut, 10)
                  at(i, j, 1, leaf, 6)
                }
              at(q, 7, 2, 'ffffff', 29)
            }
          }
        }
        continue
      }
      if (kind === 'deck' || kind === 'canopy') {
        box(x, y, z, 16, 1, 16, desert ? 'd3ae79' : walnut, 1)
        box(x, y + 1, z, 16, 1, 16, desert ? 'edd5a2' : 'cd9f63', 1)
        for (let face = 0; face < 4; face++) {
          if ((near[face] && near[face] !== 'stairs') || approach(k, level, face)) continue
          for (let a = 0; a < 16; a++) {
            const u = face % 2 ? (face === 1 ? 15 : 0) : a,
              v = face % 2 ? a : face === 0 ? 15 : 0
            const low = !level
            if (low && a > 5 && a < 10) {
              // A half-height tread bridges the drop from the deck to the lawn.
              const [tx, tz] = stepPoint(face, a, -1)
              const [bx, bz] = stepPoint(face, a, -2)
              put(x + tx, y, z + tz, oak, 1)
              put(x + bx, y, z + bz, oak, 1)
              continue
            }
            const c = desert ? 'c6a06b' : walnut
            const post = a === 0 || a === 15 || (a < 8 ? a % 2 === 1 : a % 2 === 0)
            if (post) {
              box(x + u, y + 2, z + v, 1, 2, 1, c, POST)
            } else {
              for (const dy of [2, 3]) put(x + u, y + dy, z + v, c, face % 2 ? RAIL_Z : RAIL_X)
            }
          }
        }
        for (let a of [1, 13])
          for (let c of [1, 13]) {
            if (kind === 'canopy') {
              box(x + a, y + 2, z + c, 2, 10, 2, beams, 2)
              box(x + a, y + 2, z + c, 2, 1, 2, walnut, 1)
              box(x + a, y + 10, z + c, 2, 2, 2, walnut, 1)
              const u = a === 1 ? 1 : -1,
                v = c === 1 ? 1 : -1
              for (let d = 0; d < 2; d++) {
                box(x + a + u * (2 + d), y + 9 + d, z + c, 2, 1, 2, walnut, 1)
                box(x + a, y + 9 + d, z + c + v * (2 + d), 2, 1, 2, walnut, 1)
              }
            } else if (!near[a === 1 ? 3 : 1] && !near[c === 1 ? 2 : 0]) {
              box(x + a, y + 2, z + c, 2, 3, 2, walnut, 2)
              put(x + a, y + 5, z + c, 'ffffff', POT)
              put(x + a, y + 6, z + c, 'ffffff', flower(rng()))
            }
          }
        continue
      }
      const up = flights[level + 1]?.has(k),
        down = flights[level].has(k)
      const floor = s.desert
        ? 'debb82'
        : s.profile === 'fort'
          ? 'a6a4a6'
          : s.profile === 'pagoda'
            ? 'cc975f'
            : oak
      const finishId = styleFloor(lot, level)
      const floorTex = finishId ? flooring[finishId][2] : s.profile === 'fort' ? 3 : 1
      for (let a = left; a < left + w; a++)
        for (let c = back; c < back + d; c++) {
          if (down) {
            const [u, v] = roomTurn(a, c, (4 - facing) % 4)
            if (u >= 3 && u <= 5 && v >= 4 && v <= 11) continue
          }
          const check = finishId === 7 && ((a >> 1) + (c >> 1)) % 2
          const color = flooring[finishId][1] ?? floor
          put(
            x + a,
            y,
            z + c,
            a === 1 || a === 14 || c === 1 || c === 14 ? walnut : color,
            check ? 58 : floorTex,
          )
        }
      // In an opaque exterior view the furniture is invisible. The interior
      // inspector, walking camera and file exports use the full room geometry.
      const galleries = neighborsOf(k).map((a) => spans.get(a)?.floor === level)
      if (exteriorOnly && cut < 0 && !access.some(Boolean) && !galleries.some(Boolean)) {
        box(x + left, y + 1, z + back, w, FLOOR - 1, d, floor, 1)
      } else {
        const firstLamp = lights.length
        // Rotate the furnished room and staircase with the facade, so the
        // stairwell never occupies the main entrance on a west-facing lot.
        function interior(a, b, c, width, height, depth, color, texture) {
          const [u, v] = roomTurn(a - x, c - z, facing)
          const [right, back] = roomTurn(a - x + width - 1, c - z + depth - 1, facing)
          if (facing % 2) texture = texture === RAIL_X ? RAIL_Z : texture === RAIL_Z ? RAIL_X : texture
          box(
            x + Math.min(u, right),
            b,
            z + Math.min(v, back),
            Math.abs(u - right) + 1,
            height,
            Math.abs(v - back) + 1,
            color,
            texture,
          )
        }
        furnish({
          box: facing ? interior : box,
          x,
          y,
          z,
          near: near.map((_, face) => near[(face + facing) % 4]),
          level,
          lot,
          key: k,
          s,
          lights,
          up,
          down,
          cut: level === cut,
          solo: isolate === k,
          wood: flooring[style.floor][2] === 1 ? flooring[style.floor][1] : floor,
          timber: beams,
          accent: roof[0],
          seed,
        })
        if (facing)
          for (let l = firstLamp; l < lights.length; l++) {
            const p = lights[l],
              [u, v] = roomTurn(p[0] - x, p[2] - z, facing, STEP)
            p[0] = x + u
            p[2] = z + v
          }
      }
      for (let face = 0; face < 4; face++) {
        if (galleries[face]) {
          // A narrow gallery only opens the centre of its host wall.
          for (let q = 0; q < STEP; q++) {
            const [u, v] = stepPoint(face, q, 0)
            const post = q === 5 || q === 10
            for (let t = 1; t < FLOOR; t++) {
              if (q >= 6 && q <= 9 && t < 8) continue
              const beam = post || t >= 8
              put(x + u, y + t, z + v, beam ? beams : wall, beam ? postTex : wallTex)
            }
          }
          continue
        }
        if (near[face] === 'build') continue
        const side = face % 2,
          margin = access[face] ? 0 : inset,
          edge = face < 2 ? 15 - margin : margin
        function coord(a, t, out) {
          const u = edge + (face < 2 ? out : -out)
          return [x + (side ? u : a), y + t, z + (side ? a : u)]
        }
        function p(a, t, out, c, tex, finish) {
          if (level === cut && face < 2 && t > 1) return
          put(...coord(a, t, out), c, tex, finish)
        }
        function run(a, t, out, width, height, depth, c, tex = 0, finish) {
          for (let du = 0; du < width; du++)
            for (let v = 0; v < height; v++)
              for (let q = 0; q < depth; q++) p(a + du, t + v, out + q, c, tex, finish)
        }
        function lantern(a, t, out) {
          if (level === cut && face < 2 && t > 1) return
          p(a, t - 1, out, iron, BRACKET)
          p(a, t, out, 'fff1aa', 9)
          p(a, t + 1, out, iron, CROWN)
          lights.push(coord(a, t, out).map((v) => v + 0.5))
        }
        function pot(a, t, out) {
          p(a, t, out, 'ffffff', POT)
          p(a, t + 1, out, 'ffffff', flower(rng()))
        }
        const lo = side ? back : left,
          hi = 15 - (side ? front : right)
        const exterior = !near[face]
        const stairsHere = approach(k, level, face)
        const outsideDoor = access[face]
        const behindStairs = near[face] === 'stairs' && !stairsHere
        const isDoor = isBase && face === facing && k === door && !behindStairs
        const base = isBase
        const finish = base && naturalWall ? style.base : wall
        const finishTex = base && naturalWall ? style.skin : wallTex
        const far = exterior ? (isBase && s.shop && s.stall && k !== door && face === facing ? 8 : 6) : 1
        const openAir = !neighbors[face]
        const balcony =
          s.balcony && level === 1 && face === facing && (k === door || i % 3 === 0) && openAir
        const porch = s.porch && isDoor && openAir
        const stall =
          s.stall &&
          isBase &&
          openAir &&
          ((face === (facing + 1) % 4 && (j % 2 === 1 || s.shop)) ||
            (face === facing && k !== door && (s.shop || i % 3 === 2)))
        const entry = isDoor || balcony || outsideDoor
        if (openAir && (level !== cut || face >= 2)) {
          const [wx, wy, wz] = coord(7.5, 5.5, 1.8)
          facades.push([wx + 0.5, wy, wz + 0.5, face, isDoor ? 2 : stall ? 1 : 0])
        }
        // Recess window bays between massive continuous timber posts.
        for (let a = lo; a <= hi; a++)
          for (let t = 0; t < FLOOR; t++) {
            let c = finish,
              tex = finishTex
            if (base && tex === 4 && !naturalWall && patch((a >> 1) + i, t >> 1) % 7 !== 0) {
              c = patch(a >> 1, (t >> 1) + i) % 4 ? stone : rock
              tex = 3
            }
            if (
              !base &&
              !desert &&
              !masonry &&
              ((s.frame === 2 && (a === t + 1 || a === 14 - t)) ||
                (s.frame === 3 && Math.abs(7 - a) + Math.abs(6 - t) === 5) ||
                (s.frame === 4 && (t === 2 || t === 9)) ||
                (s.frame === 5 && (t % 5 === 0 || a % 5 === 0)) ||
                (s.frame === 1 && (a === 4 || a === 11)))
            ) {
              c = beams
              tex = 2
            }
            p(a, t, 0, c, tex)
          }
        run(lo, 0, 0, hi - lo + 1, 2, 2, isBase ? stone : beams, isBase ? 3 : 1)
        run(lo, 10, 0, hi - lo + 1, 2, 2, beams, masonry ? style.skin : 1)
        for (const a of [inset, 14 - inset]) {
          run(a, 0, 1, 2, 12, 2, beams, postTex)
          run(a, 9, 3, 2, 2, 1, masonry ? wall : beams, masonry ? style.skin : 5)
          if (isBase) {
            run(a, 0, 1, 2, 2, 3, stone, 3)
            run(a, 0, 4, 2, 1, 1, rock, 4)
          } else if (s.depth === 2) run(a, 1, 2, 2, 1, 2, oak, 1)
        }
        if (s.carved && !base && openAir) {
          // A continuous sill and stepped knee braces under the overhang.
          run(lo, 0, 2, hi - lo + 1, 1, 1, walnut, 1)
          for (const q of [inset, 14 - inset]) {
            run(q, 8, 2, 2, 2, 2, walnut, 2)
            run(q, 10, 3, 2, 1, 2, beams, 1)
            p(q, 9, 4, oak, 5)
          }
          if (!entry && face === facing) {
            for (const a of [3, 4, 5]) {
              for (let j = 0; j <= (a === 4 ? 2 : 0); j++) p(a, 9 - j, 3, leaf, 6)
            }
          }
        }
        if (behindStairs) continue
        const bay =
          !entry && !stall && openAir && !(s.terrace && level === 1 && (face + facing) % 2)
            ? bayFor(plan, face, level, lot.custom, lot.look)
            : 0
        if (entry) doorways.push({ key: k, level, face, margin, porch, isDoor, openAir, outsideDoor })
        if (outsideDoor) {
          // Fold back the two timber leaves. The same opening is used in
          // cutaway, walk mode, preview and the exported block data.
          for (const a of [5, 10]) {
            run(a, 1, 0, 1, 8, 2, walnut, 2)
            run(a, 1, 2, 1, 7, 1, oak, 18)
            if (stairsHere) lantern(a === 5 ? 4 : 11, 6, 2)
          }
          run(5, 8, 0, 6, 1, 2, oak, 1)
          run(5, 0, 0, 6, 1, 1, oak, 1)
          openings.push({ k, face, level })
        } else if (entry) {
          run(5, 1, 0, 6, 9, 1, '261f20', 2)
          run(6, 1, 0, 4, 7, 1, '995f38', 18)
          run(6, 5, 0, 4, 2, 1, '302933', 7)
          for (const a of [5, 10]) run(a, 1, 1, 1, 8, 1, walnut, 2)
          run(5, 8, 1, 6, 1, 1, oak, 1)
          p(9, 3, 1, 'd69a45', 10)
          run(5, 0, 1, 6, 1, 3, stone, 3)
          if (isDoor && openAir) {
            run(5, 0, 3, 6, 2, 3, stone, 3)
            run(4, 0, 6, 8, 1, 2, rock, 3)
          }
        } else {
          windowBay({
            kind:
              lot.custom.windowType ||
              [0, 1, 5, 2, 3][bay] ||
              (lot.custom.structure ? windowFor(s) : windows),
            p,
            run,
            beams,
            walnut,
            oak,
            stone,
            base,
            openAir: openAir && planters && !bay,
            stall,
            leaf,
            pot,
            rng,
            narrow: bay === 1 || isBase || (k + face + level) % 4 === 0,
            roof,
            gold: s.gold,
          })
        }
        if (
          (!bay || bay === 4) &&
          exterior &&
          isBase &&
          !entry &&
          !stall &&
          (!masonry || s.vines) &&
          planters
        ) {
          for (let a of [2, 11])
            if (rng() > 0.17) {
              run(a, 0, 4, 3, 2, 2, leaf, 6)
              run(a + 1, 2, 4, 2, 1, 2, '668838', 6)
              run(a - 1, 0, 5, 3, 1, 2, '648236', 6)
              p(a + 1, 3, 4, 'ffffff', flower(rng()))
              p(a, 2, 5, 'ffffff', flower(rng()))
            }
        }
        if (porch || balcony || stall) {
          const width = stall ? 6 : 5
          for (let a = 8 - width; a < 8 + width; a++) {
            for (let q = 2; q <= far; q++) {
              if (!stall) p(a, 0, q, balcony ? oak : stone, balcony ? 1 : 3)
              if ((porch && !s.balcony) || stall || (balcony && s.canopy)) {
                const yy = 11 - Math.floor(q / 2)
                const stripe = ['b9332d', '4876b8', 'bc3631', '599844', 'db8b25', 'a04651', '7145a3'][
                  s.shop ?? 0
                ]
                const tint = stall ? (Math.floor(a / 2) % 2 ? 'fbf3d9' : stripe) : roof[0]
                const fabric = s.shop ? 22 : 12
                p(a, yy, q, tint, stall ? fabric : roofTex, stall ? null : finishRoof)
                if (q === far) p(a, yy - 1, q, tint, stall ? fabric : roofTex, stall ? null : finishRoof)
                if (q === far && stall && s.shop && a % 2 === 0) p(a, yy - 2, q, tint, fabric)
              }
            }
            if (stall) p(a, 3, far, walnut, 1)
            if (balcony) {
              const fence = a === 5 || a === 7 || a === 9 || a === 10 ? POST : side ? RAIL_Z : RAIL_X
              run(a, 1, far, 1, 2, 1, walnut, fence)
            }
            if (stall) {
              if (s.shop === 3) {
                p(a, 4, far, leaf, 6)
                if (a % 2 === 0) p(a, 5, far, 'ffffff', 27 + (a % 3))
              } else if (s.shop) p(a, 4, far, 'ffffff', [0, 34, a % 2 ? 33 : 34, 6, 42, 32, 41][s.shop])
              else p(a, 4, far, ['b03c22', 'f6b926', '5a8e3c'][a % 3], 6)
              run(a, 1, far, 1, 2, 1, oak, 10)
            }
          }
          for (let a of [8 - width, 6 + width]) {
            run(a, 0, far - 1, 2, balcony && !s.canopy ? 4 : 11, 2, beams, 2)
            if (balcony) lantern(a, 5, far)
            else lantern(a, 7, far + 1)
          }
          if (balcony) {
            pot(5, 3, far)
            pot(10, 3, far)
            for (let a of [2, 12]) {
              run(a, 8, 3, 2, 2, 2, leaf, 6)
              run(a + 1, 7, 3, 1, 1, 2, '648236', 6)
              if (a === 12) run(a, 6, 3, 1, 2, 1, leaf, 6)
            }
          }
        } else if (openAir && (isDoor || (!base && face === facing && level === 1))) {
          lantern(3, 8, 3)
          lantern(12, 8, 3)
        }
        if (s.terrace && openAir && level === 1 && (face + facing) % 2) {
          run(1, 0, 2, 14, 1, 4, oak, 1)
          for (let a = 1; a < 15; a++)
            run(a, 1, 5, 1, 2, 1, walnut, a === 14 || a % 2 === 1 ? POST : side ? RAIL_Z : RAIL_X)
          for (let a of [1, 13]) {
            run(a, 3, 4, 2, 1, 2, walnut, 1)
            run(a, 4, 4, 2, 2, 2, leaf, 6)
          }
        }
        if (openAir && s.extraLamps) {
          lantern(4, 7, 3)
          lantern(11, 7, 3)
        }
        if (openAir && s.vines)
          for (let a of [2, 3, 4, 11, 12, 13])
            run(a, 9 - ((a * 3 + k) % 5), 3, 1, 1 + ((a * 3 + k) % 5), 1, leaf, 6)
        if (openAir && !outsideDoor && !stairsHere && level !== cut && !s.carved)
          frontage({
            style,
            face: (face - facing + 4) % 4,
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
          })
        if (bay)
          dressBay({
            bay,
            run,
            p,
            lantern,
            oak,
            beams,
            walnut,
            stone,
            leaf,
            roof,
            roofTex,
            finishRoof,
            base,
            postTex,
            masonry,
          })
        if (s.profile === 'pagoda' && exterior && level < h - 1) {
          for (let a = -2; a < 18; a++) {
            const t = a < 1 || a > 14 ? 1 : 0
            run(a, 10 + t, 2, 1, 1, 4, roof[0], roofTex, finishRoof)
            run(a, 9 + t, 5, 1, 1, 1, s.gold ? 'd99b37' : beams, 1)
          }
        }
      }
    }
    if (lot.diagonal) {
      function turn(points, start) {
        for (let i = start; i < points.length; i++) {
          const p = points[i]
          const [a, b] = corner(k, p[0] - x, p[2] - z, true)
          p[0] = a
          p[2] = b + 0.5
        }
      }
      turn(lights, lightsStart)
      turn(facades, facadesStart)
      for (let f = facadesStart; f < facades.length; f++) facades[f].push(true)
    }
    for (let n = lightsStart; n < lights.length; n++) lightOwners[n] = k
    for (let n = facadesStart; n < facades.length; n++) facadeOwners[n] = k
    if (!covered(lot) || (cut >= 0 && h > cut)) continue
    roofs.push(() => {
      owner = k
      // Meet the gallery canopy at the wall. Projecting the full eave
      // into the next bay makes two upturned corners cross its ridge.
      const link = neighborsOf(k).map((n) => spans.get(n)?.floor === h - 1)
      const open = heightsAt.map((n, f) => n < h && !layer(neighbors[f], h) && !link[f])
      const crown = () => {
        if (!showPiece) return
        skyline({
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
          axisX: plan.axisX,
          open,
          primary: k === high,
        })
      }
      if (s.profile === 'fort' || s.profile === 'flat') {
        const fort = s.profile === 'fort',
          material = fort ? wall : desert ? 'e8cb97' : wall
        box(
          x,
          peak - 2,
          z,
          16,
          2,
          16,
          s.roofMat ? roof[0] : material,
          s.roofMat ? roofTex : 3,
          s.roofMat ? finishRoof : null,
        )
        for (let face = 0; face < 4; face++) {
          if (heightsAt[face] >= h) continue
          for (let a = 0; a < 16; a++) {
            const u = face % 2 ? (face === 1 ? 15 : 0) : a,
              v = face % 2 ? a : face === 0 ? 15 : 0
            const turret = a < 2 || a > 13
            const rise = fort ? (turret ? 5 : (a + 1) % 5 < 3 ? 4 : 2) : turret ? 3 : 1
            box(x + u, peak, z + v, 1, rise, 1, material, 3)
            box(
              x + u,
              peak + rise,
              z + v,
              1,
              1,
              1,
              s.snow ? 'eef7ff' : s.gold && turret ? 'f8bd56' : roof[0],
              3,
            )
            box(
              x + u - (face % 2),
              peak - 2,
              z + v - 1 + (face % 2),
              1 + 2 * (face % 2),
              1,
              3 - 2 * (face % 2),
              roof[1],
              1,
            )
            if (turret && a % 2 === 0 && fort) put(x + u, peak + rise + 1, z + v, 'ffd687', 9)
          }
        }
        if (s.snow) box(x + 1, peak, z + 1, 14, 1, 14, 'f7feff', 8)
        crown()
        return
      }
      const joined = plan.connected
      const higher = heightsAt.map((n) => n > h)
      const exposed = open
      const lean =
        !s.axis &&
        !s.structure &&
        plan.keys.size === 1 &&
        (higher[2] || higher[0] || (higher.some(Boolean) && !exposed[0]))
      const eave = nativeRoof ? style.eave : 3
      const straw = roofId === 2 && !s.trim && !s.roofMat
      const tileShade = roofPalette(straw ? tint('f3d155', shadeVariant) : roof[0], roofId === 1)
      const binding = straw && roofPalette(tint('e7a532', shadeVariant))
      function profile(t) {
        t = Math.min(1, Math.max(0, t))
        if (s.profile === 'steep') return Math.round(plan.height * 1.35 * (0.6 * t + 0.4 * t * t))
        if (s.profile === 'gambrel') return Math.round(plan.height * Math.min(1.7 * t, 0.54 + 0.46 * t))
        const f = [t * 0.64, t, Math.sqrt(Math.max(0, 1 - (1 - t) ** 2)), Math.min(0.62, t)][s.shape]
        return Math.round(plan.height * f)
      }
      const radial = ['pagoda', 'dome', 'spire', 'hip'].includes(s.profile)
      const ridgeTip = (u, v) =>
        (exposed[2] && v <= -2) ||
        (exposed[0] && v >= 17) ||
        (exposed[3] && u <= -2) ||
        (exposed[1] && u >= 17)
      for (let u = exposed[3] ? -eave : 0; u < (exposed[1] ? 16 + eave : 16); u++)
        for (let v = exposed[2] ? -eave : 0; v < (exposed[0] ? 16 + eave : 16); v++) {
          const rx = Math.min(u, 15 - u),
            rz = Math.min(v, 15 - v)
          const outer = u < 0 || u >= 16 || v < 0 || v >= 16
          if (outer && rx < 3 && rz < 3) {
            const du = u < 8 ? -1 : 1,
              dv = v < 8 ? -1 : 1
            const diag = lot.diagonal ? cell(i + du - dv, j + du + dv) : cell(i + du, j + dv)
            if (
              lots[diag] &&
              ((rx < 0 && rz < 0 && lots[diag].h >= h) ||
                (groups.get(diag).door !== door && rx + rz < 0))
            )
              continue
          }
          const edge = u < -1 || u > 16 || v < -1 || v > 16
          const far = rx === -eave || rz === -eave
          let [fraction, crest] = plan.sample(u, v)
          let rise = profile(fraction)
          if (radial) {
            const [t, apex] = plan.radial(u, v)
            crest = apex
            const corner =
              exposed[u < 8 ? 3 : 1] && exposed[v < 8 ? 2 : 0] ? Math.max(0, 2 - Math.max(rx, rz)) : 0
            rise = Math.round(
              s.profile === 'dome'
                ? 9 * Math.sqrt(1 - (1 - t) ** 2)
                : s.profile === 'spire'
                  ? 3 * t + 12 * t ** 2
                  : s.profile === 'pagoda'
                    ? 8 * t * t + corner * 0.65
                    : t * 7,
            )
          } else if (lean) {
            const step = higher[2] ? 15 - v : higher[0] ? v : higher[1] ? u : 15 - u
            rise = Math.max(0, Math.floor((step + 3) * 0.34))
          }
          if (nativeRoof && !lean) {
            if (plan.keys.size === 1 && ['island', 'cap', 'spice', 'wizard'].includes(signature)) {
              // Round caps on a square room sit on a sealed flat deck.
              const r = Math.hypot(u - 7.5, v - 7.5)
              const radius = signature === 'island' ? 8 : signature === 'cap' ? 13 : 11
              const d = r / radius
              if (d > 1 && outer) continue
              if (signature === 'wizard') rise = 15 * Math.max(0, 1 - d) ** 1.85
              else if (signature === 'cap')
                rise = 10 * Math.sqrt(Math.max(0, 1 - d * d)) - (d > 0.85 ? 1 : 0)
              else rise = (signature === 'island' ? 8 : 7) * Math.sqrt(Math.max(0, 1 - d * d))
              crest = r < 1
              if (signature === 'island' && d > 1) {
                box(x + u, peak - 2, z + v, 1, 2, 1, wall, 0)
                continue
              }
              rise = Math.max(0, rise)
            }
            if (signature === 'tea') rise = Math.min(5, rise)
            if (signature === 'inn') rise = Math.min(rise * 1.35, plan.height * 0.73 + 0.36 * rise)
            if (signature === 'shrine') rise = Math.round(rise * 0.78 + fraction * 4)
            if (
              signature === 'sakura' &&
              rx < 1 &&
              rz < 1 &&
              exposed[u < 8 ? 3 : 1] &&
              exposed[v < 8 ? 2 : 0]
            )
              rise += Math.min(3, 1 - Math.max(rx, rz))
            rise *= style.pitch
          }
          rise = Math.round(rise * [1, 0.8, 1.15, 0.66, 1.3][s.shapeVariant ?? 0])
          if (!radial && !lean && s.profile !== 'steep' && (s.shape === 1 || straw))
            rise = 2 * Math.round(rise / 2)
          const base = peak - 2,
            yy = Math.min(H - 2, base + rise)
          const xx = x + u,
            zz = z + v
          if (!outer) {
            // Cap only the ends; leave the attic hollow.
            if (
              (u < 2 && !joined[3]) ||
              (u > 13 && !joined[1]) ||
              (v < 2 && !joined[2]) ||
              (v > 13 && !joined[0])
            )
              for (let y = peak; y < yy; y++) {
                const frame =
                  y === peak || crest || (!lean && s.frame === 2 && y - peak === Math.min(rx, rz) + 3)
                put(xx, y, zz, frame ? dark : wall, frame ? 2 : wallTex)
              }
          }

          const trim = edge && s.trim && (!lean || rx < -1 || far)
          const accent = roofId === 4 || roofId === 5
          const patchId = patch(xx >> 1, zz >> 1) % 36
          const worn = straw && !edge && !crest && patchId < 6
          const spot = s.spots && ((((xx >> 1) * 31) ^ ((zz >> 1) * 97)) >>> 0) % 7 === 2
          const carving =
            s.carved &&
            !radial &&
            !lean &&
            ((plan.axisX ? rx : rz) <= -1 || (plan.axisX ? rz : rx) <= -2)
          const c = carving
              ? walnut
              : spot
                ? 'fff2d6'
                : trim
                  ? far
                    ? roof[1]
                    : accent
                      ? roof[2]
                      : walnut
                  : straw && crest
                    ? binding(xx & ~1, zz & ~1, yy)
                    : worn
                      ? tint(patchId === 0 ? 'ca8827' : 'ffe588', shadeVariant)
                      : tileShade(xx, zz),
            tex = spot ? 8 : carving ? 1 : straw ? 23 : trim && !accent ? 1 : roofTex
          // Thick backing prevents pinholes in steep steps, especially at
          // the spring of an arch and the tip of a tall spire.
          const thick =
            radial && s.profile !== 'dome'
              ? 4
              : s.profile === 'steep' || ((s.shape === 1 || straw) && !radial && s.shape !== 2)
                ? 3
                : s.profile === 'dome' || s.shape === 2
                  ? 5
                  : 1
          for (let y = Math.max(base, yy - thick + 1); y <= yy + 1; y++)
            put(xx, y, zz, c, tex, carving || spot || (trim && !accent && !straw) ? null : finishRoof)
          if (s.snow && !far) put(xx, yy + 2, zz, 'f0f7ff', 8)
          if (s.gold && far && rx <= -2 && rz <= -2) put(xx, yy + 2, zz, 'f6b440', 11)
          if (outer && !far) put(xx, yy - 1, zz, trim ? walnut : roof[1], 1)
          if (nativeRoof && outer && signature === 'cap')
            put(xx, yy - 1, zz, (u + v) % 2 ? 'ffe6bf' : 'cfb295', 0)
          if (nativeRoof && outer && signature === 'chalet' && far) put(xx, yy + 2, zz, 'f0f7ff', 8)
          if (nativeRoof && outer && signature === 'shrine' && far && rx <= -3 && rz <= -3) {
            put(xx, yy - 1, zz, beams, 2)
            put(xx, yy - 2, zz, 'e5a839', 11)
          }
          if (
            !s.carved &&
            !lean &&
            s.trim &&
            far &&
            rz === -eave &&
            (rx === -1 || rx === 3 || rx === 6)
          ) {
            put(xx, yy - 1, zz, oak, 5)
            put(xx, yy, zz, oak, 5)
          }
          if ((!lean || radial) && crest) {
            const tip = ridgeTip(u, v)
            const offset =
              (s.ridge === 1 && tip
                ? 2
                : s.ridge === 2 && tip
                  ? 2
                  : s.ridge === 3 && (xx + zz) % 5 === 0
                    ? 3
                    : s.ridge === 4
                      ? 1
                      : 1) + (s.ridgeVariant ?? 0)
            for (let a = 1; a <= offset; a++)
              put(
                xx,
                yy + 1 + a,
                zz,
                s.gold ? 'efb34d' : straw ? c : s.trim && !accent ? walnut : roof[1],
                s.gold ? 11 : s.trim && !accent && !straw ? 1 : roofTex,
                s.gold || (s.trim && !accent && !straw) ? null : finishRoof,
              )
            if (s.carved && !radial && tip && far) {
              // A paired timber finial follows the actual ridge direction.
              const dx = plan.axisX ? (u < 0 ? -1 : 1) : 0,
                dz = plan.axisX ? 0 : v < 0 ? -1 : 1
              for (let j = 0; j < 4; j++) {
                const shift = Math.floor(j / 2)
                put(xx + dx * shift, yy + 3 + j, zz + dz * shift, walnut, 1)
                put(xx + dx * (shift - 1), yy + 3 + j, zz + dz * (shift - 1), walnut, 1)
              }
              put(xx + 2 * dx, yy + 6, zz + 2 * dz, dark, 1)
            } else if (!straw && s.ridge === 1 && tip && far) {
              put(xx, yy + 4, zz, roof[0], 5)
              put(xx, yy + 5, zz, accent ? 'e9b55d' : oak, 10)
            }
            // Both half columns of a ridge share a cap. Avoid tall alternating
            // teeth on adjacent rows, even when the ridge turns at a junction.
            if (s.ridge === 4 && (tip || ((plan.axisX ? xx : zz) & 7) < 2))
              put(xx, yy + 2 + offset, zz, dark, 2)
            if (s.ridge === 2 && tip) put(xx, yy - 2, zz, 'fff1aa', 9)
          }
        }
      if (!radial && !lean)
        gableEnd({ plan, exposed, peak, x, z, put, topAt, beams, oak, walnut, roof, s })
      const span = plan.axisX ? plan.width : plan.depth
      const long = span >= 4 && lot.custom.facade !== 1
      const station = plan.axisX ? plan.x : plan.z
      const central = !long && s.carved && plan.rectangle
      const middle = !central || (plan.axisX ? plan.x : plan.z) === Math.floor(span / 2)
      const shift = central && span % 2 === 0 ? 8 : 0
      const bold = long && span >= 5 && station === Math.floor((span - 1) / 2) && lot.custom.dormer !== 0
      if (bold && !radial && !lean && exposed[plan.axisX ? 0 : 1]) {
        crossGable({
          x,
          z,
          side: !plan.axisX,
          topAt,
          put,
          roof,
          roofTex,
          finishRoof,
          wall,
          beams,
          oak,
          wallTex,
        })
      }
      const roofAccent = long
        ? lot.custom.dormer !== 0 &&
          (station === 1 ||
            station === span - 2 ||
            (span >= 11 && station > 2 && station < span - 3 && station % 4 === 0))
        : s.dormer && middle
      if (!bold && !radial && !lean && roofAccent && exposed[plan.axisX ? 0 : 1]) {
        dormer({
          x: x - (plan.axisX ? shift : 0),
          z: z - (plan.axisX ? 0 : shift),
          side: !plan.axisX,
          peak,
          roof,
          roofTex,
          finishRoof,
          s,
          topAt,
          put,
          wall,
          wallTex,
          beams,
          walnut,
          oak,
        })
      }
      // Set the chimney on the actual slope, even on a broad shared roof.
      if (
        s.chimney &&
        k === high &&
        (!showPiece || lot.custom.chimney || !['victorian', 'clock', 'inn', 'mill'].includes(signature))
      ) {
        const cx = x + 11,
          cz = z + 3
        const base = Math.min(H - 4, Math.max(peak + 5, topAt(cx, cz) + 5))
        box(cx, peak - 2, cz, 3, base - peak + 2, 3, 'aa674d', 19)
        box(cx - 1, base - 2, cz - 1, 5, 1, 5, 'b67558', 3)
        box(cx - 1, base, cz - 1, 5, 1, 5, '65626a', 3)
        for (let q of [0, 2]) box(cx + q, base + 1, cz + 1, 1, 2, 1, '7f4835', 3)
      }
      crown()
    })
  }
  for (const makeRoof of roofs) makeRoof()
  // Overhanging eaves and decorations may have been built later than
  // the stairs. Reserve the actual walking clearance after all roof passes.
  for (const { k, level, face } of openings) {
    owner = k
    const x = (k % SIDE) * STEP,
      z = Math.floor(k / SIDE) * STEP
    for (let a = 0; a < 3; a++)
      for (let q = 6; q <= 9; q++) {
        const [u, v] = stepPoint(face, q, a)
        for (let t = 1; t <= 7; t++) put(x + u, level * FLOOR + t, z + v, null)
      }
  }
  for (const ramp of ramps.values()) {
    const { key: k, turn, level } = ramp
    if ((isolate >= 0 && isolate !== k) || (cut >= 0 && level > cut)) continue
    owner = k
    const x = (k % SIDE) * STEP,
      z = Math.floor(k / SIDE) * STEP
    const style = design(looks[lots[k].look], lots[k].custom)
    const masonry = (style.stairStyle || (style.desert ? 2 : 1)) === 2
    const { first, last } = rampProfile(style.stairStyle)
    for (let a = 0; a < 16; a++)
      for (let q = first; q <= last; q++) {
        const [u, v] = stepPoint(turn, q, a)
        const y = level * FLOOR + stepHeight(ramp, a, FLOOR)
        const path = !ramp.tall && a >= 6
        put(
          x + u,
          y,
          z + v,
          path ? stone : masonry ? (style.desert ? 'e5c992' : stone) : 'a37347',
          path || masonry ? 3 : 1,
        )
        for (let t = 1; t <= 6; t++) put(x + u, y + t, z + v, null)
      }
  }
  const stairs = flights.flatMap((keys, n) => [...keys].map((key) => key + (n - 1) * SIDE * SIDE))
  return {
    data,
    palette,
    patterns,
    finishes,
    lights,
    facades,
    lightOwners,
    facadeOwners,
    heights,
    top,
    owners,
    entrances,
    layout: { lots, seed, doorways, ...(districts ? { districts } : {}), ...(pavement ? { pavement } : {}) },
    ramps,
    flights: stairs,
    spans,
  }
}
// A hit identifies the section that owns the voxel, including protruding eaves.
export function pick({ p, dir }, world, state, tool, diagonal = false, land = null) {
  if (!land) return localPick({ p, dir }, world, state, tool, diagonal)
  const ground = land.trace({ p, dir })
  const result = ground
    ? {
        ...(land.slot?.(state.lots, ground.x, ground.z, diagonal) ?? {
          key: groundKey(state.lots, ground.x, ground.z, diagonal),
        }),
        level: 0,
      }
    : { key: -1, level: 0 }
  if (!land.shifts) return result
  // Raycast each distinct local origin, clipping to the nearest visible
  // voxel. An empty local slot must never select a remote house.
  const groups = new Map()
  for (const b of land.plan?.houses || []) {
    const [dx, dz] = b.offset
    const tag = dx + ',' + dz
    if (!groups.has(tag)) groups.set(tag, { dx, dz, keys: new Set() })
    for (const key of b.keys) groups.get(tag).keys.add(key)
  }
  if (!groups.size) return localPick({ p, dir }, world, state, tool, diagonal, land)
  let best = result,
    distance = ground?.distance ?? Infinity
  for (const filter of groups.values()) {
    const origin = p.clone()
    origin.x -= 2 * filter.dx
    origin.z -= 2 * filter.dz
    const hit = localPick({ p: origin, dir }, world, state, tool, diagonal, land, filter, distance)
    if (filter.distance < distance) {
      best = hit
      distance = filter.distance
      if (hit.key >= 0 && !state.lots[hit.key]) hit.offset = [filter.dx, filter.dz]
    }
  }
  return best
}
function localPick({ p, dir }, world, state, tool, diagonal = false, land = null, filter, limit) {
  const miss = { key: -1, level: 0 }
  const ground = filter ? null : land?.trace({ p, dir })
  const base = ground ? { key: groundKey(state.lots, ground.x, ground.z, diagonal), level: 0 } : miss
  if (land && !land.shifts) return base
  if (!world) return miss
  // Clip first so zoomed-out views don't waste steps travelling through sky.
  let start = 0,
    end = limit ?? ground?.distance ?? Infinity
  for (const [axis, bound] of [
    ['x', N],
    ['y', land ? H + Math.max(...land.heights) : H],
    ['z', N],
  ]) {
    const lower = land && axis === 'y' ? Math.min(...land.heights) : 0
    const d = dir[axis],
      v = p[axis]
    if (Math.abs(d) < 1e-10) {
      if (v < lower || v >= bound) return base
      continue
    }
    const a = (lower - v) / d,
      b = (bound - v) / d
    start = Math.max(start, Math.min(a, b))
    end = Math.min(end, Math.max(a, b))
  }
  if (end < start || !Number.isFinite(end)) return base
  const origin = p.clone()
  const crossing = (v, d) =>
    Math.abs(d) < 1e-10 ? Infinity : ((d > 0 ? Math.floor(v) + 1 : Math.floor(v)) - v) / d
  // Follow the actual voxel boundaries. Corner grazes and thin eaves cannot
  // be skipped by an oversized fixed ray step.
  for (let t = start + 1e-6; t < end; ) {
    p.copy(origin).addScaledVector(dir, t)
    const x = Math.floor(p.x),
      z = Math.floor(p.z),
      slot = x + z * N,
      offset = land?.shifts?.[slot] || 0,
      y = Math.floor(p.y) - offset
    const index = slot + y * N * N
    if (!world.data[index] || (filter && !filter.keys.has(world.owners[index] - 1))) {
      t += Math.min(crossing(p.x, dir.x), crossing(p.y, dir.y), crossing(p.z, dir.z)) + 1e-6
      continue
    }
    if (filter) filter.distance = t
    p.y -= offset
    const key = world.owners[index] - 1,
      lot = state.lots[key]
    if (!lot) return miss
    const h = lot.h
    let level = Math.min(h - 1, Math.floor(p.y / FLOOR))
    while (level < h - 1 && !layer(lot, level)) level++
    const kind = layer(lot, level)
    if (tool === 'remove' || tool === 'repaint') return { key, level }
    if (kind === 'stairs') return { key, level }
    if (tool === 'stairs') {
      // Prefer the edge the pointer actually touched in a courtyard. If
      // blocked, never replace an existing deck or create floating stairs.
      const face = sideOf(p, key, lot.diagonal)
      const neighbor = adjacent(key, lot.diagonal)[face]
      const floor = Math.max(0, level - 1)
      if (neighbor < 0 || layer(state.lots[neighbor], floor)) return miss
      const ambiguous = links(state.lots, neighbor, !!lot.diagonal).some(
        (n) => n !== key && state.lots[n],
      )
      return {
        key: neighbor,
        level: floor,
        ...(ambiguous ? { stairFace: (face + 2) % 4 } : {}),
        ...(lot.diagonal || diagonal ? { diagonal: !!lot.diagonal } : {}),
      }
    }
    if (kind === 'deck') return { key, level }
    if (p.y >= h * FLOOR - 2 || (p.y >= level * FLOOR + FLOOR - 1 && !layer(lot, level + 1)))
      return { key, level: level + 1 }
    const neighbor = adjacent(key, lot.diagonal)[sideOf(p, key, lot.diagonal)]
    if (neighbor >= 0 && !layer(state.lots[neighbor], level)) {
      const joining =
        tool === 'build' &&
        level > 0 &&
        links(state.lots, neighbor, !!lot.diagonal).some(
          (n) => n !== key && layer(state.lots[n], level) === 'build',
        )
      return {
        key: neighbor,
        level,
        ...(joining ? { from: key } : {}),
        ...(lot.diagonal || diagonal ? { diagonal: !!lot.diagonal } : {}),
      }
    }
    return { key, level: h }
  }
  if (land) return base
  if (dir.y < 0) {
    p.copy(origin).addScaledVector(dir, end - 1e-6)
    if (p.y < 1e-4) return { key: groundKey(state.lots, p.x, p.z, diagonal), level: 0 }
  }
  return miss
}
function sideOf(p, key, diagonal) {
  const [u, v] = local(key, p.x, p.z, diagonal),
    ds = [STEP - v, STEP - u, v, u]
  return ds.indexOf(Math.min(...ds))
}
export function target(ray, world, state, tool) {
  return pick(ray, world, state, tool).key
}
