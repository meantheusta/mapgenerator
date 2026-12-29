import { encode } from './minecraft.js'
import { varints } from './schematic.js'
// Remember byte spans so full-site exports can preserve NBT that isn't part of the editor.
const fields = new WeakMap()
const sources = new WeakMap()
const limit = 96 * 1024 * 1024
const bad = () => {
  throw Error('Не удалось прочитать .schem. Нужна схема Sponge v2 или v3 из WorldEdit.')
}
async function unpack(input) {
  if (input.byteLength > limit) throw Error('Размер файла превышает 96 МБ. Скопируйте меньший участок.')
  if (input[0] !== 31 || input[1] !== 139) return input
  const reader = new Blob([input]).stream().pipeThrough(new DecompressionStream('gzip')).getReader()
  let total = 0
  const chunks = []
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    total += value.length
    if (total > limit) {
      await reader.cancel()
      throw Error('Участок слишком большой после распаковки. Выделите меньшую область.')
    }
    chunks.push(value)
  }
  const out = new Uint8Array(total)
  let i = 0
  for (const chunk of chunks) {
    out.set(chunk, i)
    i += chunk.length
  }
  return out
}
function parse(input) {
  const view = new DataView(input.buffer, input.byteOffset, input.byteLength),
    text = new TextDecoder()
  let cursor = 0,
    budget = 1500000
  function take(n) {
    const pos = cursor
    if (n < 0 || (cursor += n) > input.length) bad()
    return pos
  }
  const next = () => view.getUint8(take(1)),
    i32 = () => view.getInt32(take(4))
  function name() {
    const n = view.getUint16(take(2)),
      p = take(n)
    return text.decode(input.subarray(p, p + n))
  }
  const allowed = new Set([
    'Schematic',
    'Blocks',
    'VoxelAtlasBuilt',
    'VoxelAtlasPatch',
    'Biomes',
    'PaletteMax',
    'Palette',
    'Data',
    'BlockData',
    'Width',
    'Height',
    'Length',
    'Version',
    'Offset',
    'Metadata',
    'WorldEdit',
    'Origin',
    'WEOffsetX',
    'WEOffsetY',
    'WEOffsetZ',
  ])
  const sizes = [0, 1, 2, 4, 8, 4, 8]
  function read(tag, key, depth) {
    if (depth > 32 || --budget < 0) bad()
    if (tag === 2) return view.getInt16(take(2))
    if (tag === 3) return i32()
    if (sizes[tag]) {
      take(sizes[tag])
      return
    }
    if (tag === 8) {
      take(view.getUint16(take(2)))
      return
    }
    if (tag === 7 || tag === 11 || tag === 12) {
      const len = i32(),
        lenBytes = len * (tag === 7 ? 1 : tag === 11 ? 4 : 8),
        p = take(lenBytes)
      if (key && tag === 7) return input.subarray(p, p + len)
      if (key && tag === 11 && len === 3) return [0, 4, 8].map((i) => view.getInt32(p + i))
      return
    }
    if (tag === 9) {
      const t = next(),
        len = i32()
      if (len < 0) bad()
      if (sizes[t]) take(len * sizes[t])
      else for (let j = 0; j < len; j++) read(t, null, depth + 1)
      return
    }
    if (tag === 10) {
      const obj = key ? Object.create(null) : null
      const spans = key && key !== 'Palette' ? new Map() : null
      if (spans) fields.set(obj, spans)
      for (let t = next(); t !== 0; t = next()) {
        const start = cursor - 1,
          n = name()
        if (key && (key === 'Palette' || allowed.has(n))) {
          if (Object.hasOwn(obj, n)) bad()
          obj[n] = read(t, n, depth + 1)
          spans?.set(n, [start, cursor])
        } else read(t, null, depth + 1)
      }
      return obj
    }
    bad()
  }
  if (next() !== 10) bad()
  name()
  const root = read(10, 'root', 0)
  return root.Schematic || root
}
const tree =
  /(_leaves|_log|_wood|_stem|_hyphae|_sapling|_roots|_vines|_flower|_tulip|_mushroom|_bush|_orchid|_coral|_coral_fan|_wall_torch|_carpet|_moss|_petals|_dripleaf|_dripleaf_stem|_seagrass)$/
const plants =
  /^(short_grass|tall_grass|grass|fern|large_fern|bush|grass_path_plant|dead_bush|snow|vine|lily_pad|dandelion|poppy|cornflower|oxeye_daisy|allium|azure_bluet|lily_of_the_valley|rose_bush|peony|lilac|sunflower|pink_petals|wildflowers|leaf_litter|sugar_cane|bamboo|cactus|kelp|kelp_plant|seagrass|cave_vines_plant|hanging_roots|glow_lichen|moss_carpet|melon_stem|pumpkin_stem|wheat|potatoes|carrots|beetroots|torch|pointed_dripstone|fire|azalea|flowering_azalea|red_mushroom_block|brown_mushroom_block|mushroom_stem|cocoa|spore_blossom|short_dry_grass|tall_dry_grass|firefly_bush|closed_eyeblossom|open_eyeblossom)$/
export const EMPTY = 0,
  SOIL = 1,
  PLANT = 2,
  WATER = 3,
  UNSAFE = 4
function type(state) {
  const id = state.split('[')[0].replace(/^minecraft:/, '')
  if (/^(air|cave_air|void_air|structure_void)$/.test(id)) return EMPTY
  if (id === 'water' || id === 'bubble_column') return WATER
  if (plants.test(id) || tree.test(id)) return PLANT
  // Refuse to replace storage, command blocks or other sensitive objects.
  if (
    /chest|barrel|shulker_box|furnace|smoker|hopper|spawner|sign$|banner$|command_block|structure_block|beacon|dispenser|dropper|brewing_stand|lectern|campfire|beehive|bee_nest|end_portal|bedrock|barrier|lava|crafter|jukebox|vault|decorated_pot|chiseled_bookshelf|_head$|_skull$|_bed$|end_gateway|jigsaw|sculk_sensor|sculk_shrieker/.test(
      id,
    )
  )
    return UNSAFE
  return SOIL
}
const vec = (v) =>
  Array.isArray(v) && v.length === 3 && v.every((n) => Number.isInteger(n) && Math.abs(n) < 61000000)
export async function readTerrain(bytes) {
  let tag, input
  try {
    input = await unpack(bytes)
    tag = parse(input)
  } catch (e) {
    if (e.message?.includes('участ') || e.message?.includes('область')) throw e
    bad()
  }
  const { Width: w, Length: d, Height: h, Version: v, Metadata: meta, Offset: off } = tag
  if (v !== 2 && v !== 3) bad()
  if (![w, h, d].every((n) => Number.isInteger(n) && n > 0)) bad()
  const n = w * d * h
  if (w > 768 || d > 768 || h > 1024 || n > 33554432)
    throw Error('Выделите меньшую область. Максимум 768 × 768 в плане и 32 млн блоков.')
  const blocks = v === 3 ? tag.Blocks : tag,
    buf = v === 3 ? blocks?.Data : blocks?.BlockData
  if (!(buf instanceof Uint8Array) || !blocks?.Palette || buf.length < n) bad()
  const names = []
  for (const [name, id] of Object.entries(blocks.Palette)) {
    if (!Number.isInteger(id) || id < 0 || id > 65535 || names[id] !== undefined || !name) bad()
    names[id] = name
  }
  const kinds = names.map(type)
  const voxels = names.length <= 256 ? new Uint8Array(n) : new Uint16Array(n)
  const ground = new Int16Array(w * d).fill(-1),
    top = new Int16Array(w * d).fill(-1)
  let pos = 0
  for (let k = 0; k < n; k++) {
    let id = 0,
      b,
      j = 0
    do {
      if (pos >= buf.length || j >= 21) bad()
      b = buf[pos++]
      id |= (b & 127) << j
      j += 7
    } while (b & 128)
    if (kinds[id] === undefined) bad()
    voxels[k] = id
    if (kinds[id] === EMPTY) continue
    const c = k % (w * d),
      y = (k / (w * d)) | 0
    top[c] = y
    if (kinds[id] !== PLANT) ground[c] = y
  }
  if (pos !== buf.length) bad()
  const previous =
    v === 2 ? [meta?.WEOffsetX, meta?.WEOffsetY, meta?.WEOffsetZ] : meta?.WorldEdit?.Origin
  const known = vec(off) && vec(previous)
  // v2 Offset is absolute min. v3 Offset is relative to the copy position.
  const delta = v === 3 ? off : previous
  const min = known ? (v === 2 ? off : off.map((a, i) => a + previous[i])) : [0, 0, 0]
  if (!vec(min)) bad()
  const terrain = {
    w,
    h,
    d,
    v,
    voxels,
    names,
    kinds,
    ground,
    top,
    min,
    delta: vec(delta) ? delta : [0, 0, 0],
    known,
    built: tag.VoxelAtlasBuilt === 1,
    patchKind: tag.VoxelAtlasPatch === 1 ? 'overlay' : tag.VoxelAtlasPatch === 2 ? 'exact' : null,
    relative: vec(delta),
  }
  sources.set(terrain, { input, tag, blocks })
  return terrain
}
// The full export stays in the source format. Never resample a height map back into
// a flat volume. Keep caves, untouched block states, containers, and copy origin.
export async function fullTerrain(t, patch, hasHouses = false) {
  const { input, tag, blocks } = sources.get(t)
  const stride = t.w * t.d,
    height = Math.max(t.h, (patch?.max ?? -1) + 1)
  if (height > 1024 || height * stride > 33554432)
    throw Error('Для полного участка слишком большой объём. Скачайте только изменения.')
  const parts = [],
    replacements = []
  function replace(parent, key, tag) {
    const span = fields.get(parent)?.get(key)
    if (!span) throw Error('Нет поля ' + key + ' в схеме')
    replacements.push([...span, encode({ [key]: tag }).subarray(3, -1)])
  }
  if (patch) {
    const names = t.names.slice(),
      ids = new Map()
    names.forEach((s, i) => ids.set(s, i))
    function id(name) {
      if (!ids.has(name)) {
        if (names.length >= 65536) throw Error('Переполнена палитра участка.')
        ids.set(name, names.length)
        names.push(name)
      }
      return ids.get(name)
    }
    const voxels = new Uint16Array(height * stride)
    voxels.set(t.voxels)
    if (height > t.h) {
      voxels.fill(id('minecraft:air'), t.voxels.length)
      replace(tag, 'Height', [2, height])
      // Sponge v3 biomes are a volume in the same XZY order. Carry the last layer up.
      if (t.v === 3 && tag.Biomes?.Data instanceof Uint8Array) {
        const data = tag.Biomes.Data
        let p = data.length
        for (let i = 0; i < stride; i++) {
          if (--p < 0) bad()
          while (p > 0 && data[p - 1] & 128) p--
        }
        const biomes = new Uint8Array(data.length + (height - t.h) * (data.length - p))
        biomes.set(data)
        for (let i = data.length; i < biomes.length; i += data.length - p)
          biomes.set(data.subarray(p), i)
        replace(tag.Biomes, 'Data', [7, biomes])
      }
    }
    const changes = patch.changes
    for (let i = 0; i < changes.length; i += 3)
      voxels[changes[i] + changes[i + 1] * stride] = id(patch.names[changes[i + 2]])
    const palette = Object.create(null)
    for (const [name, index] of ids) palette[name] = [3, index]
    if (hasHouses && !tag.VoxelAtlasBuilt) {
      // A nonessential marker prevents duplicating the current project on a reimport.
      const p = fields.get(tag).get('Height')[1]
      replacements.push([p, p, encode({ VoxelAtlasBuilt: [3, 1] }).subarray(3, -1)])
    }
    replace(blocks, 'Palette', [10, palette])
    if (tag.PaletteMax !== undefined) replace(tag, 'PaletteMax', [3, names.length])
    replace(blocks, t.v === 3 ? 'Data' : 'BlockData', [7, varints(voxels)])
  }
  let p = 0
  for (const [a, b, bytes] of replacements.sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
    parts.push(input.subarray(p, a), bytes)
    p = b
  }
  parts.push(input.subarray(p))
  const stream = new Blob(parts).stream().pipeThrough(new CompressionStream('gzip'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}
