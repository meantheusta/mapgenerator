import { schematicVolume, varints, foundation, paveVolume } from './schematic.js'
import { N, H } from './world.js'
import { roofBlock } from './pack-layout.js'
import { isFlower, POST, RAIL_X, RAIL_Z, RAIL_CORNER, POT, CROWN, BRACKET } from './details.js'
// A scheme uses full blocks for the half-grid. Plant sprites over soil
// have real flower states. Potted plants use the Java combined state.
const blocks = {
  dark_oak_planks: '482f22',
  spruce_planks: '735334',
  oak_planks: 'a2824e',
  birch_planks: 'c5b479',
  jungle_planks: 'a07452',
  acacia_planks: 'a85732',
  cherry_planks: 'e3b2ac',
  mangrove_planks: '763531',
  stone_bricks: '7a797a',
  cobblestone: '858585',
  smooth_stone: '9e9e9e',
  sandstone: 'd9ce95',
  bricks: '9a5844',
  red_sandstone: 'ba6320',
  terracotta: '995e44',
  white_terracotta: 'd1b2a1',
  red_terracotta: '8e3c2f',
  mud_bricks: '89674f',
  polished_deepslate: '47474c',
  deepslate_bricks: '39393d',
  prismarine_bricks: '63ab9e',
  dark_prismarine: '345b4b',
  red_concrete: '8e2121',
  red_wool: 'b02e26',
  yellow_wool: 'f8c627',
  orange_wool: 'f07613',
  green_wool: '5a7729',
  lime_wool: '7dbd29',
  white_wool: 'ebecef',
  gray_wool: '414549',
  cyan_wool: '158991',
  light_blue_wool: '39b8d7',
  warped_planks: '2b6963',
  blue_wool: '35399d',
  light_blue_concrete: '2389c6',
  cyan_concrete: '157788',
  green_terracotta: '4c532a',
  smooth_quartz: 'eae5dd',
  brown_concrete: '603b1f',
  black_terracotta: '251710',
  cut_sandstone: 'dacd94',
}
const fixed = {
  344456: 'tinted_glass',
  '35434b': 'tinted_glass',
  fff1aa: 'glowstone',
  '77a142': 'moss_block',
  668838: 'moss_block',
  648236: 'moss_block',
  '50352a': 'dark_oak_planks',
  674632: 'spruce_planks',
  a4a5a9: 'stone_bricks',
  '84828a': 'cobblestone',
  e3c18d: 'cut_sandstone',
  e8cb97: 'sandstone',
  ebca93: 'sandstone',
  dfbd83: 'cut_sandstone',
  ffc162: 'glowstone',
  ffbd53: 'shroomlight',
  e69f4a: 'honeycomb_block',
  396037: 'moss_block',
  '5e8a43': 'moss_block',
  426834: 'moss_block',
  '5b8244': 'moss_block',
  ffd64f: 'gold_block',
  a5553c: 'bricks',
  989691: 'smooth_stone',
  777578: 'stone_bricks',
  794329: 'spruce_planks',
}
function nearest(hex) {
  if (fixed[hex]) return fixed[hex]
  let best = Infinity,
    block = ''
  for (const [name, value] of Object.entries(blocks)) {
    let score = 0
    for (let i = 0; i < 6; i += 2)
      score += (parseInt(hex.slice(i, i + 2), 16) - parseInt(value.slice(i, i + 2), 16)) ** 2
    if (score < best) {
      best = score
      block = name
    }
  }
  return block
}
const materials = {
  6: 'moss_block',
  11: 'cut_copper',
  23: 'hay_block',
  [POST]: 'spruce_log',
  [RAIL_X]: 'spruce_planks',
  [RAIL_Z]: 'spruce_planks',
  [RAIL_CORNER]: 'spruce_planks',
  [POT]: 'terracotta',
  [CROWN]: 'polished_deepslate',
  [BRACKET]: 'polished_deepslate',
  27: 'poppy',
  28: 'dandelion',
  29: 'oxeye_daisy',
  7: 'tinted_glass',
  9: 'glowstone',
  13: 'bookshelf',
  14: 'furnace',
  15: 'barrel',
  16: 'oak_planks',
  17: 'shroomlight',
  19: 'bricks',
  21: 'gold_ore',
  31: 'birch_wood',
  32: 'oak_planks',
  33: 'red_wool',
  34: 'orange_wool',
  38: 'glowstone',
  39: 'oak_planks',
  40: 'smooth_stone',
  41: 'white_wool',
  42: 'terracotta',
  43: 'stone_bricks',
  44: 'barrel',
  46: 'pink_wool',
  47: 'light_blue_concrete',
  51: 'light_blue_wool',
  53: 'orange_wool',
  54: 'prismarine_bricks',
  55: 'terracotta',
  56: 'smooth_quartz',
  57: 'deepslate_bricks',
  58: 'gray_wool',
  59: 'sandstone',
  60: 'oak_planks',
  63: 'barrel',
}
export function volume(world, bedrock, compact = false) {
  const { data, palette, top, patterns, finishes } = world
  const names = ['minecraft:air']
  function blockId(name) {
    if (!names.includes(name)) names.push(name)
    return names.indexOf(name)
  }
  const ids = palette.map((hex, i) => {
    if (!i) return 0
    const pattern = patterns[i]
    const finish = finishes?.[i]
    if (finish) hex = finish.hex
    let name = (finish && roofBlock(pattern, finish)) ?? materials[pattern] ?? nearest(hex)
    if (pattern === 2) name = parseInt(hex.slice(0, 2), 16) < 101 ? 'dark_oak_log' : 'spruce_log'
    if (pattern === 11 && parseInt(hex.slice(2, 4), 16) > parseInt(hex.slice(0, 2), 16))
      name = 'oxidized_cut_copper'
    return blockId('minecraft:' + name)
  })
  if (compact && world.layout)
    return schematicVolume(
      world,
      ids.map((id) => names[id].slice(10)),
    )
  let xmin = N,
    zmin = N,
    xmax = -1,
    zmax = -1,
    height = 0
  for (let k = 0; k < N * N; k++) {
    if (!top[k] && !data[k]) continue
    const x = k % N,
      z = Math.floor(k / N)
    xmin = Math.min(xmin, x)
    xmax = Math.max(xmax, x)
    zmin = Math.min(zmin, z)
    zmax = Math.max(zmax, z)
    height = Math.max(height, top[k] + 1)
  }
  if (!height) throw Error('empty')
  const w = xmax - xmin + 1,
    d = zmax - zmin + 1,
    h = height
  const voxels = new Uint8Array(w * h * d)
  let count = 0,
    p = 0
  for (let y = 0; y < h; y++)
    for (let z = zmin; z <= zmax; z++)
      for (let x = xmin; x <= xmax; x++) {
        const k = x + z * N + y * N * N
        let id = ids[data[k]]
        if (isFlower(patterns[data[k]]) && patterns[data[k - N * N]] !== 6) {
          const name = names[id].slice(10)
          id = blockId(bedrock ? 'minecraft:flower_pot' : 'minecraft:potted_' + name)
        }
        voxels[p++] = id
        if (id) count++
      }
  return { names, w, h, d, voxels, count }
}
// NBT tags are [type, payload]. Lists carry their element type even when empty.
const int = (n) => [3, n],
  short = (n) => [2, n],
  long = (n) => [4, BigInt(n)],
  str = (s) => [8, s],
  compound = (o) => [10, o]
const list = (type, items = []) => [9, [type, items]],
  vec = (x, y, z) => compound({ x: int(x), y: int(y), z: int(z) })
export function encode(root, name = '', little = false) {
  let bytes = new Uint8Array(65536),
    view = new DataView(bytes.buffer),
    offset = 0
  function reserve(n) {
    if (offset + n > bytes.length) {
      const b = new Uint8Array(Math.max(bytes.length * 2, offset + n))
      b.set(bytes)
      bytes = b
      view = new DataView(b.buffer)
    }
  }
  function u8(n) {
    reserve(1)
    bytes[offset++] = n
  }
  function i16(n) {
    reserve(2)
    view.setInt16(offset, n, little)
    offset += 2
  }
  function i32(n) {
    reserve(4)
    view.setInt32(offset, n, little)
    offset += 4
  }
  function i64(n) {
    reserve(8)
    view.setBigInt64(offset, n, little)
    offset += 8
  }
  const strings = new Map(),
    encoder = new TextEncoder()
  function string(s) {
    if (!strings.has(s)) strings.set(s, encoder.encode(s))
    const b = strings.get(s)
    i16(b.length)
    reserve(b.length)
    bytes.set(b, offset)
    offset += b.length
  }
  function payload(type, v) {
    switch (type) {
      case 2:
        i16(v)
        break
      case 3:
        i32(v)
        break
      case 4:
        i64(v)
        break
      case 7:
        i32(v.length)
        reserve(v.length)
        bytes.set(v, offset)
        offset += v.length
        break
      case 8:
        string(v)
        break
      case 9: {
        const [t, values] = v
        u8(t)
        i32(values.length)
        for (const entry of values) payload(t, entry)
        break
      }
      case 10:
        for (const [key, [t, value]] of Object.entries(v)) {
          u8(t)
          string(key)
          payload(t, value)
        }
        u8(0)
        break
      case 11:
        i32(v.length)
        for (const n of v) i32(n)
        break
      case 12:
        i32(v.length)
        for (const n of v) i64(n)
        break
      default:
        throw Error('NBT tag')
    }
  }
  u8(10)
  string(name)
  payload(10, root)
  return bytes.slice(0, offset)
}
const version = int(3465)
export async function minecraft(type, world, depth = 0, roads) {
  const model = foundation(
    volume(world, type === 'mcstructure', type === 'schem'),
    type === 'schem' ? depth : 0,
  )
  if (type === 'schem') {
    const paved = paveVolume(model, roads, depth)
    // Preserve the paste point of the unpaved house when a road expands
    // the bounding box to the south, north or west.
    const dx = (paved.xmin ?? 0) - (model.xmin ?? 0)
    const dz = (paved.zmin ?? 0) - (model.zmin ?? 0)
    return writeSchematic(paved, [0, 0, 0], [dx - Math.floor(model.w / 2), -depth, dz + 1 - model.d])
  }
  const { w, h, d, names, voxels, count } = model
  const size = list(3, [w, h, d]),
    palette = list(
      10,
      names.map((name) => ({ Name: str(name) })),
    )
  let bytes
  if (type === 'nbt') {
    const entries = {
      length: count,
      *[Symbol.iterator]() {
        for (let i = 0; i < voxels.length; i++)
          if (voxels[i])
            yield {
              pos: list(3, [i % w, Math.floor(i / (w * d)), Math.floor(i / w) % d]),
              state: int(voxels[i]),
            }
      },
    }
    bytes = encode({
      DataVersion: version,
      size,
      palette,
      blocks: list(10, entries),
      entities: list(10),
    })
  } else if (type === 'litematic') {
    const bits = Math.max(2, Math.ceil(Math.log2(names.length)))
    const packed = new BigUint64Array(Math.ceil((bits * voxels.length) / 64))
    for (let i = 0; i < voxels.length; i++) {
      if (!voxels[i]) continue
      const slot = Math.floor((i * bits) / 64),
        offset = (i * bits) % 64,
        n = BigInt(voxels[i])
      packed[slot] |= n << BigInt(offset)
      if (offset + bits > 64) packed[slot + 1] |= n >> BigInt(64 - offset)
    }
    const Size = vec(w, h, d),
      now = long(Date.now())
    const region = compound({
      Position: vec(0, 0, 0),
      Size,
      BlockStatePalette: palette,
      BlockStates: [12, packed],
      Entities: list(10),
      TileEntities: list(10),
      PendingBlockTicks: list(10),
      PendingFluidTicks: list(10),
    })
    const metadata = compound({
      Name: str('Voxel Atlas'),
      Author: str('Voxel Atlas'),
      Description: str(''),
      RegionCount: int(1),
      TimeCreated: now,
      TimeModified: now,
      TotalVolume: int(voxels.length),
      TotalBlocks: int(count),
      EnclosingSize: Size,
    })
    bytes = encode({
      Version: int(6),
      SubVersion: int(1),
      MinecraftDataVersion: version,
      Metadata: metadata,
      Regions: compound({ Village: region }),
    })
  } else if (type === 'mcstructure') {
    const order = new Uint8Array(voxels.length)
    for (let i = 0; i < voxels.length; i++)
      order[((i % w) * h + Math.floor(i / (w * d))) * d + (Math.floor(i / w) % d)] = voxels[i]
    const bedrock = names.map((name) => ({
      name: str(
        name
          .replace('minecraft:bricks', 'minecraft:brick_block')
          .replace('minecraft:stone_bricks', 'minecraft:stonebrick')
          .replace('minecraft:smooth_quartz', 'minecraft:quartz_block'),
      ),
      states: compound({}),
      version: int(18168865),
    }))
    const structure = compound({
      block_indices: list(9, [
        [3, order],
        [3, new Int8Array(order.length).fill(-1)],
      ]),
      entities: list(10),
      palette: compound({
        default: compound({ block_palette: list(10, bedrock), block_position_data: compound({}) }),
      }),
    })
    return encode(
      { format_version: int(1), size, structure, structure_world_origin: list(3, [0, 0, 0]) },
      '',
      true,
    )
  } else throw Error('format')
  return gzip(bytes)
}
export async function writeSchematic({ w, h, d, names, voxels, patchKind }, min, offset) {
  // Facing, half, hinge and stair shapes can require multi-byte IDs.
  const Palette = compound(Object.fromEntries(names.map((s, i) => [s, int(i)])))
  const bytes = encode(
    {
      Version: int(2),
      DataVersion: version,
      Width: short(w),
      Height: short(h),
      Length: short(d),
      Offset: [11, min],
      ...(patchKind ? { VoxelAtlasPatch: int(patchKind === 'overlay' ? 1 : 2) } : {}),
      // WorldEdit reads these as the vector from the paste origin to min.
      Metadata: compound({
        WEOffsetX: int(offset[0]),
        WEOffsetY: int(offset[1]),
        WEOffsetZ: int(offset[2]),
      }),
      PaletteMax: int(names.length),
      Palette,
      BlockData: [7, varints(voxels)],
      BlockEntities: list(10),
      Entities: list(10),
    },
    'Schematic',
  )
  return gzip(bytes)
}
async function gzip(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}
