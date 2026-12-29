import { encode, writeSchematic } from '../../src/minecraft.js'
import { varints } from '../../src/schematic.js'
import { gzipSync } from 'node:zlib'
export function landVolume(w = 120, d = 120, h = 32) {
  const voxels = new Uint16Array(w * d * h),
    names = ['minecraft:air', 'minecraft:dirt', 'minecraft:grass_block[snowy=false]', 'minecraft:fern']
  for (let z = 0; z < d; z++)
    for (let x = 0; x < w; x++) {
      const y = Math.round(
        4 + 0.111 * x + 0.05 * z + Math.sin(x * 0.15 + z * 0.06) * 1.25 + Math.sin(z * 0.145),
      )
      for (let a = 0; a <= y; a++) voxels[x + z * w + a * w * d] = a === y ? 2 : 1
      if ((x + z * 13) % 7 === 0) voxels[x + z * w + (y + 1) * w * d] = 3
    }
  return { w, h, d, names, voxels }
}
export async function landFixture(version = 2, model = landVolume(), known = true) {
  const { w, d, h, voxels, names } = model
  if (version === 2) return writeSchematic(model, [280, 61, -460], [-62, -14, -90])
  const stateList = Object.fromEntries(names.map((s, i) => [s, [3, i]]))
  const map = {
    Version: [3, 3],
    Width: [2, w],
    Height: [2, h],
    Length: [2, d],
    DataVersion: [3, 3955],
    Metadata: [10, known ? { WorldEdit: [10, { Origin: [11, [342, 75, -370]] }] } : {}],
    Offset: [11, [-62, -14, -90]],
    Blocks: [
      10,
      {
        Palette: [10, stateList],
        Data: [7, varints(voxels)],
        BlockEntities: [9, [10, [{ Id: [8, 'ignored'], Pos: [11, [1, 1, 1]] }]]],
      },
    ],
  }
  return gzipSync(encode({ Schematic: [10, map] }))
}
