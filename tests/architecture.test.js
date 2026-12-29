import test from 'node:test'
import assert from 'node:assert/strict'
import { town, restyle, SIDE, LIMIT, layer, adjacent } from '../src/town.js'
import { example } from '../src/examples.js'
import { windows, structures } from '../src/architecture.js'
import { readProject } from '../src/files.js'
import { planeHit, description, rectangle } from '../src/placement.js'
import { N, H } from '../src/world.js'
import { planRoofs } from '../src/roofs.js'
import { geometry } from '../src/mesh.js'

function cabin(custom = {}, h = 2) {
  return { seed: 24, lots: { 112: { look: 0, h, custom } } }
}
test('rectangle never overwrites a room or a terrace and works in all drag directions', () => {
  const lots = example('cottage').lots
  for (const [a, b] of [
    [96, 113],
    [113, 96],
    [98, 111],
    [111, 98],
  ]) {
    for (const level of [0, 1, 2, 6]) {
      const erase = rectangle(lots, a, b, level, 'remove')
      const add = rectangle(lots, a, b, level, 'build')
      assert.equal(erase.width, 3)
      assert.equal(add.depth, 2)
      assert.equal(erase.keys.length + add.keys.length, 6)
      assert.ok(erase.keys.every((k) => !!layer(lots[k], level)))
      assert.ok(add.keys.every((k) => !layer(lots[k], level)))
      assert.equal(new Set([...erase.keys, ...add.keys]).size, 6)
    }
  }
  assert.equal(rectangle({}, 0, 224, 0, 'build').keys.length, 225)
  assert.equal(rectangle({}, 0, 1, LIMIT, 'build').keys.length, 0)
})
test('roof deck, fixed storey and height limit are predictable in plan mode', () => {
  const lots = example('cottage').lots
  assert.equal(planeHit(lots, 96, 'build').level, 2)
  assert.equal(planeHit(lots, 97, 'remove').level, 2)
  assert.equal(planeHit(lots, 95, 'build', 5).level, 5)
  assert.match(description(lots, planeHit(lots, 95, 'build', 5), 'build'), /опорах/)
  assert.match(description(lots, { key: 97, level: 7 }, 'build'), /Максимум/)
})
test('all roof families and window patterns survive a project round-trip', () => {
  for (let structure = 1; structure < structures.length; structure++) {
    const custom = {
      structure,
      axis: 1,
      windowType: 1 + (structure % (windows.length - 1)),
      annex: 2,
      annexVariant: 1,
    }
    const state = cabin(custom, LIMIT)
    assert.deepEqual(readProject({ ...state, version: 1 }), state)
    const w = town(state)
    assert.ok(Math.max(...w.top) < H - 1)
    assert.ok(w.facades.length > 0)
  }
  for (const custom of [
    { annex: 14 },
    { annexVariant: 3 },
    { axis: 3 },
    { structure: -1 },
    { structure: structures.length },
    { windowType: windows.length },
  ]) {
    assert.throws(() => readProject({ ...cabin(custom), version: 1 }))
  }
})
test('six window treatments have six distinct facade geometries', () => {
  const faces = new Set()
  for (let windowType = 1; windowType < windows.length; windowType++) {
    const w = town(cabin({ windowType }))
    const cells = []
    for (let a = 112; a < 128; a++)
      for (let y = 2; y < 10; y++)
        for (let z = 109; z < 116; z++) {
          const k = w.data[a + N * z + y * N * N]
          cells.push(k ? w.patterns[k] : -1)
        }
    faces.add(cells.join(','))
  }
  assert.equal(faces.size, 6)
})
test('accent roof changes the lower wing and leaves the upper ridge intact', () => {
  const s = example('inn')
  const a = town(s),
    b = town(restyle(s, 112, 2, { ...s.lots[112].custom, annex: 4 }))
  const color = (w, key) => {
    const i = (key % SIDE) * 16 + 7 + N * (Math.floor(key / SIDE) * 16 + 8)
    return w.palette[w.data[i + w.top[i] * N * N]]
  }
  assert.equal(color(a, 112), color(b, 112))
  assert.notEqual(color(a, 126), color(b, 126))
})
test('hip height is continuous across the middle of a broad roof and the ridge can turn', () => {
  const lots = {}
  for (const key of [96, 97, 111, 112]) lots[key] = { look: 0, h: 2, custom: { axis: 1 } }
  const plans = planRoofs(lots, SIDE, adjacent, Boolean)
  for (let t = 0; t < 16; t++) assert.deepEqual(plans.get(96).radial(15, t), plans.get(97).radial(0, t))
  assert.deepEqual(plans.get(96).radial(15, 15), [1, true])
  assert.ok(plans.get(96).sample(4, 15)[1])
  for (const lot of Object.values(lots)) lot.custom.axis = 2
  const rotated = planRoofs(lots, SIDE, adjacent, Boolean)
  assert.ok(!rotated.get(96).sample(4, 15)[1] && rotated.get(96).sample(15, 4)[1])
})
test('the exterior preview keeps the roof outline and entrances but skips hidden furniture', () => {
  const s = example('inn')
  const a = town(s),
    b = town(s, -1, -1, true)
  assert.deepEqual(b.top, a.top)
  assert.deepEqual(b.entrances, a.entrances)
  assert.ok(geometry(b).indices.length < geometry(a).indices.length)
})
