import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Vector3 } from 'three'
import { town, looks, applyTool, pick, layer, FLOOR } from '../src/town.js'
import { walkMap } from '../src/walk.js'
import { adjacent, corner, cell } from '../src/grid.js'
import { slot, stepPoint, accessPlan } from '../src/access.js'
import { example } from '../src/examples.js'
import { N } from '../src/world.js'
import { roofPalette } from '../src/architecture.js'

function route(nav, key, side, diagonal) {
  const [u, v] = stepPoint(side, 7, 15)
  const [x, z] = corner(key, u + 0.5, v + 0.5, diagonal)
  const start = nav.surface(x, z, 1)
  assert.ok(start, 'No ground tread')
  const queue = [start]
  const id = (p) => Math.floor(p.x) + N * Math.floor(p.z) + N * N * p.y
  const seen = new Set([id(start)])
  for (const p of queue) {
    for (const [a, b] of [
      [-1, 0],
      [1, 0],
      [0, -1],
      [0, 1],
    ]) {
      const n = nav.surface(p.x + a, p.z + b, p.y)
      if (n && !seen.has(id(n))) {
        seen.add(id(n))
        queue.push(n)
      }
    }
  }
  return (k, f, kind) => {
    if (kind === 'build') {
      const point = nav.spawn(k, f)
      return point && seen.has(id(point))
    }
    return queue.some((p) => p.key === k && p.level === f)
  }
}

test('exterior paths across styles, heights, decks, canopies and both grids', () => {
  // Space the samples so each staircase has exactly one neighbour. The
  // extended run covers every side of every preset in every variant.
  const extended = !!process.env.ALL_STYLES
  const modes = [
    ['build', 2],
    ['build', 1],
    ['deck', 2],
    ['canopy', 2],
  ]
  const runs = extended ? 24 : 1
  let count = 0
  for (const diagonal of [false, true])
    for (const [kind, h] of modes)
      for (let run = 0; run < runs; run++)
        for (let group = 0; group < looks.length; group += 9) {
          const lots = {},
            targets = []
          for (let i = 0; i < 9 && i + group < looks.length; i++) {
            const look = group + i,
              side = (look + run) % 4
            const k = cell(3 + (i % 3) * 4, 3 + Math.floor(i / 3) * 4)
            const to = adjacent(k, diagonal)[side]
            const variant = extended ? Math.floor(run / 4) : look % 6
            const custom = { variant, depth: (look + run) % 3, dormer: 1, porch: 1 }
            lots[k] = { look, h: 1, kind: 'stairs', diagonal, custom }
            lots[to] = { look, h, kind, diagonal, custom }
            targets.push({ k, to, side, look, variant })
          }
          const state = { lots, seed: 42716 },
            world = town(state),
            nav = walkMap(world, state)
          for (const { k, to, side, look, variant } of targets) {
            assert.equal(world.ramps.get(k).turn, side)
            assert.equal(world.ramps.get(k).tall, h === 2)
            assert.ok(
              route(nav, k, side, diagonal)(to, h - 1, kind),
              JSON.stringify({ diagonal, kind, h, k, side, look, variant }),
            )
            count++
          }
        }
  assert.equal(count, looks.length * modes.length * 2 * runs)
})
test('upper wall click starts one level below and demolition replaces the flight with a porch', () => {
  const s = example('porch')
  const removed = applyTool(s, 112, 'remove')
  const hit = pick(
    { p: new Vector3(120, 17, 142), dir: new Vector3(0, 0, -1) },
    town(removed),
    removed,
    'stairs',
  )
  assert.deepEqual(hit, { key: 112, level: 0 })
  const w = town(s)
  assert.equal(w.ramps.get(112).tall, true)
  const nav = walkMap(w, s)
  const p = nav.surface(120, 127, 1)
  nav.advance(p, 0, -19)
  assert.equal(p.key, 97)
  assert.equal(p.level, 1)
  nav.advance(p, 0, 18)
  assert.equal(p.key, 112)
  assert.ok(p.y < 4)
  const low = applyTool(s, 97, 'remove')
  assert.equal(town(low).ramps.get(112).tall, false)
  assert.deepEqual(town(applyTool(low, 97, 'build')).data, w.data)
})
test('a higher deck wins when a second house touches the side of a staircase', () => {
  const lots = { 112: { h: 1, kind: 'stairs' }, 97: { h: 2 }, 111: { h: 2, kind: 'deck' } }
  const a = accessPlan(lots, layer)
  assert.equal(a.ramps.get(slot(112, 0)).turn, 3)
  assert.ok(a.approach(111, 1, 1))
  assert.ok(!a.approach(97, 1, 0))
})
test('roof colour variation stays in place after a height change', () => {
  const palette = roofPalette('bd6136', true)
  const tones = new Set()
  for (let x = 0; x < 40; x++)
    for (let z = 0; z < 40; z++) {
      const color = palette(x, z, FLOOR)
      assert.equal(palette(x, z, 3 * FLOOR), color)
      assert.match(color, /^[0-9a-f]{6}$/)
      tones.add(color)
    }
  assert.equal(tones.size, 7)
})

test('clicking the east wall in a courtyard overrides the automatic direction and persists', async () => {
  const { readProject } = await import('../src/files.js')
  let s = {
    seed: 42716,
    lots: { 97: { look: 2, h: 2, custom: {} }, 113: { look: 2, h: 2, custom: {} } },
  }
  const ray = { p: new Vector3(118, 17, 120), dir: new Vector3(1, 0, 0) }
  const hit = pick(ray, town(s), s, 'stairs')
  assert.deepEqual(hit, { key: 112, level: 0, stairFace: 1 })
  s = applyTool(s, hit.key, 'stairs', hit.level, false, hit.stairFace)
  const saved = readProject({ ...s, version: 1 })
  assert.deepEqual(saved, s)
  assert.equal(town(saved).ramps.get(112).turn, 1)
  const replaced = applyTool(s, 112, 'build', 0)
  assert.equal(replaced.lots[112].stairFaces, undefined)
  assert.equal(town(applyTool(s, 113, 'remove', 0)).ramps.get(112).turn, 1)
  const without = applyTool(applyTool(s, 113, 'remove', 1), 113, 'remove', 0)
  assert.equal(town(without).ramps.get(112).turn, 2)
})

test('both dormer directions keep a full pane above the eaves on pitched roofs', () => {
  for (const axis of [1, 2])
    for (const structure of [1, 2, 3])
      for (const variant of [0, 2, 3, 5]) {
        const s = {
          seed: 42716,
          lots: { 112: { look: 16, h: 2, custom: { structure, axis, variant, chimney: 1, dormer: 1 } } },
        }
        const w = town(s)
        for (let q = 6; q <= 9; q++) {
          const x = 112 + (axis === 1 ? q : 17),
            z = 112 + (axis === 1 ? 17 : q)
          const column = x + z * N
          let panes = 0
          for (let y = 2 * FLOOR; y <= w.top[column]; y++) {
            if (w.patterns[w.data[column + y * N * N]] === 7) panes++
          }
          assert.equal(panes, 4, JSON.stringify({ axis, structure, variant, q }))
        }
      }
})
