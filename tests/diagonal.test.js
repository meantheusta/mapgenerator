import test from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { compatible, gridPoint, gridKey, site, corner, adjacent, groundKey } from '../src/grid.js'
import { town, cluster, pick, applyTool, restyle } from '../src/town.js'
import { N } from '../src/world.js'
import { rectangle } from '../src/placement.js'
import { readProject } from '../src/files.js'
import { trails } from '../src/landscape.js'
import { geometry } from '../src/mesh.js'
import { construction } from '../src/construction.js'

const empty = { seed: 42716, lots: {} }
const room = restyle(applyTool(empty, 112, 'build', 0, true), 112, 0, {
  shape: 1,
  ridge: 0,
  trim: 0,
  chimney: 0,
  dormer: 0,
})
const extend = (s, k) => applyTool(s, k, 'build', 0, true)

test('each 45° address owns two world columns per local block without gaps or overlap', () => {
  const seen = new Set()
  for (let k = 0; k < 225; k++) {
    if (!compatible({}, k, true)) continue
    assert.equal(gridKey(...gridPoint(k, true), true), k)
    for (let u = 0; u < 16; u++)
      for (let v = 0; v < 16; v++) {
        const [x, z] = corner(k, u + 0.5, v + 0.5, true)
        for (const i of [x - 1, x]) {
          assert.ok(i >= 0 && i < N && z >= 0 && z < N)
          assert.equal(site(i + 0.1, z + 0.8, true), k)
          assert.ok(!seen.has(i + z * N))
          seen.add(i + z * N)
        }
      }
  }
  assert.equal(seen.size, 85 * 512)
  assert.equal(site(0, 0, true), -1)
})

test('drag along either local axis and reverse a rotated 3 by 2 area', () => {
  assert.deepEqual(rectangle({}, 96, 128, 0, 'build', true).keys, [96, 112, 128])
  assert.deepEqual(rectangle({}, 98, 126, 0, 'build', true).keys, [98, 112, 126])
  const box = rectangle({}, 96, 142, 0, 'build', true)
  assert.deepEqual(box.keys, [96, 112, 128, 110, 126, 142])
  assert.deepEqual([box.width, box.depth], [3, 2])
  assert.deepEqual(rectangle({}, 142, 96, 0, 'build', true).keys, box.keys.slice().reverse())
  assert.deepEqual(rectangle(room.lots, 142, 96, 0, 'remove', true).keys, [112])
  assert.equal(rectangle({}, 16, 208, 0, 'build', true).keys.length, 13)
})

test('mixed projects survive import, maintain separate styles and refuse overlapping placements', () => {
  assert.equal(groundKey(room.lots, 120, 134, false), 112)
  for (const k of adjacent(112)) assert.equal(applyTool(room, k, 'build'), room)
  const square = applyTool(empty, 113, 'build')
  assert.equal(extend(square, 112), square)
  const both = applyTool(room, 115, 'build')
  const mixed = extend(both, 128)
  assert.deepEqual(cluster(mixed.lots, 112), [112, 128])
  assert.deepEqual(cluster(mixed.lots, 115), [115])
  assert.deepEqual(readProject({ version: 1, ...mixed }), mixed)
  assert.deepEqual(readProject({ version: 1, ...square }), square)
  assert.throws(
    () => readProject({ version: 1, seed: 1, lots: { ...room.lots, ...square.lots } }),
    /overlap/,
  )
  assert.throws(() => readProject({ version: 1, seed: 1, lots: { 113: room.lots[112] } }), /overlap/)
  assert.throws(
    () => readProject({ version: 1, seed: 1, lots: { 112: { ...room.lots[112], diagonal: 'yes' } } }),
    /angle/,
  )
})

test('each side selects the adjoining diamond even when the global tool is straight', () => {
  const world = town(room)
  for (const [x, z, key] of [
    [-1, 1, 126],
    [1, 1, 128],
    [1, -1, 98],
    [-1, -1, 96],
  ]) {
    const ray = {
      p: new Vector3(120 + x * 30, 5, 120 + z * 30),
      dir: new Vector3(-x, 0, -z).normalize(),
    }
    assert.deepEqual(pick(ray, world, room, 'build'), { key, level: 0, diagonal: true })
  }
  const top = () => ({ p: new Vector3(120, 100, 120), dir: new Vector3(0, -1, 0) })
  assert.deepEqual(pick(top(), world, room, 'build', true), { key: 112, level: 1 })
  assert.deepEqual(pick(top(), world, room, 'remove', false), { key: 112, level: 0 })
  const taller = applyTool(room, 112, 'build', 1)
  assert.equal(taller.lots[112].diagonal, true)
  assert.equal(taller.lots[112].h, 2)
  const path = trails(room.lots, world.entrances)
  assert.deepEqual(path.gates, [126])
  assert.ok(path.angledGates.has(126))
})

test('long diagonal ridge stays level at seams and a branching roof animates to its exact final surface', () => {
  const state = extend(extend(room, 96), 128)
  function scene(state) {
    const world = town(state, -1, -1, true)
    return { state, world, geo: geometry(world) }
  }
  const before = scene(state)
  const { top } = before.world
  assert.ok(top[120 * (N + 1)] > 16)
  for (let x = 96; x < 144; x++) assert.equal(top[x * (N + 1)], top[120 * (N + 1)])
  const after = scene(extend(state, 126))
  const final = after.geo.positions.slice()
  const seq = construction(before, after, { key: 126, action: 'build', level: 0, diagonal: true })
  assert.ok(seq)
  assert.ok([...seq.active.values()].some((t) => t.phase === 'slide'))
  seq.sample(110)
  assert.ok(seq.geo.positions.every(Number.isFinite))
  seq.sample(seq.duration)
  assert.deepEqual(seq.geo.positions.subarray(0, final.length), final)
  assert.deepEqual(after.geo.positions, final)
})
