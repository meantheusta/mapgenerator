import { test } from 'node:test'
import assert from 'node:assert/strict'
import { walkMap } from '../src/walk.js'
import { initial, town, applyTool, layer, SIDE, FLOOR } from '../src/town.js'
import { changeRoom, dress, roomNames, layouts } from '../src/rooms.js'
import { readProject } from '../src/files.js'
import { example, examples } from '../src/examples.js'
import { N } from '../src/world.js'

function connected(state) {
  const world = town(state)
  const { spawn, surface } = walkMap(world, state)
  const id = (p) => Math.floor(p.x) + N * (Math.floor(p.z) + N * p.y)
  const seeds = new Map()
  for (const k in state.lots)
    for (let f = 0; f < state.lots[k].h; f++) {
      if (layer(state.lots[k], f) !== 'build') continue
      const p = spawn(+k, f)
      assert.ok(p, 'No free point ' + k + '/' + f)
      seeds.set(id(p), p)
    }
  let count = 0
  while (seeds.size) {
    const first = seeds.values().next().value
    const queue = [first],
      seen = new Set([id(first)])
    count++
    for (const p of queue) {
      seeds.delete(id(p))
      for (const [a, b] of [
        [0, 1],
        [0, -1],
        [1, 0],
        [-1, 0],
      ]) {
        const q = surface(p.x + a, p.z + b, p.y)
        if (q && !seen.has(id(q))) {
          queue.push(q)
          seen.add(id(q))
        }
      }
    }
  }
  return count
}
test('every demonstration has a connected route between the viewpoints of each house', () => {
  for (const key of Object.keys(examples)) {
    assert.equal(connected(example(key)), { bazaar: 8, village: 7, kiln: 2 }[key] || 1, key)
  }
})
test('every furnished stair landing and doorway connects in all six orientations', () => {
  for (let variant = 0; variant < layouts; variant++)
    for (let id = 0; id < roomNames.length; id++) {
      const lots = {}
      for (const k of [112, 111, 113, 97, 127]) {
        const h = k === 112 ? 3 : 1
        lots[k] = {
          h,
          look: 6,
          custom: {},
          rooms: { 0: h === 1 ? 16 : id, 1: id, 2: id },
          arrangements: { 0: variant, 1: variant, 2: variant },
        }
      }
      assert.equal(connected({ seed: 0, lots }), 1, id + ' ' + variant)
    }
})
test('continuous walking follows the treads up and down and stops at walls', () => {
  const state = { seed: 0, lots: { 112: { h: 3, look: 6, custom: {}, rooms: { 0: 16, 1: 16, 2: 16 } } } }
  const nav = walkMap(town(state), state)
  const p = nav.surface(116, 124, 1)
  nav.advance(p, 0, -9)
  assert.equal(p.level, 1)
  assert.equal(p.y, FLOOR + 1)
  nav.advance(p, -18, 0)
  assert.ok(p.x > 114 && p.x < 116)
  nav.advance(p, 116.5 - p.x, 0)
  nav.advance(p, 0, 9)
  assert.equal(p.level, 0)
})
test('independent textiles and floors survive replacement, restyling and save/load', () => {
  const state = dress(initial, 112, 0, { flooring: 8, textiles: 4 })
  const switched = changeRoom(state, 112, 0, 3, 5)
  const restored = readProject({ ...switched, version: 1 })
  assert.deepEqual(restored, switched)
  assert.ok(town(restored, 0).patterns.includes(51))
  const removed = applyTool(restored, 112, 'remove', 0)
  assert.ok(!removed.lots[112].textiles && !removed.lots[112].flooring)
  for (const prop of ['flooring', 'textiles']) {
    assert.throws(() => readProject({ ...dress(initial, 112, 0, { [prop]: 12 }), version: 1 }))
  }
})

test('all furniture arrangements leave every interior doorway accessible for every floor plan mask', () => {
  // Exercise a 5 by 5 grid of independent rooms plus their four potential neighbours in one world.

  for (let code = 0; code < roomNames.length * layouts * 15; code += 25) {
    const state = { seed: 0, lots: {} },
      cases = []
    for (let i = 0; i < 25 && code + i < roomNames.length * layouts * 15; i++) {
      const k = 16 + 3 * (i % 5) + 45 * Math.floor(i / 5)
      const mask = ((code + i) % 15) + 1,
        type = Math.floor((code + i) / (layouts * 15)),
        variant = Math.floor((code + i) / 15) % layouts
      state.lots[k] = { h: 1, look: 6, custom: {}, rooms: { 0: type }, arrangements: { 0: variant } }
      for (const [d, offset] of [15, 1, -15, -1].entries())
        if (mask & (1 << d)) state.lots[k + offset] = { h: 1, look: 6, custom: {}, rooms: { 0: 16 } }
      cases.push({ k, mask, type, variant })
    }
    const w = town(state)
    const { spawn, surface } = walkMap(w, state)
    for (const { k, mask, type, variant } of cases) {
      const start = spawn(k, 0)
      assert.ok(start)
      const queue = [start],
        seen = new Set(),
        door = new Set()
      for (const p of queue)
        for (const [a, b] of [
          [0, 1],
          [0, -1],
          [1, 0],
          [-1, 0],
        ]) {
          const q = surface(p.x + a, p.z + b, p.y)
          if (!q) continue
          if (q.key !== k) {
            door.add(q.key - k)
            continue
          }
          const id = q.x + N * q.z
          if (!seen.has(id)) {
            seen.add(id)
            queue.push(q)
          }
        }
      for (const [d, offset] of [15, 1, -15, -1].entries())
        if (mask & (1 << d))
          assert.ok(
            door.has(offset),
            roomNames[type] + ' variant ' + variant + ' mask ' + mask + ' door ' + d,
          )
    }
  }
})

test('invalid project containers and noncanonical addresses are rejected', () => {
  const lot = initial.lots[112]
  for (const lots of [
    [],
    { '1e2': lot },
    { 112: { ...lot, custom: [] } },
    { 112: { ...lot, rooms: { '00': 2 } } },
  ])
    assert.throws(() => readProject({ version: 1, seed: 1, lots }))
})
test('the palace contains one of every furnished room with its own floor and textile', () => {
  const state = example('palace')
  const types = []
  for (const lot of Object.values(state.lots))
    for (const [f, id] of Object.entries(lot.rooms)) {
      types.push(id)
      assert.ok(lot.textiles[f] && lot.flooring[f])
    }
  assert.deepEqual(
    types.sort((a, b) => a - b),
    roomNames.slice(0, -1).map((_, i) => i),
  )
})
