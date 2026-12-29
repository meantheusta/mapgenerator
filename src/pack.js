import { unzipSync } from 'three/addons/libs/fflate.module.js'
import { slots, names, indexPack, packCoverage, lookup } from './pack-layout.js'
import { useTiles } from './surfaces.js'

const storage = 'voxel-atlas-pack-v2',
  legacy = 'voxel-atlas-pack-v1'
const maxBytes = 128 * 1024 * 1024
function key(path) {
  const normalized = path.replaceAll('\\', '/').toLowerCase()
  if (normalized.includes('../') || normalized.includes('/__macosx/')) return
  const m = normalized.match(
    /(?:^|\/assets\/minecraft\/textures\/|^assets\/minecraft\/textures\/|^textures\/)(blocks?|item|painting)\/([a-z0-9_]+)\.png$/,
  )
  if (m) return m[1].startsWith('block') ? m[2] : m[1] + '/' + m[2]
  return normalized.match(/^([a-z0-9_]+)\.png$/)?.[1]
}
// Decode only allowlisted artwork. Never execute archive content or write
// entries to disk. Bound both the inflated payload and the bitmap sizes.
export function packEntries(bytes) {
  if (bytes.length < 22 || bytes.length > maxBytes) throw Error('zip')
  const used = new Set()
  let total = 0
  const entries = unzipSync(bytes, {
    filter({ name, size, originalSize, compression }) {
      const id = key(name)
      if (
        !id ||
        !names.has(id) ||
        used.has(id) ||
        size > 1048576 ||
        originalSize > 1048576 ||
        ![0, 8].includes(compression)
      )
        return false
      if ((total += originalSize) > 32 * 1024 * 1024) throw Error('size')
      used.add(id)
      return true
    },
  })
  return new Map(Object.entries(entries).map(([name, data]) => [key(name), data]))
}
// Only grayscale biome masks require colour. Never rebalance a supplied
// palette, even when it differs from a saved building's selected swatch.
function biome(pixels, id) {
  const foliage = id.endsWith('_leaves')
  if (!foliage && !['short_grass', 'grass', 'grass_block_top', 'fern', 'water_still'].includes(id))
    return
  const rgb = foliage ? [113, 167, 68] : id === 'water_still' ? [64, 120, 240] : [143, 193, 86]
  let intensity = 0,
    count = 0
  for (let i = 0; i < pixels.length; i += 4) {
    if (!pixels[i + 3]) continue
    if (Math.abs(pixels[i] - pixels[i + 1]) + Math.abs(pixels[i] - pixels[i + 2]) > 6) return
    intensity += pixels[i]
    count++
  }
  if (!intensity) return
  for (let i = 0; i < pixels.length; i += 4) {
    const f = (pixels[i] * count) / intensity
    for (let c = 0; c < 3; c++) pixels[i + c] = f * rgb[c]
  }
}
async function decode(bytes, id) {
  const header = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
  if (
    header.byteLength < 33 ||
    header.getUint32(0) !== 0x89504e47 ||
    header.getUint32(4) !== 0x0d0a1a0a ||
    header.getUint32(12) !== 0x49484452
  )
    throw Error('png')
  const w = header.getUint32(16),
    h = header.getUint32(20)
  if (w < 1 || w > 512 || h > 4096 || h % w || !h) throw Error('size')
  const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }), {
    colorSpaceConversion: 'none',
  })
  try {
    const c = document.createElement('canvas')
    c.width = c.height = 16
    const ctx = c.getContext('2d', { willReadFrequently: true })
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(bitmap, 0, 0, w, w, 0, 0, 16, 16)
    const pixels = ctx.getImageData(0, 0, 16, 16).data
    if (!pixels.some((v, i) => i % 4 === 3 && v)) throw Error('empty')
    biome(pixels, id)
    return pixels
  } finally {
    bitmap.close()
  }
}
export async function readPack(file) {
  if (file.size > maxBytes) throw Error('size')
  const entries = packEntries(new Uint8Array(await file.arrayBuffer()))
  const images = {}
  for (const [id, bytes] of entries) {
    try {
      const data = await decode(bytes, id)
      images[id] = btoa(String.fromCharCode(...data))
    } catch {
      /* Unusable entries are counted as missing. */
    }
  }
  if (!Object.keys(images).length) throw Error('pack')
  return { name: file.name.replace(/\.zip$/i, '').slice(0, 80), images }
}
let current
function fromBase64(s) {
  if (typeof s !== 'string' || s.length !== 1368) throw Error('tile')
  const data = Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0))
  if (data.length !== 1024) throw Error('tile')
  return data
}
function install(pack) {
  const pixels = new Map()
  const images = new Map()
  const index = pack?.images ? indexPack(Object.keys(pack.images)) : null
  if (pack) {
    if (typeof pack.name !== 'string') throw Error('name')
    if (index) {
      for (const [id, str] of Object.entries(pack.images)) {
        if (!names.has(id)) throw Error('texture')
        images.set(index[id], fromBase64(str))
      }
      for (let i = 0; i < slots.length; i++) {
        const n = lookup(index, i)
        if (n) pixels.set(i, images.get(n))
      }
    } else {
      // Old saved packs contain baked, tinted samples. Keep them readable
      // without treating the legacy swatches as original PNGs.
      for (const [id, str] of Object.entries(pack.tiles)) {
        if (!Number.isInteger(+id) || +id < 0 || +id >= 64) throw Error('id')
        pixels.set(+id, fromBase64(str))
      }
    }
  }
  useTiles(pixels, index, images)
  current = pack
  return index
}
export function restorePack() {
  try {
    install(JSON.parse(localStorage.getItem(storage) || localStorage.getItem(legacy)))
  } catch {
    install(null)
  }
}
export function textureMenu(redraw, notify) {
  const $ = (q) => document.querySelector(q)
  const select = $('#textures'),
    reset = $('#defaultPack'),
    label = $('#textureName'),
    input = $('#packFile')
  const status = $('#packStatus'),
    hint = $('#packHint'),
    count = $('#packCount'),
    report = $('#packReport')
  let busy = false
  function refresh() {
    reset.hidden = status.hidden = !current
    label.textContent = current ? 'Текстуры · ' + current.name : 'Текстуры из ZIP'
    select.title = current ? current.name : 'Набор ресурсов Java в ZIP'
    if (!current) return
    if (!current.images) {
      count.textContent = 'Старый формат · загрузи ZIP заново'
      report.textContent = 'В старом сохранении остались только перекрашенные образцы.'
      return
    }
    const ids = Object.keys(current.images)
    const { count: n, missing } = packCoverage(indexPack(ids))
    count.textContent = 'Поверхности ' + n + ' из 64 · PNG ' + ids.length
    report.textContent = missing.length
      ? 'Встроенные образцы остались для ' + missing.join(', ')
      : 'Все группы используют изображения из набора. Для отдельных деталей подобраны ближайшие материалы.'
  }
  async function apply(pack) {
    install(pack)
    let local = true
    try {
      if (pack) localStorage.setItem(storage, JSON.stringify(pack))
      else localStorage.removeItem(storage)
      localStorage.removeItem(legacy)
    } catch {
      local = false
    }
    refresh()
    hint.hidden = true
    await redraw()
    notify(
      (pack ? count.textContent : 'Встроенные текстуры восстановлены') +
        (local ? '' : ' · На эту сессию'),
    )
  }
  async function run(load) {
    if (busy) return
    busy = select.disabled = reset.disabled = $('#choosePack').disabled = true
    try {
      await apply(await load())
    } catch (e) {
      const msg =
        e.message === 'size'
          ? 'Выбери ZIP до 128 МБ'
          : 'В ZIP не найдены подходящие PNG. Текущий набор сохранён.'
      notify(msg)
      $('#packMessage').textContent = msg
      hint.hidden = false
    } finally {
      busy = select.disabled = reset.disabled = $('#choosePack').disabled = false
    }
  }
  select.onclick = $('#choosePack').onclick = () => input.click()
  reset.onclick = () => run(() => null)
  input.onchange = () => {
    const file = input.files[0]
    input.value = ''
    if (file) run(() => readPack(file))
  }
  $('#skipPack').onclick = () => {
    hint.hidden = true
  }
  const hasFiles = (e) => e.dataTransfer?.types.includes('Files')
  window.addEventListener('dragover', (e) => {
    if (!hasFiles(e)) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
  })
  window.addEventListener('drop', (e) => {
    if (!hasFiles(e)) return
    e.preventDefault()
    const file = e.dataTransfer.files[0]
    if (file && /\.zip$/i.test(file.name)) run(() => readPack(file))
  })
  hint.hidden = !!current?.images || new URLSearchParams(location.search).get('textures') !== '1'
  refresh()
}
