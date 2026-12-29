import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { initial, town } from '../src/town.js'
import { minecraft } from '../src/minecraft.js'
import { styleNames } from '../src/styles.js'
import { traditions } from '../src/traditions.js'
import { styleLots } from '../src/catalog.js'
import { readProject } from '../src/files.js'

const folder = process.argv[2] || 'dist/styles'
const notes = [
  'VOXEL ATLAS  ·  35 стилей домов',
  '',
  '01 — двухэтажный образец из каталога. 06 — план из шести секций с террасой.',
  'Откройте JSON в редакторе, чтобы перестраивать дом по секциям.',
  'Для вставки в Minecraft Java перенесите .schem в каталог схем WorldEdit или FAWE.',
  'Используйте //schem load 01-cabin и затем //paste -a на свободном месте.',
  'Проверьте результат на копии мира. //undo отменяет вставку.',
  'Чтобы подготовить дома на склоне, загрузите в редактор участок земли в формате .schem.',
  '',
]
for (const [size, plan] of [
  ['01', { 112: { h: 2 } }],
  ['06', initial.lots],
]) {
  const dir = join(folder, size)
  await mkdir(dir, { recursive: true })
  for (const [look, style] of traditions.entries()) {
    const name = String(look + 1).padStart(2, '0') + '-' + style.key
    const state = readProject({ version: 1, seed: 42716, lots: styleLots(plan, 112, look, 0, 'all') })
    const path = join(dir, name)
    await writeFile(path + '.json', JSON.stringify({ version: 1, ...state }, null, 2))
    await writeFile(path + '.schem', await minecraft('schem', town(state)))
    if (size === '01') notes.push(name + '  ·  ' + styleNames[look] + '  —  ' + style.title)
  }
  console.log(dir, traditions.length)
}
await writeFile(join(folder, 'Start.txt'), notes.join('\r\n') + '\r\n')
