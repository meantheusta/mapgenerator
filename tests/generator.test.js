import test from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { Vector3 } from 'three'
import { applyTool, cluster, initial, LIMIT, restyle, SIDE, target, town } from '../src/town.js'
import { geometry } from '../src/mesh.js'
import { minecraft } from '../src/minecraft.js'
import { readProject } from '../src/files.js'

const empty = { lots: {}, seed: 42 },
  center = 112
const cabin = applyTool(empty, center, 'build')
test('stack and remove sections without mutating a previous state', () => {
  let s = cabin
  for (let i = 1; i <= LIMIT; i++) s = applyTool(s, center, 'build')
  assert.equal(s.lots[center].h, LIMIT)
  assert.equal(cabin.lots[center].h, 1)
  for (let i = 0; i < LIMIT; i++) s = applyTool(s, center, 'remove')
  assert.deepEqual(s, empty)
})
test('roof and wall clicks target the correct lots', () => {
  const world = town(cabin)
  const hit = (p, dir, tool = 'build') =>
    target({ p: new Vector3(...p), dir: new Vector3(...dir) }, world, cabin, tool)
  assert.equal(hit([120, 45, 120], [0, -1, 0]), 112)
  assert.equal(hit([120, 6, 155], [0, -0.02, -1]), 112 + SIDE)
  assert.equal(hit([120, 6, 155], [0, -0.02, -1], 'remove'), 112)
  assert.equal(hit([120, 35, 135], [0, -1, 0]), 112 + SIDE)
})
test('brush preserves custom materials across looks and excludes detached buildings', () => {
  const group = applyTool(applyTool(cabin, center + 1, 'build'), center + 2, 'build')
  const both = applyTool(group, center - 4, 'build')
  const patched = restyle(both, center, 2, { color: 5, wall: 3 })
  assert.equal(cluster(patched.lots, center).length, 3)
  assert.deepEqual(patched.lots[center + 2].custom, { color: 5, wall: 3 })
  assert.deepEqual(patched.lots[center - 4].custom, {})
  const split = applyTool(patched, center + 1, 'remove')
  assert.equal(cluster(split.lots, center).length, 1)
})
test('adjacent roofs link and removing a section restores the original profile', () => {
  const more = applyTool(cabin, center + 1, 'build')
  const a = town(cabin),
    b = town(more)
  assert.notDeepEqual(a.top, b.top)
  assert.deepEqual(town(applyTool(more, center + 1, 'remove')).data, a.data)
})
test('all brushes build bounded mesh data', () => {
  const set = ['deck', 'stairs', 'canopy'].reduce((s, t, i) => applyTool(s, center - 5 + i, t), initial)
  const { positions, indices, colors } = geometry(town(set))
  assert.equal(colors.length, positions.length)
  assert.equal(indices.length % 6, 0)
  assert.ok(indices.length > 0 && indices.every((i) => i < positions.length / 3))
})
test('JSON import validates structure and retains changes', () => {
  const s = restyle(initial, center, 2, { color: 5, frame: 2, balcony: 0 })
  assert.deepEqual(readProject(JSON.parse(JSON.stringify({ ...s, version: 1 }))), s)
  for (const bad of [
    { seed: -1 },
    { version: 2 },
    { lots: { 9999: { h: 3 } } },
    { lots: { 1: { h: 7, look: 1, custom: { wall: 100 } } } },
  ])
    assert.throws(() => readProject({ version: 1, ...s, ...bad }))
})
test('Java export formats are compressed NBT and Bedrock uses little endian', async () => {
  const world = town(cabin)
  for (const type of ['schem', 'litematic', 'nbt']) {
    const raw = gunzipSync(await minecraft(type, world))
    assert.equal(raw[0], 10)
    assert.ok(raw.includes('minecraft:air'))
  }
  const bedrock = Buffer.from(await minecraft('mcstructure', world))
  assert.equal(bedrock[0], 10)
  assert.equal(bedrock.readUInt16LE(4), 14)
  assert.ok(bedrock.includes('block_indices'))
})

import { pick, layer, FLOOR, STEP } from '../src/town.js'
import { N } from '../src/world.js'
const ray = (x, y, z, dx, dy, dz) => ({ p: new Vector3(x, y, z), dir: new Vector3(dx, dy, dz) })
test('upper wall clicks create an open span on posts, not ground-level rooms', () => {
  const tower = applyTool(applyTool(cabin, center, 'build'), center, 'build')
  const wall = pick(ray(120, 30, 158, 0, 0, -1), town(tower), tower, 'build')
  assert.deepEqual(wall, { key: center + SIDE, level: 2 })
  const wing = applyTool(tower, wall.key, 'build', wall.level)
  assert.deepEqual(wing.lots[wall.key].layers, [null, null, 'build'])
  const world = town(wing)
  const at = (x, y, z) => world.data[x + z * N + y * N * N]
  assert.ok(at(113, 6, 129))
  assert.ok(at(113, 18, 129))
  assert.equal(at(120, 6, 136), 0)
  assert.equal(at(120, 18, 136), 0)
  assert.ok(at(120, 24, 136))
  assert.deepEqual(readProject({ ...wing, version: 1 }), wing)
  assert.deepEqual(applyTool(wing, wall.key, 'remove'), tower)
})
test('roof deck removes the slope, joins adjacent decks, and points stairs to the landing', () => {
  const next = applyTool(cabin, center + 1, 'build')
  const deckHit = pick(ray(120, 70, 120, 0, -1, 0), town(next), next, 'deck')
  assert.deepEqual(deckHit, { key: center, level: 1 })
  const balcony = applyTool(next, center, 'deck', deckHit.level)
  const flat = applyTool(balcony, center + 1, 'deck', 1)
  assert.equal(layer(flat.lots[center], 0), 'build')
  assert.equal(layer(flat.lots[center], 1), 'deck')
  const world = town(flat)
  assert.equal(world.top[120 * N + 120], FLOOR + 1)
  assert.equal(world.top[120 * N + 127], FLOOR + 1)
  assert.equal(world.top[120 * N + 128], FLOOR + 1)
  const stairsHit = pick(ray(120, 60, 127, 0, -1, 0), world, flat, 'stairs')
  assert.deepEqual(stairsHit, { key: center + SIDE, level: 0 })
  const withStairs = town(applyTool(flat, stairsHit.key, 'stairs', stairsHit.level))
  assert.equal(withStairs.top[127 * N + 120], FLOOR + 1)
  assert.ok(withStairs.top[128 * N + 120] > withStairs.top[143 * N + 120])
  assert.deepEqual(town(applyTool(balcony, center, 'remove')).data, town(next).data)
})
test('deleting the bottom of a bridge leaves posts and an arch that can be filled', () => {
  let s = empty
  for (let k of [center - 1, center, center + 1])
    for (let n = 0; n < 2; n++) s = applyTool(s, k, 'build')
  const bridge = applyTool(s, center, 'remove', 0)
  assert.equal(layer(bridge.lots[center], 0), null)
  const { data } = town(bridge)
  assert.equal(data[120 * N + 120 + 5 * N * N], 0)
  assert.ok(data[120 * N + 120 + 11 * N * N])
  assert.ok(data[120 * N + 120 + 10 * N * N - 4])
  assert.deepEqual(town(applyTool(bridge, center, 'build', 0)).data, town(s).data)
})
test('overhanging roof picks its owner even in an empty neighboring plot', () => {
  const hit = pick(ray(120, 60, 8 * STEP + 2, 0, -1, 0), town(cabin), cabin, 'build')
  assert.deepEqual(hit, { key: center, level: 1 })
})
test('generated texture coordinates and ownership match visible vertices', () => {
  const world = town(initial)
  const g = geometry(world)
  assert.equal(g.uv.length * 3, g.positions.length * 2)
  assert.equal(g.faceOwners.length * 12, g.positions.length)
  assert.ok(g.faceOwners.every((i) => initial.lots[i]))
  assert.ok(g.uv.every((u) => u >= 0 && u <= 1))
  assert.ok(world.palette.length <= 256)
})
test('validate sparse and legacy JSON projects', () => {
  const s = { ...empty, version: 1, lots: { 112: { look: 2, h: 2, kind: 'deck' } } }
  const lot = readProject(s).lots[112]
  assert.equal(layer(lot, 0), 'build')
  assert.equal(layer(lot, 1), 'deck')
  for (const layers of [[null, null], ['deck'], ['build', 'bad'], [null, 'build', 'deck']]) {
    assert.throws(() => readProject({ ...s, lots: { 112: { ...lot, layers } } }))
  }
})

import { examples, example } from '../src/examples.js'
test('every example survives project save/load with its open spans', () => {
  for (const key in examples) {
    const state = example(key)
    assert.deepEqual(readProject(JSON.parse(JSON.stringify({ ...state, version: 1 }))), state)
    const { data, owners, top } = town(state)
    assert.ok(top.some(Boolean))
    for (let i = 0; i < top.length; i++) {
      if (!top[i]) continue
      const index = i + N * N * top[i]
      assert.ok(data[index] && state.lots[owners[index] - 1])
    }
  }
})
test('roof pitch, ridge and tint adjustments change the generated model independently', () => {
  const basic = town(cabin)
  for (const key of ['shapeVariant', 'ridgeVariant']) {
    const changed = town(restyle(cabin, center, cabin.lots[center].look, { [key]: 1 }))
    assert.notDeepEqual(changed.top, basic.top)
  }
  const shade = town(restyle(cabin, center, cabin.lots[center].look, { colorVariant: 2 }))
  assert.notDeepEqual(shade.palette, basic.palette)
  assert.deepEqual(shade.top, basic.top)
})

import { planRoofs } from '../src/roofs.js'
import { adjacent, cell } from '../src/town.js'
import { trails, paving } from '../src/landscape.js'

function blueprint(plan) {
  const lots = {}
  for (const [z, row] of plan.entries())
    for (const [x, c] of [...row].entries()) {
      if (c === '#') lots[cell(6 + x, 6 + z)] = { h: 2, kind: 'build', look: 0, custom: {} }
    }
  return { lots, plans: planRoofs(lots, SIDE, adjacent, (l) => l?.kind === 'build') }
}
test('a rectangular wing shares one ridge across all internal boundaries', () => {
  const { plans, lots } = blueprint(['###', '###'])
  const a = plans.get(cell(6, 6)),
    b = plans.get(cell(6, 7))
  assert.equal(a.keys.size, 6)
  assert.equal(a.axisX, true)
  assert.equal(a.sample(6, 15)[1], true)
  assert.equal(b.sample(6, 0)[1], true)
  assert.equal(a.sample(6, 7)[1], false)
  const world = town({ lots, seed: 42 })
  const heights = Array.from({ length: 32 }, (_, n) => world.top[103 + (96 + n) * N])
  assert.equal(heights[15], heights[16])
  for (let i = 1; i < 16; i++) {
    assert.ok(heights[i] >= heights[i - 1])
    assert.ok(heights[31 - i] >= heights[32 - i])
  }
})
test('continuous roof seams across L, T, plus and courtyard layouts', () => {
  for (const layout of [
    ['##', '#.'],
    ['###', '.#.'],
    ['.#.', '###', '.#.'],
    ['###', '#.#', '###'],
  ]) {
    const { plans } = blueprint(layout)
    for (const [k, part] of plans) {
      const [front, right] = adjacent(k)
      for (let q = 0; q < 16; q++) {
        if (plans.has(front)) assert.deepEqual(part.sample(q, 15), plans.get(front).sample(q, 0))
        if (plans.has(right)) assert.deepEqual(part.sample(15, q), plans.get(right).sample(0, q))
      }
    }
  }
})
test('distant and oblique rays intersect the field from outside its bounds', () => {
  const world = town(cabin)
  assert.deepEqual(pick(ray(120, 12, 3000, 0, -0.002, -1), world, cabin, 'repaint'), {
    key: 112,
    level: 0,
  })
  assert.equal(pick(ray(120, 3000, 120, 0, -1, 0), world, cabin, 'build').level, 1)
  assert.equal(pick(ray(3, 120, 3, 0, -1, 0), world, cabin, 'build').key, 0)
  assert.equal(pick(ray(140, 12, 3000, 0, 1, 1), world, cabin, 'build').key, -1)
})
test('village paths avoid all occupied cells and leave export geometry unchanged', () => {
  const s = example('village'),
    w = town(s)
  assert.equal(w.entrances.length, 7)
  const before = w.data.slice()
  const { gates, links } = trails(s.lots, w.entrances)
  assert.equal(gates.length, 7)
  for (const [a, b] of links) {
    assert.ok(!s.lots[a] && !s.lots[b])
    assert.ok(adjacent(a).includes(b))
  }
  const path = paving(s.lots, w.entrances)
  assert.ok(path.attributes.position.count > 1000)
  assert.deepEqual(w.data, before)
  path.dispose()
})
test('a side dormer, chimney and glass change the outside surfaces of a standalone room', () => {
  const off = town(restyle(cabin, center, 0, { dormer: 0, chimney: 0 }))
  const on = town(restyle(cabin, center, 0, { dormer: 1, chimney: 1 }))
  assert.notDeepEqual(off.top, on.top)
  assert.ok(on.patterns.some((t) => t === 7))
  // A chimney can end level with a raised ridge. Check each feature at its own position.
  const chimney = 7 * STEP + 11 + (7 * STEP + 4) * N,
    dormer = 7 * STEP + 16 + (7 * STEP + 8) * N
  assert.equal(on.top[chimney] - off.top[chimney], 7)
  assert.ok(on.top[dormer] > off.top[dormer])
})
