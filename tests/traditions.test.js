import test from 'node:test'
import assert from 'node:assert/strict'
import { crc32 } from 'node:zlib'
import { N, H } from '../src/world.js'
import { initial, town, looks } from '../src/town.js'
import { styleNames } from '../src/styles.js'
import { traditions } from '../src/traditions.js'
import { styleLots } from '../src/catalog.js'
import { volume } from '../src/minecraft.js'

const two = { 112: { h: 2, custom: {} } }
const model = (look, lots = two, variant = 0) =>
  town({ seed: 42716, lots: styleLots(lots, 112, look, variant, 'all') })

// Compare occupied positions only. Recolouring the same model cannot pass.
function shape(world) {
  const result = new Set()
  for (let z = 75; z < 165; z++)
    for (let x = 75; x < 165; x++) {
      const k = x + z * N
      for (let y = 0; y <= world.top[k]; y++) {
        const index = k + y * N * N
        if (world.data[index]) result.add(index)
      }
    }
  return result
}
function distinct(lots, limit) {
  const shapes = traditions.map((style, i) => shape(model(i, lots)))
  let min = 1,
    closest
  for (const [i, a] of shapes.entries())
    for (let j = 0; j < i; j++) {
      const b = shapes[j]
      let overlap = 0
      for (const v of a) if (b.has(v)) overlap++
      const distance = 1 - overlap / (a.size + b.size - overlap)
      if (distance < min) {
        min = distance
        closest = styleNames[i] + ' / ' + styleNames[j]
      }
    }
  assert.ok(min >= limit, closest + ' ' + min)
  console.log('Minimum difference in occupied cells:', (min * 100).toFixed(1) + '%', closest)
}
test('all styles have distinct geometry on identical one-lot and six-lot plans', () => {
  assert.equal(traditions.length, looks.length)
  assert.equal(traditions.length, styleNames.length)
  assert.equal(new Set(traditions.map((s) => s.key)).size, styleNames.length)
  distinct(two, 0.18)
  distinct(initial.lots, 0.12)
})

test('no large unsupported assemblies in the catalogue or clipped seven-storey towers', () => {
  for (const [i, style] of traditions.entries()) {
    const cells = shape(model(i))
    // Expand all supports from ground. Ignore individual flowers and small fittings.
    const todo = [...cells].filter((k) => k < N * N)
    const take = () => {
      let size = 0
      while (todo.length) {
        const k = todo.pop()
        if (!cells.delete(k)) continue
        size++
        for (const step of [1, -1, N, -N, N * N, -N * N]) if (cells.has(k + step)) todo.push(k + step)
      }
      return size
    }
    take()
    while (cells.size) {
      const first = cells.values().next().value
      todo.push(first)
      assert.ok(take() <= 3, style.key + ' at ' + first)
    }
    const tall = model(i, { 112: { h: 7, diagonal: true } })
    assert.ok(Math.max(...tall.top) < H - 1, style.key)
  }
})

test('all Java schematics retain distinct shapes and a complete entrance', () => {
  const seen = new Set()
  for (const [i, style] of traditions.entries()) {
    const { w, h, d, names, voxels } = volume(model(i), false, true)
    const mask = Uint8Array.from(voxels, (id) => (id ? 1 : 0))
    const signature = [w, h, d, crc32(mask)].join('/')
    assert.ok(!seen.has(signature), style.key)
    seen.add(signature)
    const lower = voxels.findIndex((id) => /_door\[.*half=lower/.test(names[id]))
    assert.ok(lower >= 0, style.key)
    assert.match(names[voxels[lower + w * d]], /_door\[.*half=upper/, style.key)
  }
})

test('theme preview and whole village styling preserve edits without mutating existing lots', () => {
  const lot = {
    look: 3,
    h: 2,
    custom: { shape: 1, shop: 5, stairStyle: 2 },
    flooring: { 1: 5 },
    rooms: { 0: 7 },
  }
  const lots = { 112: lot, 113: lot, 150: { ...lot, diagonal: true } }
  const old = structuredClone(lots)
  const village = styleLots(lots, 112, 17, 5, 'all')
  assert.deepEqual(Object.keys(styleLots(lots, 112, 17, 5, 'house')), ['112', '113'])
  assert.deepEqual(Object.keys(styleLots(lots, 112, 17, 5, 'new')), ['112'])
  assert.deepEqual(lots, old)
  for (const key in lots)
    assert.deepEqual(village[key], {
      ...lots[key],
      look: 17,
      custom: { variant: 5, shop: 5, stall: 1, stairStyle: 2 },
    })
})
