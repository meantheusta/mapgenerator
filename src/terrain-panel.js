import { geometry } from './mesh.js'
import { packIndex } from './surfaces.js'
import { passageWorld } from './passages.js'
import { readTerrain, fullTerrain } from './terrain-file.js'
import { terrainTools } from './terrain-tools.js'
import { terrainScene, hillside } from './terrain-scene.js'
import { landGeometry, dirtyChunks, buildingChunks } from './terrain-mesh.js'
import { terrainOnly, patch, padding, recoverPatch } from './settlement.js'
const $ = (q) => document.querySelector(q)
const num = (n) => n.toLocaleString('ru-RU')
export function terrainPanel({ view: v, notify, rebuild, normal, exit, hide, busy, autosave }) {
  const panel = $('#terrain'),
    input = $('#landInput'),
    canvas = $('#world'),
    cursor = $('#landCursor')
  const include = $('#withBuildings'),
    mode = $('#landMode'),
    width = $('#landWidth')
  const save = $('#saveLand'),
    compact = $('#landMinimized')
  let land = null,
    last = null,
    earth = false,
    center = false,
    turn = 0,
    grab = null,
    hover = null,
    serial = 0,
    valid = false,
    loading = false
  let chunks = new Map(),
    dirty = new Set(),
    pending = 0
  const active = () => land && document.body.classList.contains('landWorld')
  const tools = terrainTools(
    () => redraw(),
    () => {
      clearCursor()
      hide()
    },
  )
  function clearCursor() {
    hover = null
    cursor.setAttribute('hidden', '')
    $('#landXY').hidden = true
  }
  function message(msg, warn = false) {
    $('#landReport').textContent = msg
    $('#landReport').classList.toggle('warn', warn)
  }
  function show(on) {
    panel.hidden = !on
    compact.hidden = on || !land
    $('#terrainToggle').setAttribute('aria-pressed', String(on || !!land))
  }
  function tab(edit) {
    earth = !!edit && !!land
    $('#landBuild').setAttribute('aria-pressed', String(!earth))
    $('#landBrush').setAttribute('aria-pressed', String(earth && edit !== 'path'))
    $('#landPath').setAttribute('aria-pressed', String(earth && edit === 'path'))
    $('#landSettlement').hidden = earth
    $('#landEarth').hidden = !earth
    document.body.classList.toggle('sculpting', earth)
    canvas.style.cursor = earth ? 'crosshair' : 'default'
    clearCursor()
    hide()
    if (!earth) {
      $('#undo').disabled = !normal().undo
      $('#redo').disabled = !normal().redo
    }
    if (earth) {
      if (edit === 'path') tools.choose('path')
      else if (['path', 'erasePath'].includes(tools.tool)) tools.choose('raise')
      tools.refresh()
      $('#brushHint').textContent = 'ЛКМ перемещает постройки по участку'
    }
  }
  function controls() {
    const ok = !!land && valid && !loading && !busy() && !grab
    save.disabled = $('#wholeLand').disabled = !ok
    const output = land && !land.t.demo && land.output
    $('#diffLand').disabled = !ok || !output?.placed
    $('#exactLand').disabled = !ok || !output?.cut
    $('#diffLand small').textContent = output
      ? 'С флагом -a · поставить ' +
        num(output.placed) +
        (output.cut ? ' · пропустить удалений ' + num(output.cut) : ' · без удаления')
      : 'Без удаления · нужен -a'
    $('#exactLand small').textContent = output?.cut
      ? 'С маской · удалить ' + num(output.cut) + ' бл.'
      : 'Нет блоков для удаления'
    $('#landExport').hidden = !land
    $('#unloadLand').hidden = !land
    $('#landEditing').hidden = !land
    $('#landHelp').hidden = !!land
    $('#readLand').disabled = loading
  }
  const copyHint = 'Нажмите на команду, чтобы скопировать'
  for (const button of document.querySelectorAll('#landPaste button')) {
    button.title = 'Скопировать команду'
    button.onclick = async () => {
      try {
        await navigator.clipboard.writeText(button.textContent)
        $('#landCopied').textContent = 'Команда скопирована'
      } catch {
        const range = document.createRange()
        range.selectNodeContents(button)
        getSelection().removeAllRanges()
        getSelection().addRange(range)
        $('#landCopied').textContent = 'Команда выделена. Скопируйте её вручную.'
      }
    }
  }
  // This is a receipt for the downloaded file. Never recompute it on a scene redraw.
  function commands(kind, t, output) {
    const diff = kind !== 'world',
      overlay = kind === 'overlay'
    const file = 'atlas-' + Date.now().toString(36) + '-' + kind
    const absolute = t.known && !t.demo && t.min.some((v, i) => v !== t.delta[i])
    const pos = absolute ? ' -o' : ''
    const box = diff
      ? output.measure(kind)
      : { w: t.w, h: Math.max(t.h, (output?.max ?? -1) + 1), d: t.d, absolute: t.min, offset: t.delta }
    const start = absolute ? box.absolute : box.offset
    const ends = [box.w, box.h, box.d].map((n, i) => start[i] + n - 1)
    $('#landKind').textContent = overlay
      ? 'Только изменения'
      : diff
        ? 'Изменения со срезами'
        : 'Весь участок'
    $('#landStats').textContent = diff
      ? 'Поставить ' +
        num(output.placed) +
        ' · удалить ' +
        num(overlay ? 0 : output.cut) +
        ' · пропустить ' +
        num(box.w * box.h * box.d - output.placed - (overlay ? 0 : output.cut)) +
        ' бл.'
      : 'Заменить весь объём · ' + num(box.w * box.h * box.d) + ' бл.'
    $('#landLoadCmd').textContent = '//schem load ' + file
    $('#landCheckCmd').textContent = absolute ? '//paste -on' : '//paste -n'
    $('#landPasteCmd').textContent = overlay
      ? absolute
        ? '//paste -ao'
        : '//paste -a'
      : '//paste' + pos + (diff ? ' -m !minecraft:structure_void' : '')
    const anchor = t.demo
      ? 'Только в свободном месте.'
      : absolute
        ? 'В исходном мире.'
        : t.relative
          ? 'Встаньте в исходную точку //copy и не двигайтесь.'
          : 'Встаньте в нижний северо-западный угол исходного участка и не двигайтесь.'
    $('#landBounds').textContent =
      anchor +
      '\n' +
      (absolute ? 'Координаты' : 'Смещение от точки вставки') +
      ' · X Y Z\n' +
      'От ' +
      start.join(' ') +
      '\nДо ' +
      ends.join(' ')
    $('#landCaution').textContent =
      'Сначала сделайте копию мира. ' +
      (overlay
        ? 'Без -a воздух сотрёт рельеф.' +
          (output.cut ? ' Останутся блоки на местах срезов (' + num(output.cut) + ').' : '')
        : diff
          ? 'Маска -m обязательна. Без неё можно повредить склон. Не добавляйте -a. Если маска не работает, остановитесь.'
          : 'Воздух тоже заменит блоки. Изменения на сервере внутри границ могут исчезнуть.')
    $('#landCopied').textContent = copyHint
    $('#landMore').hidden = false
    return file
  }
  let savedLayer = null
  function resetRecovery() {
    savedLayer = null
    $('#landRecover').hidden = true
    $('#landMore').hidden = true
    $('#landMore').open = false
  }
  function importLayer(layer, file) {
    const base = land && !land.t.demo && !land.t.built ? land.t : null
    const output = recoverPatch(base, layer)
    const source = base || { known: false, relative: true }
    resetRecovery()
    savedLayer = { source, output }
    $('#landRecover').hidden = false
    $('#recoverName').textContent = file.name
    $('#recoverStats').textContent =
      'Поставить ' +
      num(output.placed) +
      ' · удалить ' +
      num(output.cut) +
      ' бл. ' +
      (base
        ? 'Границы сверены с файлом «' +
          $('#landFile').textContent +
          '». Текущие правки редактора не войдут в результат.'
        : 'Сначала восстановите мир до вставки. Для полной схемы откройте исходный участок и заново выберите этот файл изменений.')
    $('#recoverOverlay').disabled = !output.placed
    $('#recoverWorld').hidden = !base
    message('', false)
    show(true)
    $('#landRecover').scrollIntoView({ block: 'nearest' })
  }
  $('#recoverOverlay').onclick = () => download('overlay', savedLayer)
  $('#recoverWorld').onclick = () => download('world', savedLayer)
  $('#recoverClose').onclick = () => {
    savedLayer = null
    $('#landRecover').hidden = true
  }
  async function download(kind, recovery = null) {
    if (loading || grab || (!recovery && (!land || !valid || busy()))) return
    const snapshot = land,
      source = recovery ? recovery.source : land.t,
      output = recovery ? recovery.output : land.output
    const diff = kind !== 'world'
    if (diff && (!output || source.demo)) return
    if (recovery && kind === 'world' && source !== land?.t) return
    loading = true
    controls()
    try {
      const bytes = diff
        ? await output.download(kind)
        : await fullTerrain(source, output, !!recovery || !!snapshot.plan?.w)
      if (land !== snapshot || (recovery ? recovery !== savedLayer : output !== land.output)) return
      const a = document.createElement('a')
      a.href = URL.createObjectURL(new Blob([bytes], { type: 'application/octet-stream' }))
      a.download = commands(kind, source, output) + '.schem'
      a.click()
      setTimeout(() => URL.revokeObjectURL(a.href), 30000)
      show(true)
      $('#landMore').open = true
      $('#landMore').scrollIntoView({ block: 'nearest' })
    } catch (error) {
      notify(error.message)
      message(error.message, true)
    } finally {
      loading = false
      controls()
    }
  }
  function setup(t, name) {
    if (land?.t.edits.size && !confirm('Заменить участок и убрать несохранённые мазки?')) {
      redraw()
      return
    }
    const incoming = terrainScene(t)
    stop()
    exit()
    land = incoming
    last = null
    turn = 0
    mode.value = 'max'
    width.value = '3'
    include.checked = !t.built
    center = true
    tools.setup(t)
    tab(false)
    $('#landFile').textContent = t.demo ? 'Загрузить .schem' : name
    $('#readLand').title = 'Открыть другой .schem в мире'
    $('#landBadge').textContent = (t.demo ? 'Пример' : 'Sponge v' + t.v) + ' · ' + t.w + ' × ' + t.d
    resetRecovery()
    show(innerWidth > 740)
    valid = false
    rebuild()
  }
  async function open(file, demo = false) {
    if (!file && !demo) return
    savedLayer = null
    $('#landRecover').hidden = true
    const request = ++serial
    show(true)
    loading = true
    controls()
    message('Читаю участок…')
    try {
      if (file?.size > 96 * 1024 * 1024) throw Error('Файл больше 96 МБ. Уменьшите выделение.')
      const t = demo ? await hillside() : await readTerrain(new Uint8Array(await file.arrayBuffer()))
      if (request !== serial) return
      if (t.patchKind === 'overlay')
        throw Error('Это слой изменений. Для редактирования нужен исходный участок или полный файл.')
      if (
        t.patchKind === 'exact' ||
        (/^atlas-.*-changes.*[.]schem$/i.test(file?.name) &&
          t.names.includes('minecraft:structure_void'))
      )
        return importLayer(t, file)
      if (request === serial) setup(t, demo ? 'Пример склона' : file.name)
    } catch (e) {
      notify(e.message)
      message(e.message, true)
    } finally {
      if (request === serial) {
        loading = false
        controls()
      }
    }
  }
  function detach() {
    if (land?.t.edits.size && !confirm('Убрать участок и несохранённые мазки?')) return
    serial++
    loading = false
    stop()
    tab(false)
    resetRecovery()
    land = last = null
    chunks = new Map()
    show(false)
    controls()
    v.landscape(null)
    document.body.classList.remove('landWorld')
    $('#landFile').textContent = 'Загрузить .schem'
    message('')
    rebuild()
    v.frame(normal().lots)
  }
  function align() {
    const s = include.checked ? land.site : null
    land.coord.center(s, turn)
  }
  // Check a new building layout before replacing the currently visible
  // one. A blocked automatic route should not hide or delete any houses.
  function evaluate(site) {
    if (site?.error) throw Error(site.error)
    try {
      return land.evaluate(site, mode.value, Number(width.value))
    } catch (error) {
      if (!site || !Number(width.value)) throw error
      const retry = land.evaluate(site, mode.value, 0)
      return { ...retry, warning: 'Автотропы отключены. ' + error.message }
    }
  }
  // A trial settlement has its own output, elevations and chunk cache.
  // Leave the actual plan, brush history and export buttons untouched.
  function showBuilding(scene, { geo, state, world }, animation = null) {
    const adapted = passageWorld(world, scene.plan)
    scene.visibleWorld = adapted === world ? null : adapted
    const mesh = adapted === world ? geo : geometry(adapted, packIndex())
    v.update(scene.plan?.w ? scene.lift(mesh) : mesh, animation, state, adapted)
  }
  function trial(data) {
    if (!data) {
      v.landscape(land, chunks, !!land.plan?.w)
      showBuilding(land, last)
      return
    }
    const result = evaluate(data.site)
    const temp = { ...land, site: data.site, heights: land.heights.slice() }
    temp.calculate(true, mode.value, Number(width.value), result)
    const changed = buildingChunks(land.t, [land.plan, temp.plan])
    const blocks = landGeometry(temp, new Map(chunks), changed)
    v.landscape(temp, blocks, true)
    showBuilding(temp, data)
    return result.warning
  }
  function check(prepared) {
    if (!active() || center || !include.checked || prepared === undefined) return
    return evaluate(prepared)
  }
  function redraw(first = false, animation = null, checked) {
    if (!land || !last) return
    cancelAnimationFrame(pending)
    pending = 0
    dirty.clear()
    const { t } = land
    const { geo, state, world } = last
    const enabled = include.checked
    const previous = land.plan
    let error = ''
    valid = false
    try {
      const result = checked ?? evaluate(enabled ? land.site : null)
      if (result.warning) {
        error = result.warning
        width.value = '0'
      }
      land.calculate(enabled, mode.value, Number(width.value), result)
      valid = true
    } catch (e) {
      error = e.message
      land.plan = terrainOnly(t)
      land.heights.fill(0)
      land.origins = []
      try {
        land.output = patch(terrainOnly(t), true)
      } catch {
        land.output = null
      }
    }
    const { plan, output } = land
    const ok = enabled && !!plan.w
    try {
      chunks =
        animation && !first && chunks.size && valid
          ? landGeometry(land, chunks, buildingChunks(t, [previous, plan]))
          : landGeometry(land)
    } catch (e) {
      message(e.message, true)
      valid = false
      controls()
      return
    }
    v.landscape(land, chunks, ok, !!animation)
    land.shifts = ok ? land.columns(world) : null
    showBuilding(land, { geo, state, world }, enabled && valid ? animation : null)
    if (first) v.seeLand()
    const yy = plan.houses.map((b) => b.y + t.min[1])
    const y = yy.length
      ? ' · Y ' + Math.min(...yy) + (Math.min(...yy) !== Math.max(...yy) ? '–' + Math.max(...yy) : '')
      : ''
    $('#landSummary').textContent = ok
      ? 'Зданий ' +
        yy.length +
        ' · Тропы ' +
        (output?.manual?.road.size || plan.road.size) +
        ' бл.' +
        (plan.passages?.size ? ' · Сквозной проход' : '') +
        y
      : enabled
        ? 'Выберите дом внизу и кликните по земле.'
        : 'На участке видны только блоки схемы.'
    $('#landNew').hidden = enabled || !Object.keys(state.lots).length
    $('.landOptions').hidden = $('.landActions').hidden = !enabled || !land.site
    $('#landPaving').parentElement.hidden = !enabled || !land.site || !Number(width.value)
    const report = output
      ? 'Изменено ' +
        num(output.changes.length / 3) +
        ' бл. · Опоры ' +
        num(output.fill) +
        ' · Ступени ' +
        output.steps
      : ''
    const noHouses =
      !enabled && land.site
        ? t.built
          ? 'Постройки уже записаны в схеме. Текущий проект скрыт.'
          : 'Размер проекта ' +
            land.site.w +
            ' × ' +
            land.site.d +
            '. Чтобы начать заново, выберите «Чистое поле».'
        : ''
    message(error || report || noHouses, !!error)
    if (error) show(true)
    $('#wholeLand small').textContent = 'Заменит весь объём, включая воздух'
    controls()
  }
  function install(geo, state, world, animation, prepared, checked) {
    last = { geo, state, world }
    const first = center
    try {
      land.houses(world, prepared)
    } catch (e) {
      land.site = null
      include.checked = false
      notify(e.message)
    }
    const { site, t } = land
    if (first && include.checked && site && land.coord.restore(state.survey)) {
      turn = land.coord.turn
      mode.value = state.survey.median ? 'median' : 'max'
      width.value = String(state.survey.width)
      center = false
    } else if (first) {
      if (include.checked && site && (site.w > t.w + 2 * padding || site.d > t.d + 2 * padding)) {
        if (site.w <= t.d + 2 * padding && site.d <= t.w + 2 * padding) turn = 1
        else {
          include.checked = false
          notify('Проект больше участка. Загружен только рельеф.')
        }
      }
      align()
      center = false
    }
    document.body.classList.add('landWorld')
    redraw(first, animation, checked)
  }
  function mark(hit) {
    hover = hit
    if (!hit || !earth || !land) {
      clearCursor()
      return
    }
    const { t, coord, yAt } = land
    const { u, v: z, i } = hit,
      r = tools.tool === 'move' ? 0 : tools.radius
    $('#landXY').hidden = false
    const y = land.groundInfo?.surface[i] ?? t.ground[i]
    const state = land.groundInfo?.overlay.get(i) ?? t.names[t.voxels[i + y * t.w * t.d]]
    const info = ['path', 'erasePath'].includes(tools.tool) && state ? state.split('[')[0] + '\n' : ''
    $('#landXY').textContent =
      info + 'X ' + (t.min[0] + u) + '   Y ' + (t.min[1] + y) + '   Z ' + (z + t.min[2])
    const inside = (a, b) =>
      a * a + b * b <= (r + 0.25) ** 2 && u + a >= 0 && u + a < t.w && z + b >= 0 && z + b < t.d
    let border = '',
      fill = ''
    for (let a = -r; a <= r; a++)
      for (let b = -r; b <= r; b++) {
        if (!inside(a, b)) continue
        const j = i + a + b * t.w
        if (t.ground[j] < 0) continue
        const [x, w] = coord.position(j)
        const points = [
          [0, 0],
          [2, 0],
          [2, 2],
          [0, 2],
        ].map(([dx, dz]) =>
          v
            .project(x + dx, yAt(land.groundInfo?.surface[j] ?? t.ground[j]) + 0.09, w + dz)
            .map((n) => n.toFixed(1)),
        )
        fill += 'M' + points.join('L') + 'Z'
        ;[
          [0, -1],
          [1, 0],
          [0, 1],
          [-1, 0],
        ].forEach(([dx, dz], k) => {
          const [du, dv] = coord.vector(dx, dz)
          if (!inside(a + du, b + dv)) border += 'M' + points[k] + 'L' + points[(k + 1) % 4]
        })
      }
    cursor.children[0].setAttribute('d', border)
    cursor.children[1].setAttribute('d', fill)
    cursor.dataset.op = tools.tool
    cursor.removeAttribute('hidden')
  }
  function trace(e) {
    return land.trace(v.ray(e.clientX, e.clientY))
  }
  function live(hit) {
    dirtyChunks(land.t, hit.u, hit.v, tools.radius, dirty)
    if (grab?.dirtyFrom) {
      const { u, v } = grab.dirtyFrom
      const span = Math.max(Math.abs(hit.u - u), Math.abs(hit.v - v))
      for (let j = 1; j < span; j += Math.max(1, tools.radius))
        dirtyChunks(
          land.t,
          Math.round(u + ((hit.u - u) * j) / span),
          Math.round(v + ((hit.v - v) * j) / span),
          tools.radius,
          dirty,
        )
    }
    grab.dirtyFrom = hit
    if (pending) return
    pending = requestAnimationFrame(() => {
      pending = 0
      if (!land || !grab?.paint || !last) return
      try {
        const partial = { ...land, output: patch(land.plan, true) }
        landGeometry(partial, chunks, dirty)
        land.groundInfo = partial.groundInfo
        v.landscape(land, chunks, !!land.plan?.w)
        v.draw()
      } catch {
        /* validation is reported by redraw when the stroke ends */
      }
      dirty.clear()
    })
  }
  function stop() {
    const before = grab
    grab = null
    if (before?.paint) tools.finish()
    if (before?.move) autosave()

    controls()
  }
  function down(e) {
    if (!earth || !active()) return
    e.preventDefault()
    e.stopImmediatePropagation()
    if (grab || loading || !last || busy()) return
    const hit = trace(e)
    canvas.setPointerCapture(e.pointerId)
    const start = { x: e.clientX, y: e.clientY, id: e.pointerId }
    if (e.button === 2 || e.button === 1 || e.altKey || !hit) {
      grab = { ...start, rotate: e.button !== 1 }
      clearCursor()
      return
    }
    if (tools.tool === 'move' && !e.shiftKey) {
      grab = { ...start, move: true, hit }
      return
    }
    if (!tools.start(hit.u, hit.v, e.shiftKey)) return
    grab = { ...start, paint: true, hit }
    controls()
    mark(hit)
    live(hit)
  }
  function shift(dx, dz) {
    const { coord, t, site } = land
    if (site && include.checked) {
      const [a, b] = coord.corner(site)
      dx = Math.max(-a, Math.min(dx, t.w - a - (coord.turn % 2 ? site.d : site.w)))
      dz = Math.max(-b, Math.min(dz, t.d - b - (coord.turn % 2 ? site.w : site.d)))
    }
    if (!dx && !dz) return
    const [x, z] = coord.position(0)
    coord.move(dx, dz)
    const [u, vv] = coord.position(0)
    v.shiftSite((x - u) / 2, (z - vv) / 2)
    redraw()
  }
  function move(e) {
    if (!earth || !active()) return
    e.stopImmediatePropagation()
    if (!last || (grab && e.pointerId !== grab.id)) return
    if (grab && !grab.move && !grab.paint) {
      if (grab.rotate) v.rotate(e.clientX - grab.x, e.clientY - grab.y)
      else v.pan(e.clientX - grab.x, e.clientY - grab.y)
      grab.x = e.clientX
      grab.y = e.clientY
      return
    }
    const hit = trace(e)
    if (grab?.move && hit) {
      const dx = hit.u - grab.hit.u,
        dz = hit.v - grab.hit.v
      if (dx || dz) {
        shift(dx, dz)
        grab.hit = hit
      }
    } else if (grab?.paint && hit && hit.i !== grab.hit.i) {
      tools.move(hit.u, hit.v)
      grab.hit = hit
      live(hit)
    }
    mark(hit)
  }
  canvas.addEventListener('pointerdown', down, true)
  canvas.addEventListener('pointermove', move, true)
  for (const op of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(
      op,
      (e) => {
        if (grab?.id !== e.pointerId) return
        e.stopImmediatePropagation()
        stop()
      },
      true,
    )
  canvas.addEventListener('pointerleave', clearCursor)
  canvas.addEventListener('wheel', clearCursor)
  document.addEventListener(
    'keydown',
    (e) => {
      if (!earth || !active() || e.target.matches('input,select')) return
      if (e.key === 'Escape') {
        tab(false)
        e.stopImmediatePropagation()
        return
      }
      const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]
      if (d && tools.tool === 'move') {
        e.preventDefault()
        e.stopImmediatePropagation()
        shift(...land.coord.vector(...d))
        autosave()
      }
    },
    true,
  )
  $('#landPath').onclick = () => {
    exit()
    tab('path')
  }
  $('#landBrush').onclick = () => {
    exit()
    tab(true)
  }
  $('#landBuild').onclick = () => {
    tab(false)
    if (innerWidth <= 740) show(false)
  }
  $('#landTurn').onclick = () => {
    turn = (turn + 1) % 4
    align()
    redraw(true)
    autosave()
  }
  $('#landCenter').onclick = () => {
    align()
    redraw(true)
    autosave()
  }
  $('#landFit').onclick = () => v.seeLand(true)
  $('#closeTerrain').onclick = () => show(false)
  $('#landMinimized').onclick = () => show(true)
  $('#terrainToggle').onclick = () => {
    exit()
    show(panel.hidden)
  }
  for (const id of ['#readLand', '#importLand']) $(id).onclick = () => input.click()
  input.onchange = () => {
    open(input.files[0])
    input.value = ''
  }
  $('#landDemo').onclick = () => open(null, true)
  $('#unloadLand').onclick = detach
  for (const el of [include, mode, width])
    el.onchange = () => {
      redraw()
      autosave()
    }
  $('#diffLand').onclick = () => {
    exit()
    download('overlay')
  }
  $('#exactLand').onclick = () => {
    exit()
    download('exact')
  }
  save.onclick = $('#wholeLand').onclick = () => {
    exit()
    download('world')
  }
  window.addEventListener('dragover', (e) => {
    if (e.dataTransfer?.types.includes('Files')) {
      e.preventDefault()
      $('#landDrop').hidden = false
    }
  })
  window.addEventListener('dragleave', (e) => {
    if (!e.relatedTarget) $('#landDrop').hidden = true
  })
  window.addEventListener('drop', (e) => {
    $('#landDrop').hidden = true
    const f = e.dataTransfer?.files[0]
    if (f && /\.schem$/i.test(f.name)) {
      e.preventDefault()
      open(f)
    }
  })
  return {
    open,
    install,
    trial,
    check,
    survey() {
      if (land && !center && include.checked)
        return { ...land.coord.survey(), width: Number(width.value), median: mode.value === 'median' }
    },
    show,
    controls,
    get scene() {
      return active() ? land : null
    },
    get loaded() {
      return !!land
    },
    get earth() {
      return earth && active()
    },
    recentre() {
      center = true
      include.checked = true
    },
    build() {
      if (earth) {
        stop()
        tab(false)
      }
    },
    undo(forward) {
      if (!earth || !active()) return false
      $(forward ? '#landRedo' : '#landUndo').click()
      return true
    },
    suspend() {
      tab(false)
      document.body.classList.remove('landWorld')
      v.landscape(null)
    },
  }
}
