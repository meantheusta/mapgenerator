import { walkMap } from '../src/walk.js'
import { stepPoint, skybridges } from '../src/access.js'
import { paving } from '../src/landscape.js'
import { description } from '../src/placement.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { town, layer, applyTool } from '../src/town.js'
import { example } from '../src/examples.js'
import { N } from '../src/world.js'
import { volume } from '../src/minecraft.js'
import { landVolume, landFixture } from './fixtures/land.js'
import { readTerrain, fullTerrain } from '../src/terrain-file.js'
import { sculpt } from '../src/sculpt.js'
import { fit, patch, settlement, rotateBlock } from '../src/settlement.js'
import { passageWorld } from '../src/passages.js'
import { readProject } from '../src/project.js'
const room = { look: 2, custom: {}, h: 2, kind: 'build' }
const house = { lots: { 112: room }, seed: 300 }
const block = (m, x, y, z) => m.names[m.voxels[x + z * m.w + y * m.w * m.d]]
test('two supported ends make a reversible second-floor gallery in either axis', () => {
  for (const step of [1, 15]) {
    let s = { seed: 1, lots: { [112 - step]: room, [112 + step]: { ...room, look: 3 } } }
    const a = applyTool(s, 112, 'build', 1)
    assert.equal(a.lots[112 + step].look, 3)
    const w = town(a)
    assert.deepEqual(w.spans.get(112), { axis: step === 1 ? 1 : 0, floor: 1 })
    const m = volume(w, false, true)
    for (let n = 0; n < 8; n++)
      for (let lane of [3, 4]) {
        const x = 56 + (step === 1 ? n : lane) - m.xmin,
          z = 56 + (step === 1 ? lane : n) - m.zmin
        assert.equal(block(m, x, 6, z), 'minecraft:oak_planks')
        for (const y of n >= 2 && n <= 5 ? [7, 8, 9, 1, 2, 3] : [7, 8, 9])
          assert.equal(block(m, x, y, z), 'minecraft:air')
      }
    assert.equal(skybridges(applyTool(a, 112 - step, 'remove', 1).lots, layer).size, 0)
  }
  const run = { 110: room, 114: room }
  for (const k of [111, 112, 113]) run[k] = { ...room, layers: [null, 'build'] }
  assert.equal(skybridges(run, layer).size, 3)
  assert.equal(skybridges(example('crossing').lots, layer).size, 1)
})
test('hand-painted and imported routes survive placement, rotation and exact schem round trips', async () => {
  const w = town(house),
    s = settlement(w)
  for (const turn of [0, 1, 2, 3]) {
    const m = landVolume(44, 44, 40)
    m.names.push('minecraft:dirt_path')
    m.voxels.fill(0)
    m.voxels.fill(1, 0, 44 * 44 * 7)
    for (let z = 0; z < 44; z++) m.voxels[22 + 44 * z + 6 * 44 * 44] = 4
    const t = await readTerrain(await landFixture(3, m)),
      brush = sculpt(t)
    brush.begin(0, 21, { tool: 'path', material: 'cobblestone', radius: 0 })
    brush.move(43, 21)
    brush.end()
    const p = fit(s, t, { turn, width: 0 }),
      out = patch(p)
    const edited = await readTerrain(await fullTerrain(t, out, true))
    const v = passageWorld(w, p)
    assert.notEqual(v, w)
    let arches = 0
    for (let a = 0; a < 44; a++)
      for (const [x, z, material] of [
        [a, 21, 'cobblestone'],
        [22, a, a === 21 ? 'cobblestone' : 'dirt_path'],
      ]) {
        assert.equal(block(edited, x, 6, z), 'minecraft:' + material)
        for (let y = 7; y < 11; y++) assert.equal(block(edited, x, y, z), 'minecraft:air')
        if (block(edited, x, 11, z) === 'minecraft:spruce_planks') arches++
      }
    assert.ok(arches > 5)
    for (const [i, pass] of p.passages) {
      const c = p.cols[i],
        k = c.x * 2 + c.z * 2 * N
      for (let h = 0; h < 2 * (pass.cap - 6); h++) assert.equal(v.data[k + h * N * N], 0)
      assert.equal(v.data[k + N * N * 12], w.data[k + N * N * 12])
    }
    const moved = fit(s, t, { turn, width: 0, x: -2, z: -2 })
    assert.equal(moved.passages.size, 0)
    assert.equal(passageWorld(w, moved), w)
  }
})
test('stepped hillside foundations have real openings and keep the original terrain under them', async () => {
  const t = await readTerrain(await landFixture(2, landVolume(100, 84, 45)))
  sculpt(t)
  const counts = []
  for (const foundation of [1, 2, 3]) {
    const state = { seed: 42716, version: 1, lots: {} }
    for (let i = 109; i <= 115; i++) state.lots[i] = { ...room, h: 1, custom: { facade: 2, foundation } }
    const w = town(readProject(state))
    const p = fit(settlement(w), t, { width: 0 })
    const out = patch(p)
    counts.push(out.fill)
    const file = await readTerrain(await fullTerrain(t, out, true))
    let n = 0
    for (const i of p.houses[0].feet) {
      const j = p.src[i],
        x = j % t.w,
        z = Math.floor(j / t.w),
        y = t.ground[j]
      if (p.houses[0].y - y < 5) continue
      assert.equal(block(file, x, y, z), block(t, x, y, z))
      assert.notEqual(block(file, x, p.houses[0].y - 1, z), 'minecraft:air')
      if (block(file, x, y + 2, z) === 'minecraft:air') n++
    }
    assert.equal(n > 0, foundation !== 3)
  }
  assert.ok(counts[0] < counts[2] && counts[1] < counts[2])
})
test('workstations survive Java export and room rotations', () => {
  const styles = {
    1: 'smoker',
    3: 'lectern',
    4: 'smithing_table',
    7: 'cartography_table',
    8: 'brewing_stand',
    9: 'anvil',
    11: 'cake',
    13: 'jukebox',
    14: 'bed',
  }
  for (let variant = 0; variant < 6; variant++) {
    const lots = {}
    for (const [j, t] of Object.keys(styles).entries())
      lots[96 + Math.floor(j / 3) * 15 + (j % 3)] = {
        ...room,
        h: 1,
        rooms: { 0: +t },
        arrangements: { 0: variant },
      }
    const m = volume(town({ lots, seed: 1 }), false, true)
    const names = Array.from(new Set(m.voxels), (id) => m.names[id])
    for (const id of Object.values(styles))
      assert.ok(
        names.some((n) => n.includes(id)),
        id,
      )
    assert.ok(names.every((n) => !n.includes('undefined')))
  }
})
test('placing a third house over an automatically routed street keeps the original route clear', async () => {
  const { terrainScene } = await import('../src/terrain-scene.js')
  const land = terrainScene(await readTerrain(await landFixture()))
  sculpt(land.t)
  const lots = { 107: { h: 1, look: 0, custom: {} }, 117: { h: 1, look: 0, custom: {} } }
  land.houses(town({ lots, seed: 42716 }))
  land.calculate(true, 'max', 3)
  const old = land.plan
  land.houses(town({ lots: { ...lots, 127: room }, seed: 42716 }))
  land.calculate(true, 'max', 3)
  const p = land.plan
  assert.ok(p.passages.size)
  for (const i of old.road) assert.ok(p.held.has(old.src[i]))
  assert.equal(land.t.edits.size, 0)
  land.calculate(true, 'max', 3)
  assert.equal(land.plan.passages.size, p.passages.size)
  land.calculate(true, 'max', 0)
  assert.equal(land.plan.passages.size, 0)
})
test('all four staircase positions support each narrow width without blocking passage', () => {
  const { lots } = example('crossing')
  for (const mode of [4, 5]) {
    for (const step of [1, 15, -1, -15]) {
      const state = {
        seed: 7,
        lots: {
          112: lots[111],
          [112 + step]: { h: 1, kind: 'stairs', look: 0, custom: { stairStyle: mode } },
        },
      }
      const w = town(readProject({ version: 1, ...state }))
      const k = 112 + step
      const nav = walkMap(w, state)
      const dir = w.ramps.get(k).turn
      let height = 1
      for (let a = 15; a >= 0; a--) {
        const pos = stepPoint(dir, 7, a)
        const point = nav.surface((k % 15) * 16 + pos[0], Math.floor(k / 15) * 16 + pos[1], height)
        assert.ok(point, mode + ' at ' + k + ' tread ' + a)
        height = point.y
      }
      assert.equal(height, 13)
    }
  }
})
test('an entrance directly above an imported hillside trail never extends stairs onto that trail', async () => {
  const m = landVolume(96, 96, 42)
  m.voxels.fill(0)
  m.names.push('minecraft:dirt_path')
  for (let z = 0; z < 96; z++)
    for (let x = 0; x < 96; x++) {
      const h = 14 - Math.floor(x / 8)
      for (let y = 0; y <= h; y++) m.voxels[x + 96 * z + 9216 * y] = y === h ? (x === 48 ? 4 : 2) : 1
    }
  const t = await readTerrain(await landFixture(3, m))
  sculpt(t)
  const p = fit(settlement(town(example('hillsideHouse'))), t)
  const final = await readTerrain(await fullTerrain(t, patch(p), true))
  for (let z = 0; z < 96; z++) {
    assert.equal(block(final, 48, 8, z), 'minecraft:dirt_path')
    for (let h = 1; h <= 4; h++) assert.equal(block(final, 48, 8 + h, z), 'minecraft:air')
  }
})

const towers = (step) => {
  const face = Number(step === 1 || step === 16)
  const tower = (front) => ({ ...room, look: 19, front, diagonal: step === 14 || step === 16 })
  return {
    seed: 42716,
    lots: { [112 - step]: tower(face), [112 + step]: tower(face + 2) },
  }
}

test('linking two palaces preserves both crowns, front doors and the exact street mesh', () => {
  for (const step of [1, 15, 14, 16]) {
    const state = towers(step)
    const diagonal = state.lots[112 + step].diagonal
    const hit = { key: 112, level: 1, diagonal }
    assert.match(description(state.lots, hit, 'build'), /Крытый переход/)
    const linked = applyTool(state, 112, 'build', 1, diagonal)
    const before = town(state)
    const after = town(linked)
    assert.deepEqual(after.entrances, before.entrances)
    const doors = (w) => w.layout.doorways.filter((d) => d.isDoor).map((d) => [d.key, d.face])
    assert.deepEqual(doors(after), doors(before))
    for (const k of before.entrances) {
      const centre = 16 * (k % 15) + 8 + N * (16 * Math.floor(k / 15) + 8)
      assert.ok(before.top[centre] > 40)
      assert.equal(after.top[centre], before.top[centre])
    }
    const original = paving(state.lots, before.entrances)
    const current = paving(linked.lots, after.entrances)
    const points = original.attributes.position
    const alongStreet = Array.from({ length: points.count }, (_, i) =>
      step === 1 ? points.getZ(i) : points.getX(i),
    )
    assert.ok(Math.max(...alongStreet) > 16 && Math.min(...alongStreet) < -16)
    assert.deepEqual(current.attributes.position.array, original.attributes.position.array)
    original.dispose()
    current.dispose()
    if (!diagonal) {
      const walk = walkMap(after, linked)
      for (let u = -2; u < 18; u++) {
        const clear = [7, 8].some((q) =>
          walk.surface(112 + (step === 1 ? u : q), 112 + (step === 1 ? q : u), 13),
        )
        assert.ok(clear, 'walkable gallery at ' + u)
      }
    }
    assert.deepEqual(applyTool(linked, 112, 'remove', 1).lots, state.lots)
  }
})

test('building on a linked wing does not restyle the opposite tower', () => {
  const state = towers(1)
  state.lots[113].look = 6
  const joined = applyTool(state, 112, 'build', 1)
  const changed = applyTool(joined, 111, 'build', 2)
  assert.deepEqual(changed.lots[113], state.lots[113])
  assert.equal(changed.lots[111].h, 3)
})

test('the street and the gallery share columns in rotated schematics, including changes-only output', async () => {
  const state = applyTool(towers(1), 112, 'build', 1)
  const site = settlement(town(state))
  const terrain = await readTerrain(await landFixture(3, landVolume(64, 64, 50)))
  for (let turn = 0; turn < 4; turn++) {
    const plan = fit(site, terrain, { turn, width: 3 })
    assert.equal(plan.houses.length, 1)
    const b = plan.houses[0]
    assert.equal(b.gates.length, 4)
    const connected = new Set([b.gates[0]])
    for (const i of connected)
      for (const j of [i - 1, i + 1, i - plan.w, i + plan.w]) if (plan.road.has(j)) connected.add(j)
    assert.ok(b.gates.every((i) => connected.has(i)))
    assert.equal(connected.size, plan.road.size)
    const out = patch(plan)
    const file = await readTerrain(await fullTerrain(terrain, out, true))
    const changes = await readTerrain(await out.download())
    let shared = 0
    for (const i of plan.road) {
      const c = plan.cols[i]
      if (!c) continue
      shared++
      const x = plan.src[i] % terrain.w,
        z = Math.floor(plan.src[i] / terrain.w)
      const y = plan.levels[i]
      assert.match(block(file, x, y, z), /dirt_path|_stairs/)
      for (let h = 1; h <= 2; h++) assert.equal(block(file, x, y + h, z), 'minecraft:air')
      const [dx, dy, dz] = out.move
      assert.equal(block(changes, x - dx, y - dy, z - dz), block(file, x, y, z))
      for (const [h, id] of c.blocks) {
        const name = rotateBlock(site.model.names[id], turn)
        assert.equal(block(file, x, b.y + h, z), name)
        assert.equal(block(changes, x - dx, b.y + h - dy, z - dz), name)
      }
    }
    assert.ok(shared >= 6)
    assert.equal(fit(site, terrain, { turn, width: 0 }).road.size, 0)
  }
})
