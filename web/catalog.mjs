import { models } from './models.mjs'
import { town } from '../src/town.js'
import { volume, minecraft } from '../src/minecraft.js'
import { readProject } from '../src/files.js'
import { writeFile, mkdir } from 'node:fs/promises'
export async function catalog() {
  await mkdir('dist/schematics', { recursive: true })
  const result = []
  for (const { id, title, group, description, state } of Object.values(models)) {
    const world = town(readProject(state))
    const { w, h, d, count } = volume(world, false, true)
    result.push({ id, title, group, description, dims: [w, d, h], count })
    await writeFile('dist/schematics/' + id + '.schem', await minecraft('schem', world))
  }
  await writeFile('dist/catalog.json', JSON.stringify(result))
}
