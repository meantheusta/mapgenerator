import { surfaces, sculpt } from './sculpt.js'
const pathTool = (id) => ['path', 'erasePath'].includes(id)
const options = [
  ['path', 'Проложить', 'Рисовать дорожку', 'M5 21c-6-10 15-10 9-18M11 21c-6-10 15-10 9-18'],
  ['erasePath', 'Стереть', 'Стереть дорожку', 'm3 13 10-10 8 8-10 10H8l-5-5zM8 9l8 8M9 21h12'],
  [
    'move',
    'Сдвиг',
    'Переместить план',
    'M12 2v20M2 12h20M8 6l4-4 4 4M8 18l4 4 4-4M6 8l-4 4 4 4M18 8l4 4-4 4',
  ],
  ['raise', 'Поднять', 'Поднять грунт', 'M2 20h5v-6h10v6h5M12 11V2M8 6l4-4 4 4'],
  ['lower', 'Опустить', 'Опустить грунт', 'M2 14h5v6h10v-6h5M12 2v10M8 8l4 4 4-4'],
  [
    'level',
    'Уровень',
    'Выровнять по высоте Y или по первому блоку',
    'M2 16h20M4 20h16M12 2v10M8 8l4 4 4-4',
  ],
  ['smooth', 'Сгладить', 'Сгладить соседние высоты', 'M2 16c3 0 4-9 10-9s6 9 10 9M3 20h18'],
  ['paint', 'Покрытие', 'Заменить верхний блок', 'M3 12l9-8 9 8-9 7-9-7ZM5 17l7 5 7-5M8 8l8 7'],
  [
    'clear',
    'Очистить',
    'Убрать растительность над грунтом',
    'M15 10l6-7M3 18l7-9 6 6-5 6H5l-2-3ZM8 20l2-3M15 21h7',
  ],
  [
    'restore',
    'Вернуть',
    'Восстановить исходные блоки участка',
    'M3 4v6h6M3 10a9 9 0 1 1 1 7M12 7v5l3 2',
  ],
]
export function terrainTools(redraw, changed) {
  const $ = (s) => document.querySelector(s)
  const radius = $('#landRadius'),
    level = $('#landLevel'),
    material = $('#landMaterial')
  let editor,
    tool = 'move',
    t
  for (const [id, title, hint, d] of options) {
    const b = document.createElement('button')
    b.dataset.brush = id
    b.title = hint
    b.setAttribute('aria-label', title)
    b.innerHTML = '<svg viewBox="0 0 24 24"><path d="' + d + '"/></svg>' + title
    b.onclick = () => choose(id)
    $(pathTool(id) ? '#pathTools' : '#landTools').append(b)
  }
  function choose(id) {
    const track = pathTool(id)
    if (track !== pathTool(tool)) {
      const key = track ? 'earth' : 'path'
      radius.dataset[key] = radius.value
      radius.value = radius.dataset[track ? 'path' : 'earth'] ?? (track ? '1' : '2')
      radius.oninput()
    }
    tool = id
    $('#pathTools').hidden = !track
    $('#landTools').hidden = track
    $('#pathMat').hidden = id !== 'path'
    $('#brushLabel').textContent = track ? 'Ширина' : 'Кисть'
    for (const b of document.querySelectorAll('[data-brush]'))
      b.setAttribute('aria-pressed', b.dataset.brush === id)
    $('#brushHint').hidden = id !== 'move'
    $('#brushRange').hidden = id === 'move'
    $('#brushLevel').hidden = id !== 'level'
    $('#brushGain').hidden = !['raise', 'lower'].includes(id)
    $('#brushMat').hidden = id !== 'paint'
    changed(id)
    refresh()
  }
  function refresh() {
    $('#landUndo').disabled = !editor?.canUndo
    $('#landRedo').disabled = !editor?.canRedo
    $('#landReset').disabled = !t?.edits.size
    if (!$('#landEarth').hidden) {
      $('#undo').disabled = !editor?.canUndo
      $('#redo').disabled = !editor?.canRedo
    }
    const status = $('#brushStatus')
    status.hidden = !t?.edits.size && tool === 'move'
    const hint =
      tool === 'path'
        ? 'Ведите по земле. Дом, поставленный на дорожке, получит сквозной проход.'
        : tool === 'erasePath'
          ? 'Стирает ручные дорожки. Автотропы отключаются в «Стройке».'
          : tool === 'level'
            ? 'Пустое Y берёт высоту начала мазка. Shift + клик копирует высоту.'
            : tool === 'move'
              ? 'Тяните по земле или двигайте план стрелками.'
              : 'ПКМ вращает камеру. Колесо меняет масштаб.'
    status.textContent = (t?.edits.size ? 'Изменено столбцов — ' + t.edits.size + '. ' : '') + hint
  }
  for (const [k, [name]] of Object.entries(surfaces)) material.add(new Option(name, k))
  material.onchange = () => {
    $('#brushMat i').style.background = surfaces[material.value][1]
  }
  material.onchange()
  radius.oninput = () => ($('#brushSize').textContent = String(2 * Number(radius.value) + 1))
  for (const op of ['Undo', 'Redo', 'Reset'])
    $('#land' + op).onclick = () => {
      editor?.[op.toLowerCase()]()
      refresh()
      redraw()
    }
  window.addEventListener(
    'keydown',
    (e) => {
      if ($('#landEarth').hidden || !document.body.classList.contains('landWorld')) return
      if ((e.ctrlKey || e.metaKey) && ['KeyZ', 'KeyY'].includes(e.code) && e.target !== level) {
        e.preventDefault()
        e.stopPropagation()
        $(e.shiftKey || e.code === 'KeyY' ? '#landRedo' : '#landUndo').click()
      }
    },
    true,
  )

  return {
    choose,
    refresh,
    setup(terrain) {
      t = terrain
      editor = sculpt(t)
      level.value = ''
      level.min = t.min[1]
      level.max = t.min[1] + t.h + 63
      choose('raise')
    },
    get tool() {
      return tool
    },
    get radius() {
      return Number(radius.value)
    },
    start(u, v, pick) {
      const y = t.ground[u + v * t.w]
      if (y < 0) return false
      if (pick && !pathTool(tool)) {
        choose('level')
        level.value = String(y + t.min[1])
        return false
      }
      const target =
        level.value === ''
          ? y
          : Math.min(t.h + 63, Math.max(0, Math.round(Number(level.value)) - t.min[1]))
      editor.begin(u, v, {
        tool,
        radius: Number(radius.value),
        amount: Number($('#landGain').value),
        level: target,
        material: tool === 'path' ? $('#pathMaterial').value : material.value,
      })
      return true
    },
    move(u, v) {
      editor.move(u, v)
    },
    finish() {
      editor.end()
      refresh()
      redraw()
    },
  }
}
