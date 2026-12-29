import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { applyTool, restyle, linkedLots, looks, pick, town } from '../src/town.js'
import { example } from '../src/examples.js'
import { description } from '../src/placement.js'
import { readProject } from '../src/project.js'
import { volume } from '../src/minecraft.js'
import { styleNames } from '../src/styles.js'

const room = (look, custom = {}) => ({ h: 2, look, custom })
const join = (state, key, from, tilted = false) =>
  applyTool(state, key, 'build', 1, tilted, undefined, from)
const reopen = (state) => readProject(JSON.parse(JSON.stringify({ version: 1, ...state })))
const at = (m, x, y, z) => m.names[m.voxels[x - m.xmin + m.w * (z - m.zmin + y * m.d)]]

test('the clicked upper wall sets both facades and the gallery, without destroying the separate houses', () => {
  const pair = {
    seed: 42716,
    lots: {
      111: { ...room(30, { stairStyle: 4, shop: 3, foundation: 2 }), rooms: { 0: 11 }, front: 0 },
      113: {
        ...room(17, { stairStyle: 5, variant: 1, wall: 3, color: 11 }),
        flooring: { 1: 6 },
        front: 2,
      },
      73: room(12),
    },
  }
  const before = town(pair)
  for (const sign of [-1, 1]) {
    const ray = { p: new Vector3(120, 18, 120), dir: new Vector3(sign, 0, 0) }
    const hit = pick(ray, before, pair, 'build')
    assert.deepEqual(hit, { key: 112, level: 1, from: 112 + sign })
    const donor = pair.lots[hit.from]
    assert.ok(description(pair.lots, hit, 'build').includes(styleNames[donor.look]))
    const state = reopen(join(pair, hit.key, hit.from))
    const world = town(state)
    const lots = world.layout.lots
    for (const k of [111, 112, 113]) {
      assert.equal(lots[k].look, donor.look)
      for (const field of ['color', 'wall', 'variant'])
        assert.equal(lots[k].custom[field], donor.custom[field])
    }
    assert.equal(lots[111].rooms[0], 11)
    assert.equal(lots[111].custom.shop, 3)
    assert.equal(lots[111].custom.foundation, 2)
    assert.equal(lots[111].custom.stairStyle, 4)
    assert.equal(lots[113].flooring[1], 6)
    assert.equal(lots[113].custom.stairStyle, 5)
    assert.equal(lots[113].custom.shop, undefined)
    assert.deepEqual(lots[73], pair.lots[73])
    assert.deepEqual(world.entrances, before.entrances)
    assert.deepEqual(world.flights, before.flights)
    const painted = restyle(state, 113, lots[113].look, { ...lots[113].custom, roofMat: 2 })
    const repainted = linkedLots(reopen(painted).lots)
    for (const k of [111, 112, 113]) assert.equal(repainted[k].custom.roofMat, 2)
    assert.equal(repainted[111].custom.shop, 3)
    assert.equal(repainted[111].custom.stairStyle, 4)
    assert.equal(repainted[111].custom.foundation, 2)
    assert.equal(repainted[113].custom.stairStyle, 5)
    assert.deepEqual(applyTool(state, 112, 'remove', 1), pair)
  }
})

test('old saves, diagonal links and successive galleries follow the active span and split cleanly', () => {
  for (const step of [1, 15, 14, 16]) {
    const diagonal = [14, 16].includes(step)
    const side = (look) => ({ ...room(look), ...(diagonal ? { diagonal } : {}) })
    const lots = {
      [112 - step]: side(30),
      [112 + step]: side(17),
      112: { ...side(17), layers: [null, 'build'] },
    }
    const after = town(reopen({ seed: 1, lots }))
    assert.equal(after.spans.size, 1)
    assert.ok(Object.values(after.layout.lots).every((l) => l.look === 17))
    assert.equal(lots[112 - step].look, 30)
    delete lots[112]
    assert.ok(
      Object.values(linkedLots(join({ seed: 1, lots }, 112, 112 - step, diagonal).lots)).every(
        (l) => l.look === 30,
      ),
    )
  }
  // With no picked wall in plan view use the larger wing. A wall click wins even on the smaller one.
  const plan = { seed: 1, lots: { 110: room(30), 111: room(30), 113: room(17) } }
  assert.equal(linkedLots(join(plan, 112).lots)[113].look, 30)
  assert.equal(linkedLots(join(plan, 112, 113).lots)[110].look, 17)
  const initial = { seed: 2, lots: { 110: room(7), 112: room(17), 114: room(30) } }
  const a = join(initial, 111, 112)
  const b = reopen(join(a, 113, 114))
  assert.ok(Object.values(linkedLots(b.lots)).every((l) => l.look === 30))
  assert.deepEqual(applyTool(b, 113, 'remove', 1), a)
  assert.equal(linkedLots(a.lots)[110].look, 17)
  const c = reopen(join(a, 113, 112))
  assert.ok(Object.values(linkedLots(c.lots)).every((l) => l.look === 17))
  assert.throws(() => reopen({ seed: 1, lots: { 112: { ...room(17), joinOrder: 'bad' } } }))
})

test('the two courtyard examples export different posts, rails and roof profiles', () => {
  const east = volume(town(example('sakuraGates')), false, true)
  const desert = volume(town(example('oasisGates')), false, true)
  assert.match(at(east, 56, 7, 58), /_stem\[|_log\[/)
  assert.match(at(east, 57, 7, 58), /_fence\[.*east=true.*west=true/)
  assert.match(at(east, 59, 12, 58), /cherry/)
  for (const x of [56, 57]) assert.equal(at(desert, x, 7, 58), 'minecraft:sandstone')
  assert.equal(at(desert, 59, 12, 58), 'minecraft:air')
})

test('all styles keep the gallery floor passable and the street open underneath in Java', () => {
  for (const look of looks.keys()) {
    const base = { seed: 42716, lots: { 111: room(look), 113: room((look + 1) % looks.length) } }
    const world = town(join(base, 112, 111))
    assert.ok(Object.values(world.layout.lots).every((l) => l.look === look))
    const m = volume(world, false, true)
    assert.ok(!m.names.some((n) => n.includes('undefined')), styleNames[look])
    for (let x = 56; x <= 63; x++)
      for (const z of [59, 60]) {
        assert.equal(at(m, x, 6, z), 'minecraft:oak_planks', styleNames[look])
        for (const y of [7, 8, 9]) assert.equal(at(m, x, y, z), 'minecraft:air', styleNames[look])
      }
    // Check both thresholds, including the first block inside each wing.
    for (const x of [54, 55, 64, 65])
      for (const z of [59, 60])
        for (const y of [7, 8]) assert.equal(at(m, x, y, z), 'minecraft:air', styleNames[look])
    for (let z = 56; z <= 63; z++)
      for (const x of [59, 60])
        for (const y of [1, 2]) assert.equal(at(m, x, y, z), 'minecraft:air', styleNames[look])
  }
})
