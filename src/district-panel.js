import { cluster } from './town.js'
import { outward, SIDE, STEP } from './grid.js'
import { districtMap, entireMap, outline } from './district.js'
import { styleNames, families, groups } from './styles.js'
const $ = (id) => document.getElementById('fill' + id)
const fmt = (n) => n.toLocaleString('ru-RU')
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])
const fit = (v, min, max) => Math.max(min, Math.min(max, v))

// Ignore pointer jitter without turning an indented boundary into a hull.
function simplify(path, tolerance) {
  if (path.length <= 2) return path
  const [x, z] = path[0],
    end = path.at(-1),
    dx = end[0] - x,
    dz = end[1] - z
  let high = tolerance,
    index = 0
  for (let i = 1; i < path.length - 1; i++) {
    const a = path[i][0] - x,
      b = path[i][1] - z
    const u = fit((a * dx + b * dz) / (dx * dx + dz * dz || 1), 0, 1)
    const gap = Math.hypot(a - u * dx, b - u * dz)
    if (gap > high) {
      high = gap
      index = i
    }
  }
  if (!index) return [path[0], end]
  return simplify(path.slice(0, index + 1), tolerance)
    .slice(0, -1)
    .concat(simplify(path.slice(index), tolerance))
}
export function districtPanel({ v, makeWorker, preview, apply }) {
  const screen = $('Mode'),
    surface = $('Surface'),
    panel = $('Panel')
  let session = null,
    seq = 0,
    timer,
    frame
  const style = $('Style')
  const group = document.createElement('optgroup')
  group.label = 'Смешать стили'
  families.forEach((family, i) => group.append(new Option(family, 'family:' + i)))
  style.append(group)
  families.forEach((family, i) => {
    const list = document.createElement('optgroup')
    list.label = family
    styleNames.forEach((name, k) => {
      if (groups[k] === i) list.append(new Option(name, 'look:' + k))
    })
    style.append(list)
  })
  function settings() {
    const density = +$('Density').value,
      spacing = +$('Spacing').value,
      rise = +$('Rise').value
    const diagonal = +$('Angle').value
    document.getElementById('angleOut').textContent = diagonal + ' %'
    document.getElementById('densityOut').textContent = density + ' %'
    document.getElementById('spacingOut').textContent = spacing + ' бл.'
    document.getElementById('riseOut').textContent = rise + ' бл.'
    return {
      density,
      diagonal,
      facing: $('Facing').value,
      spacing,
      rise,
      roads: $('Roads').checked,
      style: style.value,
      purpose: $('Purpose').value,
      size: $('Size').value,
      height: +$('Height').value,
      rows: $('Layout').value === 'rows',
      seed: session.seed,
    }
  }
  function report(text, busy = false) {
    $('Status').textContent = text
    panel.setAttribute('aria-busy', String(busy))
    $('Apply').disabled = !session.result || busy
  }
  function stats(data) {
    $('Count').textContent = data ? data.count : '—'
    $('Angled').textContent = data ? data.angled : '—'
    $('Area').textContent = data ? fmt(data.area) : '—'
    $('Coverage').textContent = data?.area ? Math.round((data.coverage * 100) / data.area) + ' %' : '—'
  }
  function hint() {
    const s = session,
      canSeal = !s.closed && s.points.length >= 3
    $('Seal').hidden = !canSeal
    $('Back').disabled = !s.points.length
    $('Redraw').disabled = !s.points.length
    $('Shuffle').disabled = !s.closed
    $('Hint').textContent = !v.planning
      ? 'Вращайте карту. Для правки контура вернитесь в план.'
      : s.closed
        ? $('Arrows').getAttribute('aria-pressed') === 'true'
          ? 'Тяните точки границы. Нажмите на стрелку, чтобы повернуть вход.'
          : 'Потяните точку, чтобы изменить границу.'
        : !s.points.length
          ? 'Обведите участок от руки или ставьте точки по углам.'
          : canSeal
            ? 'Замкните контур кликом по первой точке или нажмите Enter.'
            : 'Продолжайте ставить точки по границе участка.'
  }
  const xy = ([x, z]) => {
    const y = v.planning ? 0 : (session.land?.floor(2 * x, 2 * z) ?? 0)
    return v.project(x * 2, y + 0.3, z * 2)
  }
  const path = (points) =>
    points.length
      ? 'M' +
        points
          .map((p) =>
            xy(p)
              .map((n) => n.toFixed(1))
              .join(','),
          )
          .join('L')
      : ''
  function doorMarks(s) {
    if (!v.planning || !s.result || $('Arrows').getAttribute('aria-pressed') !== 'true') return ''
    const { state, world } = s.result
    return world.layout.doorways
      .filter((d) => d.isDoor && !s.base.lots[d.key])
      .map(({ key, face }) => {
        const lot = state.lots[key],
          [dx, dz] = outward(face, lot.diagonal),
          [ox, oz] = lot.offset || [0, 0]
        const [x, y] = xy([
          (((key % SIDE) + 0.5) * STEP) / 2 + ox + dx * 4.8,
          ((Math.floor(key / SIDE) + 0.5) * STEP) / 2 + oz + dz * 4.8,
        ])
        const angle = (Math.atan2(dx, -dz) * 180) / Math.PI
        const scale = fit(v.unit * 0.31, 0.58, 1.12)
        const anchor = Math.min(...cluster(state.lots, key))
        const marker = s.fronts[anchor] === undefined ? '' : ' class="fixedEntrance"'
        return (
          '<g data-entry="' +
          anchor +
          '" data-face="' +
          face +
          '" transform="translate(' +
          x +
          ' ' +
          y +
          ')"' +
          marker +
          '><title>Повернуть вход на 90°</title><circle r="13" fill="transparent"/><path transform="rotate(' +
          angle +
          ') scale(' +
          scale +
          ')" d="M0 -9 7 6 0 3 -7 6Z"/></g>'
        )
      })
      .join('')
  }
  function draw() {
    const s = session
    if (!s) return
    const a = s.points
    const boundary = path(a) + (s.closed ? 'Z' : s.hover && a.length ? 'L' + xy(s.hover).join(',') : '')
    $('Outline').setAttribute('d', boundary)
    $('Shade').setAttribute(
      'd',
      v.planning
        ? 'M0 0H' +
            innerWidth +
            'V' +
            innerHeight +
            'H0Z' +
            (s.closed ? boundary : path(entireMap(s.map)) + 'Z')
        : '',
    )
    $('Handles').innerHTML = v.planning
      ? a
          .map((p, i) => {
            const [x, y] = xy(p)
            return '<circle cx="' + x + '" cy="' + y + '" r="' + (i === 0 ? 6 : 4.5) + '"/>'
          })
          .join('')
      : ''
    $('Plots').setAttribute('d', s.plots.map((plot) => path(outline(plot)) + 'Z').join(''))
    $('Doors').innerHTML = doorMarks(s)
  }
  function redraw() {
    cancelAnimationFrame(frame)
    frame = requestAnimationFrame(draw)
  }
  function camera(flat, whole = false) {
    const s = session
    const box = panel.getBoundingClientRect()
    const mobile = matchMedia('(max-width:740px)').matches && box.width > innerWidth / 2 + 30
    s.hover = null
    s.camera.fit(
      !whole && s.closed ? s.points : entireMap(s.map),
      flat,
      mobile ? 0 : box.right,
      mobile ? innerHeight - box.top : 0,
    )
    $('Arrows').disabled = !flat
    $('Plan').setAttribute('aria-pressed', String(flat))
    $('Orbit').setAttribute('aria-pressed', String(!flat))
    surface.style.cursor = flat ? 'crosshair' : 'grab'
    hint()
    draw()
  }
  function restore() {
    if (session.showing) {
      preview(null)
      session.showing = false
    }
  }
  function dispatch() {
    const s = session
    if (!s || s.working || !s.pending) return
    s.working = true
    s.worker.postMessage(s.pending)
    s.pending = null
  }
  function update(delay = 110) {
    const s = session
    clearTimeout(timer)
    s.ticket = ++seq
    s.result = null
    s.plots = []
    s.pending = null
    const options = settings()
    // Changes to the plot lattice invalidate room keys. A density change
    // only hides a suffix of the existing layout, so retain its overrides.
    const signature = JSON.stringify([
      s.points,
      s.seed,
      options.size,
      options.rise,
      options.diagonal,
      options.spacing,
      options.rows,
      options.facing,
    ])
    if (s.signature !== signature) {
      s.signature = signature
      s.fronts = {}
    }
    options.fronts = { ...s.fronts }
    $('ResetDoors').hidden = !Object.keys(s.fronts).length
    hint()
    draw()
    if (s.points.length > 2048) {
      stats(null)
      restore()
      return report('Слишком много точек. Упростите контур.')
    }
    if (!s.closed) {
      stats(null)
      restore()
      return report('Выделите участок на плане')
    }
    report('Расставляем дома…', true)
    timer = setTimeout(() => {
      s.pending = { district: true, ticket: s.ticket, polygon: s.points, options }
      dispatch()
    }, delay)
  }
  function receive(s, data) {
    if (s !== session) return
    const partial = data.stats?.count > 0
    if (!partial) s.working = false
    if (data.ticket !== s.ticket) {
      dispatch()
      return
    }
    if (data.stats) {
      stats(data.stats)
      s.capacity = data.stats.capacity
      s.plots = data.stats.plots
      draw()
      if (!partial) {
        restore()
        report(
          data.stats.area < 256
            ? 'Мало места. Расширьте контур.'
            : +$('Angle').value === 100
              ? 'Нет места для дома под 45°. Уменьшите размер или расширьте контур.'
              : 'Свободного места нет. Уменьшите дома или расширьте контур.',
        )
      } else report('Собираем 3D-модели…', true)
      return
    }
    s.plots = []
    try {
      if (data.error) throw Error(data.error)
      if (data.site?.error) throw Error(data.site.error)
      const warning = preview(data)
      s.showing = true
      s.result = data
      report(warning || 'Мест при плотности 100 % — ' + s.capacity)
    } catch (e) {
      restore()
      report(e.message)
    }
    draw()
  }
  function open(base, world, land, pack) {
    if (session) return
    const map = districtMap(land, world)
    $('TowardPath').hidden = !map.tracks.length
    if (!map.tracks.length && $('Facing').value === 'path') $('Facing').value = 'mixed'
    const worker = makeWorker()
    const s = (session = {
      base,
      map,
      land,
      worker,
      camera: v.districtCamera(),
      points: [],
      plots: [],
      closed: false,
      seed: Math.floor(Math.random() * 1e8),
    })
    worker.onmessage = ({ data }) => receive(s, data)
    worker.onerror = () => {
      if (session === s) {
        s.working = false
        s.result = null
        report('Не удалось собрать дома. Попробуйте меньший участок.')
      }
    }
    worker.postMessage({ survey: { base, map, pack } })
    screen.hidden = false
    document.body.classList.add('filling')
    document.getElementById('riseControl').hidden = !land
    document.getElementById('roadsControl').hidden =
      !!land && !Number(document.getElementById('landWidth').value)
    panel.querySelector('.fillBody').scrollTop = 0
    update()
    camera(true)
    $('Close').focus({ preventScroll: true })
  }
  function close(accept = false) {
    const s = session
    if (!s || (accept && !s.result)) return
    clearTimeout(timer)
    cancelAnimationFrame(frame)
    s.worker.terminate()
    if (!accept) restore()
    session = null
    screen.hidden = true
    document.body.classList.remove('filling')
    if (accept) {
      apply(s.result)
      s.camera.fit(s.points, s.camera.wasPlan)
    } else s.camera.restore()
  }
  function seal() {
    const s = session
    if (s.points.length < 3 || s.closed) return
    s.closed = true
    s.hover = null
    update(0)
  }
  function reset() {
    const s = session
    s.points = []
    s.closed = false
    s.hover = null
    s.grab = null
    update()
    camera(true, true)
  }
  function point(x, y) {
    const { p } = v.ray(x, y),
      { left, back, w, d } = session.map
    return [fit(p.x / 2, left, left + w), fit(p.z / 2, back, back + d)]
  }
  function nearest(cursor, touch) {
    let gap = touch ? 18 : 10,
      id = -1
    session.points.forEach((p, i) => {
      const n = dist(xy(p), cursor)
      if (n < gap) {
        id = i
        gap = n
      }
    })
    return id
  }
  surface.oncontextmenu = (e) => e.preventDefault()
  surface.onwheel = (e) => {
    e.preventDefault()
    v.magnify(e.deltaY < 0 ? 1.15 : 1 / 1.15, e.clientX, e.clientY)
  }
  surface.onpointerdown = (e) => {
    const s = session
    if (s.grab) return
    surface.setPointerCapture(e.pointerId)
    const x = e.clientX,
      y = e.clientY
    const drag = e.button !== 0 || e.altKey || !v.planning
    const id = drag ? -1 : nearest([x, y], e.pointerType === 'touch')
    const arrow = e.target.closest('[data-entry]')
    if (!drag && arrow && s.result && id < 0) {
      s.fronts[arrow.dataset.entry] = (+arrow.dataset.face + 3) % 4
      update(0)
      return
    }
    if (!s.closed && s.points.length >= 3 && id === 0) return seal()
    const type =
      drag || (s.closed && id < 0)
        ? !v.planning && !e.button
          ? 'rotate'
          : 'pan'
        : id >= 0
          ? 'node'
          : 'line'
    s.grab = {
      x,
      y,
      pointer: e.pointerId,
      type,
      id,
      start: [x, y],
      before: s.points.slice(),
      wasClosed: s.closed,
    }
    if (type === 'line') s.points.push(point(x, y))
    s.hover = null
    redraw()
  }
  surface.onpointermove = (e) => {
    const s = session,
      g = s.grab,
      x = e.clientX,
      y = e.clientY
    if (!g) {
      if (v.planning) {
        surface.style.cursor = nearest([x, y], false) >= 0 ? 'move' : s.closed ? 'grab' : 'crosshair'
        if (!s.closed && s.points.length) {
          s.hover = point(x, y)
          redraw()
        }
      }
      return
    }
    if (e.pointerId !== g.pointer) return
    if (g.type === 'rotate') v.rotate(x - g.x, y - g.y)
    else if (g.type === 'pan') v.pan(x - g.x, y - g.y)
    else {
      if (!g.moved && dist(g.start, [x, y]) < 5) return
      if (!g.moved && s.closed) {
        s.result = null
        s.ticket = ++seq
        clearTimeout(timer)
        s.pending = null
        report('Изменение контура…', true)
      }
      g.moved = true
      if (g.type === 'node') s.points[g.id] = point(x, y)
      else if (Math.hypot(x - g.x, y - g.y) > 3) s.points.push(point(x, y))
      else return
      redraw()
    }
    g.x = x
    g.y = y
  }
  function release(e) {
    const s = session,
      g = s?.grab
    if (!g || e.pointerId !== g.pointer) return
    s.grab = null
    if (g.type === 'pan' || g.type === 'rotate') return
    if (e.type === 'pointercancel') {
      s.points = g.before
      s.closed = g.wasClosed
      update()
      return
    }
    if (g.type === 'line' && g.moved) {
      const pts = simplify(s.points.slice(g.before.length), Math.max(0.35, 2.4 / v.unit))
      s.points = g.before.concat(pts)
      if (s.points.length > 3 && dist(xy(s.points[0]), xy(s.points.at(-1))) < 10) s.points.pop()
      if (s.points.length >= 3) return seal()
    }
    if (g.type === 'node' && g.moved && s.closed) return update(0)
    hint()
    draw()
  }
  surface.onpointerup = surface.onpointercancel = surface.onlostpointercapture = release
  surface.ondblclick = seal
  $('All').onclick = () => {
    session.points = entireMap(session.map)
    session.closed = true
    update(0)
    camera(true, true)
  }
  $('Redraw').onclick = reset
  $('Back').onclick = () => {
    if (!session.points.length) return
    session.closed = false
    session.points.pop()
    session.hover = null
    update()
    if (!v.planning) camera(true, true)
  }
  $('Seal').onclick = seal
  $('Close').onclick = () => close()
  $('Apply').onclick = () => close(true)
  $('Shuffle').onclick = () => {
    session.seed++
    update(0)
  }
  $('Settings').oninput = (e) => update(e.target.tagName === 'SELECT' ? 0 : 105)
  $('ResetDoors').onclick = () => {
    session.fronts = {}
    update(0)
  }
  $('Arrows').onclick = () => {
    $('Arrows').setAttribute('aria-pressed', String($('Arrows').getAttribute('aria-pressed') !== 'true'))
    hint()
    draw()
  }
  $('Plan').onclick = () => camera(true, true)
  $('Orbit').onclick = () => camera(false)
  $('Fit').onclick = () => camera(v.planning)
  $('In').onclick = () => v.magnify(1.25)
  $('Out').onclick = () => v.magnify(0.8)
  document.getElementById('world').addEventListener('draw', () => {
    if (session) redraw()
  })
  window.addEventListener(
    'keydown',
    (e) => {
      if (!session) return
      e.stopImmediatePropagation()
      if (e.key === 'Escape') {
        e.preventDefault()
        close()
      } else if (e.key === 'Enter' && !session.closed && session.points.length >= 3) {
        e.preventDefault()
        seal()
      } else if (e.key === 'Backspace' || (e.ctrlKey && e.code === 'KeyZ')) {
        e.preventDefault()
        $('Back').click()
      }
    },
    true,
  )
  return {
    open,
    close,
    get active() {
      return !!session
    },
  }
}
