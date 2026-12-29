import { pavements, roadSurface } from './road-blocks.js'
import { roadTile } from './road-surfaces.js'
import { roadCells } from './landscape.js'
import { districtPanel } from './district-panel.js'
import { previewHouse } from './site-tools.js'
import { geometry } from './mesh.js'
import { buildings } from './buildings.js'
import { terrainPanel } from './terrain-panel.js'
import { gallery } from './gallery.js'
import { roofChoices, wallChoices, roofSurface, wallSurface } from './materials.js'
import { restorePack, textureMenu } from './pack.js'
import { makeTiles, modelPixels, sampleTile, packIndex } from './surfaces.js'
import { adjacent, site, groundKey, gridPoint, gridKey, corner, compatible } from './grid.js'
import { planeHit, description, rectangle } from './placement.js'
import { structures, windows, axes } from './architecture.js'
import { showroom, thumbnailQueue, styleLots } from './catalog.js'
import { decorPanel } from './decor.js'
import { tour } from './tour.js'
import { styleNames, families, groups, variants, design } from './styles.js'
import { changeRoom, roomNames, roomType, layouts, dress } from './rooms.js'
import thumbnails from './thumbs.js'
import {
  createIcons,
  Sun,
  Sunset,
  Moon,
  Trees,
  Undo2,
  Redo2,
  CircleHelp,
  Download,
  Image,
  FolderOpen,
  Eraser,
  Plus,
  Minus,
  Scan,
  Maximize2,
  X,
  ChevronLeft,
  ChevronRight,
  SquareDashed,
  Armchair,
  Palette,
  Dices,
  ChevronUp,
  ChevronDown,
  Footprints,
  Camera,
  ArrowLeft,
  PaintBucket,
  RotateCcw,
  RotateCw,
} from 'lucide'

import { example, examples } from './examples.js'
import { N } from './world.js'
import { view } from './view.js'
import {
  applyTool,
  linkedLots,
  layer,
  initial,
  looks,
  walls,
  restyle,
  cluster,
  paints,
  tint,
  pick,
  SIDE,
  STEP,
  FLOOR,
  LIMIT,
} from './town.js'
import { saveFile, readFile, readProject } from './files.js'

const $ = (q) => document.querySelector(q),
  $$ = (q) => [...document.querySelectorAll(q)]
restorePack()
const canvas = $('#world'),
  v = view(canvas),
  body = document.body
let lastFrame,
  openDistrictNext = false
let terrain, finishPack, placementTool, recipe, markerFrame
let displayed = initial,
  state = initial,
  selected = -1,
  tab = 0,
  accentMode = false,
  world,
  tool = 'build',
  previous = [],
  next = [],
  generating = false,
  pending = false,
  loadTimer,
  toastTimer,
  animation
let walking = false
let fixedLevel = -1
function sceneCut() {
  if (walking) return -1
  if (insideLevel >= 0) return insideLevel
  return v.planning ? fixedLevel : -1
}
let insideLevel = -1,
  roomKey = -1,
  lastKey = -1,
  detail = false
const workerURL =
  typeof __WORKER_SOURCE__ === 'string'
    ? URL.createObjectURL(new Blob([__WORKER_SOURCE__], { type: 'text/javascript' }))
    : new URL('./worker.js', import.meta.url)
let worker = makeWorker()
let retried = false
function makeWorker() {
  return new Worker(workerURL, typeof __WORKER_SOURCE__ === 'string' ? {} : { type: 'module' })
}
// A shared sample URL opens its own autosave slot, including undo history.
const params = new URLSearchParams(location.search)
const sample = Object.keys(examples).find((name) => name === params.get('sample'))
const storageKey = 'voxel-atlas-project-v3' + (sample ? '-' + sample : '')
if (sample) {
  state = example(sample)
  $('#regular').hidden = false
  $('#regular').onclick = () => {
    const url = new URL(location.href)
    url.searchParams.delete('sample')
    url.searchParams.delete('view')
    location.assign(url.href)
  }
}
const motion = $('#motion')
try {
  const saved = localStorage.getItem('voxel-atlas-speed')
  if ([...motion.options].some((o) => o.value === saved)) motion.value = saved
} catch {}
motion.onchange = () => {
  try {
    localStorage.setItem('voxel-atlas-speed', motion.value)
  } catch {}
  project(false)
  motion.blur()
}
const pavingMenus = [$('#roadPaving'), $('#landPaving')]
for (const select of pavingMenus) {
  for (const [id, title] of Object.entries(pavements)) select.add(new Option(title, id))
  select.onchange = () => {
    if (select.id === 'roadPaving') project(false)
    select.blur()
    commit({ ...state, pavement: select.value })
  }
}
let roadAtlas
function showPaving() {
  for (const menu of pavingMenus) {
    const style = state.pavement ?? (menu.id === 'roadPaving' ? 'bordered' : 'dirt_path')
    menu.value = style
    const canvas = menu.previousElementSibling
    if (canvas.dataset.surface === style && roadAtlas) continue
    canvas.dataset.surface = style
    roadAtlas ??= modelPixels(true)
    const ctx = canvas.getContext('2d')
    const row = new ImageData(64, 16)
    const blocks = [true, false, false, true].map((edge) => roadSurface(style, edge))
    menu.parentElement.title = [...new Set(blocks)].map((s) => 'minecraft:' + s).join(' + ')
    blocks.forEach((block, col) => {
      const tile = roadTile(block)
      for (let y = 0; y < 16; y++) {
        const start = 4 * (256 * (16 * Math.floor(tile / 16) + y) + 16 * (tile % 16))
        row.data.set(roadAtlas.subarray(start, start + 64), 4 * (64 * y + col * 16))
      }
    })
    ctx.putImageData(row, 0, 0)
  }
}
function quiet(value) {
  body.classList.toggle('quiet', value)
  $('#quiet').setAttribute('aria-pressed', String(value))
  $('#quiet span').textContent = value ? 'Вернуть панели · H' : 'Только стройка · H'
}
$('#quiet').onclick = () => quiet(!body.classList.contains('quiet'))
quiet(params.get('view') === 'build')
let resumed = false
function savable(project) {
  const survey = terrain?.survey()
  return survey ? { ...project, survey } : project
}
function autosave() {
  if (window.atlasSession) return window.atlasSession.change()
  try {
    const previousState = previous.at(-1)
    localStorage.setItem(
      storageKey,
      JSON.stringify({
        version: 1,
        ...savable(state),
        previous: previousState ? { ...savable(previousState), version: 1 } : null,
      }),
    )
    $('#autosave').textContent = sample ? 'Пример сохранён отдельно' : 'Сохранено в браузере'
  } catch {
    $('#autosave').textContent = 'Сохраните проект в файл'
  }
}
function resume() {
  if (window.atlasSession) {
    const session = window.atlasSession
    state = readProject(session.state)
    session.current = () => ({ version: 1, ...savable(state) })
    session.notify = notify
    resumed = true
    return
  }
  try {
    const data = JSON.parse(localStorage.getItem(storageKey))
    if (data) {
      const loaded = readProject(data)
      if (data.previous) previous = [readProject(data.previous)]
      state = loaded
      resumed = true
      $('#autosave').textContent = 'Проект восстановлен'
    } else $('#autosave').textContent = sample ? 'У примера своё сохранение' : 'Автосохранение включено'
  } catch {
    $('#autosave').textContent = 'Сохраните проект в файл'
  }
}
let draft = null,
  draftTimer,
  draftTicket = 0,
  inFlight = 0,
  accepted = 0,
  compare = false
// Never queue a chain of stale pointer positions behind the render worker.
function sendDraft() {
  if (terrain?.loaded || inFlight || generating || !draft?.due || draft.cached) return
  inFlight = draft.ticket
  worker.postMessage({
    pack: packIndex(),
    state: draft.after,
    ticket: inFlight,
    cut: sceneCut(),
    exterior: !terrain?.loaded,
  })
}
function discardDraft(redraw = true) {
  clearTimeout(draftTimer)
  draft = null
  v.cancelPreview(redraw)
  $('#placement').classList.remove('visible')
  $('#placement').hidden = true
}
function afterPlacement(key, level, tool, base = state, angle = diagonal, stairFace, offset, from) {
  if (
    terrain?.scene &&
    offset &&
    base.lots[key] &&
    ((base.lots[key].offset?.[0] || 0) !== offset[0] || (base.lots[key].offset?.[1] || 0) !== offset[1])
  )
    return base
  if (offset && !base.lots[key] && terrain?.scene) {
    // Only join neighbours on the same physical room lattice.
    for (const n of adjacent(key, angle)) {
      const lot = base.lots[n]
      if (lot && ((lot.offset?.[0] || 0) !== offset[0] || (lot.offset?.[1] || 0) !== offset[1]))
        return base
    }
  }
  let after = applyTool(base, key, tool, level, angle, stairFace, from)
  if (after === base || tool === 'remove') return after
  if (offset?.some(Boolean) && !base.lots[key]) after.lots[key] = { ...after.lots[key], offset }
  if (recipe) {
    if (!base.lots[key] && cluster(after.lots, key).length === 1)
      after = restyle(after, key, recipe.look, { ...recipe.custom })
    if (tool === 'build') {
      const id = +$('#siteRoom').value
      const members = cluster(after.lots, key)
      const rank = members.filter((k) => layer(after.lots[k], level) === 'build').length - 1
      const options = recipe.rooms[level] || []
      const room = id < 0 ? options[rank % options.length] : id
      if (room !== undefined) after = changeRoom(after, key, level, room)
    }
    return after
  }
  if (
    +$('#theme').value >= 0 &&
    !base.lots[key] &&
    after !== base &&
    cluster(after.lots, key).length === 1
  )
    after = restyle(after, key, +$('#theme').value, customVariant ? { variant: customVariant } : {})
  return after
}
function placementLabel(text, x, y, bad = false, touch = false, block) {
  const label = $('#placement')
  label.textContent = text
  if (block) {
    const material = document.createElement('small')
    material.textContent = 'minecraft:' + block
    label.append(material)
  }
  label.classList.toggle('red', bad)
  label.hidden = false
  const half = Math.min(innerWidth / 2, label.offsetWidth / 2 + 8)
  label.style.left = Math.max(half, Math.min(innerWidth - half, x)) + 'px'
  const lift = touch ? 88 : 47
  label.style.top = (y < lift + 54 ? y + 55 : y - lift) + 'px'
}
function scheduleDraft(candidate, delay) {
  draft = { ...candidate, ticket: ++draftTicket }
  draftTimer = setTimeout(() => {
    if (!draft) return
    draft.due = true
    sendDraft()
  }, delay)
}
function requestDraft(hit, x, y, instant = false) {
  const { key, level } = hit
  if (terrain?.scene) {
    outline(hit, tool)
    if (key >= 0 && tool !== 'repaint' && tool !== 'remove')
      placementLabel(description(state.lots, hit, tool), x, y, level >= LIMIT)
    return
  }
  if (insideLevel >= 0 || catalog.open) return
  if (tool === 'repaint' || key < 0) {
    discardDraft()
    outline(hit, tool)
    return
  }
  const same =
    draft &&
    draft.diagonal === hit.diagonal &&
    draft.stairFace === hit.stairFace &&
    draft.from === hit.from &&
    draft.key === key &&
    draft.level === level &&
    draft.tool === tool
  if (!same) {
    discardDraft()
    outline(hit, tool)
  }
  if (tool === 'remove' && !layer(state.lots[key], level)) {
    ghost.style.display = 'none'
    return
  }
  if (tool === 'remove' && !same && !generating) {
    draft = { ...hit, tool, erase: true }
    v.markRemoval(key, level, level === state.lots[key].h - 1)
  }
  if (tool !== 'remove' && !compatible(state.lots, key, hit.diagonal)) {
    placementLabel('Недостаточно места', x, y, true, mode === 'placing')
    return
  }
  const bad = tool === 'remove' || level >= LIMIT || layer(state.lots[key], level) === tool
  const road = !bad && level === 0 && !layer(state.lots[key], 0) && v.roadAt(x, y)
  placementLabel(description(state.lots, hit, tool), x, y, bad, mode === 'placing', road)
  if (same || bad || generating) return
  const after = afterPlacement(key, level, tool, state, hit.diagonal, hit.stairFace, hit.offset, hit.from)
  if (after !== state) scheduleDraft({ ...hit, tool, after }, instant ? 0 : 65)
}
function showDraft() {
  if (!draft || generating) return
  if (draft.erase)
    return v.markRemoval(draft.key, draft.level, draft.level === state.lots[draft.key]?.h - 1)
  if (!draft.cached) return
  if (v.planning || compare || mode === 'placing' || draft.keys) {
    if (!v.preview(draft.cached.geo, draft.keys || draft.key, draft.level)) return
  }
  $('#placement').classList.add('visible')
}
canvas.addEventListener('assembled', showDraft)
window.addEventListener('keyup', (e) => {
  if (e.key === 'Alt') {
    compare = false
    if (!v.planning && draft?.cached && mode !== 'placing') v.cancelPreview()
  }
})
worker.onmessage = ({ data }) => {
  if (data.ticket) inFlight = 0
  if (data.ticket && data.ticket !== accepted) {
    if (data.ticket === draft?.ticket && !generating) {
      draft.cached = data
      if (!draft.keys && !v.planning) {
        draft.sequence = v.prepare(data.geo, draft.after, data.world, {
          key: draft.key,
          level: draft.level,
          action: draft.tool,
        })
      }
      showDraft()
    } else sendDraft()
    return
  }
  accepted = 0
  generating = false
  if (pending) {
    pending = false
    generate()
    return
  }
  install(data)
}
function install(data, sequence) {
  let checked
  if (state !== displayed && terrain?.scene && sceneCut() < 0 && !walking && insideLevel < 0) {
    try {
      checked = terrain.check(data.site)
    } catch (e) {
      // Reject the whole gesture, including rapid queued clicks. The old
      // world, its selection and the last valid terrain export stay intact.
      const last = previous.lastIndexOf(displayed)
      if (last >= 0) previous.length = last
      state = displayed
      animation = null
      if (stroke) stroke = null
      autosave()
      sync()
      hideGhost()
      clearTimeout(loadTimer)
      $('#busy').hidden = true
      body.dataset.ready = 'true'
      terrain.controls()
      notify(e.message)
      return
    }
  }
  retried = false
  lastFrame = { geo: data.geo, state, world: data.world }
  displayed = state
  world = data.world
  hideGhost()
  if (finishPack) {
    v.refreshSurfaces()
    refreshCards()
    animation = sequence = null
  }
  if (terrain?.loaded && insideLevel < 0 && !walking && sceneCut() < 0)
    terrain.install(data.geo, state, world, animation, data.site, checked)
  else {
    if (terrain?.scene) terrain.suspend()
    v.update(data.geo, animation, state, world, sequence)
  }
  if (finishPack) {
    finishPack()
    finishPack = null
  }
  if (walking && !walkMode.start(world, state, roomKey, insideLevel)) {
    stopWalking()
    notify('Нет места для прохода')
    return
  }
  animation = null
  body.dataset.ready = 'true'
  clearTimeout(loadTimer)
  $('#busy').hidden = true
  if (openDistrictNext) {
    openDistrictNext = false
    openDistrict()
  }
}
worker.onerror = () => {
  clearTimeout(loadTimer)
  const { onmessage, onerror } = worker
  worker.terminate()
  worker = makeWorker()
  worker.onmessage = onmessage
  worker.onerror = onerror
  generating = pending = false
  inFlight = accepted = 0
  discardDraft(false)
  if (!retried) {
    retried = true
    generate()
  } else {
    $('#busy').hidden = true
    finishPack?.()
    finishPack = null
    notify('Не удалось построить сцену. Отмените правку или откройте другой проект.')
    retried = false
  }
}
function generate() {
  delete body.dataset.ready
  if (generating) {
    pending = true
    return
  }
  generating = true
  clearTimeout(loadTimer)
  loadTimer = setTimeout(() => ($('#busy').hidden = false), 520)
  worker.postMessage({
    pack: packIndex(),
    state,
    ticket: 0,
    cut: sceneCut(),
    terrain: !!terrain?.loaded && !walking && sceneCut() < 0,
    exterior: !terrain?.loaded && !walking && insideLevel < 0,
    isolate: !walking && detail ? roomKey : -1,
  })
}
function notify(text) {
  const t = $('#toast')
  t.textContent = text
  t.hidden = false
  clearTimeout(toastTimer)
  toastTimer = setTimeout(() => (t.hidden = true), 2100)
}
createIcons({
  icons: {
    Sun,
    Sunset,
    Moon,
    Trees,
    Undo2,
    Redo2,
    CircleHelp,
    Download,
    Image,
    FolderOpen,
    Eraser,
    Plus,
    Minus,
    Scan,
    Maximize2,
    X,
    ChevronLeft,
    ChevronRight,
    SquareDashed,
    Armchair,
    Palette,
    Dices,
    ChevronUp,
    ChevronDown,
    Footprints,
    Camera,
    ArrowLeft,
    PaintBucket,
    RotateCcw,
    RotateCw,
  },
})
$$('[data-tip]').forEach((el) => el.setAttribute('aria-label', el.dataset.tip))
const catalog = $('#catalog')
let currentStyle = 0,
  styleKey = -1,
  filter = -1,
  customVariant = 0
function houseKey() {
  for (const key of [selected, roomKey, lastKey, 112]) if (key >= 0 && state.lots[key]) return key
  return +Object.keys(state.lots)[0] || (state.lots[0] ? 0 : -1)
}
const showModel = showroom(makeWorker)
function updateModel() {
  showModel(state, styleKey, currentStyle, +$('#variant').value)
}
$('#variant').onchange = updateModel
$('#scope').onchange = updateModel
function renderCards() {
  $$('#families button').forEach((el, i) => el.setAttribute('aria-pressed', i === filter + 1))
  $$('#cards button').forEach((el, i) => {
    el.hidden = filter >= 0 && filter !== groups[i]
    el.setAttribute('aria-pressed', currentStyle === i)
  })
}
for (const [i, name] of ['Все', ...families].entries()) {
  const b = document.createElement('button')
  b.textContent = name
  b.onclick = () => {
    filter = i - 1
    renderCards()
    $('#cards').scrollTop = 0
  }
  $('#families').append(b)
}
styleNames.forEach((name, i) => {
  $('#theme').add(new Option(name, i))
  const b = document.createElement('button')
  b.innerHTML = '<i></i><span>' + name + '</span>'
  b.onclick = () => {
    currentStyle = i
    renderCards()
    updateModel()
  }
  $('#cards').append(b)
})
const refreshCards = thumbnailQueue(makeWorker, $$('#cards button i'), thumbnails)
variants.forEach((name, i) => $('#variant').add(new Option(name, i)))
$('#styles').onclick = $('#look').onclick = () => {
  hideGhost()
  styleKey = houseKey()
  const lot = linkedLots(state.lots)[styleKey]
  currentStyle = lot?.look ?? Math.max(0, +$('#theme').value)
  $('#scope').value = lot ? 'house' : 'new'
  $('#scope').disabled = !lot
  $('#variant').value = lot ? (lot.custom.variant ?? 0) : customVariant
  $('#useStyle').textContent = lot ? 'Применить' : 'Для новых домов'
  filter = -1
  renderCards()
  catalog.showModal()
  updateModel()
  $('#cards button[aria-pressed=true]').scrollIntoView({ block: 'nearest' })
}
$('#closeStyles').onclick = () => catalog.close()
catalog.onclick = (e) => {
  if (e.target !== catalog) return
  const r = catalog.getBoundingClientRect()
  if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
    catalog.close()
}
$('#reroll').onclick = () => {
  $('#variant').value = (+$('#variant').value + 1) % variants.length
  updateModel()
}
$('#useStyle').onclick = () => {
  const variant = +$('#variant').value
  catalog.close()
  if (styleKey >= 0 && $('#scope').value !== 'new') {
    lastKey = styleKey
    const lots = styleLots(state.lots, styleKey, currentStyle, variant, $('#scope').value)
    commit({ ...state, lots: { ...state.lots, ...lots } })
  } else {
    customVariant = variant
    $('#theme').value = currentStyle
    select('build')
  }
  notify(styleNames[currentStyle] + ' · ' + variants[variant])
}
$('#theme').onchange = () => {
  customVariant = 0
  hideGhost()
}

const walkMode = tour(v, canvas, stopWalking, () => {
  if (!generating)
    saveFile('png', state, world, canvas, v.mesh).catch(() => notify('Не удалось сохранить снимок'))
})
$('#walkHelp').hidden = $('#walk').hidden = !v.walkable
function stopWalking() {
  if (!walking) return
  walking = false
  const pose = walkMode.stop()
  body.classList.remove('walking')
  $('#walkUI').hidden = true
  if (pose && layer(state.lots[pose.key], pose.level) === 'build') {
    roomKey = lastKey = pose.key
    insideLevel = pose.level
  }
  roomOptions()
  focusRooms()
  refresh()
}
$('#walk').onclick = () => {
  if (walking || insideLevel < 0 || !v.walkable) return
  decor.hide()
  walking = true
  body.classList.add('walking')
  $('#walkUI').hidden = false
  points.clear()
  mode = null
  refresh()
}
roomNames.forEach((name, i) => $('#roomType').add(new Option(name, i)))
function homeRooms() {
  return cluster(state.lots, roomKey).filter((k) => layer(state.lots[k], insideLevel) === 'build')
}
const decor = decorPanel(
  (patch) => {
    const lot = state.lots[roomKey]
    if (Object.keys(patch).some((k) => (lot[k]?.[insideLevel] ?? 0) !== patch[k]))
      commit(dress(state, roomKey, insideLevel, patch))
  },
  () => {
    const lot = state.lots[roomKey]
    const patch = {
      flooring: lot.flooring?.[insideLevel] || 0,
      textiles: lot.textiles?.[insideLevel] || 0,
    }
    const keys = homeRooms()
    commit(keys.reduce((s, k) => dress(s, k, insideLevel, patch), state))
    notify('Обновлено комнат · ' + keys.length)
  },
)
function roomsAt(level) {
  const keys =
    roomKey < 0
      ? Object.keys(state.lots).map(Number)
      : cluster(state.lots, roomKey).sort((a, b) => a - b)
  return keys.filter((k) => layer(state.lots[k], level) === 'build')
}
function findFloor(step, start = insideLevel + step) {
  for (let f = start; f >= 0 && f < LIMIT; f += step) if (roomsAt(f).length) return f
  return -1
}
function markRoom() {
  const svg = $('#roomMark')
  svg.toggleAttribute('hidden', insideLevel < 0 || detail)
  if (insideLevel < 0 || detail) return
  const point = (a, b) => {
    const [u, w] = corner(roomKey, a, b, state.lots[roomKey]?.diagonal)
    return v.project(u, insideLevel * FLOOR + 1.6, w).join(',')
  }
  svg.firstChild.setAttribute(
    'd',
    [
      [1, 1],
      [15, 1],
      [15, 15],
      [1, 15],
    ]
      .map(
        ([a, b]) =>
          'M' +
          point(a + (a === 1 ? 3 : -3), b) +
          'L' +
          point(a, b) +
          'L' +
          point(a, b + (b === 1 ? 3 : -3)),
      )
      .join(' '),
  )
}
function focusRooms() {
  const keys = cluster(state.lots, roomKey).filter((k) => layer(state.lots[k], insideLevel) === 'build')
  v.inside(detail ? [roomKey] : keys, insideLevel, detail, !!state.lots[roomKey]?.diagonal)
}
function roomOptions() {
  const active = insideLevel >= 0
  body.classList.toggle('inside', active)
  $('#inside').setAttribute('aria-pressed', active)
  $('#roomPanel').hidden = !active
  markRoom()
  if (!active || walking) return decor.hide()
  const lot = linkedLots(state.lots)[roomKey]
  decor.sync(lot, insideLevel, homeRooms().length)
  const id = roomType(lot, roomKey, insideLevel, state.seed)
  const variant = lot.arrangements?.[insideLevel] ?? lot.custom.variant ?? 0
  $('#levelLabel').textContent = insideLevel + 1 + ' этаж'
  $('#lower').disabled = findFloor(-1) < 0
  $('#higher').disabled = findFloor(1) < 0
  $('#prevRoom').disabled = $('#nextRoom').disabled = roomsAt(insideLevel).length <= 1
  $('#roomType').value = lot.rooms?.[insideLevel] ?? -1
  $('#roomType').options[0].text = 'Авто · ' + roomNames[roomType({}, roomKey, insideLevel, state.seed)]
  $('#shuffleRoom').title = 'Вариант обстановки ' + (variant + 1) + ' из ' + layouts
  $('#shuffleRoom span').textContent = variant + 1 + '/' + layouts
  $('#shuffleRoom').disabled = id === roomNames.length - 1
  $('#detail').setAttribute('aria-pressed', detail)
  $('#detail').title = detail ? 'Показать этаж' : 'Приблизить комнату'
  $('#detail').setAttribute('aria-label', $('#detail').title)
}
function leaveRoom(redraw = true) {
  if (insideLevel < 0) return
  insideLevel = -1
  detail = false
  roomKey = -1
  v.inside(null)
  roomOptions()
  if (redraw) refresh()
}
function chooseRoom(key, reframe = false) {
  if (layer(state.lots[key], insideLevel) !== 'build') return
  roomKey = lastKey = key
  roomOptions()
  if (reframe || detail) focusRooms()
}
function changeFloor(level, key = roomKey) {
  if (level < 0) return
  const cells = roomsAt(level)
  if (!cells.length) return
  const distance = (k) =>
    Math.abs((k % SIDE) - (key % SIDE)) + Math.abs(Math.floor(k / SIDE) - Math.floor(key / SIDE))
  insideLevel = level
  chooseRoom(cells.sort((a, b) => distance(a) - distance(b))[0], true)
  refresh()
}
$('#inside').onclick = () => {
  if (insideLevel >= 0) return leaveRoom()
  const key = houseKey()
  let level =
    Array.from({ length: LIMIT }, (_, i) => i).find((i) => layer(state.lots[key], i) === 'build') ??
    findFloor(1, 0)
  if (level < 0) return notify('Сначала постройте комнату')
  select('build')
  changeFloor(level, key)
}
$('#lower').onclick = () => changeFloor(findFloor(-1))
$('#higher').onclick = () => changeFloor(findFloor(1))
function moveRoom(delta) {
  const rooms = roomsAt(insideLevel)
  const key = rooms[(rooms.indexOf(roomKey) + delta + rooms.length) % rooms.length]
  chooseRoom(key, !cluster(state.lots, roomKey).includes(key))
  if (detail) refresh()
}
$('#prevRoom').onclick = () => moveRoom(-1)
$('#nextRoom').onclick = () => moveRoom(1)
$('#detail').onclick = () => {
  detail = !detail
  roomOptions()
  focusRooms()
  refresh()
}
$('#roomType').onchange = (e) => {
  commit(changeRoom(state, roomKey, insideLevel, +e.target.value, -1))
  e.target.blur()
}
$('#shuffleRoom').onclick = () => {
  const lot = linkedLots(state.lots)[roomKey]
  const id = lot.arrangements?.[insideLevel] ?? lot.custom.variant ?? 0
  commit(changeRoom(state, roomKey, insideLevel, undefined, (id + 1) % layouts))
}
$('#exitRoom').onclick = () => leaveRoom()
async function saveComplete(type, snapshot = state, filename, depth = 0, includeRoads = false) {
  if (type === 'json' || type === 'png') return saveFile(type, savable(state), world, canvas, v.mesh)
  // Never export a partial house from the floor inspector.
  const full = makeWorker()
  let mesh
  try {
    const result = await new Promise((resolve, reject) => {
      full.onmessage = (e) => resolve(e.data)
      full.onerror = reject
      full.postMessage({ pack: packIndex(), state: snapshot, ticket: 0, volumeOnly: type !== 'glb' })
    })
    if (type === 'glb') mesh = v.exportMesh(result.geo)
    const roads = includeRoads
      ? roadCells(snapshot.lots, result.world.entrances, snapshot.districts, snapshot.pavement)
      : undefined
    await saveFile(type, snapshot, result.world, canvas, mesh, filename, depth, roads)
  } finally {
    mesh?.geometry.dispose()
    full.terminate()
  }
}

function editor(key) {
  if (key >= 0) lastKey = key
  const edit = key >= 0
  if (edit) {
    tab = 0
    accentMode = false
  }
  selected = key
  body.classList.toggle('editing', edit)
  $('#panel').hidden = !edit
  hideGhost()
  const oldCut = sceneCut()
  v.focus(edit ? cluster(state.lots, key) : null, state.lots)
  if (oldCut !== sceneCut()) refresh()
  sync()
}
function styleChange(patch, step = 0) {
  const l = linkedLots(state.lots)[selected]
  if (!l) return
  const look = (l.look + step + looks.length) % looks.length
  if (step) {
    const lots = styleLots(state.lots, selected, look, l.custom.variant || 0, 'house')
    return commit({ ...state, lots: { ...state.lots, ...lots } })
  }
  commit(
    restyle(
      state,
      selected,
      look,
      patch === null ? (l.custom.desert ? { desert: 1 } : {}) : { ...l.custom, ...patch },
    ),
  )
}
$('#prev').onclick = () => styleChange({}, -1)
$('#next').onclick = () => styleChange({}, 1)
$('#reset').onclick = () => styleChange(null)
$$('.tabs button').forEach(
  (b, i) =>
    (b.onclick = () => {
      tab = i
      sync()
    }),
)
const glyphs = {
  shape: ['M2 17 12 11 22 17', 'M2 18 12 7 22 18', 'M3 19C3 1 21 1 21 19', 'M2 18 8 8h8l6 10Z'],
  ridge: [
    'M2 18 12 8 22 18',
    'M4 17V9h16v8M4 9 1 5M20 9l3-4',
    'M1 7h22M5 7v5m-2 0h4v5H3zM19 7v5m-2 0h4v5h-4z',
    'M1 17h22M3 17v-5h3v5M10 17v-5h4v5M18 17v-5h3v5',
    'M1 17h22M1 9h22M4 7v10M9 7v10M15 7v10M20 7v10',
  ],
  frame: [
    'M4 4h16v16H4Z',
    'M4 4h16v16H4ZM9 4v16M15 4v16',
    'M4 4h16v16H4ZM4 4l16 16M20 4 4 20',
    'M4 4h16v16H4ZM4 12l8-8 8 8-8 8Z',
    'M4 4h16v16H4ZM4 9h16M4 15h16',
    'M4 4h16v16H4ZM9 4v16M15 4v16M4 9h16M4 15h16',
  ],
  depth: ['M4 20h16M12 20V4', 'M4 20h16M11 20V4h5v5h-5m0 4h3', 'M4 20h16M10 20v-8h5V4'],
}
const names = {
  shape: ['Пологая', 'Остроконечная', 'Арочная', 'Со срезом'],
  ridge: ['Гладкий', 'Загнутый', 'Подвесы', 'Зубцы', 'Решётка'],
  frame: ['Без раскосов', 'Стойки', 'Крест', 'Ромб', 'Пояса', 'Решётка'],
  depth: ['Ровная', 'С выступом', 'С выносом'],
}
const parts = {
  trim: 'Окантовка',
  dormer: 'Окно на крыше',
  chimney: 'Дымоход',
  terrace: 'Терраса',
  balcony: 'Балкон',
  canopy: 'Козырёк',
  porch: 'Крыльцо',
  stall: 'Прилавок',
  carved: 'Резной конёк',
}
const fields = [
  [
    ['color', 'roofMat', 'colorVariant'],
    ['annex', 'annexVariant'],
    ['shape', 'shapeVariant'],
    ['structure'],
    ['axis'],
    ['ridge', 'ridgeVariant'],
  ],
  [['wall', 'wallMat', 'wallVariant'], ['frame'], ['depth'], ['windowType'], ['facade'], ['foundation']],
  [...Object.keys(parts).map((k) => [k]), ['stairStyle']],
]
function panel(l) {
  const spec = design(looks[l.look], l.custom),
    root = $('#options')
  const changed = (keys) => keys.some((k) => k in l.custom)
  const counts = fields.map((groups) => groups.filter(changed).length)
  const total = counts.reduce((a, b) => a + b, 0) + Number(!!l.custom.variant)
  $('#look').innerHTML =
    styleNames[l.look] +
    '<small>' +
    (total ? 'Правки · ' + total : variants[l.custom.variant || 0]) +
    '</small>'
  $('#reset').disabled = !total
  $$('.tabs button').forEach((b, i) => {
    b.setAttribute('aria-pressed', i === tab)
    b.innerHTML = ['Крыша', 'Стены', 'Детали'][i] + (counts[i] ? '<span>' + counts[i] + '</span>' : '')
  })
  root.replaceChildren()
  const tiles = makeTiles()
  function roofPaint(paint, variant = 0) {
    return { paint, variant, hex: tint(paints[paint][0], variant) }
  }
  function showPaint(el, paint, variant) {
    const swatch = roofPaint(paint, variant)
    el.style.background = '#' + swatch.hex
    if (packIndex()) {
      const texture = sampleTile(tiles, roofSurface(spec, paint), swatch.hex, swatch)
      el.style.backgroundImage = 'url(' + texture.toDataURL() + ')'
      el.style.backgroundSize = 'cover'
      el.style.imageRendering = 'pixelated'
    }
  }
  function choice(label, key, values, swatch = false) {
    const row = document.createElement('div')
    const material = key.endsWith('Mat')
    row.className = swatch ? 'swatches' : material ? 'choice material' : 'choice'
    let group = row
    if (!swatch) {
      const tag = document.createElement('label')
      tag.textContent = label
      const keys = fields[tab].find((keys) => keys.includes(key))
      if (changed(keys)) {
        const reset = document.createElement('button')
        reset.textContent = 'Сброс'
        reset.dataset.reset = key
        reset.onclick = () => {
          const custom = { ...l.custom }
          for (const k of keys) delete custom[k]
          commit(restyle(state, selected, l.look, custom))
        }
        tag.append(reset)
      }
      group = document.createElement('div')
      group.className = 'row seg ' + key
      row.append(tag, group)
    }
    values.forEach((v, i) => {
      const b = document.createElement('button')
      b.dataset.prop = key
      const active = (spec[key] ?? (key === 'annex' ? -1 : 0)) === i
      if (swatch) {
        if (tab === 0 && packIndex()) showPaint(b, i, spec[key + 'Variant'])
        else b.style.background = '#' + v
        b.setAttribute('aria-label', label + ' ' + (i + 1))
      } else if (material) {
        const id = tab ? spec.wall : accentMode ? (spec.annex ?? spec.color) : spec.color
        const tex =
          v[1] ?? (tab ? wallSurface({ ...spec, wallMat: 0 }) : roofSurface({ ...spec, roofMat: 0 }, id))
        b.title = v[0]
        b.setAttribute('aria-label', v[0])
        const swatch = tab
          ? null
          : roofPaint(id, accentMode && spec.annex !== undefined ? spec.annexVariant : spec.colorVariant)
        b.append(sampleTile(tiles, tex, tab ? walls[id] : swatch.hex, swatch), v[0])
      } else if (glyphs[key]) {
        b.title = names[key][i]
        b.setAttribute('aria-label', b.title)
        b.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + v + '"/></svg>'
      } else b.textContent = v
      let patch = { [key]: i }
      if (active && (swatch || ['shape', 'ridge'].includes(key))) {
        const dots = document.createElement('span')
        dots.className = 'dots'
        const n = swatch ? 3 : key === 'shape' ? 5 : 3
        const variant = key + 'Variant',
          current = spec[variant] ?? 0
        patch[variant] = (current + 1) % n
        b.title = (b.title || label) + ' · Нажмите ещё раз для смены варианта'
        dots.innerHTML = Array.from(
          { length: n },
          (_, j) => '<i class="' + (j === current ? 'active' : '') + '"></i>',
        ).join('')
        b.append(dots)
      }
      b.setAttribute('aria-pressed', active)
      b.onclick = () => styleChange(patch)
      group.append(b)
    })
    root.append(row)
  }
  function picker(group, key, label, options, option0 = options[0]) {
    const field = document.createElement('label')
    const select = document.createElement('select')
    field.textContent = label
    select.setAttribute('aria-label', label)
    select.id = key === 'foundation' ? 'slopeFoundation' : key
    options.forEach((value, i) => select.add(new Option(i ? value : option0, i)))
    select.value = l.custom[key] || 0
    select.onchange = () => {
      const next = { ...l.custom }
      if (+select.value) next[key] = +select.value
      else delete next[key]
      if (key === 'shop' && next.shop) next.stall = 1
      if (key === 'structure') {
        delete next.shape
        delete next.shapeVariant
        if (!next.structure || next.structure >= 4) delete next.axis
      }
      commit(restyle(state, selected, l.look, next))
    }
    field.append(select)
    group.append(field)
  }
  const group = document.createElement('div')
  group.className = 'archPick'
  if (tab === 2) {
    const grid = document.createElement('div')
    grid.className = 'toggle-grid'
    for (let [key, name] of Object.entries(parts)) {
      const b = document.createElement('button')
      b.textContent = name
      b.setAttribute('aria-pressed', !!spec[key])
      b.onclick = () => styleChange({ [key]: spec[key] ? 0 : 1 })
      grid.append(b)
    }
    group.classList.add('detailPick')
    picker(group, 'shop', 'Витрина', ['Обычная', 'Пекарня', 'Лавка', 'Цветы', 'Рынок', 'Книги', 'Зелья'])
    picker(group, 'stairStyle', 'Лестница', [
      'По стилю',
      'С перилами',
      'Каменная',
      'Открытая',
      'Компактная · 2 блока',
      'Узкая · 1 блок',
    ])
    root.append(grid, group)
    return
  }
  choice('Материал', tab ? 'wallMat' : 'roofMat', tab ? wallChoices : roofChoices)
  if (!tab) {
    const tiers = new Set(
      cluster(state.lots, selected)
        .map((k) => state.lots[k])
        .filter((l) => ['build', 'canopy'].includes(layer(l, l.h - 1)))
        .map((l) => l.h),
    )
    if (tiers.size < 2 && spec.annex === undefined) accentMode = false
    else {
      const strip = document.createElement('div')
      strip.className = 'roofScope row'
      for (const accent of [false, true]) {
        const btn = document.createElement('button')
        btn.id = accent ? 'annex' : 'mainRoof'
        btn.title = accent ? 'Цвет всех крыш ниже самой высокой' : 'Основной цвет крыши'
        btn.textContent = accent ? 'Пристройки' : 'Основная'
        btn.setAttribute('aria-pressed', accent === accentMode)
        const dot = document.createElement('i')
        const secondary = accent && spec.annex !== undefined
        showPaint(
          dot,
          secondary ? spec.annex : spec.color,
          secondary ? spec.annexVariant : spec.colorVariant,
        )
        btn.prepend(dot)
        btn.onclick = () => {
          accentMode = accent
          panel(l)
        }
        strip.append(btn)
      }
      const link = document.createElement('button')
      link.id = 'matchRoof'
      link.textContent = 'Общий цвет'
      link.title = 'Использовать основной цвет на всех крышах'
      link.disabled = spec.annex === undefined
      link.onclick = () => {
        const custom = { ...l.custom }
        delete custom.annex
        delete custom.annexVariant
        accentMode = false
        commit(restyle(state, selected, l.look, custom))
      }
      strip.append(link)
      root.append(strip)
    }
    choice(
      accentMode ? 'Цвет пристроек' : 'Цвет крыши',
      accentMode ? 'annex' : 'color',
      paints.map((p) => p[0]),
      true,
    )
    picker(
      group,
      'structure',
      'Тип крыши',
      structures.map((t) => t[0]),
      'Авто · ' + structures.find((t) => t[1] === (spec.profile || 'gable'))?.[0],
    )
    if (!['hip', 'spire', 'pagoda', 'dome', 'flat', 'fort'].includes(spec.profile))
      picker(group, 'axis', 'Конёк', axes)
    root.append(group)
    if (!spec.profile || spec.profile === 'gable') choice('Форма', 'shape', glyphs.shape)
    if (!['flat', 'fort'].includes(spec.profile)) choice('Деталь', 'ridge', glyphs.ridge)
  } else {
    choice('Цвет стен', 'wall', walls, true)
    choice('Каркас', 'frame', glyphs.frame)
    choice('Рельеф', 'depth', glyphs.depth)
    group.classList.add('wallPick')
    picker(group, 'windowType', 'Окна', windows)
    picker(group, 'facade', 'Фасад', ['Авто', 'Единый', 'Эркеры', 'Навесы и зелень'])
    picker(group, 'foundation', 'На склоне', ['Авто', 'Каменные арки', 'Сваи', 'Сплошной цоколь'])
    root.append(group)
  }
}
function sync() {
  showPaving()
  if (insideLevel >= 0) {
    if (layer(state.lots[roomKey], insideLevel) === 'build') roomOptions()
    else leaveRoom(false)
  }
  if (selected >= 0) {
    if (!state.lots[selected]) editor(-1)
    else panel(linkedLots(state.lots)[selected])
  }
  $('#undo').disabled = !previous.length
  $('#redo').disabled = !next.length
}
function refresh(hit = null) {
  discardDraft(false)
  animation = hit
  sync()
  generate()
}
function record(old) {
  previous.push(old)
  if (previous.length > 40) previous.shift()
  next = []
}
function commit(s, hit = null) {
  record(state)
  state = s
  autosave()
  refresh(hit)
}
function historyHit(from, to) {
  let hit
  for (const name of new Set([...Object.keys(from.lots), ...Object.keys(to.lots)])) {
    for (let level = 0; level < LIMIT; level++) {
      const current = layer(from.lots[name], level),
        target = layer(to.lots[name], level)
      if (current === target) continue
      if (hit) return null
      hit = { key: +name, level, action: target || 'remove' }
    }
  }
  return hit
}
function undo() {
  if (placementTool) select('build')
  if (terrain?.undo(false)) return
  if (previous.length) {
    next.push(state)
    state = previous.pop()
    autosave()
    refresh(historyHit(next.at(-1), state))
  }
}
function redo() {
  if (placementTool) select('build')
  if (terrain?.undo(true)) return
  if (next.length) {
    previous.push(state)
    state = next.pop()
    autosave()
    refresh(historyHit(previous.at(-1), state))
  }
}
let time = 0,
  scenic = false
$('#light').onclick = () => {
  time = (time + 1) % 3
  $('#light').innerHTML = '<i data-lucide="' + ['sun', 'sunset', 'moon'][time] + '"></i>'
  createIcons({ icons: { Sun, Sunset, Moon } })
  $('#light').title = ['День', 'Закат', 'Ночь'][time] + ' · L'
  v.lighting(time)
}
$('#scenic').onclick = () => {
  scenic = !scenic
  v.scenery(scenic)
  $('#scenic').setAttribute('aria-pressed', String(scenic))
  $('#scenic span').textContent = scenic ? 'Скрыть пейзаж' : 'Показать пейзаж'
}
let diagonal = false
function setDiagonal(on) {
  diagonal = on
  stack = null
  body.classList.toggle('tilted', on)
  $('#diagonal').setAttribute('aria-pressed', String(on))
  hideGhost()
  if (v.planning) v.setPlan(true)
}
function projectAngle() {
  const cells = Object.values(state.lots)
  setDiagonal(cells.length > 0 && cells.every((l) => l.diagonal))
}
$('#diagonal').onclick = () => {
  if (walking || selected >= 0 || insideLevel >= 0) return
  cancelGesture()
  setDiagonal(!diagonal)
  notify(
    diagonal
      ? matchMedia('(pointer:coarse)').matches
        ? 'Сетка 45° · для линии откройте «План»'
        : 'Сетка 45° · зажмите Shift и проведите линию'
      : 'Прямая сетка',
  )
}
let drawMode = 'single',
  planStart = null
function setBrush(id) {
  drawMode = id
  for (const name of ['draw', 'single', 'boxBuild'])
    $('#' + name).setAttribute('aria-pressed', id === name)
  hideGhost()
  if (id === 'boxBuild') notify('Потяните от угла до угла')
  if (id === 'draw') notify('Проведите линию по полю')
}
for (const id of ['draw', 'single', 'boxBuild'])
  $('#' + id).onclick = () => setBrush(id === drawMode ? 'single' : id)
const floorPicker = $('#planeLevel')
for (let i = 0; i < LIMIT; i++) floorPicker.add(new Option(i + 1 + ' этаж', i))
floorPicker.onchange = () => {
  fixedLevel = +floorPicker.value
  floorPicker.classList.toggle('fixed', fixedLevel >= 0)
  floorPicker.blur()
  hideGhost()
  refresh()
}
$('#plan').onclick = () => {
  hideGhost()
  const old = sceneCut()
  if (!v.planning) planStart = state
  v.setPlan(!v.planning)
  if (!v.planning && planStart !== state && Object.keys(state.lots).length) v.frame(state.lots)
  if (old !== sceneCut()) refresh()
}
$('#undo').onclick = undo
$('#redo').onclick = redo
$('#sample').onchange = (e) => {
  loadExample(e.target.value)
  e.target.value = ''
}
function loadExample(name) {
  if (!name) return
  leaveRoom(false)
  project(false)
  select('build')
  if (v.planning) v.setPlan(false)
  setBrush('single')
  fixedLevel = -1
  floorPicker.value = '-1'
  floorPicker.classList.remove('fixed')
  lastKey = -1
  terrain?.recentre()
  commit(example(name))
  projectAngle()
  v.home(false, examples[name])
}
const openGallery = gallery(
  loadExample,
  (name) => saveComplete('schem', example(name), 'voxel-atlas-' + name),
  (name) => beginSite(name),
  manualBuild,
)
$('#buildings').onclick = $('#browse').onclick = () => {
  project(false)
  files(false)
  openGallery()
}
$('#new').onclick = () => {
  leaveRoom(false)
  fixedLevel = -1
  floorPicker.value = '-1'
  floorPicker.classList.remove('fixed')
  terrain?.recentre()
  if (Object.keys(state.lots).length) commit({ ...state, lots: {} })
  v.home(true)
  select('build')
}
$('#collapse').onclick = () => select('build')
$('#plus').onclick = () => v.magnify(1.25)
$('#minus').onclick = () => v.magnify(0.8)
$('#home').onclick = () => (insideLevel >= 0 ? focusRooms() : v.frame(state.lots))

$('#fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen()
    else await document.documentElement.requestFullscreen()
  } catch {
    notify('Полный экран недоступен в этом браузере')
  }
}
if (!document.fullscreenEnabled) $('#fullscreen').hidden = true
$('#help').onclick = () => $('dialog').showModal()
$('#close').onclick = () => $('dialog').close()
$('dialog').onclick = (e) => {
  if (e.target === $('dialog')) $('dialog').close()
}
// The gallery adds to the live state unless the user explicitly opens a
// separate project. A hovering model has no effects on history or export.
const roomSelect = $('#siteRoom')
function siteBar(title, tip, manual = false) {
  $('#siteBar').hidden = false
  $('#siteTitle').textContent = title
  $('#siteTip').textContent = tip
  roomSelect.hidden = $('#recipePlan').hidden = !manual
  $('#recipePlan').open = false
  $('#siteCancel').textContent = manual ? 'Готово' : 'Отмена'
}
function clearSite() {
  cancelAnimationFrame(markerFrame)
  if (placementTool) v.stamp(null)
  placementTool = recipe = null
  $('#siteBar').hidden = true
}
function readySite() {
  if (fixedLevel >= 0) {
    fixedLevel = -1
    floorPicker.value = '-1'
    floorPicker.classList.remove('fixed')
    refresh()
  }
  setBrush('single')
  if (!terrain?.loaded) return true
  if (!$('#withBuildings').checked) {
    if (Object.keys(state.lots).length) {
      terrain.show(true)
      notify('Включите постройки или начните новый план на участке')
      return false
    }
    $('#withBuildings').checked = true
  }
  terrain.show(false)
  return true
}
function renderRecipe(blueprint) {
  const root = $('#recipeFloors'),
    lots = blueprint.lots
  root.replaceChildren()
  const keys = Object.keys(lots).map(Number)
  const xs = keys.map((k) => k % SIDE),
    zs = keys.map((k) => Math.floor(k / SIDE))
  const cols = Math.max(...xs) - Math.min(...xs) + 1
  const parts = { deck: 'Терраса', stairs: 'Лестница', canopy: 'Навес' }
  for (let level = 0; level < Math.max(...Object.values(lots).map((l) => l.h)); level++) {
    const heading = document.createElement('b')
    heading.textContent = level + 1 + ' этаж'
    const floor = document.createElement('div')
    floor.style.gridTemplateColumns = 'repeat(' + cols + ', minmax(0,1fr))'
    for (const key of keys) {
      const l = lots[key],
        kind = layer(l, level)
      if (!kind) continue
      const id = l.rooms?.[level] ?? -1
      const b = document.createElement('button')
      b.style.gridColumn = (key % SIDE) - Math.min(...xs) + 1
      b.style.gridRow = Math.floor(key / SIDE) - Math.min(...zs) + 1
      b.textContent = parts[kind] || roomNames[id] || 'Комната'
      b.onclick = () => {
        select(kind, true)
        roomSelect.value = String(id)
        $('#recipePlan').open = false
        $('#siteTip').textContent = b.textContent + ' · ' + (level + 1) + ' этаж по образцу'
      }
      floor.append(b)
    }
    root.append(heading, floor)
  }
}
function manualBuild(name) {
  select('build')
  if (!readySite()) return
  const { title, state: blueprint } = buildings[name]
  const cells = Object.values(blueprint.lots)
  const rooms = []
  for (const lot of cells)
    for (const [level, id] of Object.entries(lot.rooms || {})) (rooms[level] ??= []).push(id)
  if (name === 'bakery') rooms[0].sort((a, b) => (b === 11) - (a === 11))
  recipe = { ...cells[0], rooms }
  renderRecipe(blueprint)
  roomSelect.replaceChildren(new Option('По образцу', '-1'))
  const choices = new Set(rooms.flat())
  for (const id of choices) roomSelect.add(new Option(roomNames[id], id))
  for (const [id, title] of roomNames.entries())
    if (!choices.has(id)) roomSelect.add(new Option(title, id))
  roomSelect.onchange = () => {
    select('build', true)
    $('#recipePlan').open = false
    $('#siteTip').textContent = 'Земля — секция, стена — пристройка, крыша — этаж'
    roomSelect.blur()
  }
  siteBar(title, 'Земля — секция, стена — пристройка, крыша — этаж', true)
}
function beginSite(name, key) {
  select('build')
  if (!readySite()) return
  try {
    const house = previewHouse(state, buildings[name]?.state, key, terrain?.scene)
    placementTool = { ...house, geo: geometry(house.world, packIndex()), base: state }
    siteBar(
      house.moving ? 'Перенос дома' : buildings[name].title,
      'Выберите место на земле · Esc для отмены',
    )
    canvas.style.cursor = 'crosshair'
  } catch (e) {
    notify(e.message)
  }
}
function sitePoint(x, y, place = false) {
  const current = placementTool
  if (!current) return
  const ray = v.ray(x, y),
    land = terrain?.scene
  const t = -ray.p.y / ray.dir.y
  const hit = land
    ? land.trace(ray)
    : t >= 0
      ? { x: ray.p.x + ray.dir.x * t, z: ray.p.z + ray.dir.z * t }
      : null
  const point = hit && current.at(hit.x, hit.z, $('#landMode').value === 'median')
  const error = point ? point.error : 'Выберите место на участке'
  if (!place) {
    v.stamp(current.geo, point)
    const tip =
      land && hit
        ? 'X ' + (land.t.min[0] + hit.u) + ' · Z ' + (land.t.min[2] + hit.v)
        : 'Клик для размещения'
    placementLabel(error || tip, x, y, !!error)
    return
  }
  if (error) return notify(error)
  if (current.base !== state) {
    select('build')
    return notify('Проект изменился. Выберите дом заново.')
  }
  select('build')
  lastKey = point.key
  commit(point.state, current.moving ? null : { key: point.key, level: 0, action: 'place' })
}
$('#siteCancel').onclick = () => select('build')
$('#landMove').onclick = () => select('relocate')
$('#landPlace').onclick = () => $('#buildings').click()
$('#moveSelected').onclick = () => beginSite(null, selected)
$('#landNew').onclick = () => {
  if (!terrain?.scene) return
  $('#withBuildings').checked = true
  select('build')
  commit({ ...state, lots: {} })
  terrain.show(false)
}
const actions = $$('[data-tool]')
function select(t, keep = false) {
  terrain?.build()
  if (recipe && keep) $('#siteTip').textContent = 'Земля — секция, стена — пристройка, крыша — этаж'
  if (!keep || !recipe || ['repaint', 'relocate'].includes(t)) clearSite()
  if (t === 'relocate') {
    if (!Object.keys(state.lots).length) {
      notify('Сначала постройте дом или выберите его в каталоге')
      t = 'build'
    } else if (readySite()) siteBar('Перенести дом', 'Сначала нажмите на дом, затем на землю')
    else t = 'build'
  }
  if (insideLevel >= 0) leaveRoom()
  tool = t
  stack = null
  body.classList.toggle('painting', t === 'repaint')
  if (selected >= 0) editor(-1)
  $('#hint').hidden = t !== 'repaint'
  actions.forEach((el) => el.setAttribute('aria-pressed', el.dataset.tool === t))
  hideGhost()
  canvas.style.cursor = 'default'
}
actions.forEach((el) => (el.onclick = () => select(el.dataset.tool, true)))
let mode,
  anchor,
  points = new Map()
const ghost = $('#ghost')
const halo = $('#halo'),
  pen = halo.getContext('2d')
let lastHalo = -1,
  haloFrame
function drawHalo(key) {
  if (key === lastHalo) return
  lastHalo = key
  cancelAnimationFrame(haloFrame)
  if (key < 0 || !world) {
    halo.hidden = true
    return
  }
  haloFrame = requestAnimationFrame(() => {
    halo.width = innerWidth
    halo.height = innerHeight
    halo.hidden = false
    const cells = new Set(cluster(state.lots, key))
    if (!v.mesh.geometry.owners) return
    const positions = v.mesh.geometry.attributes.position.array
    const owners = v.mesh.geometry.owners
    // Scan-convert the selected faces into a single silhouette. Stroking every
    // overlapping voxel edge is especially slow with a software canvas.
    const scale = innerWidth < 950 ? 2 : 1,
      w = innerWidth * scale,
      h = innerHeight * scale
    const mask = document.createElement('canvas')
    mask.width = w
    mask.height = h
    const ctx = mask.getContext('2d')
    const ink = ctx.createImageData(w, h)
    const pixels = new Uint32Array(ink.data.buffer)
    const corners = []
    const left = new Float32Array(h),
      right = new Float32Array(h)
    for (let i = 0; i < positions.length; i += 12) {
      if (!cells.has(owners[i / 12])) continue
      for (let j = 0; j < 4; j++) {
        const n = i + j * 3
        const point = v.project(positions[n] + N / 2, positions[n + 1], positions[n + 2] + N / 2)
        point[0] *= scale
        point[1] *= scale
        corners[j] = point
      }
      const [a, b, c, d] = corners
      if ((b[0] - a[0]) * (c[1] - a[1]) >= (b[1] - a[1]) * (c[0] - a[0])) continue
      const start = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1], d[1]) - 0.5))
      const end = Math.min(h, Math.ceil(Math.max(a[1], b[1], c[1], d[1]) - 0.5))
      if (end <= start) continue
      left.fill(w, start, end)
      right.fill(0, start, end)
      for (let j = 0; j < 4; j++) {
        let p = corners[j],
          q = corners[(j + 1) % 4]
        if (p[1] > q[1]) [p, q] = [q, p]
        if (p[1] === q[1]) continue
        const dx = (q[0] - p[0]) / (q[1] - p[1])
        for (let y = Math.max(start, Math.ceil(p[1] - 0.5)); y < end && y + 0.5 < q[1]; y++) {
          const x = p[0] + (y + 0.5 - p[1]) * dx
          left[y] = Math.min(left[y], x)
          right[y] = Math.max(right[y], x)
        }
      }
      for (let y = start; y < end; y++) {
        if (left[y] >= right[y]) continue
        pixels.fill(0xffffffff, y * w + Math.ceil(left[y] - 0.5), y * w + Math.ceil(right[y] - 0.5))
      }
    }
    ctx.putImageData(ink, 0, 0)
    ctx.globalCompositeOperation = 'source-in'
    ctx.fillStyle = selected >= 0 ? '#ffd254' : '#fffdf2'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4
      pen.drawImage(mask, Math.cos(a) * 2.5, Math.sin(a) * 2.5, innerWidth, innerHeight)
    }
    pen.globalCompositeOperation = 'destination-out'
    pen.drawImage(mask, 0, 0, innerWidth, innerHeight)
  })
}
const planGrid = $('#planGrid')
function showGrid() {
  planGrid.toggleAttribute('hidden', !v.planning)
  if (!v.planning) return
  const p = (u, w) => v.project(u * STEP, 0, w * STEP)
  let lines = '',
    joints = ''
  const tick = Math.min(v.unit * 1.6, 4)
  if (diagonal) {
    for (let k = 0; k < SIDE * SIDE; k += 2) {
      const i = k % SIDE,
        j = Math.floor(k / SIDE)
      if (i < 1 || j < 1 || i >= SIDE - 1 || j >= SIDE - 1) continue
      lines +=
        'M' +
        [p(i + 0.5, j - 0.5), p(i + 1.5, j + 0.5), p(i + 0.5, j + 1.5), p(i - 0.5, j + 0.5)].join('L') +
        'Z'
      const [x, y] = p(i + 0.5, j + 0.5)
      joints += 'M' + (x - tick) + ' ' + y + 'h' + tick * 2 + 'M' + x + ' ' + (y - tick) + 'v' + tick * 2
    }
  } else
    for (let i = 0; i <= SIDE; i++) {
      lines += 'M' + p(i, 0) + 'L' + p(i, SIDE) + 'M' + p(0, i) + 'L' + p(SIDE, i)
      for (let j = 0; j <= SIDE; j++) {
        const [x, y] = p(i, j)
        if (x < -5 || y < -5 || x > innerWidth + 5 || y > innerHeight + 5) continue
        joints +=
          'M' + (x - tick) + ' ' + y + 'h' + tick * 2 + 'M' + x + ' ' + (y - tick) + 'v' + tick * 2
      }
    }
  planGrid.firstElementChild.setAttribute('d', lines)
  planGrid.lastElementChild.setAttribute('d', joints)
}
canvas.addEventListener('draw', () => {
  showGrid()
  if (insideLevel >= 0) markRoom()
  lastHalo = -2
  drawHalo(selected)
})

function hideGhost() {
  discardDraft()
  ghost.style.display = 'none'
  drawHalo(selected)
}
function outline(
  { key, level, offset, diagonal: angle = !!state.lots[key]?.diagonal },
  action,
  flash = false,
) {
  if (key < 0 || ((action === 'repaint' || action === 'remove') && !state.lots[key])) return hideGhost()
  if (action === 'repaint') {
    ghost.style.display = 'none'
    drawHalo(selected >= 0 ? selected : key)
    return
  }
  const land = terrain?.scene
  let base = 0
  const [ox, oz] = land ? (state.lots[key]?.offset ?? offset ?? [0, 0]) : [0, 0]
  if (land) {
    const f = land.floor(
      ((key % SIDE) + 0.5) * STEP + ox * 2,
      (Math.floor(key / SIDE) + 0.5) * STEP + oz * 2,
    )
    if (f == null && !state.lots[key]) return hideGhost()
    base = state.lots[key] ? land.heights[key] : f
  }
  const y = base + level * FLOOR + 0.32
  const ring = (b) =>
    [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 1],
    ].map(([u, w]) => {
      const [x, z] = corner(key, u * STEP, w * STEP, angle)
      return v.project(x + ox * 2, b, z + oz * 2)
    })
  const a = ring(y)
  ghost.style.display = 'block'
  ghost.classList.toggle(
    'red',
    action === 'remove' || level >= LIMIT || !compatible(state.lots, key, angle),
  )
  ghost.classList.toggle('flash', flash)
  ghost.classList.toggle('target', action !== 'remove')
  if (action === 'remove') {
    const b = ring(y + FLOOR)
    let f = a.reduce((best, p, i) => (p[1] > a[best][1] ? i : best), 0)
    let prev = (f + 3) % 4,
      next = (f + 1) % 4
    const faces = [[a[prev], a[f], b[f], b[prev]], [a[next], a[f], b[f], b[next]], b]
    faces.forEach((face, i) => ghost.children[i].setAttribute('d', 'M' + face.join('L') + 'Z'))
  } else {
    const move = (i, j) => a[i].map((p, t) => p + (a[(i + j + 4) % 4][t] - p) * 0.26)
    ghost.children[0].setAttribute(
      'd',
      a.map((p, i) => 'M' + move(i, -1) + 'L' + p + 'L' + move(i, 1)).join(''),
    )
    ghost.children[1].setAttribute('d', 'M' + a.join('L') + 'Z')
    ghost.children[2].setAttribute('d', '')
  }
}
function clickTarget(x, y, action) {
  const ray = v.ray(x, y)
  if (v.planning && action !== 'repaint') {
    if (terrain?.scene && terrain.scene.floor(ray.p.x, ray.p.z) === null) return { key: -1, level: 0 }
    const land = terrain?.scene
    const base = stroke?.offset
    const slot = base
      ? { key: site(ray.p.x - 2 * base[0], ray.p.z - 2 * base[1], diagonal), offset: base }
      : land
        ? land.slot(state.lots, ray.p.x, ray.p.z, diagonal)
        : null
    const key = slot
      ? slot.key
      : drawMode !== 'single'
        ? site(ray.p.x, ray.p.z, diagonal)
        : groundKey(state.lots, ray.p.x, ray.p.z, diagonal)
    return {
      ...planeHit(state.lots, key, action, fixedLevel),
      offset: slot?.offset,
      diagonal:
        drawMode !== 'single' ? diagonal : state.lots[key] ? !!state.lots[key].diagonal : diagonal,
    }
  }
  const land = terrain?.scene
  const hit = pick(ray, land?.visibleWorld || world, displayed, action, diagonal, land)
  hit.diagonal ??= state.lots[hit.key] ? !!state.lots[hit.key].diagonal : diagonal
  // Repeated clicks can arrive before the last frame is on screen. Resolve
  // the face against the visible model, then stack on the latest state.
  if (generating && hit.key >= 0) {
    const was = displayed.lots[hit.key]?.h ?? 0
    const now = state.lots[hit.key]?.h ?? 0
    if (action === 'build' && hit.level === was) hit.level = now
    if (action === 'remove' && hit.level === was - 1) hit.level = Math.max(0, now - 1)
  }
  return hit
}
function act({ key, level, diagonal: angle, stairFace, offset, from }, action) {
  if (insideLevel >= 0) {
    if (!detail) chooseRoom(key, !cluster(state.lots, roomKey).includes(key))
    return
  }
  if (terrain?.scene && !$('#withBuildings').checked && !Object.keys(state.lots).length)
    $('#withBuildings').checked = true
  if (terrain?.scene && !$('#withBuildings').checked) {
    if (action === 'build' || action === 'deck' || action === 'stairs' || action === 'canopy')
      notify('Включите постройки или начните новый план на участке.')
    return
  }
  if (terrain?.scene && key < 0)
    return notify('Здесь нет свободной ячейки. Выберите участок ближе к центру или сдвиньте план.')
  if (key >= 0 && action !== 'remove') lastKey = key
  if (key < 0) {
    if (selected >= 0) select('build')
    else
      notify(
        action === 'stairs'
          ? 'Выберите свободный край для лестницы'
          : 'Выберите участок ближе к центру поля',
      )
    return
  }
  if (action === 'repaint') {
    if (state.lots[key]) editor(key)
    else if (selected >= 0) select('build')
    return
  }
  if (action !== 'remove' && !compatible(state.lots, key, angle))
    return notify('Здесь мало места для секции')
  const candidate =
    draft?.diagonal === angle &&
    draft.stairFace === stairFace &&
    draft.from === from &&
    draft?.key === key &&
    draft.level === level &&
    draft.tool === action
      ? draft
      : null
  const after = candidate?.after || afterPlacement(key, level, action, state, angle, stairFace, offset, from)
  if (after === state) {
    if (level >= LIMIT || v.planning) notify(description(state.lots, { key, level }, action))
    return
  }
  const hit = { key, level, action, diagonal: angle, offset }
  if (candidate?.cached || (candidate?.ticket && candidate.ticket === inFlight)) {
    record(state)
    state = after
    autosave()
    discardDraft(false)
    sync()
    animation = hit
    if (candidate.cached) return install(candidate.cached, candidate.sequence)
    accepted = inFlight
    generating = true
    delete body.dataset.ready
  } else commit(after, hit)
  if (action !== 'remove') outline(hit, action, true)
}
canvas.oncontextmenu = (e) => e.preventDefault()
canvas.onwheel = (e) => {
  e.preventDefault()
  if (walking || stroke || mode === 'placing') return
  hideGhost()
  stack = null
  v.magnify(Math.exp(-Math.max(-200, Math.min(200, e.deltaY)) * 0.0016), e.clientX, e.clientY)
}
let holdTimer, stroke
const zone = $('#zone'),
  cancelBar = $('#dropCancel')
function placementMode(on) {
  body.classList.toggle('placing', on)
  cancelBar.hidden = !on
  cancelBar.classList.remove('active')
}
function overCancel(y) {
  const stop = !cancelBar.hidden && y >= cancelBar.getBoundingClientRect().top - 10
  cancelBar.classList.toggle('active', stop)
  if (stop) {
    hideGhost()
    zone.setAttribute('hidden', '')
  }
  return stop
}
function paintBox(x, y, first = false) {
  const hit = clickTarget(x, y, tool)
  if (first) {
    if (hit.key < 0 || hit.level >= LIMIT) {
      if (hit.level >= LIMIT) notify('Максимум 7 этажей')
      return
    }
    stroke = {
      box: true,
      offset: terrain?.scene ? (hit.offset ?? state.lots[hit.key]?.offset ?? [0, 0]) : null,
      key: hit.key,
      level: hit.level,
      tool,
      before: state,
    }
  }
  if (!stroke) return
  if (overCancel(y) || hit.key < 0) {
    zone.setAttribute('hidden', '')
    stroke.pending = null
    stroke.last = null
    hideGhost()
    return
  }
  const { key, level } = stroke
  const area = rectangle(stroke.before.lots, key, hit.key, level, tool, diagonal)
  const { keys, width, depth } = area
  const erase = tool === 'remove'
  if (stroke.last !== hit.key) {
    discardDraft()
    stroke.last = hit.key
    let after = stroke.before
    for (const k of keys)
      after = afterPlacement(k, level, tool, after, diagonal, undefined, stroke.offset)
    stroke.pending = after
    stroke.changes = keys.length
    const [ox, oz] = stroke.offset ?? [0, 0]
    const point = (u, w) =>
      diagonal
        ? v
            .project((u - w + 0.5) * STEP + 2 * ox, level * FLOOR, (u + w - 0.5) * STEP + 2 * oz)
            .join(',')
        : v.project(u * STEP + 2 * ox, level * FLOOR, w * STEP + 2 * oz).join(',')
    const rect = (a, b, c = 1, d = 1) =>
      'M' + point(a, b) + 'L' + point(a + c, b) + 'L' + point(a + c, b + d) + 'L' + point(a, b + d) + 'Z'
    zone.firstElementChild.setAttribute('d', keys.map((k) => rect(...gridPoint(k, diagonal))).join(''))
    zone.lastElementChild.setAttribute('d', rect(area.x, area.z, width, depth))
    zone.classList.toggle('red', erase || !keys.length)
    zone.removeAttribute('hidden')
    if (keys.length && !generating && !erase) scheduleDraft({ key, level, keys, tool, after }, 145)
  }
  placementLabel(
    width +
      ' × ' +
      depth +
      '  ·  ' +
      (level + 1) +
      ' этаж  ·  ' +
      (keys.length ? (erase ? '−' : '+') + keys.length : 'Без изменений'),
    x,
    y,
    erase || !keys.length,
    !cancelBar.hidden,
  )
}
function endBox(cancel = false) {
  const current = stroke
  stroke = null
  zone.setAttribute('hidden', '')
  if (!current?.pending || cancel || !current.changes) {
    hideGhost()
    return
  }
  const cached = draft?.after === current.pending ? draft.cached : null
  record(current.before)
  state = current.pending
  lastKey = current.key
  autosave()
  discardDraft(false)
  sync()
  if (cached) install(cached)
  else generate()
}
function cancelGesture() {
  clearTimeout(holdTimer)
  if (stroke) endRow(true)
  placementMode(false)
  zone.setAttribute('hidden', '')
  points.clear()
  mode = null
  hideGhost()
  canvas.style.cursor = 'default'
}
window.addEventListener('blur', () => {
  compare = false
  cancelGesture()
})

function paintRow(x, y, first = false) {
  let hit
  if (first) {
    hit = clickTarget(x, y, tool)
    if (hit.key < 0 || hit.level >= LIMIT) return
    stroke = {
      before: state,
      level: hit.level,
      key: hit.key,
      offset: terrain?.scene ? (hit.offset ?? state.lots[hit.key]?.offset ?? [0, 0]) : null,
      visited: new Set(),
      from: hit.from,
      tool,
      angle: hit.diagonal,
    }
  }
  if (!stroke) return
  const { level, visited, angle } = stroke
  const ray = v.ray(x, y)
  if (!first) {
    if (ray.dir.y >= 0) return
    const t = (level * FLOOR - ray.p.y) / ray.dir.y
    const p = terrain?.scene?.trace(ray)
    if (terrain?.scene && !p) return
    const [ox, oz] = stroke.offset ?? [0, 0]
    const key = site(
      p ? p.x - 2 * ox : ray.p.x + ray.dir.x * t,
      p ? p.z - 2 * oz : ray.p.z + ray.dir.z * t,
      angle,
    )
    if (key < 0) return
    hit = { key, level, diagonal: angle, offset: stroke.offset }
  }
  const [x1, z1] = gridPoint(hit.key, angle)
  let [u, w] = gridPoint(stroke.key, angle)
  const old = state
  while (true) {
    const k = gridKey(u, w, angle)
    if (!visited.has(k) && compatible(state.lots, k, angle)) {
      if (stroke.tool === 'remove' || !layer(state.lots[k], level)) {
        const after = afterPlacement(
          k,
          level,
          stroke.tool,
          state,
          angle,
          hit.stairFace,
          stroke.offset,
          stroke.from,
        )
        stroke.from = k
        if (after !== state) visited.add(k)
        state = after
      }
    }
    if (u === x1 && w === z1) break
    if (Math.abs(x1 - u) > Math.abs(z1 - w)) u += Math.sign(x1 - u)
    else w += Math.sign(z1 - w)
  }
  stroke.key = hit.key
  if (old !== state) refresh({ key: hit.key, level, action: stroke.tool })
  outline(hit, stroke.tool)
  placementLabel(
    'Линия · ' + (level + 1) + ' этаж · ' + visited.size + ' кл.',
    x,
    y,
    stroke.tool === 'remove',
    !cancelBar.hidden,
  )
}
function endRow(cancel = false) {
  if (!stroke) return
  if (stroke.box) return endBox(cancel)
  if (stroke.before !== state) {
    if (cancel) {
      state = stroke.before
      refresh()
    } else {
      record(stroke.before)
      autosave()
      sync()
    }
  }
  stroke = null
  hideGhost()
}
let stack
function tap(x, y, action) {
  if (recipe) $('#recipePlan').open = false
  if (placementTool || tool === 'relocate') {
    if (action === 'remove') return select('build')
    if (placementTool) return sitePoint(x, y, true)
    const { key } = clickTarget(x, y, 'repaint')
    if (!state.lots[key]) return notify('Нажмите на дом, созданный в редакторе')
    beginSite(null, key)
    return
  }
  const hit = clickTarget(x, y, action)
  const now = performance.now()
  if (
    !v.planning &&
    action === 'build' &&
    stack &&
    stack.state === state &&
    (now - stack.t < 285 ||
      (terrain?.scene && (generating || canvas.dataset.building) && now - stack.t < 1450)) &&
    Math.hypot(x - stack.x, y - stack.y) < 5
  ) {
    hit.key = stack.key
    hit.level = state.lots[stack.key].h
    hit.diagonal = !!state.lots[stack.key].diagonal
  }
  const old = state
  act(hit, action)
  stack =
    action === 'build' && state !== old && !v.planning ? { key: hit.key, t: now, x, y, state } : null
}
canvas.onpointerdown = (e) => {
  if (walking) return walkMode.pointer(e)
  clearTimeout(holdTimer)
  if (stroke) endRow(true)
  placementMode(false)
  canvas.style.cursor = 'grabbing'
  canvas.setPointerCapture(e.pointerId)
  points.set(e.pointerId, [e.clientX, e.clientY])
  anchor = [e.clientX, e.clientY]
  mode =
    points.size > 1
      ? 'pinch'
      : e.button === 2
        ? 'right'
        : e.button === 1
          ? 'pan'
          : placementTool || tool === 'relocate'
            ? 'click'
            : insideLevel < 0 &&
                tool !== 'repaint' &&
                v.planning &&
                drawMode === 'boxBuild' &&
                !e.shiftKey
              ? 'box'
              : insideLevel < 0 &&
                  (e.shiftKey || (v.planning && drawMode === 'draw')) &&
                  tool !== 'repaint'
                ? 'paint'
                : 'click'
  if (mode !== 'click' || e.pointerType === 'touch') hideGhost()
  if (mode === 'paint') {
    $('#toast').hidden = true
    if (e.pointerType === 'touch') placementMode(true)
    paintRow(...anchor, true)
  }
  if (mode === 'box') {
    $('#toast').hidden = true
    if (e.pointerType === 'touch') placementMode(true)
    paintBox(...anchor, true)
  }
  if (
    !placementTool &&
    tool !== 'relocate' &&
    insideLevel < 0 &&
    mode === 'click' &&
    e.pointerType === 'touch' &&
    tool !== 'repaint'
  ) {
    holdTimer = setTimeout(() => {
      if (mode !== 'click') return
      mode = 'placing'
      placementMode(true)
      requestDraft(clickTarget(...anchor, tool), ...anchor, true)
    }, 340)
  }
}
canvas.onpointermove = (e) => {
  if (walking) return walkMode.pointer(e)
  const x = e.clientX,
    y = e.clientY
  if (!points.has(e.pointerId)) {
    if (insideLevel >= 0) return
    if (placementTool) {
      cancelAnimationFrame(markerFrame)
      markerFrame = requestAnimationFrame(() => sitePoint(x, y))
      return
    }
    if (tool === 'relocate') return outline(clickTarget(x, y, 'repaint'), 'repaint')
    if (e.pointerType !== 'touch' && v.planning && drawMode !== 'single' && !generating) {
      outline(clickTarget(x, y, tool), tool)
      return
    }
    if (e.pointerType !== 'touch' && !generating) requestDraft(clickTarget(x, y, tool), x, y)
    return
  }
  const [px, py] = points.get(e.pointerId)
  if (mode === 'click' || mode === 'right') {
    if (Math.hypot(anchor[0] - x, anchor[1] - y) < (e.pointerType === 'touch' ? 9 : 5)) return
    hideGhost()
    stack = null
    if (placementTool) v.stamp(placementTool.geo, null)
    mode = mode === 'right' ? 'pan' : 'orbit'
  }
  points.set(e.pointerId, [x, y])
  if (mode === 'box') return paintBox(x, y)
  if (mode === 'paint') {
    if (overCancel(y)) return
    paintRow(x, y)
    return
  }
  if (mode === 'placing') {
    if (overCancel(y)) return
    requestDraft(clickTarget(x, y, tool), x, y)
    return
  }
  if (points.size === 2) {
    const [a, b] = [...points].find(([id]) => id !== e.pointerId)[1]
    v.magnify(
      Math.hypot(x - a, y - b) / Math.max(1, Math.hypot(px - a, py - b)),
      (x + a) / 2,
      (y + b) / 2,
    )
    v.pan((x - px) / 2, (y - py) / 2)
  } else if (mode === 'orbit') v.rotate(x - px, y - py)
  else if (mode === 'pan') v.pan(x - px, y - py)
}
canvas.onpointerleave = () => {
  cancelAnimationFrame(markerFrame)
  if (placementTool) v.stamp(placementTool.geo, null)
  hideGhost()
}
canvas.onpointerup = canvas.onpointercancel = (e) => {
  if (walking) return walkMode.pointer(e)
  clearTimeout(holdTimer)
  if (!points.delete(e.pointerId)) return
  const cancel = e.type === 'pointercancel' || overCancel(e.clientY)
  if (mode === 'box' && !cancel) paintBox(e.clientX, e.clientY)
  if (mode === 'paint' || mode === 'box') endRow(cancel)
  placementMode(false)
  canvas.style.cursor = 'default'
  if (
    (mode === 'placing' || mode === 'click' || mode === 'right') &&
    e.type === 'pointerup' &&
    !cancel
  ) {
    let action = insideLevel >= 0 ? 'repaint' : mode === 'right' ? 'remove' : tool
    tap(e.clientX, e.clientY, action)
  }
  if (draft || mode === 'placing' || e.type === 'pointercancel' || !generating) hideGhost()
  mode = null
}
const menu = $('#fileMenu')
function project(visible) {
  $('#project').hidden = !visible
  $('#menuToggle').setAttribute('aria-expanded', visible)
}
textureMenu(() => {
  roadAtlas = null
  for (const menu of pavingMenus) delete menu.previousElementSibling.dataset.surface
  showPaving()
  v.settle()
  decor.refresh()
  return new Promise((resolve) => {
    finishPack = resolve
    refresh()
  })
}, notify)
$('#menuToggle').onclick = () => project($('#project').hidden)
$('#project').addEventListener('click', (e) => {
  if (e.target.closest('button') && !e.target.closest('#camera')) project(false)
})

function files(visible) {
  menu.hidden = !visible
  $('#export').setAttribute('aria-expanded', visible)
}
$('#export').onclick = () => files(menu.hidden)
function closeMenus() {
  files(false)
  project(false)
  hideGhost()
  v.settle()
}
terrain = terrainPanel({
  view: v,
  autosave,
  notify,
  rebuild: () => {
    select('build')
    refresh()
  },
  normal: () => ({ lots: state.lots, undo: previous.length, redo: next.length }),
  busy: () => generating || walking || insideLevel >= 0 || sceneCut() >= 0,
  hide: hideGhost,
  exit() {
    if (district.active) district.close()
    if (placementTool || recipe || tool === 'relocate') select('build')
    closeMenus()
    if (insideLevel >= 0) leaveRoom(false)
    if (selected >= 0) select('build')
    if (fixedLevel >= 0) {
      fixedLevel = -1
      floorPicker.value = '-1'
      floorPicker.classList.remove('fixed')
      if (terrain?.loaded) refresh()
    }
  },
})
const district = districtPanel({
  v,
  makeWorker,
  preview(data) {
    if (terrain.scene) return terrain.trial(data)
    const { geo, state: layout, world: model } = data || lastFrame
    v.update(geo, null, layout, model)
  },
  apply(data) {
    record(state)
    state = data.state
    if (terrain.scene) $('#withBuildings').checked = true
    sync()
    install(data)
    autosave()
  },
})
function openDistrict() {
  if (walking || district.active) return
  if ($('#library').open) $('#library').close()
  closeMenus()
  select('build')
  if (fixedLevel >= 0) {
    fixedLevel = -1
    floorPicker.value = '-1'
    floorPicker.classList.remove('fixed')
    refresh()
  }
  if (generating || !lastFrame) {
    openDistrictNext = true
    return
  }
  setBrush('single')
  const hidden = terrain.scene && !$('#withBuildings').checked
  const base = hidden ? { ...state, lots: {} } : state
  district.open(base, world, terrain.scene, packIndex())
  $('#fillWarning').hidden = !(hidden && Object.keys(state.lots).length)
}
for (const id of ['#fillOpen', '#landFill', '#fillMenu', '#galleryFill']) $(id).onclick = openDistrict
$('#openTerrain').onclick = () => {
  closeMenus()
  terrain.show(true)
}
document.addEventListener('pointerdown', (e) => {
  if (!e.target.closest('#fileMenu,#export')) files(false)
  if (!e.target.closest('#project,#menuToggle')) project(false)
})
$$('[data-save]').forEach(
  (el) =>
    (el.onclick = async () => {
      files(false)
      if (!Object.keys(state.lots).length && !['json', 'png'].includes(el.dataset.save)) {
        notify('Сначала постройте дом')
        return
      }
      if (generating || !world) {
        notify('Карта ещё строится')
        return
      }
      try {
        hideGhost()
        v.settle()
        const depth = el.dataset.save === 'schem' ? Number($('#foundation').value) : 0
        await saveComplete(
          el.dataset.save,
          state,
          depth ? 'voxel-atlas-' + state.seed + '-base' + depth : undefined,
          depth,
          el.dataset.save === 'schem' && !terrain.scene && $('#saveRoads').checked,
        )
      } catch (e) {
        console.error(e)
        notify('Не удалось сохранить файл')
      }
    }),
)
$('#open').onclick = () => {
  files(false)
  $('#file').click()
}
$('#file').onchange = async (e) => {
  const file = e.target.files[0]
  if (!file) return
  if (/\.schem$/i.test(file.name)) {
    e.target.value = ''
    return terrain.open(file)
  }
  try {
    const incoming = await readFile(file)
    fixedLevel = -1
    floorPicker.value = '-1'
    floorPicker.classList.remove('fixed')
    select('build')
    lastKey = -1
    terrain?.recentre()
    commit(incoming)
    projectAngle()
    v.frame(state.lots)
  } catch {
    notify('Проверьте файл проекта JSON')
  }
  e.target.value = ''
}
window.onkeydown = (e) => {
  if (walking) return walkMode.keydown(e)
  if (e.code === 'Escape' && !$('#finishPanel').hidden) return decor.hide()
  if ($('dialog').open || catalog.open || $('#library').open) return
  if (e.target.matches('input,select') && e.target.closest('#terrain,#siteBar') && e.code !== 'Escape')
    return
  if (stroke) {
    if (e.code === 'Escape') {
      cancelGesture()
    }
    return
  }
  if (e.target.tagName === 'SELECT' && !e.target.closest('[hidden]')) return
  if (e.ctrlKey || e.metaKey) {
    if (['z', 'Z', 'я', 'Я', 'y', 'н'].includes(e.key)) {
      e.preventDefault()
      e.shiftKey || e.code === 'KeyY' ? redo() : undo()
    }
    return
  }
  if (mode === 'placing') {
    if (e.code === 'Escape') cancelGesture()
    return
  }
  if (e.key === 'Alt' && !v.planning && insideLevel < 0) {
    e.preventDefault()
    if (!compare) {
      compare = true
      showDraft()
    }
    return
  }
  if (e.code === 'KeyH' && !e.repeat) return $('#quiet').click()
  if (e.code === 'KeyI') return $('#inside').click()
  if ((e.code === 'KeyQ' || e.code === 'KeyE') && !v.planning) {
    hideGhost()
    v.turn(e.code === 'KeyQ' ? -1 : 1)
    return
  }
  if (insideLevel >= 0) {
    if (e.code === 'Escape') leaveRoom()
    if (e.code === 'KeyF') $('#walk').click()
    if (e.code === 'KeyR') focusRooms()
    if (e.code === 'KeyL') $('#light').click()
    if (e.code === 'ArrowUp') $('#higher').click()
    if (e.code === 'ArrowDown') $('#lower').click()
    if (e.code === 'ArrowLeft') moveRoom(-1)
    if (e.code === 'ArrowRight') moveRoom(1)
    return
  }
  if (e.code === 'Escape') {
    if (drawMode !== 'single') setBrush('single')
    files(false)
    project(false)
    select('build')
  }
  hideGhost()
  if (e.code === 'KeyF' && !e.repeat) return openDistrict()
  if (e.code === 'KeyD' && selected < 0 && !e.repeat) return $('#diagonal').click()
  if (e.code === 'KeyB' && selected < 0) {
    const wasBox = v.planning && drawMode === 'boxBuild'
    if (tool === 'repaint') select('build')
    if (!v.planning) $('#plan').click()
    setBrush(wasBox ? 'single' : 'boxBuild')
    return
  }
  if (e.code === 'KeyG' && selected < 0) $('#plan').click()
  if (e.code === 'KeyL') $('#light').click()
  if (e.code === 'KeyR') {
    if (selected >= 0) v.focus(cluster(state.lots, selected), state.lots)
    else v.frame(state.lots)
  }
  if (/^[1-7]$/.test(e.key)) select(actions[+e.key - 1].dataset.tool, true)
}
window.onresize = () => {
  cancelGesture()
  v.resize()
}
resume()
projectAngle()
v.resize()
if (resumed) v.frame(state.lots)
else if (sample) v.home(false, examples[sample])
select(tool)
const startView = params.get('view')
if (['rooms', 'walk'].includes(startView) && findFloor(1, 0) >= 0) {
  $('#inside').click()
  if (startView === 'walk') $('#walk').click()
} else refresh()
if (startView === 'buildings') openGallery()
if (startView === 'fill') openDistrict()
if (startView === 'styles') {
  $('#styles').click()
  if (params.has('look')) {
    const card = $$('#cards button')[Number(params.get('look'))]
    card?.click()
    card?.scrollIntoView({ block: 'nearest' })
  }
}

if (startView === 'terrain') terrain.open(null, true)
