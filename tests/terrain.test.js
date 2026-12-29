import test from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { landFixture, landVolume } from './fixtures/land.js'
import { readTerrain, fullTerrain } from '../src/terrain-file.js'
import { sculpt } from '../src/sculpt.js'
import { settlement, fit, patch, terrainOnly, rotateBlock } from '../src/settlement.js'
import { example } from '../src/examples.js'
import { town } from '../src/town.js'

const slope = async () => readTerrain(await landFixture(2))
const stamp = (editor, x, z, tool, options = {}) => {
  editor.begin(x, z, { tool, radius: 0, ...options })
  editor.end()
}
function flat() {
  const w = 30,
    h = 14,
    d = 28
  const voxels = new Uint16Array(w * h * d)
  voxels.fill(1, 0, w * d * 6)
  return {
    w,
    h,
    d,
    voxels,
    names: [
      'minecraft:air',
      'minecraft:dirt',
      'minecraft:oak_log[axis=y]',
      'minecraft:oak_leaves',
      'minecraft:short_grass',
      'minecraft:chest',
      'minecraft:water',
    ],
  }
}
const placed = (p, t, x, y, z) => {
  const dx = x + t.min[0] - p.min[0],
    dy = y + t.min[1] - p.min[1],
    dz = z + t.min[2] - p.min[2]
  if (dx < 0 || dz < 0 || dy < 0 || dx >= p.w || dz >= p.d || dy >= p.h)
    return 'minecraft:structure_void'
  return p.names[p.voxels[dx + p.w * (dz + p.d * dy)]]
}
test('WorldEdit v2 and v3 preserve the same signed minimum and player origin', async () => {
  const v2 = await slope(),
    v3 = await readTerrain(await landFixture(3))
  assert.deepEqual(v3.min, [280, 61, -460])
  assert.deepEqual(v2.delta, [-62, -14, -90])
  for (const key of ['min', 'delta', 'ground', 'top', 'voxels', 'names'])
    assert.deepEqual(v2[key], v3[key])
  const missing = await readTerrain(await landFixture(3, undefined, false))
  assert.equal(missing.known, false)
  assert.equal(missing.relative, true)
  await assert.rejects(readTerrain(new Uint8Array([0, 5, 4])))
  await assert.rejects(readTerrain(gunzipSync(await landFixture(3)).slice(0, -6)))
})
test('multibyte palette IDs and nonzero air IDs do not change the surface under trees', async () => {
  const m = flat(),
    s = m.w * m.d
  m.voxels.fill(129, 6 * s)
  for (let i = 7; i <= 129; i++) m.names.push('mod:test_' + i)
  m.names[129] = 'minecraft:cave_air'
  m.voxels[6 * s] = 2
  m.voxels[7 * s] = 3
  m.voxels[6 * s + 1] = 4
  const t = await readTerrain(await landFixture(3, m))
  assert.equal(t.top[0], 7)
  assert.ok(t.ground.every((y) => y === 5))
  const e = sculpt(t)
  stamp(e, 0, 0, 'clear')
  const out = await readTerrain(await patch(terrainOnly(t)).download())
  assert.equal(placed(out, t, 0, 6, 0), 'minecraft:air')
  assert.equal(placed(out, t, 0, 7, 0), 'minecraft:air')
  assert.equal(placed(out, t, 1, 6, 0), 'minecraft:structure_void')
})
test('each house has a rigid floor and the road network stays connected on a slope at every rotation', async () => {
  const t = await slope(),
    s = settlement(town(example('village')))
  for (let turn = 0; turn < 4; turn++)
    for (const width of [1, 3, 5]) {
      const p = fit(s, t, { turn, width })
      assert.equal(p.houses.length, 7)
      const heights = new Set()
      for (const b of p.houses) {
        heights.add(b.y)
        assert.equal(b.y, Math.max(...b.feet.map((i) => p.ground[i])))
        assert.ok(b.gates.length)
        for (const g of b.gates) {
          assert.ok(p.road.has(g))
          assert.equal(p.levels[g], b.y)
        }
      }
      assert.ok(heights.size >= 3)
      const connected = new Set([p.houses[0].gates[0]])
      for (const i of connected) {
        assert.ok(!p.cols[i])
        for (const j of [i - 1, i + 1, i - p.w, i + p.w])
          if (p.road.has(j)) {
            assert.ok(Math.abs(p.levels[i] - p.levels[j]) <= 1)
            connected.add(j)
          }
      }
      assert.equal(connected.size, p.road.size)
      assert.ok(patch(p).steps > 0)
    }
  assert.equal(fit(s, t, { width: 0 }).road.size, 0)
  assert.throws(() => fit(s, t, { x: 300 }))
  assert.equal(rotateBlock('oak_stairs[facing=north]', 1), 'oak_stairs[facing=east]')
  assert.equal(rotateBlock('spruce_log[axis=x]', 3), 'spruce_log[axis=z]')
})
test('one continuous drag raises each touched block once, interpolates, undoes, redoes and restores', async () => {
  const t = await readTerrain(await landFixture(2, flat())),
    e = sculpt(t)
  e.begin(1, 1, { tool: 'raise', radius: 1, amount: 2 })
  e.move(15, 1)
  e.move(1, 1)
  e.end()
  for (let x = 1; x <= 15; x++) assert.equal(t.ground[t.w + x], 7)
  assert.equal(t.ground[15 + 3 * t.w], 5)
  e.undo()
  assert.ok(t.ground.every((y) => y === 5))
  assert.equal(t.edits.size, 0)
  e.redo()
  assert.equal(t.ground[t.w + 7], 7)
  stamp(e, 7, 1, 'restore')
  assert.equal(t.ground[t.w + 7], 5)
  stamp(e, 7, 1, 'lower', { amount: 2 })
  assert.equal(t.ground[t.w + 7], 3)
  stamp(e, 7, 1, 'smooth')
  assert.equal(t.ground[t.w + 7], 7)
  stamp(e, 7, 1, 'level', { level: 10, radius: 2 })
  assert.equal(t.ground[t.w + 7], 10)
  e.reset()
  assert.equal(t.edits.size, 0)
  e.undo()
  assert.equal(t.ground[t.w + 7], 10)
})
test('sculpting under one house recomputes its floor. Edits outside the plan also survive masking', async () => {
  const t = await slope(),
    s = settlement(town(example('village'))),
    e = sculpt(t)
  const initial = fit(s, t),
    b = initial.houses[0],
    i = initial.src[b.feet[0]]
  stamp(e, i % t.w, Math.floor(i / t.w), 'level', { level: b.y + 2 })
  stamp(e, 1, 1, 'paint', { material: 'spruce_planks' })
  const changed = fit(s, t)
  assert.equal(changed.houses[0].y, b.y + 2)
  assert.equal(changed.houses[1].y, initial.houses[1].y)
  const result = await readTerrain(await patch(changed).download())
  assert.equal(placed(result, t, 1, t.ground[121], 1), 'minecraft:spruce_planks')
  assert.equal(placed(result, t, 2, t.ground[122], 1), 'minecraft:structure_void')
  assert.deepEqual(
    result.min.map((n, k) => n - result.delta[k]),
    [342, 75, -370],
  )
  for (const a of changed.houses)
    for (const k of a.feet) {
      const u = changed.src[k] % t.w,
        v = Math.floor(changed.src[k] / t.w)
      const expected = s.model.names[changed.cols[k].blocks[0][1]]
      const state = placed(result, t, u, a.y, v)
      assert.equal(
        state === 'minecraft:structure_void'
          ? t.names[t.voxels[changed.src[k] + t.w * t.d * a.y]]
          : state,
        expected,
      )
    }
})
test('cut and fill in terrain-only export preserve untouched voxels and reject storage overwrites', async () => {
  const raw = flat(),
    s = raw.w * raw.d
  raw.voxels[6 * s + 24] = 5
  const t = await readTerrain(await landFixture(3, raw)),
    e = sculpt(t)
  stamp(e, 5, 7, 'raise', { amount: 3 })
  stamp(e, 8, 7, 'lower', { amount: 2 })
  stamp(e, 8, 7, 'paint', { material: 'stone_bricks' })
  const mask = await readTerrain(await patch(terrainOnly(t)).download())
  assert.equal(placed(mask, t, 5, 8, 7), 'minecraft:dirt')
  assert.equal(placed(mask, t, 5, 7, 7), 'minecraft:dirt')
  assert.equal(placed(mask, t, 6, 7, 7), 'minecraft:structure_void')
  assert.equal(placed(mask, t, 8, 5, 7), 'minecraft:air')
  assert.equal(placed(mask, t, 8, 3, 7), 'minecraft:stone_bricks')
  stamp(e, 24, 0, 'lower')
  assert.throws(() => patch(terrainOnly(t)), /Хранилище/)
})

// Simulate the clipboard paste using only the decoded state, copy origin and flags.
// Intentionally don't reuse the exporter’s linear index or bounding-box calculations.
function replay(source, layer, origin, ignore) {
  const size = source.w * source.d
  const world = Array.from(source.voxels, (i) => source.names[i])
  const [dx, dy, dz] = layer.delta.map((n, i) => origin[i] + n - source.min[i])
  let writes = 0,
    clears = 0
  for (const [k, id] of layer.voxels.entries()) {
    const state = layer.names[id]
    if (state === ignore) continue
    const x = (k % layer.w) + dx
    const z = (Math.floor(k / layer.w) % layer.d) + dz
    const y = Math.floor(k / (layer.w * layer.d)) + dy
    assert.ok(x >= 0 && x < source.w && z >= 0 && z < source.d && y >= 0)
    const index = y * size + z * source.w + x
    world[index] = state
    writes++
    if (state === 'minecraft:air') clears++
  }
  return { world, writes, clears }
}

test('sparse paste on a cliff preserves the cave, chest and server edits between distant writes', async () => {
  const model = flat()
  const at = (x, y, z) => (y * model.d + z) * model.w + x
  for (let x = 7; x < 23; x++)
    for (let z = 4; z < 24; z++) for (let y = 6; y < 12; y++) model.voxels[at(x, y, z)] = 1
  for (let z = 0; z < 23; z++) for (let y = 4; y < 9; y++) model.voxels[at(12, y, z)] = 0
  model.voxels[at(13, 7, 10)] = 5
  model.voxels[at(11, 7, 10)] = 6
  model.voxels[at(0, 6, 0)] = 4
  for (const version of [2, 3]) {
    const t = await readTerrain(await landFixture(version, model))
    const edit = sculpt(t)
    stamp(edit, 0, 0, 'clear')
    const onlyCut = patch(terrainOnly(t))
    await assert.rejects(onlyCut.download('overlay'), /только удаления/)
    stamp(edit, 2, 2, 'raise', { amount: 5 })
    stamp(edit, 26, 25, 'paint', { material: 'stone_bricks' })
    stamp(edit, 20, 20, 'lower', { amount: 3 })
    const changes = patch(terrainOnly(t))
    const overlay = await readTerrain(await changes.download('overlay'))
    const masked = await readTerrain(await changes.download('exact'))
    assert.equal(overlay.patchKind, 'overlay')
    assert.equal(masked.patchKind, 'exact')
    assert.ok(!overlay.names.includes('minecraft:structure_void'))
    assert.deepEqual(overlay.min, [282, 66, -458])
    assert.deepEqual([overlay.w, overlay.h, overlay.d], [25, 6, 24])
    assert.deepEqual(masked.min, [280, 66, -460])
    assert.deepEqual([masked.w, masked.h, masked.d], [27, 7, 26])
    const origin = [342, 75, -370]
    for (const layer of [overlay, masked])
      assert.deepEqual(
        layer.min.map((a, i) => a - layer.delta[i]),
        origin,
      )
    const full = await readTerrain(await fullTerrain(t, changes))
    const claimed = at(16, 8, 11)
    t.names.push('minecraft:gold_block')
    t.voxels[claimed] = t.names.length - 1
    const a = replay(t, overlay, origin, 'minecraft:air')
    const b = replay(t, masked, origin, 'minecraft:structure_void')
    assert.equal(a.clears, 0)
    assert.equal(a.writes, changes.placed)
    assert.equal(b.clears, 4)
    assert.equal(b.writes, changes.placed + 4)
    for (const [i, id] of t.voxels.entries()) {
      const expected = i === claimed ? 'minecraft:gold_block' : full.names[full.voxels[i]]
      assert.equal(b.world[i], expected)
      assert.equal(a.world[i], expected === 'minecraft:air' ? t.names[id] : expected)
    }
    assert.equal(a.world[at(12, 7, 10)], 'minecraft:air')
    assert.equal(a.world[at(13, 7, 10)], 'minecraft:chest')
    assert.equal(a.world[at(11, 7, 10)], 'minecraft:water')
    assert.equal(a.world[at(20, 11, 20)], 'minecraft:dirt')
    assert.equal(b.world[at(20, 11, 20)], 'minecraft:air')
    assert.equal(a.world[at(26, 5, 25)], 'minecraft:stone_bricks')
    // A naive paste would overwrite the intervening hill.
    assert.equal(replay(t, overlay, origin, null).world[claimed], 'minecraft:air')
    assert.equal(replay(t, masked, origin, null).world[claimed], 'minecraft:structure_void')
  }
})

test('v3 without a stored world origin: a cropped patch still pastes relative to the copy point', async () => {
  const t = await readTerrain(await landFixture(3, flat(), false))
  stamp(sculpt(t), 13, 9, 'paint', { material: 'stone' })
  const result = await readTerrain(await patch(terrainOnly(t)).download('overlay'))
  assert.deepEqual([result.w, result.d, result.h], [1, 1, 1])
  assert.deepEqual(result.delta, [-49, -9, -81])
  const { world, writes } = replay(t, result, [62, 14, 90], 'minecraft:air')
  assert.equal(writes, 1)
  assert.equal(world[13 + 9 * t.w + 5 * t.w * t.d], 'minecraft:stone')
})
