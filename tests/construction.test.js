import test from 'node:test'
import assert from 'node:assert/strict'
import { construction } from '../src/construction.js'
import { example } from '../src/examples.js'
import { geometry } from '../src/mesh.js'
import { N, H } from '../src/world.js'
import { applyTool, town } from '../src/town.js'

function scene(state) {
  const world = town(state, -1, -1, true)
  return { state, world, geo: geometry(world) }
}
const blank = { seed: 42716, lots: {} }
function change(from, key, level = 0, action = 'build', carry) {
  const to = scene(applyTool(from.state, key, action, level))
  const sequence = construction(from, to, { key, level, action }, carry)
  assert.ok(sequence)
  return { to, sequence }
}

test('the surface stream identifies a voxel and a unique face in column order', () => {
  const { world, geo } = scene(example('mill'))
  let last = -1
  assert.equal(geo.faceIds.length * 12, geo.positions.length)
  geo.faceIds.forEach((face, i) => {
    const k = Math.floor(face / 6),
      slot = k % (N * N)
    const order = (slot * H + Math.floor(k / (N * N))) * 6 + (face % 6)
    assert.ok(order > last)
    last = order
    assert.equal(geo.faceOwners[i], world.owners[k] - 1)
    assert.ok(world.data[k])
  })
})

test('construction builds up in courses without modifying the export geometry', () => {
  const { to, sequence: t } = change(scene(blank), 112)
  const target = to.geo.positions.slice()
  const tracks = [...t.active.values()]
  const roof = tracks.filter((track) => track.roof)
  const base = tracks.filter((track) => track.y < 2)
  assert.ok(roof.length > 100 && base.length > 100)
  assert.ok(t.duration > 280 && t.duration < 405)
  t.sample(0)
  assert.ok(tracks.every((k) => k.scale === 0))
  t.sample(120)
  assert.ok(base.every((k) => k.scale > 0.6))
  assert.ok(roof.every((k) => k.scale === 0))
  t.sample(230)
  assert.ok(roof.some((k) => k.scale > 0.95) && roof.some((k) => k.scale < 0.5))
  assert.deepEqual(to.geo.positions, target)
  assert.ok(t.geo.positions.every(Number.isFinite))
  assert.ok(t.geo.indices.every((i) => i < t.geo.positions.length / 3))
  t.sample(t.duration)
  assert.deepEqual(t.geo.positions.subarray(0, target.length), target)
})

test('an L extension moves existing roof columns, keeps the far end in place and reverses', () => {
  const from = scene(example('mill'))
  const { to, sequence: t } = change(from, 111)
  const flying = [...t.active.values()].filter(
    (b) => b.phase === 'slide' && b.source.faceOwners[b.start] === 96,
  )
  assert.ok(flying.length > 12)
  t.sample(0)
  assert.ok(flying.every((b) => b.offset === b.dy && b.scale === 1))
  t.sample(170)
  assert.ok(flying.some((b) => b.offset !== b.dy && b.offset !== 0))
  let stationary = 0
  to.geo.faceOwners.forEach((owner, i) => {
    if (owner !== 98 || to.geo.positions[i * 12 + 1] < 12) return
    if (t.active.has(Math.floor(to.geo.faceIds[i] / 6))) return
    stationary++
    for (let n = i * 12; n < i * 12 + 12; n++) assert.equal(t.geo.positions[n], to.geo.positions[n])
  })
  assert.ok(stationary > 500)
  const { to: restored, sequence: reverse } = change(to, 111, 0, 'remove')
  assert.ok([...reverse.active.values()].some((b) => b.phase === 'slide'))
  assert.deepEqual(restored.geo.positions, from.geo.positions)
  assert.deepEqual(restored.geo.colors, from.geo.colors)
})

test('a second click reuses in-flight block poses, then finishes on the latest model', () => {
  const first = change(scene(blank), 112)
  first.sequence.sample(104)
  const carry = first.sequence.active
  const second = change(first.to, 112, 1, 'build', carry)
  const t = second.sequence
  t.sample(0)
  const resumed = [...t.active.values()].filter((b) => b.phase === 'resume')
  assert.ok(resumed.length > 0)
  for (const block of resumed) {
    assert.equal(block.scale, carry.get(block.k).scale)
    assert.equal(block.offset, carry.get(block.k).offset)
  }
  t.sample(t.duration)
  assert.deepEqual(t.geo.positions.subarray(0, second.to.geo.positions.length), second.to.geo.positions)
})

test('joining a smaller neighbour keeps the larger building style in both directions', () => {
  for (const [main, other] of [
    [97, 127],
    [127, 97],
    [113, 111],
    [111, 113],
  ]) {
    const lot = { h: 1, look: 3, custom: { shape: 1 } }
    const side = main + (main === 97 || main === 127 ? 1 : 15)
    const lots = { [main]: lot, [side]: lot, [other]: { h: 1, look: 2, custom: {} } }
    const next = applyTool({ lots, seed: 30 }, 112, 'build')
    assert.ok(Object.values(next.lots).every((l) => l.look === 3 && l.custom.shape === 1))
    assert.equal(lots[other].look, 2)
  }
})

test('demolition of the last room leaves no nondegenerate temporary faces', () => {
  const { sequence: t, to } = change(scene(applyTool(blank, 112, 'build')), 112, 0, 'remove')
  assert.equal(to.geo.positions.length, 0)
  t.sample(t.duration)
  const p = t.geo.positions
  for (let i = 0; i < p.length; i += 12)
    for (let j = 3; j < 12; j++) assert.equal(p[i + j], p[i + (j % 3)])
})
