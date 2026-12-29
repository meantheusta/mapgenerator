import { bridgeFrame } from './skybridge.js'
import { styleFloor, traditions } from './traditions.js'
import { N, H } from './world.js'
import { SIDE, links, roomTurn } from './grid.js'
import { layer, looks } from './town.js'
import { roomType } from './rooms.js'
import { design } from './styles.js'
import { isFlower, POST, isRail, CROWN, BRACKET, POT } from './details.js'
import { lookup, names, roofBlock } from './pack-layout.js'

// Sponge v2 / Java. A grid cell in the modeller measures half a metre.
// Sample the shell at block scale, then rebuild navigable details from
// the floor plan. These states do not depend on the browser's ZIP.
const width = N / 2,
  height = H / 2,
  plane = width * width,
  stride = N * N
const index = Object.fromEntries([...names].map((n) => [n, n]))
const stone = 'stone_bricks',
  oak = 'oak_planks',
  trim = 'spruce_planks',
  log = 'dark_oak_log[axis=y]'
const glass = 'light_blue_stained_glass'
const lantern = (hanging) => 'lantern[hanging=' + hanging + ',waterlogged=false]'
const steps = (wood, facing) =>
  wood + '_stairs[facing=' + facing + ',half=bottom,shape=straight,waterlogged=false]'
const slab = (wood, type = 'bottom') => wood + '_slab[type=' + type + ',waterlogged=false]'
const dirs = ['south', 'east', 'north', 'west'],
  vectors = [
    [0, 1],
    [1, 0],
    [0, -1],
    [-1, 0],
  ]
const entries = ['north', 'west', 'south', 'east']
const offset = (x, y, z) => x + z * width + y * plane
function material(pattern, hex, finish, base) {
  if (finish) {
    const b = roofBlock(pattern, finish)
    if (b) return b
    hex = finish.hex
  }
  if (
    pattern === 0 ||
    pattern === 1 ||
    pattern === 3 ||
    pattern === 11 ||
    pattern === 20 ||
    pattern === 8 ||
    pattern === 12 ||
    pattern === 22 ||
    pattern === 62
  ) {
    const n = lookup(index, pattern, hex)
    if (n) return n
  }
  if (pattern === 2 || pattern === 5) {
    const wood = lookup(index, 2, hex)
    return wood + '[axis=y]'
  }
  if (pattern === 7) return glass
  if (pattern === 18) return trim
  if (pattern === 6 || pattern === 46) return 'oak_leaves[distance=1,persistent=true,waterlogged=false]'
  if (pattern === 10) return trim
  if (pattern === 4) return 'cobblestone'
  if (pattern === 0) return 'white_terracotta'
  if (pattern === 23) return 'hay_block[axis=y]'
  if (
    pattern === 9 ||
    pattern === 38 ||
    pattern === CROWN ||
    pattern === BRACKET ||
    pattern === POT ||
    pattern === 42
  )
    return null
  if (pattern === POST || isRail(pattern)) return 'spruce_fence'
  if (pattern === 63) return 'spruce_planks'
  if (pattern === 31) return 'birch_log[axis=y]'
  if (pattern === 17) return 'shroomlight'
  return base
}
function priority(t, finish) {
  if (finish) return 60
  if (t === 7) return 49
  if (t === 18) return 48
  if (t === 2 || t === 31) return 36
  if (t === POST || isRail(t)) return 34
  if (t === 6 || t === 46) return 32
  if (t === 5) return 29
  if (t === 13 || t === 14 || t === 15) return 25
  return 16
}
function door(facing, half, hinge) {
  return (
    'spruce_door[facing=' + facing + ',half=' + half + ',hinge=' + hinge + ',open=false,powered=false]'
  )
}
export function schematicVolume(world, base) {
  const {
    data,
    top,
    patterns,
    palette,
    finishes,
    layout: { lots, seed, doorways },
    spans,
    flights,
    ramps,
  } = world
  const out = new Array(plane * height),
    lights = new Set(),
    plants = new Map(),
    peaks = new Map()
  const at = (x, y, z) =>
    x >= 0 && x < width && z >= 0 && z < width && y >= 0 && y < height ? out[offset(x, y, z)] : null
  function put(x, y, z, state) {
    if (x >= 0 && x < width && z >= 0 && z < width && y >= 0 && y < height) out[offset(x, y, z)] = state
  }
  const ids = palette.map((hex, i) => (i ? material(patterns[i], hex, finishes[i], base[i]) : null))
  const weights = patterns.map((p, i) => priority(p, finishes[i]))
  for (let z = 0; z < width; z++)
    for (let x = 0; x < width; x++) {
      const start = x * 2 + z * 2 * N
      const stop = Math.max(top[start], top[start + 1], top[start + N], top[start + N + 1]) >> 1
      for (let y = 0; y <= stop; y++) {
        let best = 0,
          score = 0,
          mask = 0
        const dest = offset(x, y, z)
        for (let dy = 0; dy < 2; dy++)
          for (let dz = 0; dz < 2; dz++)
            for (let dx = 0; dx < 2; dx++) {
              const mat = data[start + dx + dz * N + (y * 2 + dy) * stride]
              if (!mat) continue
              const t = patterns[mat]
              if (t === 9 || t === 38) {
                lights.add(dest)
                continue
              }
              if (isFlower(t)) {
                plants.set(dest, ids[mat])
                continue
              }
              if (!ids[mat]) continue
              if (finishes[mat]) mask |= 1 << (dx + 2 * dz + 4 * dy)
              const value = weights[mat] + dy
              if (value > score) {
                best = mat
                score = value
              }
            }
        if (!best) continue
        out[dest] = ids[best]
        if (finishes[best]) peaks.set(dest, mask)
      }
    }
  // Reconstruct half-height eaves and stair profiles directly from the
  // occupied lower and upper quadrants. Keep vertical backing intact.
  for (const [k, mask] of peaks) {
    if (out[k + plane]) continue
    const block = out[k]
    const wood = block.endsWith('_planks')
      ? block.slice(0, -7)
      : {
          deepslate_tiles: 'deepslate_tile',
          deepslate_bricks: 'deepslate_brick',
          stone_bricks: 'stone_brick',
          sandstone: 'sandstone',
          mud_bricks: 'mud_brick',
          cobblestone: 'cobblestone',
          cut_copper: 'cut_copper',
          oxidized_cut_copper: 'oxidized_cut_copper',
          weathered_cut_copper: 'weathered_cut_copper',
          exposed_cut_copper: 'exposed_cut_copper',
        }[block]
    if (!wood) continue
    const upper = mask >> 4
    const facing = { 3: 'north', 12: 'south', 5: 'west', 10: 'east' }[upper]
    if (facing && (mask & 15) === 15) out[k] = steps(wood, facing)
    else if (!upper && mask === 15) out[k] = slab(wood)
    else if (mask === 255) {
      const neighbors = [width, 1, -width, -1].filter((d) => peaks.has(k + d + plane))
      if (neighbors.length === 1)
        out[k] = steps(wood, dirs[[width, 1, -width, -1].indexOf(neighbors[0])])
    }
  }
  for (const [k, plant] of plants) {
    if (out[k] && !out[k].startsWith('oak_leaves')) continue
    let i = out[k] ? k + plane : k
    if (out[i] || !out[i - plane]) continue
    if (out[i - plane].startsWith('oak_leaves')) {
      out[i - plane] = 'grass_block[snowy=false]'
      out[i] = plant
    } else if (!out[i - plane].includes('fence')) out[i] = 'potted_' + plant
  }
  const origin = (k) => [(k % SIDE) * 8, Math.floor(k / SIDE) * 8]
  function points(key, u, v) {
    const [x, z] = origin(key)
    if (!lots[key].diagonal) return [[x + u, z + v]]
    return [
      [x + 3 + u - v, z - 3 + u + v],
      [x + 4 + u - v, z - 3 + u + v],
    ]
  }
  function edge(face, q, a) {
    return face === 0 ? [q, 7 - a] : face === 1 ? [7 - a, q] : face === 2 ? [q, a] : [a, q]
  }
  function line(key, face, q, a) {
    return points(key, ...edge(face, q, a))
  }
  function clear(x, y, z, n) {
    for (let j = 1; j <= n; j++) {
      put(x, y + j, z, null)
      lights.delete(offset(x, y + j, z))
    }
  }
  const rooms = []
  const flightSet = new Set(flights)
  for (const str of Object.keys(lots)) {
    const key = Number(str),
      lot = lots[key],
      style = design(looks[lot.look], lot.custom)
    const [ox, oz] = origin(key)
    for (let level = 0; level < lot.h; level++) {
      const y = level * 6
      if (layer(lot, level) !== 'build' || spans?.get(key)?.floor === level) continue
      const up = flightSet.has(key + level * SIDE * SIDE),
        down = level > 0 && flightSet.has(key + (level - 1) * SIDE * SIDE)
      const type = roomType(lot, key, level, seed)
      const around = links(lots, key).map((n) => layer(lots[n], level))
      const margin = around.map((a) => (a || (level && style.depth > 0) ? 1 : 2))
      // Keep windows, load-bearing walls and exterior details. Replace
      // miniature furniture in the clear interior with usable Java blocks.
      for (let u = margin[3]; u < 8 - margin[1]; u++)
        for (let v = margin[2]; v < 8 - margin[0]; v++) {
          for (const [x, z] of points(key, u, v)) {
            clear(x, y, z, 4)
            const t = styleFloor(lot, level)
            const floor = [
              oak,
              'spruce_planks',
              'birch_planks',
              oak,
              'terracotta',
              'deepslate_bricks',
              'smooth_quartz',
              (x + z) % 2 ? 'black_wool' : 'sandstone',
              'blue_glazed_terracotta',
              oak,
              'orange_glazed_terracotta',
              'prismarine_bricks',
            ][t]
            put(x, y, z, floor)
            if (!up || roomTurn(u, v, (4 - (lot.front || 0)) % 4, 7)[0] > 3) put(x, y + 5, z, trim)
          }
        }
      for (let f = 0; f < 4; f++) {
        if (around[f] !== 'build') continue
        for (let q = 3; q <= 4; q++)
          for (let a = 0; a < 3; a++)
            for (const [x, z] of line(key, f, q, a)) {
              put(x, y, z, oak)
              clear(x, y, z, 3)
            }
      }
      rooms.push({ key, level, y, ox, oz, up, down, type, lot })
    }
  }
  for (const { key, y, ox, oz, up, down, type, lot, level } of rooms) {
    const variant = lot.arrangements?.[level] ?? (lot.custom?.variant || 0) % 6
    const stairwell = up || down
    // Match furnish()'s two mirrors and transposition. Stair landings only
    // exchange the two free corners. Transform block states with positions.
    const flipX = !stairwell && variant % 2
    const flipZ = stairwell ? variant % 2 : variant >= 4
    const transpose = !stairwell && (variant === 2 || variant === 3)
    const orient = (x, z) => {
      if (flipX) x = 7 - x
      if (flipZ) z = 7 - z
      if (transpose) [x, z] = [z, x]
      return roomTurn(x, z, lot.front, 7)
    }
    const set = (x, h, z, b) => {
      const [a, c] = orient(x, z)
      b = b.replace(/facing=(north|west|south|east)/, (_, name) => {
        const [dx, dz] = vectors[dirs.indexOf(name)]
        const [u, v] = orient(x + dx, z + dz)
        return 'facing=' + dirs[vectors.findIndex(([p, q]) => u - a === p && v - c === q)]
      })
      put(ox + a, y + h, oz + c, b)
    }
    const chair = steps('spruce', 'east')
    const color = [
      'red',
      'red',
      'blue',
      'lime',
      'cyan',
      'yellow',
      'purple',
      'pink',
      'white',
      'gray',
      'light_blue',
      'red',
    ][lot.textiles?.[level] || 0]
    const shelf = (x, z) => {
      for (let j = 1; j <= 3; j++) set(x, j, z, 'bookshelf')
      set(x, 4, z, slab('spruce'))
    }
    const barrel = 'barrel[facing=up,open=false]'
    const oven = 'furnace[facing=south,lit=false]'
    const desk = slab('oak', 'top')
    // The centre lanes always stay clear of furniture. Desks and chairs
    // use the two corners opposite the stairwell.
    if (type !== 16) {
      set(4, 1, 4, color + '_carpet')
      set(4, 1, 3, color + '_carpet')
      set(4, 5, 4, trim)
      set(4, 4, 4, lantern(true))
      const stack = (x, z, ...items) => items.forEach((b, i) => set(x, i + 1, z, b))
      const seat = steps('spruce', 'west')
      const light = lantern(false)
      const table = slab('dark_oak', 'top')
      const crown = slab('dark_oak')
      const flower = [
        'potted_poppy',
        'potted_blue_orchid',
        'potted_fern',
        'potted_allium',
        'potted_dandelion',
        'potted_azure_bluet',
      ][variant]
      if (!stairwell) {
        for (const z of [3, 4]) set(3, 1, z, color + '_carpet')
        for (const x of [2, 5]) for (const z of [2, 5]) set(x, 5, z, 'stripped_spruce_log[axis=y]')
      }
      // Functional blocks rather than decorative substitutes. Every room
      // keeps its identifying equipment even with a staircase on the left.
      switch (type) {
        case 0:
          stack(5, 2, oven, 'bricks', crown)
          stack(5, 5, seat)
          break
        case 1:
          stack(5, 2, 'smoker[facing=south,lit=false]', oven, 'bricks', crown)
          stack(5, 5, barrel, 'cake[bites=0]')
          break
        case 2:
          stack(5, 2, table, flower)
          stack(5, 5, table, 'cake[bites=0]')
          break
        case 3:
          shelf(5, 2)
          stack(5, 5, 'lectern[facing=west,has_book=false,powered=false]')
          break
        case 4:
          stack(5, 2, 'crafting_table')
          stack(5, 5, 'smithing_table', light)
          break
        case 5:
          stack(5, 2, 'moss_block', 'flowering_azalea')
          stack(5, 5, oak, 'potted_azalea_bush')
          break
        case 6:
        case 14:
          stack(5, 2, color + '_bed[facing=north,occupied=false,part=head]')
          stack(5, 3, color + '_bed[facing=north,occupied=false,part=foot]')
          stack(5, 5, type === 6 ? barrel : 'bookshelf', type === 6 ? light : 'potted_red_mushroom')
          break
        case 7:
          stack(5, 2, 'cartography_table', light)
          stack(5, 5, desk, flower)
          break
        case 8:
          stack(5, 2, 'enchanting_table')
          stack(5, 5, barrel, 'brewing_stand[has_bottle_0=false,has_bottle_1=false,has_bottle_2=false]')
          break
        case 9:
          stack(5, 2, 'blast_furnace[facing=south,lit=false]', 'bricks', 'bricks', slab('brick'))
          stack(5, 5, 'anvil[facing=south]')
          break
        case 10:
          stack(5, 2, barrel, barrel, barrel, crown)
          stack(5, 5, 'hay_block[axis=y]', barrel)
          break
        case 11:
          stack(5, 2, oven, 'bricks', slab('brick'))
          stack(5, 5, barrel, 'cake[bites=0]')
          break
        case 12:
          stack(5, 2, 'water_cauldron[level=3]')
          stack(5, 5, 'smooth_quartz', flower)
          break
        case 13:
          stack(5, 2, 'jukebox[has_record=false]')
          stack(5, 5, 'note_block')
          break
        case 15:
          stack(5, 2, steps('dark_oak', 'north'))
          stack(5, 5, 'chiseled_stone_bricks', light)
          set(5, 4, 2, 'gold_block')
          break
      }
      if (!stairwell) {
        if ([3, 7, 8, 13].includes(type)) shelf(2, 2)
        else
          stack(
            2,
            2,
            [
              chair,
              'water_cauldron[level=2]',
              chair,
              null,
              'stonecutter[facing=east]',
              'moss_block',
              desk,
              null,
              null,
              'smithing_table',
              barrel,
              'hay_block[axis=y]',
              'water_cauldron[level=3]',
              null,
              'note_block',
              chair,
            ][type],
          )
        if ([5, 6].includes(type)) set(2, 2, 2, flower)
        if (type === 3) stack(2, 5, table, light)
        else if ([5, 12, 14].includes(type)) stack(2, 5, desk, flower)
        else if ([0, 2, 7, 15].includes(type)) stack(2, 5, chair)
        else stack(2, 5, barrel, type === 11 ? 'cake[bites=0]' : light)
      }
    } else set(4, 5, 4, 'shroomlight')
  }
  // Two three-step flights and a two-block turning landing fit inside
  // the clear 4x4 core. Stacked flights use the same opening on every floor.
  for (const { up, ox, oz, y, lot } of rooms)
    if (up) {
      for (const u of [2, 3])
        for (let v = 2; v <= 5; v++) {
          const [a, b] = roomTurn(u, v, lot.front, 7)
          const x = ox + a,
            z = oz + b
          const rise = v === 2 ? 3 : u === 2 ? 6 - v : v + 1
          clear(x, y, z, Math.min(6, rise + 2))
          put(
            x,
            y + rise,
            z,
            v === 2 ? trim : steps('oak', entries[((u === 2 ? 0 : 2) + (lot.front || 0)) % 4]),
          )
          clear(x, y + rise, z, 2)
          if (u === 2) put(x, y + 6, z, oak)
          else if (v === 2) put(x, y + 6, z, null)
        }
    }
  for (const { key, turn, tall, level } of ramps.values()) {
    const y = level * 6
    const lot = lots[key],
      style = design(looks[lot.look], lot.custom)
    const mode = style.stairStyle || (style.desert ? 2 : 1)
    const masonry = mode === 2
    const stair = masonry ? (style.desert ? 'sandstone' : 'stone_brick') : 'spruce'
    const deck = masonry ? (style.desert ? 'sandstone' : stone) : trim
    if (mode >= 4) {
      for (let a = 0; a < 8; a++) {
        const rise = tall ? Math.min(6, 7 - a) : 0
        for (let q = 3; q <= (mode === 5 ? 3 : 4); q++)
          for (const [x, z] of line(key, turn, q, a)) {
            clear(x, y + rise, z, 3)
            put(x, y + rise, z, tall && a > 0 && a < 7 ? steps('oak', dirs[turn]) : tall ? oak : stone)
            if (tall && rise > 0 && a === 0) for (let h = 0; h < rise; h++) put(x, y + h, z, log)
          }
        if (tall || a <= 2)
          for (const q of mode === 5 ? [4] : [2, 5])
            for (const [x, z] of line(key, turn, q, a)) {
              if (tall && (a === 0 || a === 5))
                for (let h = 0; h < rise; h++) put(x, y + h, z, h ? log : stone)
              put(x, y + rise, z, trim)
              put(x, y + rise + 1, z, 'spruce_fence')
              if (a === 0 || a === (tall ? 7 : 2)) put(x, y + rise + 2, z, lantern(false))
            }
      }
      continue
    }
    for (let a = 0; a < 8; a++)
      for (let q = 2; q < 6; q++) {
        const rise = tall ? Math.min(6, 7 - a) : 0
        const edge = q === 2 || q === 5
        for (const [x, z] of line(key, turn, q, a)) {
          clear(x, y + rise, z, 3)
          const inclined = tall && a > 0 && a < 7
          put(x, y + rise, z, inclined ? steps(stair, dirs[turn]) : tall ? deck : stone)
          if (!edge) continue
          if (tall && [0, 3, 6].includes(a))
            for (let j = 0; j < rise; j++) put(x, y + j, z, j === 0 ? stone : masonry ? deck : log)
          if (a === 0 || a === (tall ? 7 : 2)) {
            put(x, y + rise, z, deck)
            put(x, y + rise + 1, z, masonry ? deck : 'spruce_fence')
            put(x, y + rise + 2, z, lantern(false))
          } else if (tall && mode !== 3) {
            put(x, y + rise, z, deck)
            put(x, y + rise + 1, z, masonry ? slab(stair) : 'spruce_fence')
          }
        }
      }
  }
  // Door openings are explicit, not inferred from wood colours. Restore
  // a full supporting threshold, two hinges and two matching upper halves.
  for (const { key, face, margin, level, isDoor, openAir } of doorways) {
    const y = level * 6,
      limit = margin >> 1
    const tilted = lots[key].diagonal
    if (!tilted)
      for (const q of [3, 4]) {
        for (let a = limit; a >= (isDoor && openAir ? -2 : 0); a--)
          for (const [x, z] of line(key, face, q, a)) {
            put(x, y, z, level ? oak : stone)
            clear(x, y, z, 3)
            if (a === -2 && isDoor && openAir) put(x, y, z, steps('stone_brick', entries[face]))
          }
      }
    let pair = [...line(key, face, 3, limit), ...line(key, face, 4, limit)]
    if (tilted) {
      // A diagonal facade needs a short cardinal reveal for a hinged pair.
      const [ox, oz] = origin(key)
      // Turn the full reveal around the room, not just the door state.
      const at = (u, depth) => {
        const [a, b] = roomTurn(u, 7 - limit + depth, face, 7)
        return [ox + a, oz + b]
      }
      const left = limit - 1
      pair = [at(left, 0), at(left + 1, 0)]
      if (face === 1 || face === 2) pair.reverse()
      const reach = isDoor && openAir ? 3 : 1
      for (const q of [left, left + 1]) {
        for (let a = -1; a <= reach; a++) {
          const [x, z] = at(q, a)
          put(x, y, z, a === 3 ? steps('stone_brick', entries[face]) : level ? oak : stone)
          clear(x, y, z, 3)
        }
      }
      for (const q of [left - 1, left + 2]) {
        const [x, z] = at(q, 0)
        for (let j = 0; j <= 4; j++) put(x, y + j, z, j ? log : stone)
        if (!level) {
          const [u, v] = at(q, 1)
          put(u, y + 2, v, slab('dark_oak', 'top'))
          put(u, y + 3, v, lantern(false))
        }
      }
    }
    for (const [j, [x, z]] of pair.entries()) {
      const facing = entries[face]
      const left = facing === 'north' || facing === 'east'
      const hinge = Boolean(j) !== left ? 'left' : 'right'
      put(x, y, z, level ? oak : stone)
      put(x, y + 1, z, door(facing, 'lower', hinge))
      put(x, y + 2, z, door(facing, 'upper', hinge))
      put(x, y + 3, z, glass)
      put(x, y + 4, z, trim)
    }
  }
  for (const [key, { floor, axis }] of spans || []) {
    const lot = lots[key]
    const frame = bridgeFrame(design(looks[lot.look], lot.custom), traditions[lot.look])
    const beam = frame.block ?? material(1, frame.timber)
    const upright = frame.block ?? material(2, frame.timber)
    const rail = frame.block ?? beam.replace('_planks', '_fence')
    for (let u = 0; u < 8; u++)
      for (let v = 2; v <= 5; v++)
        for (const [x, z] of points(key, axis ? u : v, axis ? v : u)) {
          const y = floor * 6
          put(x, y, z, v === 2 || v === 5 ? beam : oak)
          clear(x, y, z, 4)
          if (v === 2 || v === 5) {
            if (u === 0 || u === 7) for (let h = 1; h <= 4; h++) put(x, y + h, z, upright)
            else {
              put(x, y + 1, z, rail)
              if (u === 2 || u === 5) put(x, y + 4, z, lantern(true))
            }
            put(x, y + 5, z, beam)
          }
        }
  }
  // Use only lamps supported by a full face. A wall bracket becomes a
  // top slab instead of a metre-wide glowing cube sandwiched in stone.
  for (const k of lights) {
    const x = k % width,
      z = Math.floor(k / width) % width,
      y = Math.floor(k / plane)
    if (out[k] && !out[k].includes('fence')) continue
    if (y < 1) continue
    const below = out[k - plane],
      above = out[k + plane]
    const sturdy = (b) =>
      b && !/door|flower|potted|lantern|carpet|leaves|stairs|slab|daisy|poppy|dandelion/.test(b)
    if (sturdy(above)) out[k] = lantern(true)
    else if (sturdy(below)) out[k] = lantern(false)
    else if (!below && vectors.some(([dx, dz]) => sturdy(at(x + dx, y - 1, z + dz)))) {
      out[k - plane] = slab('dark_oak', 'top')
      out[k] = lantern(false)
    }
  }
  let xmin = width,
    xmax = -1,
    zmin = width,
    zmax = -1,
    ymax = -1
  for (let k = 0; k < out.length; k++) {
    if (!out[k]) continue
    const x = k % width,
      z = Math.floor(k / width) % width,
      y = Math.floor(k / plane)
    if (out[k].endsWith('_fence')) {
      const sides = vectors.map(([a, b], n) => {
        const v = at(x + a, y, z + b)
        return dirs[n] + '=' + !!(v && !/lantern|carpet|potted|flower|door/.test(v))
      })
      out[k] += '[' + sides.join(',') + ',waterlogged=false]'
    }
    xmin = Math.min(xmin, x)
    xmax = Math.max(xmax, x)
    zmin = Math.min(zmin, z)
    zmax = Math.max(zmax, z)
    ymax = y
  }
  if (ymax < 0) throw Error('empty')
  const w = xmax - xmin + 1,
    d = zmax - zmin + 1,
    h = ymax + 1
  const paletteIds = new Map([['air', 0]]),
    voxels = new Uint16Array(w * h * d)
  let count = 0,
    i = 0
  for (let y = 0; y < h; y++)
    for (let z = zmin; z <= zmax; z++)
      for (let x = xmin; x <= xmax; x++) {
        const state = at(x, y, z)
        if (state) {
          if (!paletteIds.has(state)) paletteIds.set(state, paletteIds.size)
          voxels[i] = paletteIds.get(state)
          count++
        }
        i++
      }
  return {
    names: [...paletteIds.keys()].map((n) => 'minecraft:' + n),
    voxels,
    count,
    w,
    h,
    d,
    xmin,
    zmin,
  }
}
export function varints(ids) {
  const data = new Uint8Array(ids.length * 3)
  let n = 0
  for (let value of ids) {
    while (value >= 128) {
      data[n++] = (value & 127) | 128
      value >>>= 7
    }
    data[n++] = value
  }
  return data.slice(0, n)
}

// Extend only the footprint of structural blocks. Leave gardens, courtyards
// and the gap between separate houses transparent to WorldEdit's //paste -a.
export function foundation(model, depth = 0) {
  if (![0, 2, 4, 8].includes(depth)) throw new RangeError('foundation')
  if (!depth) return model
  const { w, d, h, voxels: source } = model
  const names = model.names.slice()
  const id = (name) => {
    const full = 'minecraft:' + name
    const i = names.indexOf(full)
    return i < 0 ? names.push(full) - 1 : i
  }
  const cap = id('stone_bricks'),
    base = id('cobblestone')
  const stride = w * d
  const voxels = new Uint16Array(stride * (h + depth))
  voxels.set(source, depth * stride)
  let count = model.count
  for (let k = 0; k < stride; k++) {
    const block = names[source[k]]
    if (
      !source[k] ||
      /leaves|grass_block|potted|flower|carpet|poppy|daisy|dandelion|lantern|moss_block/.test(block)
    )
      continue
    for (let y = 0; y < depth; y++) voxels[k + y * stride] = y + 2 >= depth ? cap : base
    count += depth
  }
  return { ...model, names, voxels, count, h: h + depth }
}

// Add only the visible street blocks, after foundations have been built.
// Absolute X/Z here are Java grid coordinates, not half-cell model indices.
export function paveVolume(model, cells, depth = 0) {
  if (!cells?.size) return model
  const { xmin: left, zmin: back, w: oldW, d: oldD, h } = model
  let xmin = left,
    zmin = back,
    xmax = left + oldW - 1,
    zmax = back + oldD - 1
  for (const i of cells.keys()) {
    const x = i % width,
      z = Math.floor(i / width)
    xmin = Math.min(xmin, x)
    zmin = Math.min(zmin, z)
    xmax = Math.max(xmax, x)
    zmax = Math.max(zmax, z)
  }
  const w = xmax - xmin + 1,
    d = zmax - zmin + 1
  const voxels = new Uint16Array(w * d * h)
  for (let y = 0; y < h; y++)
    for (let z = 0; z < oldD; z++) {
      const row = (y * oldD + z) * oldW
      voxels.set(model.voxels.subarray(row, row + oldW), (y * d + z + back - zmin) * w + left - xmin)
    }
  const names = model.names.slice()
  const ids = new Map(names.map((s, i) => [s, i]))
  let count = model.count
  for (const [i, block] of cells) {
    const x = (i % width) - xmin,
      z = Math.floor(i / width) - zmin
    const k = x + w * (z + d * depth)
    // Porches, low steps and supports always take priority over a path.
    if (voxels[k] || voxels[k + w * d] || voxels[k + 2 * w * d]) continue
    const name = 'minecraft:' + block
    if (!ids.has(name)) ids.set(name, names.push(name) - 1)
    voxels[k] = ids.get(name)
    count++
  }
  return { ...model, xmin, zmin, w, d, names, count, voxels }
}
