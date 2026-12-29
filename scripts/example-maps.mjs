import { mkdir, writeFile } from 'node:fs/promises'
import { writeSchematic } from '../src/minecraft.js'
import { example } from '../src/examples.js'
import { town } from '../src/town.js'
import { sculpt } from '../src/sculpt.js'
import { terrainScene } from '../src/terrain-scene.js'
import { fullTerrain, readTerrain } from '../src/terrain-file.js'

await mkdir('examples', { recursive: true })
const w = 100,
  d = 100,
  h = 48
for (const id of ['hillsideHouse', 'crossing', 'twinGates', 'sakuraGates', 'oasisGates', 'road']) {
  const state =
    id === 'road'
      ? {
          seed: 42716,
          lots: Object.fromEntries(
            [111, 112, 113].map((key) => [key, { h: 2, look: 2, custom: { facade: 2 } }]),
          ),
        }
      : example(id)
  const voxels = new Uint16Array(w * d * h)
  for (let z = 0; z < d; z++)
    for (let x = 0; x < w; x++) {
      const level =
        id === 'hillsideHouse'
          ? Math.floor(7 + (50 - x) * 0.128 + Math.cos(z * 0.26 + x * 0.12) * 0.65)
          : 5
      for (let y = 0; y <= level; y++) {
        const street = (id === 'road' || id === 'twinGates') && Math.abs(x - 50) <= 1
        voxels[x + z * w + y * w * d] = y === level ? (street ? 3 : 2) : 1
      }
    }
  const bytes = await writeSchematic(
    {
      w,
      d,
      h,
      voxels,
      names: [
        'minecraft:air',
        'minecraft:dirt',
        'minecraft:grass_block[snowy=false]',
        'minecraft:dirt_path',
      ],
    },
    [0, 0, 0],
    [0, 0, 0],
  )
  const t = await readTerrain(bytes)
  sculpt(t)
  const land = terrainScene(t)
  land.houses(town(state))
  land.calculate(true, 'max', id === 'twinGates' ? 3 : 0)
  const final = await fullTerrain(t, land.output, true)
  const check = await readTerrain(final)
  if (!check.built || check.w !== w) throw Error(id)
  await writeFile('examples/' + id + '.json', JSON.stringify({ version: 1, ...state }, null, 2))
  await writeFile('examples/' + id + '-map.schem', bytes)
  await writeFile('examples/' + id + '-world.schem', final)
}
