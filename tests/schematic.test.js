import test from 'node:test'
import assert from 'node:assert/strict'
import { town, layer } from '../src/town.js'
import { example } from '../src/examples.js'
import { volume, minecraft } from '../src/minecraft.js'
import { foundation, varints } from '../src/schematic.js'
import { buildings } from '../src/buildings.js'
import { readProject } from '../src/files.js'
import { gunzipSync } from 'node:zlib'

const get =
  ({ w, h, d, xmin, zmin, names, voxels }) =>
  (x, y, z) => {
    x -= xmin
    z -= zmin
    return x < 0 || x >= w || z < 0 || z >= d || y < 0 || y >= h
      ? 'air'
      : names[voxels[x + z * w + y * w * d]].slice(10)
  }
const pass = (b) => b === 'air' || b.includes('_door[') || b.endsWith('_carpet')
const stair = (b) => b.includes('_stairs[')
// Treat the player as two blocks high with both door leaves open.
// No walking up a whole block without a stair or through an overhang.
function paths(at, start) {
  const seen = new Set([String(start)])
  const queue = [start]
  for (const [x, y, z] of queue)
    for (const [dx, dz] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ])
      for (const dh of [-1, 0, 1]) {
        const a = x + dx,
          b = y + dh,
          c = z + dz,
          block = at(a, b, c)
        if (
          seen.has(String([a, b, c])) ||
          pass(block) ||
          /lantern|fence|potted|poppy|daisy|dandelion|glass|leaves|bed|slab/.test(block)
        )
          continue
        if (!pass(at(a, b + 1, c)) || !pass(at(a, b + 2, c))) continue
        if (dh && !stair(block) && !stair(at(x, y, z))) continue
        if ((dh === 1 && !pass(at(x, y + 3, z))) || (dh === -1 && !pass(at(a, b + 3, c)))) continue
        queue.push([a, b, c])
        seen.add(String([a, b, c]))
      }
  return seen
}

test('WorldEdit doors, stairs and landings give access to each floor in the gallery', () => {
  const failures = []
  for (const name of Object.keys(buildings)) {
    const state = readProject({ version: 1, ...example(name) }),
      world = town(state)
    const m = volume(world, false, true)
    const at = get(m)
    assert.ok(!m.names.includes('minecraft:glowstone'), name)
    for (let i = 0; i < m.voxels.length; i++) {
      const t = m.names[m.voxels[i]]
      if (t.includes('_door[')) {
        const bottom = t.includes('half=lower')
        assert.equal(
          m.names[m.voxels[i + (bottom ? 1 : -1) * m.w * m.d]],
          bottom ? t.replace('lower', 'upper') : t.replace('upper', 'lower'),
          name,
        )
        if (bottom) assert.ok(m.voxels[i - m.w * m.d], name)
      }
    }
    const entry = world.layout.doorways.find((p) => p.isDoor)
    assert.ok(entry, name)
    const x = (entry.key % 15) * 8 + 3,
      z = Math.floor(entry.key / 15) * 8 + 7 - (entry.margin >> 1)
    const seen = paths(at, [x, 0, z + (entry.openAir ? 2 : 0)])
    for (const [k, l] of Object.entries(state.lots)) {
      for (let i = 0; i < l.h; i++)
        if (layer(l, i) === 'build') {
          const point = [(k % 15) * 8 + 4, i * 6, Math.floor(k / 15) * 8 + 4]
          if (!seen.has(String(point))) failures.push({ name, k, i, point })
        }
    }
  }
  assert.deepEqual(failures, [])
})
test('paired doors do not erase diagonal or straight stair approaches', () => {
  for (const diagonal of [false, true]) {
    const m = volume(
      town({ seed: 200, lots: { 112: { h: 2, diagonal, look: 11, custom: {} } } }),
      false,
      true,
    )
    const at = get(m),
      start = diagonal ? [56, 0, 65] : [59, 0, 64]
    const seen = paths(at, start)
    assert.ok(seen.has('60,6,60'))
    assert.match(at(58, 1, 61), /oak_stairs.*north/)
    assert.match(at(59, 6, 61), /oak_stairs.*south/)
  }
})
test('terrain extensions preserve the level of the floor, leave gaps open and add no unrelated blocks', async () => {
  const world = town(example('gables')),
    m = volume(world, false, true)
  for (const depth of [0, 2, 4, 8]) {
    const f = foundation(m, depth),
      n = f.w * f.d
    assert.equal(f.h, m.h + depth)
    assert.deepEqual(f.voxels.slice(n * depth), m.voxels)
    for (let i = 0; i < n; i++)
      for (let y = 0; y < depth; y++) {
        const block = f.voxels[i + y * n]
        if (!m.voxels[i]) assert.equal(block, 0)
        else if (m.names[m.voxels[i]].endsWith('_planks')) assert.ok(block)
      }
    const bytes = gunzipSync(await minecraft('schem', world, depth))
    for (const [axis, value] of [
      ['X', -Math.floor(f.w / 2)],
      ['Y', -depth],
      ['Z', 1 - f.d],
    ]) {
      const key = 'WEOffset' + axis
      assert.ok(bytes.includes(key))
      assert.equal(bytes.readInt32BE(bytes.indexOf(key) + key.length), value || 0)
    }
  }
  assert.throws(() => foundation(m, -1))
})
test('schematic palette varints are independent of array word size', () => {
  assert.deepEqual(
    [...varints(Uint16Array.of(0, 127, 128, 255, 256, 16384, 65535))],
    [0, 127, 128, 1, 255, 1, 128, 2, 128, 128, 1, 255, 255, 3],
  )
})
test('outdoor steps ascend to the correct landing on all four sides', () => {
  for (const [turn, target] of [127, 113, 97, 111].entries())
    for (const stairStyle of [1, 2, 3, 4, 5]) {
      const state = {
        seed: 22,
        lots: {
          112: { look: 2, custom: { stairStyle }, h: 1, kind: 'stairs' },
          [target]: { look: 2, custom: { stairStyle }, h: 2 },
        },
      }
      const at = get(volume(town(state), false, true))
      const pos = (a) => [
        turn === 2 || turn === 0 ? 59 : turn === 1 ? 63 - a : 56 + a,
        turn === 2 ? 56 + a : turn === 0 ? 63 - a : 59,
      ]
      for (let a = 1; a <= 6; a++) {
        const [x, z] = pos(a)
        assert.ok(
          at(x, 7 - a, z).includes('stairs[facing=' + ['south', 'east', 'north', 'west'][turn]),
          [turn, stairStyle, a, at(x, 7 - a, z)].join('/'),
        )
      }
      const [x, z] = pos(7)
      const targetPos = [(target % 15) * 8 + 4, 6, Math.floor(target / 15) * 8 + 4]
      assert.ok(paths(at, [x, 0, z]).has(String(targetPos)), [turn, stairStyle].join('/'))
    }
})
