import { autoSurface } from './road-blocks.js'
import { foundationColumn, entranceSteps } from './foundations.js'
import { pathOpenings, inheritedRoad } from './passages.js'
import { parcelMask } from './district.js'
import { N } from './world.js'
import { groundKey } from './grid.js'
import { cluster, looks, layer } from './town.js'
import { volume, writeSchematic } from './minecraft.js'
import { EMPTY, WATER, UNSAFE } from './terrain-file.js'

export const padding = 5
const directions = ['north', 'east', 'south', 'west']
const at = (x, z, w) => x + z * w
function around(i, w, n, visit) {
  if (i + w < n) visit(i + w)
  if (i % w < w - 1) visit(i + 1)
  if (i % w) visit(i - 1)
  if (i >= w) visit(i - w)
}
const structural = (name) =>
  !/(?:leaves|grass_block|potted|flower|carpet|poppy|daisy|dandelion|lantern|moss_block)/.test(name)

// Only clear air under an actual skybridge can share a column with a route.
// A pier, wall, low brace or an ordinary overhang still blocks the search.
const obstructs = (column) => column && !column.underpass

// Leave the doorway through the walkable part of the porch. If the
// front edge is outside a lasso, a side exit can still be in the parcel.
function porchExit(cols, w, house, doors, inside = () => true) {
  const exits = new Set(doors)
  if (!exits.size) for (const i of house.feet) if (!cols[i + w]) exits.add(i)
  for (const i of exits) {
    if (!inside(i)) continue
    if (!obstructs(cols[i])) return i
    around(i, w, cols.length, (j) => {
      const c = cols[j]
      if (!c || (c.id === house.id && c.blocks.every(([y]) => y === 0 || y >= 3))) exits.add(j)
    })
  }
}

// Partition before moving anything. Wings, floors, porches and decks of the
// same connected building must translate together, including rotated rooms.
export function settlement(world) {
  const model = volume(world, false, true)
  const { lots } = world.layout
  const owner = new Map(),
    houses = []
  for (const key of Object.keys(lots).map(Number)) {
    if (owner.has(key)) continue
    const keys = cluster(lots, key),
      id = houses.length
    for (const k of keys) owner.set(k, id)
    houses.push({
      id,
      keys,
      ...(lots[key].district ? { district: lots[key].district } : {}),
      offset: lots[key].offset || [0, 0],
      foundation: lots[key].custom?.foundation || 0,
      diagonal: !!lots[key].diagonal,
      sand: !!(lots[key].custom?.desert ?? looks[lots[key].look]?.desert),
      cols: [],
      feet: [],
      doors: [],
      gates: [],
    })
  }
  const pending = []
  let left = Infinity,
    back = Infinity,
    right = -Infinity,
    front = -Infinity
  const stride = model.w * model.d
  for (let z = 0; z < model.d; z++)
    for (let x = 0; x < model.w; x++) {
      const k = x + model.w * z,
        blocks = []
      for (let y = 0; y < model.h; y++) {
        const id = model.voxels[k + y * stride]
        if (id) blocks.push([y, id])
      }
      if (!blocks.length) continue
      const ax = x + model.xmin,
        az = z + model.zmin
      const p = ax * 2 + az * 2 * N
      let id
      for (let y = 0; y < model.h * 2 && id === undefined; y++) {
        for (const i of [0, 1, N, N + 1]) {
          id = owner.get(world.owners[p + i + y * N * N] - 1)
          if (id !== undefined) break
        }
      }
      // Thresholds and some lamps are restored only at Java block scale.
      if (id === undefined) {
        let best = Infinity
        for (const [key, group] of owner) {
          const dist = (ax - (key % 15) * 8 - 3.5) ** 2 + (az - Math.floor(key / 15) * 8 - 3.5) ** 2
          if (dist < best) {
            best = dist
            id = group
          }
        }
      }
      const b = houses[id],
        x1 = ax + b.offset[0],
        z1 = az + b.offset[1]
      left = Math.min(left, x1)
      right = Math.max(right, x1)
      back = Math.min(back, z1)
      front = Math.max(front, z1)
      const foot = blocks[0][0] === 0 && structural(model.names[blocks[0][1]])
      const lot = world.spans?.size ? groundKey(lots, ax * 2 + 1, az * 2 + 1, false) : -1
      const underpass = world.spans?.has(lot) && !layer(lots[lot], 0) && blocks[0][0] >= 3
      pending.push({
        ...(underpass ? { underpass: true } : {}),
        x: x1,
        z: z1,
        id,
        foot,
        blocks,
        top: blocks.at(-1)[0],
        door: model.names[model.voxels[k + stride]],
      })
    }
  // Each model is still editable on the room grid. Resolve its surveyed
  // block position before finding thresholds, supports or paths.
  const w = right - left + 1 + 2 * padding,
    d = front - back + 1 + 2 * padding
  if (w > 800 || d > 800) throw Error('Постройки выходят за пределы участка.')
  const cols = new Array(w * d)
  for (const c of pending) {
    const i = at(c.x - left + padding, c.z - back + padding, w)
    if (cols[i]) throw Error('Дома пересекаются. Оставьте место между крышами.')
    c.i = i
    cols[i] = c
    const b = houses[c.id]
    b.cols.push(i)
    if (c.foot) b.feet.push(i)
    if (c.door.includes('_door[') && c.door.includes('half=lower')) {
      const facing = c.door.match(/facing=(\w+)/)[1]
      b.doors.push([i, [w, -1, -w, 1][directions.indexOf(facing)]])
    }
  }
  for (const house of houses) {
    if (!house.feet.length) house.feet = house.cols.slice()
    if (!house.feet.length) throw Error('У одной из построек нет опоры. Проверьте проект.')
    house.center = [0, 0]
    for (const i of house.feet) {
      house.center[0] += (i % w) / house.feet.length
      house.center[1] += Math.floor(i / w) / house.feet.length
    }
    // Trace an actual doorway out through its stoop. Keep the two columns
    // of a double door level. Follow the actual front of this house.
    const pairs = []
    for (const door of house.doors.sort((a, b) => b[1] - a[1])) {
      const [i, step] = door
      const pair = pairs.find(
        ([first]) => first[1] === step && Math.abs(first[0] - i) === (Math.abs(step) === w ? 1 : w),
      )
      if (pair) pair.push(door)
      else pairs.push([door])
    }
    // Foundations move as one, while each independent doorway remains a
    // destination. Never mark two distant entrances as already connected.
    house.exits = []
    for (const pair of pairs.length ? pairs : [[]]) {
      const gates = []
      for (const [i, step] of pair) {
        let end = i + step
        while (
          cols[end]?.id === house.id &&
          !cols[end].underpass &&
          cols[end].blocks.every(([y]) => y === 0 || y >= 3)
        )
          end += step
        if (obstructs(cols[end]) || end < 0 || end >= w * d) continue
        if (!gates.length || [1, w].includes(Math.abs(gates[0] - end))) gates.push(end)
      }
      const doors = pair.map(([i]) => i)
      if (!gates.length) {
        const exit = porchExit(cols, w, house, doors)
        if (exit !== undefined) gates.push(exit)
      }
      if (!gates.length) continue
      house.exits.push({ gates, doors: pair })
      house.gates.push(...gates)
    }
  }
  return {
    model,
    w,
    d,
    cols,
    houses,
    districts: world.layout.districts,
    pavement: world.layout.pavement,
    origin: [left - padding, back - padding],
  }
}

function rotated(i, w, d, turn) {
  const x = i % w,
    z = Math.floor(i / w)
  switch (turn) {
    case 1:
      return d - 1 - z + x * d
    case 2:
      return w * d - 1 - i
    case 3:
      return z + (w - 1 - x) * d
    default:
      return i
  }
}
export function rotateBlock(name, turn) {
  if (!turn || !name.includes('[')) return name
  return name
    .replace(/\b(north|east|south|west)\b/g, (s) => directions[(directions.indexOf(s) + turn) % 4])
    .replace(/axis=([xz])/g, (m, c) => (turn % 2 ? 'axis=' + (c === 'x' ? 'z' : 'x') : m))
}

// Connect entrances on the block lattice, rerouting away from walls, water
// and sharp changes of level. A shared portion of a road has just one Y.
function routes(plan, width, allowed = null) {
  const { w, d, cols, houses, ground, water } = plan,
    n = w * d
  const edges = new Set(),
    pins = new Map(),
    road = new Set(),
    radius = (width - 1) / 2
  if (!width || houses.length < 2) return { road, edges, pins }
  // A path may step down once from a generated porch. When entrances
  // face each other on a slope, choose a reachable level for both halves
  // before laying out the paths. Keep oversized drops clear of paving.
  const approach = new Map()
  if (allowed) {
    const pinned = []
    for (const house of houses.slice().sort((a, b) => a.y - b.y)) {
      const gates = house.gates.filter((i) => ground[i] >= 0 && allowed[i])
      let target = house.y
      for (const i of gates)
        for (const [j, y] of pinned) {
          const distance = Math.abs((i % w) - (j % w)) + Math.abs(Math.floor(i / w) - Math.floor(j / w))
          target = Math.min(target, y + distance)
        }
      if (target < house.y - 1) {
        for (const i of gates) if (!pinned.some(([j]) => i === j)) allowed[i] = 0
        continue
      }
      approach.set(house, target)
      for (const i of gates) pinned.push([i, target])
    }
  }
  const blocked = (i) => ground[i] < 0 || (allowed && !allowed[i])
  const heap = []
  function push(i, score) {
    let j = heap.length
    while (j > 0) {
      const p = (j - 1) >> 1
      if (heap[p][1] <= score) break
      heap[j] = heap[p]
      j = p
    }
    heap[j] = [i, score]
  }
  function pop() {
    const first = heap[0],
      last = heap.pop()
    if (heap.length) {
      let j = 0
      while (2 * j + 1 < heap.length) {
        let c = 2 * j + 1
        if (c + 1 < heap.length && heap[c + 1][1] < heap[c][1]) c++
        if (heap[c][1] >= last[1]) break
        heap[j] = heap[c]
        j = c
      }
      heap[j] = last
    }
    return first
  }
  const cost = new Float64Array(n),
    parent = new Int32Array(n)
  const wall = new Uint8Array(n)
  for (let i = 0; i < n; i++)
    if (obstructs(cols[i]))
      around(i, w, n, (j) => {
        wall[j] = 1
      })
  for (const house of houses) {
    if (allowed && !approach.has(house)) continue
    const elevation = approach.get(house) ?? house.y
    const gates = house.gates.filter((i) => !blocked(i))
    // At a boundary the doorstep may face out of the selected parcel.
    if (!gates.length && allowed) continue
    if (!gates.length)
      throw Error(
        'Нет выхода на тропинку у здания ' + (house.id + 1) + '. Проверьте крыльцо и границы участка.',
      )
    for (const gate of gates) {
      if (pins.has(gate) && pins.get(gate) !== elevation)
        throw Error('Между входами слишком мало места для перепада высоты.')
      pins.set(gate, elevation)
    }
    if (edges.size) {
      cost.fill(Infinity)
      parent.fill(-1)
      heap.length = 0
      for (const gate of gates) {
        cost[gate] = 0
        push(gate, 0)
      }
      let end = -1
      while (heap.length) {
        const [i, v] = pop()
        if (v !== cost[i]) continue
        if (edges.has(i)) {
          end = i
          break
        }
        around(i, w, n, (j) => {
          if (obstructs(cols[j]) || blocked(j)) return
          const rise = Math.abs(ground[i] - ground[j])
          const score =
            v +
            10 +
            rise * 4 +
            Math.max(0, rise - 1) * 25 +
            wall[j] * 12 +
            water[j] * 16 +
            (parent[i] >= 0 && i - parent[i] !== j - i ? 3 : 0)
          if (score < cost[j]) {
            cost[j] = score
            parent[j] = i
            push(j, score)
          }
        })
      }
      if (end < 0 && !allowed)
        throw Error('Не удалось соединить входы. Измените положение или отключите тропинки.')
      while (end >= 0) {
        edges.add(end)
        end = parent[end]
      }
    }
    for (const gate of gates) edges.add(gate)
  }
  for (const i of edges) {
    for (let dz = -radius; dz <= radius; dz++)
      for (let dx = -radius; dx <= radius; dx++) {
        const j = i + dz * w + dx
        if (Math.abs((j % w) - (i % w)) > radius || j < 0 || j >= n || obstructs(cols[j]) || blocked(j))
          continue
        if (Math.abs(dx) + Math.abs(dz) <= radius) road.add(j)
      }
  }
  return { road, edges, pins }
}
// Solve each parcel separately. Clip both centre lines and widened roads
// to the same scan-converted boundary used to place the buildings.
function districtRoutes(plan, width, rotate) {
  const { site } = plan
  const houses = plan.houses.flatMap((b) =>
    b.exits.length > 1
      ? b.exits.map(({ gates, doors }) => ({
          ...b,
          gates: gates.map(rotate),
          doors,
        }))
      : [b],
  )
  if (!width || !site.districts) return routes({ ...plan, houses }, width)
  const [left, back] = site.origin
  const road = new Set(),
    edges = new Set(),
    pins = new Map()
  const byId = new Map()
  for (const house of houses) {
    const id = house.district || 0
    if (!byId.has(id)) byId.set(id, [])
    byId.get(id).push(house)
  }
  for (const [id, group] of byId) {
    if (group.length < 2) continue
    let allowed = null
    if (id) {
      const district = site.districts[id]
      if (!district.roads) continue
      const mask = parcelMask({ w: site.w, d: site.d, left, back }, district.points)
      allowed = new Uint8Array(mask.length)
      for (let j = 0; j < mask.length; j++) allowed[rotate(j)] = mask[j]
      const inside = (i) => allowed[i] && plan.ground[i] >= 0
      for (const house of group) {
        if (house.gates.some(inside)) continue
        const exit = porchExit(
          plan.cols,
          plan.w,
          house,
          house.doors.map(([i]) => rotate(i)),
          inside,
        )
        if (exit !== undefined) house.gates = [exit]
      }
    }
    const part = routes({ ...plan, houses: group }, width, allowed)
    for (const i of part.road) road.add(i)
    for (const i of part.edges) edges.add(i)
    for (const [i, y] of part.pins) pins.set(i, y)
  }
  return { road, edges, pins }
}
function grade(plan) {
  const { road, w, d, pins, ground } = plan,
    n = w * d
  const low = new Int16Array(n).fill(-30000),
    high = new Int16Array(n).fill(-30000)
  function propagate(values, starts) {
    const queue = Array.from(starts)
    for (let p = 0; p < queue.length; p++) {
      const i = queue[p],
        next = values[i] - 1
      around(i, w, n, (j) => {
        if (road.has(j) && values[j] < next) {
          values[j] = next
          queue.push(j)
        }
      })
    }
  }
  for (const [i, y] of pins) {
    low[i] = y
    high[i] = -y
  }
  propagate(low, pins.keys())
  // Reserve two blocks of headroom below the lowest brace even on a hill.
  const ceilings = [...pins.keys()]
  for (const i of road) {
    const c = plan.cols?.[i]
    if (!c?.underpass) continue
    const limit = plan.houses[c.id].y + c.blocks[0][0] - 3
    high[i] = Math.max(high[i], -limit)
    ceilings.push(i)
  }
  propagate(high, ceilings)
  for (const i of road) {
    if (low[i] > -high[i])
      throw Error(
        'Перепад между входами больше длины пути. Смените место или выберите высоту по медиане.',
      )
    low[i] = Math.max(low[i], Math.min(-high[i], ground[i]))
  }
  propagate(low, road)
  return low
}

export function fit(site, terrain, opts = {}) {
  const turn = opts.turn || 0
  const w = turn % 2 ? site.d : site.w,
    d = turn % 2 ? site.w : site.d
  const cols = new Array(w * d)
  const rotate = (i) => rotated(i, site.w, site.d, turn)
  const x = opts.x ?? Math.floor((terrain.w - w) / 2),
    z = opts.z ?? Math.floor((terrain.d - d) / 2)
  if (x < -padding || z < -padding || x + w > terrain.w + padding || z + d > terrain.d + padding)
    throw Error(
      'Нужен участок не меньше ' + w + ' × ' + d + ' блоков в плане. Попробуйте повернуть проект.',
    )
  const ground = new Int16Array(w * d),
    water = new Uint8Array(w * d),
    src = new Uint32Array(w * d)
  for (let j = 0; j < w * d; j++) {
    const i = rotate(j)
    const u = x + (i % w),
      v = z + Math.floor(i / w)
    if (u < 0 || u >= terrain.w || v < 0 || v >= terrain.d) {
      ground[i] = -1
      continue
    }
    const t = u + v * terrain.w
    ground[i] = terrain.ground[t]
    src[i] = t
    if (
      ground[i] >= 0 &&
      !terrain.edits?.get(t)?.material &&
      ground[i] === (terrain.natural?.[t] ?? ground[i])
    )
      water[i] = Number(terrain.kinds[terrain.voxels[t + ground[i] * terrain.w * terrain.d]] === WATER)
    if (site.cols[j]) cols[i] = site.cols[j]
  }
  const houses = site.houses.map((b) => {
    const feet = b.feet.map(rotate)
    const yy = feet.map((i) => ground[i]).sort((a, b) => a - b)
    if (yy[0] < 0)
      throw Error(
        'Под домом ' +
          (b.id + 1) +
          ' нет земли в выделении. Захватите участок глубже или передвиньте проект.',
      )
    const y = opts.mode === 'median' ? yy[Math.floor(yy.length / 2)] : yy.at(-1)
    const [cx, cz] = b.center
    const center = [
      [cx, cz],
      [w - 1 - cz, cx],
      [w - 1 - cx, d - 1 - cz],
      [cz, d - 1 - cx],
    ][turn]
    return { ...b, cols: b.cols.map(rotate), feet, gates: b.gates.map(rotate), center, y }
  })
  const plan = { x, z, w, d, turn, cols, houses, ground, water, src, site, terrain }
  plan.width = opts.width ?? 3
  inheritedRoad(plan, opts.previous, plan.width)
  plan.passages = pathOpenings(plan)
  // Keep even the high end of a sloping street below the second floor.
  for (const [i, p] of plan.passages) {
    if (!p.path) continue
    const b = houses[cols[i].id]
    b.y = Math.max(b.y, ground[i] - 1)
  }
  Object.assign(plan, districtRoutes(plan, opts.width ?? 3, rotate))
  plan.levels = grade(plan)
  plan.aprons = entranceSteps(plan)
  return plan
}

// Hand-drawn tracks use absolute terrain indices. Neither moving a house
// nor rotating the plan moves a mark on the imported map.
function drawnPaths(plan, touches) {
  const { terrain: t, road: auto, src, levels } = plan
  const road = new Set(),
    pins = new Map(),
    water = new Set()
  for (const [j, e] of plan.streetEdits || t.edits || []) {
    const i = touches.get(j)
    if (!e.path || (i >= 0 && !plan.passages?.get(i)?.path)) continue
    road.add(j)
    if (
      !e.material &&
      e.y === (t.natural?.[j] ?? t.ground[j]) &&
      t.kinds[t.voxels[j + e.y * t.w * t.d]] === WATER
    )
      water.add(j)
  }
  if (!road.size) return null
  const track = { road, ground: t.ground, w: t.w, d: t.d, pins, water }
  for (const i of auto) {
    road.add(src[i])
    pins.set(src[i], levels[i])
  }
  // Existing automatic routes are already graded. Avoid conflicting height
  // constraints if a shortcut bridges two very different elevations.
  try {
    track.levels = grade(track)
  } catch {
    for (const i of auto) road.delete(src[i])
    pins.clear()
    track.levels = grade(track)
  }
  return track
}
function roadBlock(plan, i, material = 'dirt_path') {
  if (plan.water instanceof Set ? plan.water.has(i) : plan.water[i]) return 'minecraft:spruce_planks'
  const y = plan.levels[i]
  const n = [-plan.w, 1, plan.w, -1]
  // Replace the block on the high side with a stair facing uphill.
  for (let k = 0; k < 4; k++) {
    const j = i - n[k]
    if (k % 2 && Math.abs((j % plan.w) - (i % plan.w)) > 1) continue
    if (
      plan.road.has(j) &&
      plan.levels[j] === y - 1 &&
      (!plan.road.has(i + n[k]) || plan.levels[i + n[k]] >= y)
    )
      return (
        'minecraft:' +
        ({ cobblestone: 'cobblestone', stone: 'stone', spruce_planks: 'spruce' }[material] ||
          'stone_brick') +
        '_stairs[facing=' +
        directions[k] +
        ',half=bottom,shape=straight,waterlogged=false]'
      )
  }
  return 'minecraft:' + material
}

// A selection is a height sample, never a request to paste the player's
// entire terrain, inventories and entities back over the live world.
export function terrainOnly(terrain) {
  return { terrain, w: 0, d: 0, x: 0, z: 0, turn: 0, road: new Set(), cols: [], houses: [], src: [] }
}
export function patch(plan, allowEmpty = false) {
  const { cols, houses, terrain, src, site, turn, levels, ground, road } = plan
  const stride = terrain.w * terrain.d
  const names = ['minecraft:air', 'minecraft:structure_void'],
    ids = new Map(names.map((s, i) => [s, i]))
  function index(s) {
    if (!ids.has(s)) {
      ids.set(s, names.length)
      names.push(s)
    }
    return ids.get(s)
  }
  const blocks = site?.model.names.map((name) => index(rotateBlock(name, turn)))
  const rock = index('minecraft:cobblestone')
  const changes = []
  let fill = 0,
    replace = 0,
    steps = 0,
    bridges = 0,
    truncated = false
  const edited = plan.streetEdits ?? terrain.edits ?? new Map()
  const touches = new Map()
  for (const t of edited.keys()) touches.set(t, -1)
  for (let i = 0; i < cols.length; i++)
    if (cols[i] || road.has(i) || plan.aprons?.has(i)) touches.set(src[i], i)
  const manual = drawnPaths(plan, touches)
  const target = new Map()
  for (const [t, i] of touches) {
    const u = t % terrain.w,
      v = Math.floor(t / terrain.w)
    const original = terrain.natural?.[t] ?? terrain.ground[t]
    const top = terrain.top[t],
      edit = edited.get(t)
    const typeAt = (y) => terrain.kinds[terrain.voxels[t + y * stride]]
    if (original === terrain.h - 1) truncated = true
    target.clear()
    if (edit) {
      const y = edit.y
      const current = terrain.names[terrain.voxels[t + original * stride]]
      const cap = edit.material
        ? 'minecraft:' + edit.material
        : /^(minecraft:)?(sand|stone|red_sand|gravel|dirt_path|coarse_dirt|grass_block|dirt|moss_block)(\[|$)/.test(
              current,
            )
          ? current
          : 'minecraft:grass_block[snowy=false]'
      if (y !== original || edit.material) {
        const under = index(
          cap.includes('sand')
            ? 'minecraft:sandstone'
            : cap.includes('stone')
              ? 'minecraft:stone'
              : 'minecraft:dirt',
        )
        for (let j = original; j < y; j++) target.set(j, under)
        for (let j = y - 1; j >= 0 && j < original && typeAt(j) === EMPTY; j--) target.set(j, under)
        target.set(y, index(cap))
      }
      for (let j = y + 1; j <= top; j++) target.set(j, 0)
    }
    if (i < 0 && edit?.path) {
      const base = manual.levels[t],
        material = roadBlock(manual, t, edit.path)
      if (material.includes('_stairs')) steps++
      if (manual.water.has(t)) bridges++
      for (let y = edit.y + 1; y < base; y++) {
        target.set(y, rock)
        fill++
      }
      target.set(base, index(material))
      for (let y = base + 1; y <= Math.max(edit.y, top); y++) target.set(y, 0)
    }
    if (plan.aprons?.has(i)) {
      const { base, face } = plan.aprons.get(i)
      for (let y = ground[i] + 1; y < base; y++) {
        target.set(y, rock)
        fill++
      }
      target.set(
        base,
        index(
          'minecraft:stone_brick_stairs[facing=' +
            directions[face] +
            ',half=bottom,shape=straight,waterlogged=false]',
        ),
      )
      for (let y = base + 1; y <= top; y++) target.set(y, 0)
      steps++
    } else if (i >= 0) {
      const c = cols[i],
        path = road.has(i)
      const base = path ? levels[i] : houses[c.id].y
      const support = path || c.foot,
        tall = Math.max(top, ground[i])
      let soil = ground[i]
      if (soil < 0 && support) throw Error('Выделение не захватывает землю под опорой.')
      if (support && !path && plan.water[i]) {
        while (soil >= 0 && typeAt(soil) === WATER) soil--
        if (soil < 0) throw Error('Под домом вода. Включите в выделение дно или передвиньте дом.')
      }
      // Extend the shelf under projecting flower boxes on exposed hillsides.
      if (
        !support &&
        base > soil + 1 &&
        ground[i] >= 0 &&
        c.blocks[0][0] === 0 &&
        /leaves|moss_block|grass_block/.test(site.model.names[c.blocks[0][1]])
      ) {
        target.set(base - 1, index('minecraft:spruce_planks'))
        fill++
      }
      if (support && base > soil) {
        if (path) {
          for (let y = soil + 1; y < base; y++) {
            target.set(y, rock)
            fill++
          }
        } else if (!plan.passages?.has(i)) {
          foundationColumn(houses[c.id], c, base, soil, plan.water[i], (y, material) => {
            target.set(y, index('minecraft:' + material))
            fill++
          })
        }
      }
      if (path) {
        const material = roadBlock(plan, i, edit?.path ?? autoSurface(plan, i))
        if (material.includes('_stairs')) steps++
        if (plan.water[i]) bridges++
        target.set(base, index(material))
        for (let y = base + 1; y <= tall; y++) target.set(y, 0)
      }
      // A street changes only the ground. Composite the gallery above it at
      // the house elevation, independent of the graded street elevation.
      if (c) {
        const houseY = houses[c.id].y
        let j = 0
        const through = Math.max(c.top, tall - houseY)
        for (let h = 0; h <= through; h++) {
          const b = c.blocks[j]
          if (b && b[0] === h) {
            target.set(houseY + h, blocks[b[1]])
            j++
          } else if (!path && h > 0 && houseY + h <= tall) target.set(houseY + h, 0)
        }
      }
    }
    const passage = plan.passages?.get(i)
    if (passage) {
      const c = cols[i],
        base = houses[c.id].y
      const street = passage.path,
        drawn = street && edit?.path
      const floor = drawn ? manual.levels[t] : street ? ground[i] : Math.min(ground[i], base)
      const cap = base + (street ? 5 : 4)
      if (floor > cap - 4) throw Error('Уклон слишком большой для прохода. Сгладьте дорожку под домом.')
      const beam = c.foot && c.top >= 5
      Object.assign(passage, { floor, cap, beam })
      const paving = drawn
        ? roadBlock(manual, t, street)
        : street
          ? 'minecraft:' + street
          : 'minecraft:stone_bricks'
      if (paving.includes('_stairs')) steps++
      if (drawn && manual.water.has(t)) bridges++
      for (let h = ground[i] + 1; h < floor; h++) target.set(h, rock)
      target.set(floor, index(paving))
      for (let h = floor + 1; h < cap; h++) target.set(h, 0)
      if (beam) target.set(cap, index('minecraft:spruce_planks'))
    }
    // Diff once, after compositing the edited ground, supports and geometry.
    for (const [y, b] of target) {
      const before = terrain.voxels[t + y * stride]
      if (
        terrain.names[before] === names[b] ||
        (b === 0 && (before === undefined || terrain.kinds[before] === EMPTY))
      )
        continue
      if (terrain.kinds[before] === UNSAFE)
        throw Error(
          'Хранилище, лава или специальный блок. Сместите план или восстановите грунт у X ' +
            (terrain.min[0] + u) +
            ', Z ' +
            (terrain.min[2] + v) +
            '.',
        )
      if (b && before !== undefined && terrain.kinds[before] !== EMPTY) replace++
      changes.push(t, y, b)
      if (changes.length > 6000000)
        throw Error('Больше двух миллионов изменений. Экспортируйте по частям.')
    }
  }
  if (!changes.length && allowEmpty) return null
  if (!changes.length) throw Error('Нет изменений для сохранения. Выберите кисть и проведите по карте.')
  return { ...patchFiles(terrain, names, changes), manual, fill, replace, steps, bridges, truncated }
}
function patchFiles(terrain, names, changes) {
  if (!changes.length) throw Error('В файле нет изменений.')
  let cut = 0
  function measureWrites(skipAir) {
    let x0 = terrain.w,
      z0 = terrain.d,
      y0 = Infinity,
      x1 = -1,
      z1 = -1,
      y1 = -Infinity
    for (let i = 0; i < changes.length; i += 3) {
      if (!changes[i + 2]) {
        if (skipAir) continue
        cut++
      }
      const x = changes[i] % terrain.w,
        z = Math.floor(changes[i] / terrain.w),
        y = changes[i + 1]
      x0 = Math.min(x, x0)
      x1 = Math.max(x, x1)
      y0 = Math.min(y, y0)
      y1 = Math.max(y, y1)
      z0 = Math.min(z, z0)
      z1 = Math.max(z, z1)
    }
    const move = [x0, y0, z0]
    return {
      w: x1 - x0 + 1,
      h: y1 - y0 + 1,
      d: z1 - z0 + 1,
      absolute: terrain.min.map((a, i) => a + move[i]),
      offset: terrain.delta.map((a, i) => a + move[i]),
      move,
    }
  }
  const exact = measureWrites(false)
  if (exact.w * exact.d * exact.h > 24000000)
    throw Error('Перепад слишком большой. Экспортируйте поселение частями.')
  const placed = changes.length / 3 - cut
  let overlay = null
  function measure(mode) {
    if (mode === 'exact') return exact
    if (mode !== 'overlay') throw Error('Неизвестный режим экспорта')
    if (!placed) throw Error('Есть только удаления. Выберите «Изменения со срезами».')
    if (!cut) return exact
    return (overlay ??= measureWrites(true))
  }
  return {
    min: exact.move[1],
    max: exact.move[1] + exact.h - 1,
    cut,
    names,
    ...exact,
    placed,
    changes,
    measure,
    async download(mode = 'exact') {
      const {
        w,
        h,
        d,
        absolute,
        offset,
        move: [x0, y0, z0],
      } = measure(mode)
      const masked = mode === 'exact'
      const palette = names.slice(0, masked ? 2 : 1)
      const ids = new Uint16Array(names.length)
      const voxels = new Uint16Array(w * d * h)
      if (masked) voxels.fill(1)
      for (let i = 0; i < changes.length; i += 3) {
        const b = changes[i + 2]
        if (!masked && !b) continue
        if (b === 1) throw Error('Служебный блок в постройке.')
        if (b && !ids[b]) ids[b] = palette.push(names[b]) - 1
        const t = changes[i],
          x = (t % terrain.w) - x0,
          z = Math.floor(t / terrain.w) - z0
        voxels[x + w * (z + (changes[i + 1] - y0) * d)] = ids[b]
      }
      return writeSchematic({ w, h, d, names: palette, voxels, patchKind: mode }, absolute, offset)
    },
  }
}
export function recoverPatch(terrain, layer) {
  if (
    layer.v !== 2 ||
    !layer.known ||
    layer.names[0] !== 'minecraft:air' ||
    layer.names[1] !== 'minecraft:structure_void' ||
    layer.patchKind === 'overlay'
  )
    throw Error('Выберите исходный файл изменений atlas-…-changes.schem.')
  if (terrain && (terrain.demo || terrain.built || terrain.patchKind))
    throw Error('Откройте исходную схему участка из WorldEdit.')
  const base = terrain || layer
  const [x0, y0, z0] = layer.min.map((a, i) => a - base.min[i])
  if (
    layer.delta.some((a, i) => a - base.delta[i] !== layer.min[i] - base.min[i]) ||
    x0 < 0 ||
    y0 < 0 ||
    z0 < 0 ||
    x0 + layer.w > base.w ||
    z0 + layer.d > base.d ||
    y0 > base.h + 63 ||
    y0 + layer.h > 1024
  )
    throw Error('Границы или точка копирования не совпадают. Нужен тот же исходный участок.')
  const changes = []
  for (let k = 0; k < layer.voxels.length; k++) {
    const id = layer.voxels[k]
    if (id === 1) continue
    const t = x0 + (k % layer.w) + (z0 + (Math.floor(k / layer.w) % layer.d)) * base.w
    const y = y0 + Math.floor(k / (layer.w * layer.d))
    if (terrain) {
      const old = terrain.voxels[t + y * terrain.w * terrain.d]
      if (
        terrain.names[old] === layer.names[id] ||
        (id === 0 && (old === undefined || terrain.kinds[old] === EMPTY))
      )
        throw Error('Исходные блоки не совпадают. Проверьте копию участка до вставки.')
      if (terrain.kinds[old] === UNSAFE)
        throw Error('Изменения затрагивают защищённые блоки. Проверьте исходную схему.')
    }
    changes.push(t, y, id)
    if (changes.length > 6000000) throw Error('В слое больше двух миллионов изменений.')
  }
  return patchFiles(base, layer.names, changes)
}
