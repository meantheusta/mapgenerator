// Logical surface IDs are also used by the furniture, scenery and terrain.
// An entry names the compatible, user-supplied PNGs in priority order.
// Models and entity sprites that have no matching face use a block material.
export const slots = [
  'white_terracotta calcite white_concrete sandstone quartz_block_side',
  'oak_planks spruce_planks birch_planks dark_oak_planks',
  'spruce_log oak_log dark_oak_log',
  'stone_bricks stone',
  'cobblestone cobbled_deepslate',
  'oak_log_top spruce_log_top',
  'oak_leaves azalea_leaves moss_block',
  'glass light_blue_stained_glass tinted_glass',
  'white_wool snow',
  'lantern glowstone shroomlight',
  'spruce_trapdoor barrel_side oak_trapdoor',
  'cut_copper exposed_cut_copper copper_block',
  'red_wool red_glazed_terracotta white_wool',
  'bookshelf chiseled_bookshelf_occupied',
  'furnace_front_on furnace_front smoker_front_on',
  'barrel_top barrel_side chest',
  'painting/kebab painting/aztec painting/alban chiseled_bookshelf_occupied oak_trapdoor',
  'fire_0 campfire_fire shroomlight',
  'spruce_door_bottom oak_door_bottom dark_oak_door_bottom',
  'bricks mud_bricks',
  'acacia_planks mangrove_planks bricks',
  'gold_ore iron_ore',
  'white_wool white_concrete',
  'hay_block_side bamboo_planks',
  'grass_block_top moss_block',
  'grass_block_side dirt',
  'short_grass grass fern',
  'poppy red_tulip',
  'dandelion sunflower_front',
  'oxeye_daisy white_tulip',
  'dirt_path_top grass_path_top dirt',
  'birch_log stripped_birch_log',
  'item/book lectern_top bookshelf',
  'item/apple cake_top red_wool',
  'item/bread cake_top hay_block_top',
  'barrel_side spruce_planks',
  'white_wool quartz_block_top',
  'barrel_top chiseled_bookshelf_empty oak_planks',
  'lantern glowstone shroomlight',
  'painting/aztec painting/kebab oak_trapdoor',
  'furnace_top furnace_side stone',
  'item/mushroom_stew cake_top brown_wool',
  'flower_pot decorated_pot_side terracotta',
  'iron_bars iron_trapdoor iron_block',
  'barrel_bottom crafting_table_side barrel_side',
  'white_glazed_terracotta white_wool',
  'flowering_azalea_leaves azalea_leaves oak_leaves',
  'water_still blue_ice light_blue_stained_glass',
  'item/bowl brown_wool spruce_planks',
  'cake_side oak_planks',
  'bookshelf birch_planks',
  'blue_glazed_terracotta cyan_glazed_terracotta',
  'oak_planks birch_planks',
  'orange_glazed_terracotta yellow_glazed_terracotta',
  'prismarine_bricks prismarine',
  'terracotta orange_terracotta',
  'quartz_block_top quartz_block_side smooth_stone',
  'deepslate_bricks deepslate_tiles',
  'black_wool black_concrete',
  'sandstone_top smooth_sandstone sandstone',
  'item/clock_00 gold_block yellow_glazed_terracotta',
  'oak_planks stripped_oak_log',
  'white_wool white_glazed_terracotta',
  'spruce_trapdoor barrel_side dark_oak_trapdoor',
].map((s) => s.split(' '))

const woods = {
  dark_oak: '50352a',
  spruce: '71482e',
  oak: 'b78750',
  birch: 'd5be85',
  acacia: 'b85f37',
  jungle: 'a36e50',
  mangrove: '823132',
  cherry: 'dda1a1',
  crimson: '702e50',
  warped: '278988',
}
const wool = {
  white: 'f3f1ea',
  light_gray: 'a5a399',
  gray: '3f474b',
  black: '191a20',
  red: 'af2928',
  orange: 'ec7a29',
  yellow: 'f8c933',
  lime: '81bd18',
  green: '577421',
  brown: '744931',
  cyan: '219599',
  light_blue: '42ade2',
  blue: '3c47a6',
  purple: '8444b9',
  magenta: 'bb52b7',
  pink: 'f1a2b3',
}
const mineral = {
  stone_bricks: '98989d',
  sandstone: 'e4c592',
  red_sandstone: 'bb6824',
  deepslate_bricks: '474252',
  mud_bricks: '996552',
  polished_blackstone_bricks: '302d37',
}
const plaster = {
  white_terracotta: 'd7afa0',
  white_concrete: 'eceae4',
  sandstone: 'eed294',
  terracotta: '995638',
  light_gray_terracotta: '938177',
  lime_terracotta: '78753b',
}
const copper = {
  cut_copper: 'bf6c4a',
  exposed_cut_copper: 'a17d66',
  weathered_cut_copper: '57997d',
  oxidized_cut_copper: '38999d',
}
const planks = {},
  logs = {},
  ends = {},
  cloth = {}
for (const [species, hex] of Object.entries(woods)) {
  planks[species + '_planks'] = hex
  const stem = species + (['crimson', 'warped'].includes(species) ? '_stem' : '_log')
  logs[stem] = hex
  ends[stem + '_top'] = hex
}
for (const [key, hex] of Object.entries(wool)) cloth[key + '_wool'] = hex
const families = {
  0: plaster,
  1: planks,
  2: logs,
  3: mineral,
  5: ends,
  8: cloth,
  11: copper,
  12: cloth,
  20: planks,
  22: cloth,
  62: cloth,
}
const extras = [
  'coarse_dirt',
  'gravel',
  'dirt_path_side',
  'grass_path_side',
  'hay_block_top',
  'oak_door_top',
  'spruce_door_top',
  'dark_oak_door_top',
  'snow',
  'birch_log_top',
  'dirt',
  'furnace_side',
  'spruce_leaves',
  'birch_leaves',
  'gold_block',
]
export const names = new Set([
  ...slots.flat(),
  ...Object.values(families).flatMap(Object.keys),
  ...extras,
])
export const MAX_CELLS = 256
export const FIRST_IMAGE = 64
export function indexPack(images) {
  if (!images.length) return null
  if (images.length > MAX_CELLS - 16 - FIRST_IMAGE) throw Error('capacity')
  return Object.fromEntries(images.map((name, i) => [name, i + FIRST_IMAGE]))
}
function first(index, items) {
  for (const name of items) if (index[name]) return index[name]
}
function nearest(index, collection, hex) {
  const n = parseInt(hex, 16)
  let min = Infinity,
    cell
  for (const name in collection) {
    if (!index[name]) continue
    const p = parseInt(collection[name], 16)
    const d =
      ((n >> 16) - (p >> 16)) ** 2 +
      (((n >> 8) & 255) - ((p >> 8) & 255)) ** 2 +
      ((n & 255) - (p & 255)) ** 2
    if (d < min) {
      cell = index[name]
      min = d
    }
  }
  return cell
}
// A pack is a discrete set of materials. Match the user's paint once,
// independently of per-block wear, light and the slope's coordinates.
const roofWood = [
  'mangrove',
  'acacia',
  'birch',
  'oak',
  'warped',
  'warped',
  'spruce',
  'dark_oak',
  'warped',
  'mangrove',
  'crimson',
  'cherry',
  'warped',
  'crimson',
]
const slate = [
  'deepslate_tiles',
  'deepslate_bricks',
  'cobbled_deepslate',
  'polished_blackstone_bricks',
  'stone_bricks',
]
const darker = { oak: 'spruce', spruce: 'dark_oak', acacia: 'mangrove', birch: 'oak', cherry: 'crimson' }
const lighter = {
  dark_oak: 'spruce',
  spruce: 'oak',
  oak: 'birch',
  mangrove: 'acacia',
  crimson: 'cherry',
}
export function roofBlock(tile, { paint, variant }) {
  if (tile === 4 && paint === 7) return slate[0]
  if (tile === 1 || tile === 20) {
    const species = roofWood[paint]
    const alternative = variant === 1 ? darker[species] : variant === 2 ? lighter[species] : null
    return (alternative || species) + '_planks'
  }
}
export function lookup(index, tile, hex, pattern = tile, face = -1, high = false, finish) {
  if (!index) return
  if (finish) {
    hex = finish.hex
    const block = roofBlock(tile, finish)
    if (block) {
      const cover =
        tile === 4 ? first(index, slate) : (index[block] ?? index[roofWood[finish.paint] + '_planks'])
      if (cover) return cover
    }
  }
  if (tile === 8 && ['f0f7ff', 'f7feff'].includes(hex) && index.snow) return index.snow
  if (pattern === 31 && tile === 5 && index.birch_log_top) return index.birch_log_top
  if (pattern === 23 && (face === 0 || face === 5) && index.hay_block_top) return index.hay_block_top
  if (pattern === 14 && (face === 2 || face === 4) && index.furnace_side) return index.furnace_side
  if (pattern === 18 && high) {
    const upper = first(index, ['spruce_door_top', 'oak_door_top', 'dark_oak_door_top'])
    if (upper) return upper
  }
  if (pattern === 11 && ['efb34d', 'f6b440', 'ffd64f'].includes(hex) && index.gold_block)
    return index.gold_block
  if (
    (pattern === 35 || pattern === 50 || pattern === 9) &&
    tile === 3 &&
    index.polished_blackstone_bricks
  )
    return index.polished_blackstone_bricks
  if (
    hex &&
    tile === 20 &&
    index.acacia_planks &&
    parseInt(hex.slice(0, 2), 16) > parseInt(hex.slice(2, 4), 16) * 1.46 &&
    parseInt(hex.slice(4), 16) < parseInt(hex.slice(2, 4), 16) * 0.8
  )
    return index.acacia_planks
  if (families[tile] && hex) return nearest(index, families[tile], hex) ?? first(index, slots[tile])
  return first(index, slots[tile]) ?? (families[tile] && first(index, Object.keys(families[tile])))
}
export function packCoverage(index) {
  const missing = []
  for (let id = 0; id < slots.length; id++) if (!lookup(index, id)) missing.push(slots[id][0])
  return { count: slots.length - missing.length, missing }
}
