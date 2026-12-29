import { readProject } from './project.js'
export { readProject }
import { minecraft } from './minecraft.js'
import { GLTFExporter } from 'three/addons/exporters/GLTFExporter.js'
import { Color, BufferAttribute } from 'three'

async function glb(mesh) {
  const copy = mesh.clone(),
    g = (copy.geometry = mesh.geometry.clone())
  const c = g.attributes.color,
    out = new Float32Array(c.count * 3),
    color = new Color()
  for (let i = 0; i < c.count; i++) {
    color
      .fromBufferAttribute(c, i)
      .convertSRGBToLinear()
      .toArray(out, 3 * i)
  }
  g.setAttribute('color', new BufferAttribute(out, 3))
  g.computeVertexNormals()
  try {
    return await new GLTFExporter().parseAsync(copy, { binary: true })
  } finally {
    g.dispose()
  }
}
function png(canvas) {
  const shot = document.createElement('canvas')
  shot.width = canvas.width
  shot.height = canvas.height
  const ctx = shot.getContext('2d')
  ctx.drawImage(document.querySelector('.sky'), 0, 0, shot.width, shot.height)
  ctx.drawImage(canvas, 0, 0)
  return new Promise((resolve, reject) =>
    shot.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('PNG')))),
  )
}
export async function saveFile(type, state, world, canvas, mesh, filename, depth, roads) {
  let file,
    ext = type
  if (type === 'json')
    file = new Blob([JSON.stringify({ version: 1, ...state })], { type: 'application/json' })
  if (type === 'png') file = await png(canvas)
  if (['nbt', 'litematic', 'schem', 'mcstructure'].includes(type))
    file = new Blob([await minecraft(type, world, depth, roads)], { type: 'application/octet-stream' })
  if (type === 'glb') file = new Blob([await glb(mesh)], { type: 'model/gltf-binary' })
  const a = document.createElement('a')
  a.download = (filename || 'voxel-atlas-' + state.seed) + '.' + ext
  a.href = URL.createObjectURL(file)
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
export async function readFile(file) {
  if (file.size > 500000) throw Error('size')
  return readProject(JSON.parse(await file.text()))
}
