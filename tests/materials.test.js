import test from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { zipSync } from 'three/addons/libs/fflate.module.js'
import { example } from '../src/examples.js'
import { town, applyTool } from '../src/town.js'
import { roofChoices, wallChoices, roofSurface, wallSurface } from '../src/materials.js'
import { geometry } from '../src/mesh.js'
import { N } from '../src/world.js'
import { readProject } from '../src/files.js'
import { minecraft } from '../src/minecraft.js'
import { makeTiles } from '../src/surfaces.js'
import { isFlower, POST, RAIL_X } from '../src/details.js'
import { packEntries } from '../src/pack.js'
test('the veranda, stairs, landing and house share every finish after a round trip', () => {
  const s = structuredClone(example('blocks'))
  for (let roofMat = 0; roofMat < roofChoices.length; roofMat++)
    for (let wallMat = 0; wallMat < wallChoices.length; wallMat++) {
      for (const l of Object.values(s.lots)) Object.assign(l.custom, { roofMat, wallMat })
      const again = readProject({ ...s, version: 1 })
      assert.deepEqual(again, s)
      const w = town(again)
      const idx = (x, y, z) => w.patterns[w.data[x + z * N + y * N * N]]
      const roof = roofSurface({ roofMat }, 1)
      for (let x of [103, 119]) assert.equal(idx(x, w.top[x + 129 * N], 129), roof)
      assert.ok(w.patterns.includes(wallSurface({ wallMat, skin: 0 })))
      assert.equal(w.ramps.get(113).tall, true)
    }
  s.lots[112].custom.wallMat = 6
  assert.throws(() => readProject({ ...s, version: 1 }))
})
test('visible posts and beams meet and the roof keeps two plank rows on a half step', () => {
  const w = town(example('blocks')),
    g = geometry(w)
  const posts = [],
    rails = []
  let checked = 0
  const coord = (x, y, z) => x + z * N + y * N * N
  const at = (k) => w.patterns[w.data[k]]
  for (let i = 0; i < g.faceIds.length; i++) {
    const k = Math.floor(g.faceIds[i] / 6),
      f = g.faceIds[i] % 6
    if (
      f === 1 &&
      Math.floor(k / N) % N === 127 &&
      Math.floor(k / N / N) === 2 &&
      k % N >= 96 &&
      k % N < 102
    ) {
      const x = Array.from(g.positions.slice(i * 12, i * 12 + 12)).filter((v, j) => j % 3 === 0)
      const pair = [Math.min(...x), Math.max(...x)]
      if (at(k) === POST) posts.push(pair)
      if (at(k) === RAIL_X) rails.push(pair)
    }
    if (at(k) === 20 && f > 0 && f < 5) {
      const v = Array.from(g.uv.slice(i * 8, i * 8 + 8)).filter((v, n) => n % 2)
      const height = (Math.max(...v) - Math.min(...v)) * 128
      assert.ok(height > 7.8 && height < 8.1)
      checked++
    }
  }
  assert.ok(checked > 80)
  assert.equal(rails.length, 2)
  for (const [a, b] of rails) {
    assert.ok(posts.some((p) => p[1] === a) && posts.some((p) => p[0] === b))
  }
  for (const a of [2, 7, 12]) assert.equal(at(coord(128 + a, 0, 115)), 4)
  const low = town(applyTool(example('blocks'), 112, 'remove'))
  assert.equal(low.ramps.get(113).tall, false)
})
test('all three flowers have transparent space, stems, two cutout planes and a top bloom', () => {
  const tiles = makeTiles()
  for (let n = 27; n <= 29; n++) {
    let alpha = 0
    for (let i = 0; i < 256; i++) {
      const o = 4 * ((n % 8) * 16 + (i % 16) + 128 * (48 + (i >> 4)))
      if (tiles[o + 3]) alpha++
    }
    assert.ok(alpha > 40 && alpha < 140)
  }
  const w = town(example('blocks')),
    g = geometry(w)
  const flowers = new Map()
  g.faceIds.forEach((f, i) => {
    const k = Math.floor(f / 6),
      id = w.patterns[w.data[k]]
    if (!isFlower(id)) return
    if (!flowers.has(k)) flowers.set(k, [])
    flowers.get(k).push(f % 6)
    assert.equal(Math.floor(g.uv[8 * i] * 8) + Math.floor((1 - g.uv[8 * i + 1]) * 8) * 8, id)
  })
  assert.ok(flowers.size >= 4)
  for (const faces of flowers.values()) assert.deepEqual(faces, [0, 1, 2, 3, 4])
})
test('Minecraft schemes keep log, hay and living flower materials', async () => {
  const s = structuredClone(example('blocks'))
  for (const lot of Object.values(s.lots)) lot.custom.roofMat = 5
  const bytes = gunzipSync(await minecraft('schem', town(s)))
  for (const id of ['spruce_log', 'hay_block', 'poppy', 'oxeye_daisy', 'dandelion'])
    assert.ok(bytes.includes('minecraft:' + id), id)
})
test('the local ZIP loader selects only supported PNG entries', () => {
  const key = 'pack/assets/minecraft/textures/block/'
  const b = Uint8Array.of(42)
  const zip = zipSync({
    [key + 'oak_planks.png']: b,
    [key + 'apple.png']: b,
    'thing.js': b,
    [key + 'stone.png']: new Uint8Array(1048577),
    'assets/minecraft/textures/item/poppy.png': b,
  })
  assert.deepEqual([...packEntries(zip)], [['oak_planks', b]])
  assert.throws(() => packEntries(b))
})
