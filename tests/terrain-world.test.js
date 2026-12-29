import test from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync, gzipSync } from 'node:zlib'
import { Vector3 } from 'three'
import { landFixture } from './fixtures/land.js'
import { terrainScene, hillside } from '../src/terrain-scene.js'
import { landGeometry } from '../src/terrain-mesh.js'
import { readTerrain, fullTerrain } from '../src/terrain-file.js'
import { terrainOnly, patch } from '../src/settlement.js'
import { sculpt } from '../src/sculpt.js'
import { example } from '../src/examples.js'
import { town, pick } from '../src/town.js'
import { encode } from '../src/minecraft.js'

const ray = (x, y, z, dx = 0, dz = 0) => ({
  p: new Vector3(x, y, z),
  dir: new Vector3(dx, -1, dz).normalize(),
})
test('picking on a 3D surface uses real height and a fixed grid in each rotation', async () => {
  const t = await readTerrain(await landFixture(2))
  const l = terrainScene(t),
    model = example('village'),
    world = town(model)
  l.houses(world)
  for (let r = 0; r < 4; r++) {
    l.coord.center(l.site, r)
    l.calculate(true, 'max', 3)
    l.shifts = l.columns(world)
    for (const i of [0, 5, 908, t.w * t.d - 1]) {
      const [x, z] = l.coord.position(i)
      const hit = l.trace(ray(x + 1, 200, z + 1))
      assert.equal(hit.i, i)
      assert.equal(hit.y, l.yAt(t.ground[i]))
    }
    for (const h of l.plan.houses) {
      const k = h.keys[0],
        x = (k % 15) * 16 + 8,
        z = Math.floor(k / 15) * 16 + 8
      assert.equal(l.heights[k], 2 * (h.y - l.datum))
      const result = pick(ray(x, 300, z), world, model, 'repaint', false, l)
      assert.ok(h.keys.includes(result.key))
      const column = h.feet[0],
        j = l.plan.src[column],
        [u, v] = l.coord.position(j)
      const raw = l.plan.cols[column].i
      assert.equal(u / 2, (raw % l.site.w) + l.site.model.xmin - 5)
      assert.equal(v / 2, Math.floor(raw / l.site.w) + l.site.model.zmin - 5)
    }
    const hit = l.trace(ray(92, 100, 94, 0.2, 0.35))
    assert.ok(hit)
    assert.equal(hit.i, l.coord.index(hit.x, hit.z))
  }
})
test('a complete export preserves every untouched state, all site coordinates and v3 block entities', async () => {
  const world = town(example('village'))
  for (const version of [2, 3]) {
    const source = await landFixture(version),
      t = await readTerrain(source)
    const l = terrainScene(t)
    l.houses(world)
    l.coord.center(l.site, 1)
    const e = sculpt(t)
    e.begin(3, 3, { tool: 'raise', radius: 2, amount: 3 })
    e.end()
    const p = l.calculate(true, 'max', 3)
    const bytes = await fullTerrain(t, p, true)
    const out = await readTerrain(bytes)
    assert.equal(out.built, true)
    assert.equal(out.h, p.max + 1)
    assert.equal(out.w, t.w)
    assert.equal(out.d, t.d)
    assert.equal(out.v, version)
    assert.deepEqual(out.min, t.min)
    assert.deepEqual(out.delta, t.delta)
    const overlay = new Map()
    for (let i = 0; i < p.changes.length; i += 3)
      overlay.set(p.changes[i] + p.changes[i + 1] * t.w * t.d, p.names[p.changes[i + 2]])
    for (let i = 0; i < out.voxels.length; i++)
      assert.equal(out.names[out.voxels[i]], overlay.get(i) ?? t.names[t.voxels[i]] ?? 'minecraft:air')
    if (version === 3) assert.ok(gunzipSync(bytes).includes('ignored'))
    assert.ok(gunzipSync(await fullTerrain(out, null)).equals(gunzipSync(bytes)))
    assert.ok(!out.names.includes('minecraft:structure_void'))
  }
})
test('a live 3D brush replaces the chosen column including a steep cliff and can undo the entire file', async () => {
  const t = await hillside(),
    l = terrainScene(t),
    e = sculpt(t)
  const [x, z] = l.coord.position(60 + 60 * t.w)
  const hit = l.trace(ray(x + 1, 200, z + 1))
  e.begin(hit.u, hit.v, { tool: 'raise', amount: 4, radius: 0 })
  e.end()
  const next = l.trace(ray(x + 1, 200, z + 1))
  assert.equal(next.y, hit.y + 8)
  const side = l.trace(ray(x - 3, next.y + 2, z + 1, 1))
  assert.equal(side.i, hit.i)
  const diff = l.calculate(false, 'max', 3)
  const out = await readTerrain(await fullTerrain(t, diff))
  assert.equal(out.ground[hit.i], t.ground[hit.i])
  const chunks = landGeometry(l)
  assert.ok(chunks.size > 1)
  assert.ok(
    [...chunks.values()].every((g) => g.positions.every(Number.isFinite) && g.indices.length % 6 === 0),
  )
  e.undo()
  assert.equal(l.calculate(false, 'max', 3), null)
  assert.equal(l.trace(ray(x + 1, 200, z + 1)).y, hit.y)
})
test('full export keeps chest NBT, extends biome data and does not fill a hidden cave', async () => {
  const data = Uint8Array.of(1, 1, 1, 1, 1, 0, 1, 1, 1, 1, 2, 1)
  const chest = {
    Id: [8, 'minecraft:chest'],
    Pos: [11, [0, 2, 1]],
    Data: [10, { Items: [9, [10, [{ id: [8, 'minecraft:diamond'], count: [3, 17] }]]] }],
  }
  const palette = [10, { 'minecraft:air': [3, 0], 'minecraft:dirt': [3, 1], 'minecraft:chest': [3, 2] }]
  const biome = Uint8Array.of(0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1)
  const bytes = gzipSync(
    encode({
      Schematic: [
        10,
        {
          Version: [3, 3],
          Width: [2, 2],
          Height: [2, 3],
          Length: [2, 2],
          Blocks: [10, { Palette: palette, Data: [7, data], BlockEntities: [9, [10, [chest]]] }],
          Biomes: [
            10,
            {
              Palette: [10, { 'minecraft:plains': [3, 0], 'minecraft:forest': [3, 1] }],
              Data: [7, biome],
            },
          ],
        },
      ],
    }),
  )
  const t = await readTerrain(bytes),
    e = sculpt(t)
  e.begin(0, 0, { tool: 'raise', radius: 0, amount: 1 })
  e.end()
  const out = await fullTerrain(t, patch(terrainOnly(t)))
  const raw = gunzipSync(out)
  const newT = await readTerrain(out)
  assert.equal(newT.voxels[5], 0)
  assert.equal(newT.names[newT.voxels[10]], 'minecraft:chest')
  assert.ok(raw.includes(encode(chest).slice(3, -1)))
  assert.ok(raw.includes(encode({ Data: [7, Uint8Array.from([...biome, 0, 1, 1, 1])] }).slice(3, -1)))
})
