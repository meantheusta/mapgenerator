import test from 'node:test'
import assert from 'node:assert/strict'
import { names, indexPack, packCoverage, lookup, slots, FIRST_IMAGE } from '../src/pack-layout.js'
import { town, looks } from '../src/town.js'
import { geometry } from '../src/mesh.js'
import { examples, example } from '../src/examples.js'
import { zipSync } from 'three/addons/libs/fflate.module.js'
import { packEntries } from '../src/pack.js'

const pack = indexPack([...names])
test('complete pack covers every surface including timber ends, door halves and furnace sides', () => {
  assert.equal(slots.length, FIRST_IMAGE)
  assert.deepEqual(packCoverage(pack), { count: 64, missing: [] })
  assert.equal(lookup(pack, 1, '50352a'), pack.dark_oak_planks)
  assert.equal(lookup(pack, 2, '50352a'), pack.dark_oak_log)
  assert.equal(lookup(pack, 5, '50352a'), pack.dark_oak_log_top)
  assert.equal(lookup(pack, 18, '50352a', 18, 1, true), pack.spruce_door_top)
  assert.equal(lookup(pack, 18, '50352a', 18, 1, false), pack.spruce_door_bottom)
  assert.equal(lookup(pack, 14, '98989d', 14, 2), pack.furnace_side)
  assert.equal(lookup(pack, 14, '98989d', 14, 1), pack.furnace_front_on)
})
test('partial pack reports built-in fallbacks and supports a single alternative species', () => {
  const partial = indexPack(['crimson_planks', 'stone_bricks'])
  assert.equal(lookup(partial, 1, '50352a'), partial.crimson_planks)
  assert.equal(lookup(partial, 13, '50352a'), undefined)
  assert.equal(packCoverage(partial).count, 3)
  assert.ok(packCoverage(partial).missing.includes('bookshelf'))
  assert.equal(packCoverage(null).count, 0)
})
test('block, item and painting names stay separate, duplicates are skipped', () => {
  const a = Uint8Array.of(42),
    b = Uint8Array.of(3)
  const zip = zipSync({
    'assets/minecraft/textures/block/oak_log.png': a,
    'oak_log.png': b,
    'pack/assets/minecraft/textures/item/book.png': b,
    'textures/painting/kebab.png': b,
    'block/book.png': a,
    '../assets/minecraft/textures/block/glass.png': a,
  })
  assert.deepEqual(
    [...packEntries(zip)],
    [
      ['oak_log', a],
      ['item/book', b],
      ['painting/kebab', b],
    ],
  )
})
test('all styles and examples use only supplied tiles on every exposed face of a complete pack', () => {
  const samples = Object.keys(examples).map(example)
  for (const [look] of looks.entries())
    samples.push({ seed: 42716, lots: { 112: { look, custom: {}, h: 2 } } })
  for (const sample of samples) {
    const g = geometry(town(sample), pack)
    assert.ok(g.uv.length > 0)
    for (let i = 0; i < g.uv.length; i += 2) {
      const id = Math.floor(g.uv[i] * 16) + Math.floor((1 - g.uv[i + 1]) * 16) * 16
      assert.ok(id >= FIRST_IMAGE && id < FIRST_IMAGE + names.size)
    }
  }
})
