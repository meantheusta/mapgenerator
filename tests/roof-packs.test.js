import test from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { town, paints, tint, applyTool, looks } from '../src/town.js'
import { names, indexPack, lookup } from '../src/pack-layout.js'
import { geometry } from '../src/mesh.js'
import { minecraft } from '../src/minecraft.js'
import { roofPalette } from '../src/architecture.js'
import { N } from '../src/world.js'
import { construction } from '../src/construction.js'

const full = indexPack([...names])
const partial = indexPack([
  'dark_oak_planks',
  'jungle_planks',
  'cherry_planks',
  'oak_planks',
  'stone_bricks',
  'cobblestone',
])
const fromUV = (uv, i) => Math.floor(uv[i] * 16) + Math.floor((1 - uv[i + 1]) * 16) * 16
function render(state, pack = full) {
  const world = town(state)
  return { state, world, geo: geometry(world, pack) }
}
function model(look, coords, custom = {}, diagonal = false) {
  return {
    seed: 42716,
    lots: Object.fromEntries(Object.entries(coords).map(([k, h]) => [k, { h, look, custom, diagonal }])),
  }
}
// Check the geometry, not only the list of available pack textures.
function roofCells({ world: w, geo: g }) {
  const result = new Map()
  for (let n = 0; n < g.faceIds.length; n++) {
    const k = Math.floor(g.faceIds[n] / 6),
      mat = w.data[k]
    const finish = w.finishes[mat]
    if (!finish) continue
    const key = finish.paint
    if (!result.has(key)) result.set(key, new Set())
    result.get(key).add(fromUV(g.uv, n * 8))
  }
  return result
}
test('weathering never switches species or metals across 14 roof paints, three variants and partial packs', () => {
  for (const index of [full, partial]) {
    for (const [paint, [base]] of paints.entries())
      for (const variant of [0, 1, 2]) {
        const hex = tint(base, variant),
          shade = roofPalette(hex, paint === 1)
        for (const t of [1, 3, 4, 11, 20, 23]) {
          const choices = new Set()
          for (let z = 0; z < 20; z += 2)
            for (let x = 0; x < 26; x += 2)
              choices.add(lookup(index, t, shade(x, z), t, 1, false, { paint, variant, hex }))
          assert.equal(choices.size, 1)
        }
      }
  }
})
test('the L-shaped amethyst roof is one wood species, also on the porch and dormer', async () => {
  const state = model(27, { 96: 1, 97: 1, 111: 1 }, { chimney: 1, porch: 1, dormer: 1 })
  const a = render(state)
  assert.deepEqual(roofCells(a).get(13), new Set([full.crimson_planks]))
  assert.equal(roofCells(render(state, partial)).get(13).size, 1)
  const bytes = gunzipSync(await minecraft('schem', a.world))
  assert.ok(bytes.includes('minecraft:crimson_planks'))
})
test('slate on all three Long House roofs, foundation remains stone, ridge has paired low caps', async () => {
  const scene = render(model(22, { 111: 1, 112: 2, 127: 1 }))
  assert.deepEqual(roofCells(scene).get(7), new Set([full.deepslate_tiles]))
  const { world: w, geo: g } = scene
  const set = new Set()
  for (let n = 0; n < g.faceIds.length; n++)
    if (g.faceIds[n] < 6 * 2 * N * N) set.add(fromUV(g.uv, n * 8))
  assert.ok(set.has(full.stone_bricks))
  assert.ok(!set.has(full.deepslate_tiles))
  for (let i = 112; i < 128; i++) {
    const at = (x) => w.top[x + i * N]
    assert.equal(at(119), at(120))
    assert.ok(at(119) - at(118) <= 4)
  }
  const bytes = gunzipSync(await minecraft('schem', w))
  assert.ok(bytes.includes('minecraft:deepslate_tiles'))
})
test('roof colour is stable during click rebuild, on a diagonal and for a lower wing with its own colour', () => {
  for (const diagonal of [false, true]) {
    const side = diagonal ? 128 : 113
    const s = model(27, { 112: 2, [side]: 1 }, { annex: 1 }, diagonal)
    const a = render(s)
    assert.deepEqual(
      roofCells(a),
      new Map([
        [13, new Set([full.crimson_planks])],
        [1, new Set([full.acacia_planks])],
      ]),
    )
    const b = render(applyTool(s, side, 'build'))
    assert.deepEqual(roofCells(b), new Map([[13, new Set([full.crimson_planks])]]))
    const animation = construction(a, b, { key: side, level: 1, action: 'build' })
    assert.ok(animation)
    animation.sample(animation.duration / 2)
    animation.sample(animation.duration)
    assert.deepEqual(roofCells(b).get(13), new Set([full.crimson_planks]))
  }
})
test('all 35 styles keep the same material for each roof plane with a visible pack', () => {
  for (const [look] of looks.entries()) {
    const scene = render(model(look, { 112: 1 }))
    for (const [paint, cells] of roofCells(scene)) {
      // Straw end grain differs from the stalks on vertical faces.
      if (cells.has(full.hay_block_top) && cells.has(full.hay_block_side))
        cells.delete(full.hay_block_top)
      assert.equal(cells.size, 1, 'look ' + look + ', paint ' + paint + ', materials ' + [...cells])
    }
  }
})
