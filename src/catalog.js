import { packIndex } from './surfaces.js'
import { styleCamera } from './style-camera.js'
import { traditions } from './traditions.js'
import { raster } from './view.js'
import { cluster } from './town.js'
import { styleNames, variants } from './styles.js'

// Preview and apply the exact same lots, retaining rooms, staircase directions
// and the goods at an existing shop. A new theme replaces old facade overrides.
export function styleLots(lots, key, look, variant, scope) {
  const sample = scope === 'new' || key < 0
  const keys = sample ? [112] : scope === 'all' ? Object.keys(lots) : cluster(lots, key)
  const result = {}
  for (const k of keys) {
    const lot = sample ? { h: 2 } : lots[k]
    const custom = variant ? { variant } : {}
    if (lot.custom?.shop) Object.assign(custom, { shop: lot.custom.shop, stall: 1 })
    if (lot.custom?.foundation) custom.foundation = lot.custom.foundation
    if (lot.custom?.stairStyle) custom.stairStyle = lot.custom.stairStyle
    result[k] = { ...lot, look, custom }
  }
  return result
}

// Build the user's actual footprint in a separate worker. Only the current
// selection can update the preview. Neither the undo stack nor autosave is touched.
export function showroom(makeWorker) {
  const $ = (q) => document.querySelector(q),
    dialog = $('#catalog')
  const canvas = $('#styleRender'),
    ctx = canvas.getContext('2d')
  let worker,
    geodata,
    ticket = 0,
    turn = 0,
    timer,
    pending,
    busy = false
  function render() {
    if (!geodata) return
    const { positions: p, colors, indices, uv } = geodata
    const camera = styleCamera(p, canvas.width / canvas.height, 0.49 + (turn * Math.PI) / 2)
    raster(
      ctx,
      camera,
      {
        attributes: { position: { array: p }, color: { array: colors }, uv: { array: uv } },
        index: { array: indices },
      },
      0,
    )
    if (!pending && !busy) canvas.dataset.ready = 'true'
  }
  function send() {
    if (!pending || !worker || busy) return
    const message = pending
    pending = null
    busy = true
    worker.postMessage({ ...message, pack: packIndex() })
  }
  function refresh(state, key, look, variant) {
    const newBuild = key < 0 || $('#scope').value === 'new'
    const scope = $('#scope').value
    const lots = styleLots(state.lots, key, look, variant, scope)
    $('#styleFeatures').textContent = traditions[look].title
    $('#styleTitle').textContent = styleNames[look]
    $('#styleSubtitle').textContent =
      variants[variant] + (newBuild ? ' · Образец' : ' · Секций ' + Object.keys(lots).length)
    $('#useStyle').textContent = newBuild
      ? 'Для новых домов'
      : scope === 'all'
        ? 'Ко всем домам'
        : 'Применить'
    if (!worker) {
      worker = makeWorker()
      worker.onmessage = ({ data }) => {
        busy = false
        if (data.ticket === ticket) {
          geodata = data.geo
          render()
        }
        send()
      }
      worker.onerror = () => {
        clear()
        $('#styleSubtitle').textContent = 'Предпросмотр недоступен'
      }
    }
    delete canvas.dataset.ready
    clearTimeout(timer)
    pending = { state: { seed: state.seed, lots }, ticket: ++ticket, preview: true }
    timer = setTimeout(send, 50)
  }
  function clear() {
    clearTimeout(timer)
    worker?.terminate()
    busy = false
    worker = geodata = pending = null
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    delete canvas.dataset.ready
    turn = 0
    cancelAnimationFrame(frame)
    frame = 0
    drag = null
  }
  let drag,
    frame = 0
  canvas.onpointerdown = (e) => {
    if (!e.isPrimary || e.button !== 0) return
    canvas.setPointerCapture(e.pointerId)
    drag = { turn, x: e.clientX }
  }
  canvas.onpointermove = (e) => {
    if (!drag || !canvas.hasPointerCapture(e.pointerId)) return
    turn = drag.turn + ((e.clientX - drag.x) * 3) / canvas.clientWidth
    if (!frame)
      frame = requestAnimationFrame(() => {
        frame = 0
        render()
      })
  }
  canvas.onlostpointercapture = () => {
    drag = null
  }
  $('#turnLeft').onclick = () => {
    turn--
    render()
  }
  $('#turnRight').onclick = () => {
    turn++
    render()
  }
  dialog.addEventListener('close', clear)
  return refresh
}

// Build catalog cards on demand with the same atlas and species choices as
// the house. Keep at most one thumbnail request in flight on small screens.
export function thumbnailQueue(makeWorker, buttons, defaultSheet) {
  let worker,
    epoch = 0
  const queue = new Set()
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        const el = entry.target
        if (entry.isIntersecting && !el.dataset.painted) queue.add(el)
        else queue.delete(el)
      }
      start()
    },
    { root: document.getElementById('cards'), rootMargin: '96px' },
  )
  function reset() {
    epoch++
    worker?.terminate()
    worker = null
    queue.clear()
    observer.disconnect()
    buttons.forEach((card, i) => {
      delete card.dataset.painted
      card.style.backgroundImage = packIndex() ? 'none' : 'url(' + defaultSheet + ')'
      card.style.backgroundPosition = 'center ' + (i * 100) / (buttons.length - 1) + '%'
      if (packIndex()) observer.observe(card)
    })
  }
  function start() {
    if (!queue.size || worker || !packIndex()) return
    const ticket = epoch
    worker = makeWorker()
    const canvas = document.createElement('canvas')
    canvas.width = 180
    canvas.height = 162
    const ctx = canvas.getContext('2d')
    function next() {
      const el = queue.values().next().value
      if (!el) {
        worker.terminate()
        worker = null
        return
      }
      queue.delete(el)
      const look = buttons.indexOf(el)
      const state = { seed: 42716, lots: { 112: { look, custom: {}, h: 2 } } }
      worker.onmessage = ({ data: { geo } }) => {
        if (ticket !== epoch) return
        const { positions: p, colors, indices, uv } = geo
        const camera = styleCamera(p, canvas.width / canvas.height)
        raster(
          ctx,
          camera,
          {
            attributes: { position: { array: p }, color: { array: colors }, uv: { array: uv } },
            index: { array: indices },
          },
          0,
        )
        el.style.backgroundImage = 'url(' + canvas.toDataURL() + ')'
        el.dataset.painted = 'true'
        queue.delete(el)
        observer.unobserve(el)
        next()
      }
      worker.onerror = () => {
        worker?.terminate()
        worker = null
      }
      worker.postMessage({ state, pack: packIndex(), preview: true, ticket })
    }
    next()
  }
  reset()
  return reset
}
