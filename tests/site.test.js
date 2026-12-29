import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { landFixture, landVolume } from './fixtures/land.js'
import { readTerrain, fullTerrain } from '../src/terrain-file.js'
import { terrainScene } from '../src/terrain-scene.js'
import { terrainOnly, patch } from '../src/settlement.js'
import { previewHouse } from '../src/site-tools.js'
import { buildings } from '../src/buildings.js'
import { town, applyTool, pick, cluster } from '../src/town.js'
import { geometry } from '../src/mesh.js'
import { construction } from '../src/construction.js'
import { sculpt } from '../src/sculpt.js'
import { readProject } from '../src/files.js'
import { N } from '../src/world.js'

const empty = { lots: {}, seed: 42716 }
async function map(model) {
  const t = await readTerrain(await landFixture(3, model))
  sculpt(t)
  return terrainScene(t)
}
function update(scene, state) {
  const world = town(state)
  scene.houses(world)
  scene.calculate(true, 'max', 0)
  scene.shifts = scene.columns(world)
  return world
}
test('preset, second house and move have distinct positions at one-block precision in all four orientations', async () => {
  const land = await map()
  const bake = previewHouse(empty, buildings.bakery.state, null, land)
  assert.ok(bake.at(1, 1).error)
  const initial = bake.at(87, 99)
  const first = initial.state
  assert.equal(Object.keys(first.lots).length, 4)
  assert.deepEqual(empty.lots, {})
  update(land, first)
  const shop = previewHouse(first, buildings.cornerShop.state, null, land)
  assert.ok(shop.at(87, 99).error)
  const next = shop.at(186, 142)
  const both = next.state
  update(land, both)
  const moving = previewHouse(both, null, initial.key, land)
  assert.ok(moving.at(186, 142).error)
  const moved = moving.at(131, 171)
  const s = moved.state
  assert.deepEqual(readProject({ ...s, version: 1 }).lots, s.lots)
  assert.deepEqual(s.lots[next.key], both.lots[next.key])
  assert.deepEqual(s.lots[initial.key].rooms, first.lots[initial.key].rooms)
  assert.equal(cluster(s.lots, initial.key).length, 4)
  for (let r = 0; r < 4; r++) {
    land.coord.center(null, r)
    const world = update(land, s)
    const [dx, , dz] = land.origin(initial.key)
    assert.equal((initial.key % 15) * 16 + 8 + dx, 130)
    assert.equal(Math.floor(initial.key / 15) * 16 + 8 + dz, 170)
    const ray = { p: new Vector3(130.5, 300, 170.5), dir: new Vector3(0, -1, 0) }
    assert.equal(pick(ray, world, s, 'repaint', false, land).key, initial.key)
    const c = land.site.cols.find((c) => c?.foot && land.site.houses[c.id].keys.includes(initial.key))
    assert.ok(
      land.output.changes.some((a, i) => i % 3 === 0 && a === land.coord.index(c.x * 2, c.z * 2)),
    )
  }
})
test('building on a displaced lot, rebasing on a slope and rapid edits animate in the correct coordinates', async () => {
  const land = await map()
  const local = (state) => {
    const world = update(land, state)
    return { state, world, geo: land.lift(geometry(world)) }
  }
  const blank = local(empty)
  const s = applyTool(empty, 112, 'build', 0)
  s.lots[112].offset = [-34, -31]
  const base = local(s)
  const hit = { action: 'build', key: 112, level: 0 }
  const start = construction(blank, base, hit)
  const [x, y, z] = land.origin(112)
  assert.ok(y < -4)
  start.sample(124)
  for (const b of start.active.values()) {
    assert.equal(b.y, Math.floor(b.k / (N * N)) + 0.5 + y)
    assert.equal(b.x, (b.k % N) + 0.5 - N / 2 + x)
    assert.equal(b.z, (Math.floor(b.k / N) % N) + 0.5 - N / 2 + z)
  }
  const more = applyTool(s, 113, 'build', 0)
  assert.deepEqual(more.lots[113].offset, s.lots[112].offset)
  const extra = local(more)
  const motion = construction(base, extra, { ...hit, key: 113 }, start.active)
  for (const time of [0, 55, 142, motion.duration]) {
    motion.sample(time)
    assert.ok(motion.geo.positions.every(Number.isFinite))
  }
  assert.deepEqual(motion.geo.positions.slice(0, extra.geo.positions.length), extra.geo.positions)
})
test('manual paths preserve previous paint, grade slopes and water, undo, erase and export in map coordinates', async () => {
  const model = landVolume(30, 30, 30)
  model.names.push('minecraft:water[level=0]')
  model.voxels[12 + 9 * 30 + 13 * 900] = 4
  const land = await map(model),
    t = land.t
  const brush = sculpt(t)
  const draw = (tool, material) => {
    brush.begin(4, 9, { radius: 0, material, tool })
    if (tool !== 'paint') {
      brush.move(19, 9)
      brush.move(24, 14)
    }
    brush.end()
  }
  draw('paint', 'moss_block')
  const saved = new Map(t.edits)
  draw('path', 'stone_bricks')
  const out = patch(terrainOnly(t))
  assert.equal(out.manual.road.size, 26)
  assert.ok(out.steps > 0)
  assert.equal(out.bridges, 1)
  for (const i of out.manual.road)
    for (const d of [1, t.w])
      if (out.manual.road.has(i + d))
        assert.ok(Math.abs(out.manual.levels[i] - out.manual.levels[i + d]) <= 1)
  const full = await readTerrain(await fullTerrain(t, out, false))
  assert.equal(full.names[full.voxels[12 + 9 * 30 + 13 * 900]], 'minecraft:spruce_planks')
  draw('erasePath')
  assert.deepEqual(t.edits, saved)
  brush.undo()
  assert.deepEqual(patch(terrainOnly(t)).changes, out.changes)
  brush.undo()
  assert.deepEqual(t.edits, saved)
  brush.redo()
  assert.deepEqual(patch(terrainOnly(t)).changes, out.changes)
})
test('a saved map survey keeps exact coordinates on reopen and ignores a different selection', async () => {
  const land = await map()
  land.coord.center(null, 1)
  land.coord.move(8, -13)
  const saved = readProject({
    ...empty,
    version: 1,
    survey: { ...land.coord.survey(), width: 3, median: true },
  })
  const copy = terrainScene(land.t)
  assert.equal(copy.coord.restore(saved.survey), true)
  assert.deepEqual(copy.coord.address(15, 35), land.coord.address(15, 35))
  const second = terrainScene({ ...land.t, min: [-23, 5, -11] })
  assert.equal(second.coord.restore(saved.survey), false)
  assert.throws(() => readProject({ ...saved, version: 1, survey: { ...saved.survey, turn: 5 } }))
})
test('meadow placement and diagonal relocation preserve the selected house and reject overlaps', () => {
  const meadow = previewHouse(empty, buildings.bakery.state, null, null)
  const bakery = meadow.at(80, 80)
  assert.ok(bakery.state)
  const single = applyTool(bakery.state, 144, 'build', 0, true)
  const move = previewHouse(single, null, 144, null)
  assert.ok(move.at(80, 80).error)
  const result = move.at(184, 184)
  assert.ok(result.state?.lots[result.key].diagonal)
  assert.deepEqual(result.state.lots[bakery.key], bakery.state.lots[bakery.key])
  assert.equal(result.state.lots[144], undefined)
})
