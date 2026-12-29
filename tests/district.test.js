import { paving } from '../src/landscape.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import { districtMap, entireMap, selection, fillDistrict } from '../src/district.js'
import { terrainScene } from '../src/terrain-scene.js'
import { readTerrain } from '../src/terrain-file.js'
import { readProject } from '../src/files.js'
import { walkMap } from '../src/walk.js'
import { town, cluster } from '../src/town.js'
import { landFixture, landVolume } from './fixtures/land.js'
import { sculpt } from '../src/sculpt.js'

const empty = { lots: {}, seed: 42716 }
const load = async () => terrainScene(await readTerrain(await landFixture(3, landVolume(96, 80))))
const lShape = ({ left: x, back: z }) => [
  [x, z],
  [x + 80, z],
  [x + 80, z + 32],
  [x + 32, z + 32],
  [x + 32, z + 80],
  [x, z + 80],
]
const compact = { density: 100, size: 'small', rows: true, height: 1, seed: 42, rise: 9 }

test('A concave lasso tests the interior as well as the corners, independently of winding', () => {
  const map = districtMap()
  const path = [
    [0, 0],
    [90, 0],
    [90, 64],
    [56, 64],
    [56, 14],
    [44, 14],
    [44, 64],
    [0, 64],
  ]
  const { area, contains, mask } = selection(map, path)
  assert.equal(area, 90 * 64 - 12 * 50)
  assert.ok(!contains(32, 8, 36, 32))
  assert.ok(contains(56, 0, 34, 64))
  assert.deepEqual(selection(map, path.reverse()).mask, mask)
  assert.equal(
    fillDistrict(empty, map, [
      [0, 0],
      [11, 1],
      [9, 9],
    ]).stats.count,
    0,
  )
})
test('Density keeps existing models, options change the design and flat plots remain editable', () => {
  const map = districtMap(),
    path = entireMap(map)
  const run = (options) => fillDistrict(empty, map, path, { seed: 71, ...options })
  const a = run({ density: 30 }),
    b = run({ density: 100 })
  assert.ok(a.stats.count < b.stats.count)
  assert.equal(b.stats.count, b.stats.capacity)
  assert.deepEqual(b.stats.plots.slice(0, a.stats.count), a.stats.plots)
  for (const [k, l] of Object.entries(a.state.lots)) assert.deepEqual(l, b.state.lots[k])
  assert.deepEqual(run({ density: 100 }), b)
  assert.notDeepEqual(run({ seed: 72 }).stats.plots, b.stats.plots)
  const c = run({ ...compact, style: 'look:33', purpose: 'shop', height: 3 })
  assert.ok(
    Object.values(c.state.lots).every((l) => l.custom.shop && l.look === 33 && l.h <= 3 && !l.offset),
  )
  assert.ok(run({ ...compact, size: 'large' }).stats.count < c.stats.count)
  assert.ok(run({ ...compact, spacing: 9 }).stats.count < c.stats.count)
  assert.deepEqual(readProject({ version: 1, ...c.state }), c.state)
  assert.deepEqual(empty.lots, {})
})
test('Maximum grade, marked paths and unbuildable terrain block plots', async () => {
  const land = await load(),
    t = land.t
  sculpt(t)
  const path = entireMap(districtMap(land))
  for (let i = 32; i < t.w * t.d; i += t.w) t.edits.set(i, { y: t.ground[i], path: 'stone_bricks' })
  const map = districtMap(land)
  assert.equal(fillDistrict(empty, map, path, { ...compact, rise: 0 }).stats.count, 0)
  const { stats } = fillDistrict(empty, map, path, compact)
  assert.ok(stats.count > 1)
  for (const p of stats.plots) assert.ok(p.x + 12 <= 32 + map.left || p.x - 4 > 32 + map.left)
  map.heights.fill(-1)
  assert.equal(fillDistrict(empty, map, path, compact).stats.count, 0)
})
test('All generated columns and widened entrance paths stay in an L on rotated, uneven land', async () => {
  const land = await load()
  for (const turn of [0, 1, 2, 3]) {
    land.coord.center(null, turn)
    land.plan = null
    const map = districtMap(land)
    const path = lShape(map),
      { mask } = selection(map, path)
    const { state, stats } = fillDistrict(empty, map, path, { ...compact, style: 'look:20' })
    assert.equal(stats.count, 16)
    const saved = JSON.parse(JSON.stringify({ ...state, version: 1 }))
    assert.deepEqual(readProject(saved), state)
    saved.districts[1].points[0][0] = null
    assert.throws(() => readProject(saved))
    land.houses(town(state))
    land.calculate(true, 'max', 5)
    const { site, plan } = land
    assert.equal(site.houses.length, stats.count)
    assert.ok(plan.road.size > 10)
    const verify = (x, z) =>
      assert.equal(mask[x - map.left + (z - map.back) * map.w], 1, 'outside lasso at ' + [x, z, turn])
    for (const c of site.cols) if (c) verify(c.x, c.z)
    const occupied = districtMap(land)
    for (const k of plan.road) {
      const [x, z] = land.coord.position(plan.src[k])
      verify(x / 2, z / 2)
      assert.equal(occupied.heights[x / 2 - map.left + (z / 2 - map.back) * map.w], -1)
    }
    const next = fillDistrict(state, occupied, entireMap(map), compact)
    assert.ok(next.stats.count > 0)
    for (const [k, v] of Object.entries(state.lots)) assert.deepEqual(next.state.lots[k], v)
    assert.ok(next.state.districts[2])
    if (!turn) {
      land.houses(town(next.state))
      land.calculate(true, 'max', 5)
      assert.equal(land.site.houses.length, stats.count + next.stats.count)
    }
  }
})

test('Rows spread over a large map, while a parcel can opt out of automatic paths', async () => {
  const map = {
    left: -100,
    back: -130,
    w: 480,
    d: 400,
    heights: new Int16Array(480 * 400),
    terrain: true,
  }
  const { stats } = fillDistrict(empty, map, entireMap(map), compact)
  assert.equal(stats.count, 49)
  for (const side of [true, false])
    for (const front of [true, false])
      assert.ok(stats.plots.some((p) => p.x < 140 === side && p.z < 70 === front))
  const land = await load()
  const small = districtMap(land)
  const { state } = fillDistrict(empty, small, lShape(small), { ...compact, roads: false })
  land.houses(town(state))
  land.calculate(true, 'max', 3)
  assert.ok(land.site.houses.length > 1)
  assert.equal(land.plan.road.size, 0)
})

test('Flat field paths obey the drawn boundary and the roads switch', () => {
  const map = districtMap()
  const path = lShape(map)
  const { mask } = selection(map, path)
  for (const roads of [true, false]) {
    const { state } = fillDistrict(empty, map, path, { ...compact, roads })
    const geometry = paving(state.lots, town(state).entrances, state.districts)
    const pos = geometry.attributes.position
    assert.equal(pos.count > 0, roads)
    for (let i = 0; i < pos.count; i += 6) {
      const x = Math.floor((pos.getX(i) + map.w) / 2)
      const z = Math.floor((pos.getZ(i) + map.d) / 2)
      assert.equal(mask[x + z * map.w], 1)
    }
    geometry.dispose()
  }
})

test('Mixed orientations count whole houses, preserve earlier placements, and round-trip', () => {
  const map = districtMap()
  const path = entireMap(map)
  for (const diagonal of [0, 5, 25, 50, 75, 95, 100]) {
    const run = (density) =>
      fillDistrict(empty, map, path, { seed: 549, diagonal, size: 'mix', density })
    const a = run(55),
      b = run(100)
    assert.ok(b.stats.count > 0)
    assert.deepEqual(b.stats.plots.slice(0, a.stats.count), a.stats.plots)
    for (const { state, stats } of [a, b]) {
      assert.equal(stats.angled, Math.round((stats.count * diagonal) / 100))
      const seen = new Set()
      let angled = 0
      for (const key of Object.keys(state.lots).map(Number)) {
        if (seen.has(key)) continue
        const group = cluster(state.lots, key)
        for (const k of group) {
          seen.add(k)
          assert.equal(state.lots[k].diagonal, state.lots[key].diagonal)
          assert.equal(state.lots[k].front, state.lots[key].front)
        }
        if (state.lots[key].diagonal) angled++
      }
      assert.equal(angled, stats.angled)
      assert.deepEqual(readProject({ version: 1, ...state }), state)
    }
  }
  assert.throws(() => readProject({ version: 1, seed: 1, lots: { 112: { look: 1, h: 1, front: 4 } } }))
})

test('Cardinal and angled buildings have matching entrances, gates, thresholds and usable rooms', async () => {
  const land = await load()
  const map = districtMap(land)
  const path = entireMap(map)
  for (const diagonal of [0, 100]) {
    const { state, stats } = fillDistrict(empty, map, path, {
      ...compact,
      diagonal,
      height: 3,
      style: 'look:2',
    })
    assert.equal(new Set(stats.plots.map((p) => p.front)).size, 4)
    const world = town(state)
    land.houses(world)
    land.calculate(true, 'max', 3)
    const walk = walkMap(world, state)
    assert.equal(land.site.houses.length, stats.count)
    const site = land.site
    for (const h of site.houses) {
      const key = h.keys[0],
        front = state.lots[key].front
      assert.ok(walk.spawn(key, 0), 'walkable room ' + key)
      assert.equal(world.layout.doorways.find((d) => d.key === key && d.isDoor)?.face, front)
      assert.equal(h.doors.length, 2)
      for (const [i, step] of h.doors) {
        assert.equal(step, [site.w, 1, -site.w, -1][front])
        const blocks = site.cols[i].blocks
        for (const y of [1, 2]) {
          const name = site.model.names[blocks.find(([t]) => t === y)[1]]
          assert.ok(name.includes('facing=' + ['north', 'west', 'south', 'east'][front]))
          assert.ok(name.includes('half=' + (y === 1 ? 'lower' : 'upper')))
        }
      }
    }
  }
})

test('Entrance choices track compass rotation, existing roads and per-house overrides', async () => {
  const land = await load()
  for (let turn = 0; turn < 4; turn++) {
    land.coord.center(null, turn)
    const map = districtMap(land)
    const { state } = fillDistrict(empty, map, entireMap(map), { ...compact, facing: '2' })
    assert.ok(Object.values(state.lots).every((l) => l.front === (2 + turn) % 4))
  }
  const map = districtMap()
  map.tracks = Array.from({ length: map.d }, (_, z) => [0, z])
  const run = (fronts) =>
    fillDistrict(empty, map, entireMap(map), { ...compact, size: 'medium', facing: 'path', fronts })
  const { state, stats } = run({})
  assert.ok(Object.values(state.lots).every((l) => l.front === 3))
  const anchor = stats.plots[0].sx + stats.plots[0].sz * 15
  const manual = run({ [anchor]: 1 })
  assert.equal(manual.stats.count, stats.count)
  for (const key of Object.keys(state.lots).map(Number))
    assert.equal(manual.state.lots[key].front, cluster(state.lots, anchor).includes(key) ? 1 : 3)
})

test('Side exits let a house facing the boundary reach the paths without cutting across a notch', async () => {
  const land = terrainScene(await readTerrain(await landFixture(3)))
  const m = districtMap(land)
  const path = [
    [0, 0],
    [120, 0],
    [120, 79],
    [72, 79],
    [72, 120],
    [0, 120],
  ]
  const { state, stats } = fillDistrict(empty, m, path, {
    density: 100,
    diagonal: 25,
    size: 'mix',
    purpose: 'craft',
    height: 3,
    style: 'look:9',
    rise: 14,
    seed: 44,
    rows: false,
    facing: '0',
  })
  const { mask } = selection(m, path)
  land.houses(town(state))
  land.calculate(true, 'max', 3)
  const { plan, site } = land
  assert.equal(site.houses.length, stats.count)
  assert.ok(stats.angled > 0)
  for (const c of site.cols) if (c) assert.equal(mask[c.x + c.z * m.w], 1)
  for (const h of plan.houses) assert.ok(h.gates.some((g) => plan.road.has(g)))
  for (const i of plan.road) assert.equal(mask[plan.src[i]], 1)
})
