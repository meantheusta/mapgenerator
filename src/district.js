import { buildings } from './buildings.js'
import { groups } from './styles.js'
import { SIDE, STEP, outward } from './grid.js'
import { N, random } from './world.js'
import { UNSAFE, WATER } from './terrain-file.js'

const unit = STEP / 2
const pick = (array, r) => array[Math.floor(array.length * r())]
export const districtDefaults = {
  density: 70,
  spacing: 0,
  size: 'mix',
  purpose: 'mixed',
  style: 'auto',
  height: 2,
  rise: 5,
  rows: false,
  diagonal: 0,
  facing: 'mixed',
  roads: true,
  seed: 1,
}

// Survey once per editing session. Every array uses the displayed map axes,
// even when the underlying schematic is turned a quarter turn.
export function districtMap(land, world) {
  let left = 0,
    back = 0,
    w = N / 2,
    d = N / 2
  if (land) {
    const { coord, t } = land
    const [a, b] = coord.local(0, 0),
      [c, e] = coord.local(t.w - 1, t.d - 1)
    left = Math.min(a, c)
    back = Math.min(b, e)
    w = Math.abs(c - a) + 1
    d = Math.abs(e - b) + 1
  }
  const heights = new Int16Array(w * d),
    tracks = []
  if (land) {
    const { t, coord } = land
    const artificial = t.names.map((name) =>
      /(_planks|_stairs|_slab|_door|_glass|glass_pane|_bricks|_wool|_fence|_wall|_tiles|concrete|terracotta|dirt_path|lantern|bookshelf|crafting_table|rail|copper_block|_roof)(\[|$)/.test(
        name,
      ),
    )
    for (let z = 0; z < d; z++)
      for (let x = 0; x < w; x++) {
        const i = coord.index((x + left) * 2, (z + back) * 2)
        const edit = t.edits?.get(i),
          y = t.ground[i]
        const block = t.voxels[i + (t.natural?.[i] ?? y) * w * d]
        if (edit?.path || edit?.material === 'dirt_path' || t.names[block]?.includes(':dirt_path'))
          tracks.push([x + left, z + back])
        const unsafe =
          y < 0 ||
          edit?.path ||
          t.kinds[block] === UNSAFE ||
          edit?.material === 'dirt_path' ||
          (!edit?.material && (t.kinds[block] === WATER || artificial[block]))
        heights[x + z * w] = unsafe ? -1 : y
      }
    if (land.plan?.w) {
      for (const c of land.site.cols) if (c) heights[c.x - left + (c.z - back) * w] = -1
      for (const i of land.plan.road) {
        const [x, z] = coord.position(land.plan.src[i])
        tracks.push([x / 2, z / 2])
        heights[x / 2 - left + (z / 2 - back) * w] = -1
      }
    }
  } else if (world) {
    for (let i = 0; i < world.top.length; i++)
      if (world.owners[i + world.top[i] * N * N])
        heights[Math.floor((i % N) / 2) + Math.floor(i / N / 2) * w] = -1
  }
  return { left, back, w, d, heights, terrain: !!land, tracks, turn: land?.coord.turn || 0 }
}
export const entireMap = ({ left: x, back: z, w, d }) => [
  [x, z],
  [x + w, z],
  [x + w, z + d],
  [x, z + d],
]

// Even-odd scan conversion handles concave and self-crossing lassos.
// The integral image makes testing every roof rectangle constant time.
export function parcelMask({ w, d, left, back }, points) {
  const mask = new Uint8Array(w * d)
  for (let z = 0; z < d; z++) {
    const intersections = [],
      v = z + back + 0.5
    for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
      const [a, b] = points[j],
        [c, e] = points[i]
      if (b > v !== e > v) intersections.push(a + ((v - b) * (c - a)) / (e - b) - left)
    }
    intersections.sort((a, b) => a - b)
    for (let i = 1; i < intersections.length; i += 2) {
      const x0 = Math.max(0, Math.ceil(intersections[i - 1] - 0.5)),
        x1 = Math.min(w, Math.ceil(intersections[i] - 0.5))
      if (x1 > x0) mask.fill(1, z * w + x0, z * w + x1)
    }
  }
  return mask
}
export function selection(map, points) {
  const { w, d, heights } = map
  const mask = parcelMask(map, points)
  const stride = w + 1,
    sum = new Uint32Array(stride * (d + 1))
  let area = 0
  for (let z = 0; z < d; z++) {
    let good = 0
    for (let x = 0; x < w; x++) {
      const k = x + z * w
      area += mask[k]
      if (mask[k] && heights[k] >= 0) good++
      sum[(z + 1) * stride + x + 1] = sum[z * stride + x + 1] + good
    }
  }
  function contains(x, z, width, depth) {
    if (x < 0 || z < 0 || x + width > w || z + depth > d) return false
    const i = x + z * stride,
      j = i + depth * stride
    return sum[j + width] - sum[j] - sum[i + width] + sum[i] === width * depth
  }
  return { area, mask, contains }
}

// The same padded footprint is checked twice. In the settlement it protects
// the terrain, in the editable room lattice it keeps separate roofs apart.
// Store scanlines so the empty corners of a diamond remain available.
const envelopes = new Map()
function envelope(nx, nz, diagonal) {
  const id = nx + 10 * nz + 100 * Number(diagonal)
  if (envelopes.has(id)) return envelopes.get(id)
  const rows = [],
    a = nx * unit,
    b = nz * unit
  const margin = 4
  if (!diagonal) {
    for (let z = -margin; z < b + margin; z++) rows.push([z, -margin, a + margin])
  } else {
    // Exactly the two half columns per voxel used by town.put.
    const lo = -2 * margin,
      hiX = 2 * (a + margin) - 1,
      hiZ = 2 * (b + margin) - 1
    const lines = new Map()
    for (let sum = lo * 2; sum <= hiX + hiZ; sum++) {
      const z = Math.floor((sum - unit + 1) / 2)
      const left = Math.floor((unit + 2 * Math.max(lo, sum - hiZ) - sum - 1) / 2)
      const right = Math.floor((unit + 2 * Math.min(hiX, sum - lo) - sum) / 2) + 1
      const line = lines.get(z)
      if (line) {
        line[1] = Math.min(left, line[1])
        line[2] = Math.max(right, line[2])
      } else lines.set(z, [z, left, right])
    }
    rows.push(...lines.values())
  }
  const shape = {
    rows,
    left: Math.min(...rows.map((r) => r[1])),
    right: Math.max(...rows.map((r) => r[2])),
    top: rows[0][0],
    bottom: rows.at(-1)[0] + 1,
  }
  envelopes.set(id, shape)
  return shape
}
function reserve(mask, w, d, x, z, shape, gap = 0) {
  for (const [dz, a, b] of shape.rows) {
    const u = Math.max(0, x + a - gap),
      v = Math.min(w, x + b + gap)
    if (u >= v) continue
    for (let j = Math.max(0, z + dz - gap); j < Math.min(d, z + dz + gap + 1); j++)
      mask.fill(1, j * w + u, j * w + v)
  }
}
function roomGrid(lots) {
  const n = unit * SIDE,
    occupied = new Uint8Array(n * n)
  for (const [key, lot] of Object.entries(lots))
    reserve(
      occupied,
      n,
      n,
      (key % SIDE) * unit,
      Math.floor(key / SIDE) * unit,
      envelope(1, 1, !!lot.diagonal),
    )
  function free(x, z, shape) {
    if (x + shape.left < 0 || x + shape.right > n || z + shape.top < 0 || z + shape.bottom > n)
      return false
    for (const [v, a, b] of shape.rows) {
      const k = (z + v) * n + x
      for (let i = k + a; i < k + b; i++) if (occupied[i]) return false
    }
    return true
  }
  const unavailable = new Set()
  return function slot(x, z, shape, diagonal, terrain) {
    if (unavailable.has(shape)) return
    if (terrain) {
      // Search only once per shape once the virtual grid has filled up.
      let found = false
      search: for (let j = 1; j < SIDE - 1; j++)
        for (let i = 1; i < SIDE - 1; i++) {
          if (diagonal && (i + j) % 2) continue
          if (!free(i * unit, j * unit, shape)) continue
          x = i * unit
          z = j * unit
          found = true
          break search
        }
      if (!found) {
        unavailable.add(shape)
        return
      }
    } else if (!free(x, z, shape)) return
    reserve(occupied, n, n, x, z, shape)
    return [x / unit, z / unit]
  }
}

export function outline({ x, z, nx, nz, diagonal }) {
  return [
    [0, 0],
    [nx * unit, 0],
    [nx * unit, nz * unit],
    [0, nz * unit],
  ].map(([u, v]) => (diagonal ? [x + unit / 2 + u - v, z - unit / 2 + u + v] : [x + u, z + v]))
}
function shuffle(arr, rng) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    ;[arr[i], arr[j]] = [arr[j], arr[i]]
  }
  return arr
}
function orient(plots, map, opts) {
  const r = random(opts.seed ^ 0x73c82),
    bags = [[], []]
  const centers = plots.map((p) => {
    const [a, , b] = outline(p)
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]
  })
  const middle = centers.reduce(([a, b], [x, z]) => [a + x / plots.length, b + z / plots.length], [0, 0])
  for (const [i, p] of plots.entries()) {
    const bag = bags[Number(p.diagonal)]
    if (!bag.length) bag.push(...shuffle([0, 1, 2, 3], r))
    const choice = bag.pop()
    if (opts.facing === 'mixed') {
      p.front = choice
      continue
    }
    const [x, z] = centers[i]
    let dx = middle[0] - x,
      dz = middle[1] - z
    if (opts.facing === 'out') {
      dx = -dx
      dz = -dz
    }
    if (opts.facing === 'path') {
      let best = Infinity
      for (const [a, b] of map.tracks || []) {
        const dist = (x - a) ** 2 + (z - b) ** 2
        if (dist < best) {
          best = dist
          dx = a - x
          dz = b - z
        }
      }
    }
    if (['0', '1', '2', '3'].includes(opts.facing)) {
      // Compass labels refer to the unrotated .schem.
      const face = (Number(opts.facing) + (map.turn || 0)) % 4
      p.front = (face + (p.diagonal && choice % 2 ? 1 : 0)) % 4
      continue
    }
    let score = -Infinity
    for (let j = 0; j < 4; j++) {
      const face = (choice + j) % 4,
        [u, v] = outward(face, p.diagonal),
        dot = u * dx + v * dz
      if (dot > score) {
        p.front = face
        score = dot
      }
    }
  }
}

const styles = {
  home: [0, 2, 3, 7, 10, 11, 21, 22],
  shop: [2, 4, 6, 9, 13, 16, 19],
  craft: [0, 1, 4, 8, 14, 24],
}
const pools = {
  home: ['copper', 'observatory'],
  shop: ['bakery', 'cornerShop', 'florist', 'bookshop', 'teaHouse'],
  craft: ['forge', 'apothecary', 'potter'],
}
const kinds = { home: [0, 1, 2, 3, 5], shop: [11, 10, 5, 3], craft: [9, 4, 8, 4] }
function buildPlot(plot, opts, r) {
  const { sx, sz, nx, nz, x, z, terrain, diagonal, front } = plot
  const kind =
    opts.purpose === 'mixed' ? pick(['home', 'home', 'home', 'shop', 'shop', 'craft'], r) : opts.purpose
  const preset = buildings[pick(pools[kind], r)].state.lots
  const exemplar = preset[96]
  const style = opts.style
  let look = nx * nz === 4 ? exemplar.look : pick(styles[kind], r)
  if (style.startsWith('family:'))
    look = pick(
      groups.map((g, i) => (g === +style.slice(7) ? i : -1)).filter((i) => i >= 0),
      r,
    )
  else if (style.startsWith('look:')) look = +style.slice(5)
  const custom = style === 'auto' && nx * nz === 4 ? { ...exemplar.custom } : {}
  // A forced architectural style keeps its own materials and silhouette.
  if (kind === 'shop') {
    custom.shop = exemplar.custom.shop || 2
    custom.stall = 1
  }
  if (kind === 'craft') custom.chimney = 1
  if (r() < 0.3) custom.variant = pick([1, 3, 4], r)
  if (nx === nz && front % 2 && !custom.axis) custom.axis = 1
  const offset = [x - sx * unit, z - sz * unit]
  const lots = {}
  const high = opts.height > 1 && r() < 0.23 ? opts.height - 1 : opts.height
  const missing = nx * nz === 4 && r() < 0.27 ? pick([1, 3], r) : -1
  for (let b = 0; b < nz; b++)
    for (let a = 0; a < nx; a++) {
      const index = a + b * nx
      if (missing === index) continue
      const k = diagonal ? sx + a - b + (sz + a + b) * SIDE : sx + a + (sz + b) * SIDE
      const ref = preset[96 + a + b * SIDE]
      const h = index === 0 ? high : Math.max(1, high - (r() < 0.62 ? 1 : 0))
      const layers = Array(h).fill('build'),
        rooms = {}
      if (h > 1 && index > 0 && r() < 0.24) layers[h - 1] = 'deck'
      for (let y = 0; y < h; y++)
        if (layers[y] === 'build') {
          rooms[y] =
            y === 0 && index === 0 && kind !== 'home'
              ? pick(kinds[kind], r)
              : (ref?.rooms?.[y] ?? pick(y ? [6, 7, 12, 14] : kinds[kind], r))
        }
      lots[k] = {
        h,
        kind: layers.at(-1),
        layers,
        look,
        custom,
        rooms,
        front,
        ...(diagonal ? { diagonal: true } : {}),
        ...(terrain && offset.some(Boolean) ? { offset } : {}),
      }
    }
  return lots
}

export function fillDistrict(base, map, polygon, settings = {}) {
  const opts = { ...districtDefaults, ...settings }
  const { w, d, left, back, heights, terrain } = map
  const { area, contains } = selection(map, polygon)
  const rng = random(opts.seed)
  const occupied = new Uint8Array(w * d)
  const slot = roomGrid(base.lots)
  const plots = []
  const step = terrain ? Math.max(1, Math.floor(Math.sqrt(w * d) / 110)) : unit
  const gap = opts.spacing
  const fraction = Math.min(100, Math.max(0, opts.diagonal)) / 100
  // Build two independent candidate lists. A diamond needs an even address
  // and a different clearance than an ordinary square, even at the same size.
  function* candidates(diagonal) {
    const small = envelope(1, 1, diagonal)
    const points = []
    const fits = (x, z, shape) =>
      diagonal
        ? shape.rows.every(([dz, a, b]) => contains(x + a, z + dz, b - a, 1))
        : contains(x + shape.left, z + shape.top, shape.right - shape.left, shape.bottom - shape.top)
    for (let z = terrain ? -small.top : unit; z + small.bottom <= d; z += step)
      for (let x = terrain ? -small.left : unit; x + small.right <= w; x += step) {
        if (!terrain && diagonal && ((x + z) / unit) % 2) continue
        if (fits(x, z, small)) points.push([x, z])
      }
    if (!opts.rows) shuffle(points, rng)
    else if (terrain && points.length) {
      const pitch = (opts.size === 'large' ? 3 * unit : 2 * unit) * (diagonal ? 2 : 1) + gap
      const primary = [],
        remaining = [],
        [ax, az] = points[0]
      const close = (v) => Math.abs(v - Math.round(v / pitch) * pitch) < step / 2 + 0.1
      for (const p of points) {
        if (close(p[0] - ax) && close(p[1] - az)) primary.push(p)
        else remaining.push(p)
      }
      if (primary.length > 36) shuffle(primary, rng)
      points.length = 0
      for (const p of primary) points.push(p)
      for (const p of remaining) points.push(p)
    }
    for (const [x, z] of points) {
      if (occupied[x + z * w]) continue
      const wide = rng() < 0.5 ? [2, 1] : [1, 2]
      const sizes =
        opts.size === 'small'
          ? [[1, 1]]
          : opts.size === 'large'
            ? [[2, 2]]
            : opts.size === 'medium'
              ? [wide, wide.slice().reverse()]
              : rng() < 0.45
                ? [[2, 2], wide, wide.slice().reverse(), [1, 1]]
                : rng() < 0.65
                  ? [wide, wide.slice().reverse(), [1, 1]]
                  : [[1, 1]]
      for (const [nx, nz] of sizes) {
        const shape = envelope(nx, nz, diagonal)
        if (shape !== small && !fits(x, z, shape)) continue
        let lo = Infinity,
          hi = -Infinity,
          valid = true
        scan: for (const [v, a, b] of shape.rows) {
          const k = (z + v) * w + x
          for (let j = k + a; j < k + b; j++) {
            lo = Math.min(lo, heights[j])
            hi = Math.max(hi, heights[j])
            if (occupied[j] || hi - lo > opts.rise) {
              valid = false
              break scan
            }
          }
        }
        if (!valid) continue
        const space = slot(x, z, shape, diagonal, terrain)
        if (!space) continue
        reserve(occupied, w, d, x, z, shape, gap)
        const [sx, sz] = space
        yield { x: x + left, z: z + back, nx, nz, sx, sz, terrain, diagonal }
        break
      }
    }
  }
  const sources = [candidates(false), candidates(true)]
  let angled = 0
  while (true) {
    const index = Number(Math.round((plots.length + 1) * fraction) > angled)
    let p = sources[index].next().value
    if (!p && fraction > 0 && fraction < 1) {
      // A tiny parcel can still have a usable site of the other kind.
      if (plots.length) break
      p = sources[1 - index].next().value
    }
    if (!p) break
    angled += Number(p.diagonal)
    plots.push(p)
  }
  // Each density prefix stays stable and has the requested proportion,
  // rounded to a whole house. Shuffle rows within each orientation only.
  if (opts.rows) {
    const groups = [false, true].map((flag) =>
      shuffle(
        plots.filter((p) => p.diagonal === flag),
        rng,
      ),
    )
    for (let i = 0; i < plots.length; i++) plots[i] = groups[Number(plots[i].diagonal)].pop()
  }
  orient(plots, map, opts)
  for (const p of plots) {
    const facing = opts.fronts?.[p.sx + p.sz * SIDE]
    if (Number.isInteger(facing) && facing >= 0 && facing <= 3) p.front = facing
  }
  const capacity = plots.length
  const count = capacity
    ? Math.max(1, Math.min(capacity, Math.round((capacity * opts.density) / 100)))
    : 0
  const lots = { ...base.lots }
  const state = { ...base, lots }
  let district = 0
  if (count) {
    const districts = {}
    for (const lot of Object.values(base.lots))
      if (lot.district) districts[lot.district] = base.districts[lot.district]
    while (districts[++district]) {}
    districts[district] = { points: polygon, roads: opts.roads }
    state.districts = districts
  }
  let coverage = 0
  plots.length = count
  for (const [i, p] of plots.entries()) {
    const building = buildPlot(p, opts, random(opts.seed + Math.imul(i + 1, 34567)))
    if (district) for (const lot of Object.values(building)) lot.district = district
    coverage += Object.keys(building).length * unit * unit * (p.diagonal ? 2 : 1)
    Object.assign(lots, building)
  }
  return {
    state,
    stats: { area, coverage, capacity, count, plots, angled: plots.filter((p) => p.diagonal).length },
  }
}
