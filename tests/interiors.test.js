import { test } from 'node:test'
import assert from 'node:assert/strict'
import { initial, applyTool, restyle, town, looks, layer, STEP, FLOOR } from '../src/town.js'
import { N } from '../src/world.js'
import { roomNames, layouts, changeRoom, roomType } from '../src/rooms.js'
import { styleNames, variants, groups, families, design } from '../src/styles.js'
import { readProject } from '../src/files.js'
import { makeTiles } from '../src/surfaces.js'
import { minecraft } from '../src/minecraft.js'
import { gunzipSync } from 'node:zlib'

const cabin = { seed: 42716, lots: { 112: { look: 6, custom: {}, h: 1 } } }
const read = (state) => readProject(JSON.parse(JSON.stringify({ ...state, version: 1 })))
const at = (x, y, z) => 7 * STEP + x + N * (7 * STEP + z + N * y)
test('all catalog presets build, retain their variants and use valid palette entries', () => {
  assert.equal(looks.length, styleNames.length)
  assert.equal(new Set(styleNames).size, 35)
  assert.equal(new Set(groups).size, families.length)
  for (const [id, preset] of looks.entries()) {
    for (const variant of variants.keys()) {
      const changed = restyle(cabin, 112, id, { variant })
      assert.deepEqual(read(changed), changed)
      assert.equal(design(preset, { variant }).variant, variant)
    }
    const model = town(restyle(cabin, 112, id, { variant: id % variants.length }))
    assert.ok(model.palette.every((c) => /^[0-9a-f]{6}$/i.test(c)))
    assert.ok(model.patterns.every((i) => i >= 0 && i < 64))
    assert.ok(Math.max(...model.top) >= FLOOR)
  }
})
test('all furnished plans have their own geometry, light and saved identity', () => {
  const sizes = new Set()
  for (let id = 0; id < roomNames.length; id++) {
    const s = changeRoom(cabin, 112, 0, id, 0)
    const w = town(s, 0)
    assert.equal(roomType(read(s).lots[112], 112, 0, s.seed), id)
    const cells = []
    for (let i = 3; i < 13; i++)
      for (let j = 3; j < 13; j++)
        for (let y = 1; y < 11; y++) {
          if (w.data[at(i, y, j)]) cells.push(at(i, y, j))
        }
    sizes.add(cells.join())
    if (id === roomNames.length - 1) assert.equal(cells.length, 0)
    else {
      assert.ok(cells.length > 12)
      assert.ok(w.lights.length)
    }
    for (let v = 0; v < layouts; v++)
      assert.equal(read(changeRoom(s, 112, 0, id, v)).lots[112].arrangements[0], v)
  }
  assert.equal(sizes.size, roomNames.length)
})
test('changing a single room survives a restyle and extension but not demolition', () => {
  let s = changeRoom(cabin, 112, 0, 3, 4)
  assert.equal(cabin.lots[112].rooms, undefined)
  s = applyTool(s, 112, 'build')
  s = restyle(changeRoom(s, 112, 1, 7, 5), 112, 21, { variant: 2 })
  assert.deepEqual(read(s).lots[112].rooms, { 0: 3, 1: 7 })
  const lower = applyTool(s, 112, 'remove', 0)
  assert.equal(layer(lower.lots[112], 0), null)
  assert.deepEqual(read(lower).lots[112].rooms, { 1: 7 })
  assert.deepEqual(read(lower).lots[112].arrangements, { 1: 5 })
  const deck = applyTool(s, 112, 'deck', 1)
  assert.deepEqual(read(deck).lots[112].rooms, { 0: 3 })
  assert.deepEqual(read(deck).lots[112].arrangements, { 0: 4 })
})
test('room inspector clips only the displayed model', () => {
  const cut = town(initial, 0),
    single = town(initial, 0, 112),
    full = town(initial)
  assert.ok(Math.max(...cut.top) < FLOOR)
  assert.ok(Math.max(...full.top) > FLOOR * 3)
  assert.ok(single.owners.every((o) => !o || o === 113))
  assert.ok(cut.owners.includes(112) && cut.owners.includes(114))
  assert.ok(single.patterns.includes(17))
  assert.ok(cut.patterns.includes(13) && cut.patterns.includes(14))
  assert.equal(initial.lots[112].h, 2)
})
test('a stairwell has an open ceiling and a landing, and shared doors have free passages', () => {
  const stacked = town(applyTool(cabin, 112, 'build'))
  for (let z = 4; z <= 11; z++) assert.equal(stacked.data[at(4, FLOOR, z)], 0)
  assert.ok(stacked.data[at(4, FLOOR, 3)])
  const joined = town(applyTool(cabin, 113, 'build'))
  for (let x = 15; x <= 16; x++)
    for (let z = 6; z < 10; z++) for (let y = 1; y < 7; y++) assert.equal(joined.data[at(x, y, z)], 0)
})
test('bad room numbers and overrides on open spans are rejected', () => {
  for (const patch of [
    { rooms: { 1: 0 } },
    { rooms: { 0: -1 } },
    { rooms: { 0: roomNames.length } },
    { arrangements: { 0: layouts } },
    { rooms: { 0: 2 }, kind: 'deck' },
    { custom: { variant: variants.length } },
  ]) {
    assert.throws(() => read({ ...cabin, lots: { 112: { ...cabin.lots[112], ...patch } } }))
  }
})
test('pixel atlas is deterministic and Minecraft volume keeps special materials', async () => {
  const tiles = makeTiles()
  assert.equal(tiles.length, 64 * 16 * 16 * 4)
  assert.deepEqual(tiles, makeTiles())
  const raw = gunzipSync(await minecraft('schem', town(initial)))
  assert.ok(!raw.includes('minecraft:glowstone'))
  for (const name of ['bookshelf', 'furnace', 'barrel', 'lantern', 'spruce_door', 'oak_stairs'])
    assert.ok(raw.includes('minecraft:' + name), name)
})
