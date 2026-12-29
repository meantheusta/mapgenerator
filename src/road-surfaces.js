import { random } from './world.js'

// Keep the last row separate from the model swatches. Each slot contains an
// entire block face, even when only some of the player's PNGs are available.
const tiles = {
  dirt_path: 240,
  dirt_path_side: 241,
  coarse_dirt: 242,
  gravel: 243,
  stone: 244,
  stone_bricks: 245,
  cobblestone: 246,
  spruce_planks: 247,
}
export function roadTile(name, side = false) {
  const block = name === 'grass_path' ? 'dirt_path' : name
  return tiles[block === 'dirt_path' && side ? 'dirt_path_side' : block]
}
const sources = {
  dirt_path: ['dirt_path_top', 'grass_path_top'],
  dirt_path_side: ['dirt_path_side', 'grass_path_side'],
}
const materials = {
  stone_bricks: [3, 184, 183, 180],
  cobblestone: [4, 176, 176, 172],
  spruce_planks: [1, 150, 103, 63],
}
const tones = {
  dirt_path: [0x966b36, 0xa57940, 0xb48a4a, 0xbe9652, 0xc69e5b, 0xd1ae68, 0xe0c07e],
  coarse_dirt: [0x5d4031, 0x73503b, 0x875c40, 0x926547, 0xa67652, 0xb98a63, 0x908176],
  gravel: [0x605958, 0x756968, 0x8e8382, 0x948a87, 0xa49992, 0xb7b0aa, 0xcac0b7],
  stone: [0x68696a, 0x707071, 0x777878, 0x7d7e7e, 0x828383, 0x888889, 0x929292],
}
function mineral(name) {
  const side = name === 'dirt_path_side'
  const palette = tones[side ? 'coarse_dirt' : name]
  const rng = random(tiles[name] * 67)
  const data = new Uint8Array(256)
  // Small, interlocking patches and a few individual pebbles.
  data.fill(3)
  for (let k = 0; k < 136; k++) {
    const x = Math.floor(rng() * 16),
      y = Math.floor(rng() * 16)
    const w = 1 + Math.floor(rng() * (name === 'gravel' ? 2 : 4))
    const h = 1 + Math.floor(rng() * 2)
    const shade = Math.floor((rng() + rng()) * 3.5)
    for (let a = x; a < x + w; a++)
      for (let b = y; b < y + h; b++) data[(a & 15) + 16 * (b & 15)] = shade
  }
  for (let i = 0; i < 53; i++) data[Math.floor(rng() * 256)] = Math.floor(rng() * 7)
  return (x, y) => {
    const v = data[x + y * 16]
    const rgb = side && (y < 3 || (y === 3 && v >= 4)) ? tones.dirt_path[v] : palette[v]
    return [rgb >> 16, (rgb >> 8) & 255, rgb & 255]
  }
}

export function paintRoadTiles(atlas, pack, original) {
  for (const [name, id] of Object.entries(tiles)) {
    const native = (sources[name] || [name]).map((n) => pack?.[n]).find((n) => n != null)
    const mat = materials[name]
    const sample = mat || native != null ? null : mineral(name)
    for (let y = 0; y < 16; y++)
      for (let x = 0; x < 16; x++) {
        const to = 4 * (256 * (240 + y) + (id % 16) * 16 + x)
        if (native != null) {
          const from = 4 * (256 * (16 * Math.floor(native / 16) + y) + 16 * (native % 16) + x)
          atlas.set(atlas.subarray(from, from + 4), to)
          continue
        }
        // A one-texel bevel on built-in surfaces keeps the metre grid legible
        // from the overview. Never paint over a supplied texture.
        const shade = x === 15 || y === 15 ? 0.79 : x === 0 || y === 0 ? 1.075 : 1
        const base = mat ? 4 * (128 * y + mat[0] * 16 + x) : 0
        const color = mat ? null : sample(x, y)
        for (let c = 0; c < 3; c++)
          atlas[to + c] = shade * (mat ? (original[base + c] * mat[c + 1]) / 255 : color[c])
        atlas[to + 3] = 255
      }
  }
}
