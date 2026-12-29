import test from 'node:test'
import assert from 'node:assert/strict'
import { example } from '../src/examples.js'
import { town } from '../src/town.js'
import { paving, roadCells } from '../src/landscape.js'
import { pavements, roadSurface, roadHeight } from '../src/road-blocks.js'
import { roadTile } from '../src/road-surfaces.js'
import { modelPixels, useTiles } from '../src/surfaces.js'
import { minecraft, volume } from '../src/minecraft.js'
import { readTerrain, fullTerrain } from '../src/terrain-file.js'
import { readProject } from '../src/project.js'
import { landFixture, landVolume } from './fixtures/land.js'
import { fit, patch, settlement } from '../src/settlement.js'
import { terrainScene } from '../src/terrain-scene.js'
import { landGeometry } from '../src/terrain-mesh.js'
import { sculpt } from '../src/sculpt.js'

const block = (m, x, y, z) => m.names[m.voxels[x + m.w * (z + y * m.d)]]

test('a paving face spans one Java block, uses all 16 texels and has the correct height', () => {
  const state = example('twinGates')
  const doors = town(state).entrances
  for (const style of Object.keys(pavements)) {
    const cells = roadCells(state.lots, doors, undefined, style)
    const mesh = paving(state.lots, doors, undefined, style)
    const { position: p, uv } = mesh.attributes
    let tops = 0
    for (let k = 0; k < p.count; k += 6) {
      if (p.getY(k) !== p.getY(k + 2)) continue
      tops++
      const x = p.getX(k),
        z = p.getZ(k)
      assert.equal((x % 2) + (z % 2) === 0, true)
      assert.equal(p.getX(k + 2) - x, 2)
      assert.equal(p.getZ(k + 2) - z, 2)
      const name = cells.get((x + 120) / 2 + 60 * (z + 120))
      assert.ok(name)
      assert.equal(p.getY(k), 2 * (roadHeight(name) - 1))
      const id = Math.floor(uv.getX(k) * 16) + 16 * Math.floor((1 - uv.getY(k)) * 16)
      assert.equal(id, roadTile(name))
      assert.ok(Math.abs(uv.getX(k) - uv.getX(k + 2)) * 16 > 0.98)
      assert.ok(Math.abs(uv.getY(k) - uv.getY(k + 2)) * 16 > 0.98)
    }
    assert.equal(tops, cells.size)
    assert.ok(tops > 150)
    assert.deepEqual(
      new Set(cells.values()),
      new Set([roadSurface(style, false), roadSurface(style, true)]),
    )
    mesh.dispose()
  }
})

test('custom path, side, gravel and planks use the exact texture from the local pack', () => {
  const ids = { dirt_path_top: 64, dirt_path_side: 65, gravel: 66, spruce_planks: 67 }
  const images = new Map(Object.values(ids).map((id) => [id, new Uint8Array(1024).fill(id)]))
  useTiles(new Map(), ids, images)
  try {
    const tex = modelPixels(true)
    for (const key of Object.keys(ids)) {
      const t = roadTile(key.replace('_top', ''))
      const start = 4 * (Math.floor(t / 16) * 4096 + 16 * (t % 16))
      assert.equal(tex[start], ids[key])
      assert.equal(tex[start + 4 * (15 * 256 + 15)], ids[key])
    }
  } finally {
    useTiles(new Map())
  }
})

test('flat roads survive .schem without moving the paste point or burying the road in a foundation', async () => {
  for (const [sample, style, depth] of [
    ['twinGates', 'bordered', 4],
    ['diagonal', 'spruce_planks', 0],
    ['village', 'causeway', 2],
  ]) {
    const state = readProject({ ...example(sample), version: 1, pavement: style })
    assert.equal(state.pavement, style)
    const world = town(state)
    const cells = roadCells(state.lots, world.entrances, state.districts, style)
    const house = volume(world, false, true)
    const before = await readTerrain(await minecraft('schem', world, depth))
    const after = await readTerrain(await minecraft('schem', world, depth, cells))
    const dx = before.delta[0] - after.delta[0],
      dz = before.delta[2] - after.delta[2]
    assert.equal(after.delta[1], before.delta[1])
    let added = 0
    for (let y = 0; y < after.h; y++)
      for (let z = 0; z < after.d; z++)
        for (let x = 0; x < after.w; x++) {
          const expected =
            x >= dx && x < dx + before.w && z >= dz && z < dz + before.d
              ? block(before, x - dx, y, z - dz)
              : 'minecraft:air'
          const name = block(after, x, y, z)
          if (expected === name) continue
          assert.equal(expected, 'minecraft:air')
          assert.equal(y, depth)
          assert.equal(name, 'minecraft:' + cells.get(house.xmin + x - dx + 120 * (house.zmin + z - dz)))
          added++
        }
    assert.ok(added > cells.size * 0.8)
  }
  assert.throws(() => readProject({ version: 1, seed: 1, lots: {}, pavement: 'unknown' }))
})

test('terrain renders the 15/16 surface and exposed soil lip, including across chunk boundaries', async () => {
  const m = landVolume(34, 7, 10)
  m.voxels.fill(0)
  m.voxels.fill(2, 0, 34 * 7 * 3)
  const t = await readTerrain(await landFixture(2, m))
  const edit = sculpt(t)
  edit.begin(31, 3, { tool: 'path', material: 'dirt_path', radius: 0 })
  edit.end()
  const scene = terrainScene(t)
  scene.calculate(false, 'max', 0)
  const chunks = landGeometry(scene)
  const [x, z] = scene.coord.position(31 + 3 * 34).map((v) => v - 120)
  let tops = 0,
    edges = 0
  for (const chunk of chunks.values()) {
    for (let k = 0; k < chunk.positions.length; k += 12) {
      const p = chunk.positions.subarray(k, k + 12)
      const xx = [p[0], p[3], p[6], p[9]],
        yy = [p[1], p[4], p[7], p[10]],
        zz = [p[2], p[5], p[8], p[11]]
      if (
        Math.min(...xx) < x ||
        Math.max(...xx) > x + 2 ||
        Math.min(...zz) < z ||
        Math.max(...zz) > z + 2
      )
        continue
      if (yy.every((y) => y === -0.125)) tops++
      if (Math.min(...yy) === -0.125 && Math.max(...yy) === 0) edges++
    }
  }
  assert.equal(tops, 1)
  assert.equal(edges, 4)
})

test('automatic paving on imported terrain is exported; manual path material takes priority', async () => {
  const m = landVolume(64, 64, 40)
  m.voxels.fill(0)
  m.voxels.fill(2, 0, 64 * 64 * 5)
  const terrain = await readTerrain(await landFixture(3, m))
  const site = settlement(town({ ...example('twinGates'), pavement: 'spruce_planks' }))
  const brush = sculpt(terrain)
  const plan = fit(site, terrain, { width: 3 })
  assert.ok(plan.road.size)
  const track = Array.from(plan.road).find((i) => !plan.cols[i])
  const j = plan.src[track]
  brush.begin(j % 64, Math.floor(j / 64), { tool: 'path', material: 'gravel', radius: 0 })
  brush.end()
  const out = patch(fit(site, terrain, { width: 3 }))
  const result = await readTerrain(await fullTerrain(terrain, out, true))
  for (const i of plan.road) {
    const t = plan.src[i]
    assert.equal(
      block(result, t % 64, 4, Math.floor(t / 64)),
      i === track ? 'minecraft:gravel' : 'minecraft:spruce_planks',
    )
  }
})
