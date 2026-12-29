import { makeTiles, sampleTile } from './surfaces.js'
import { textiles, flooring } from './rooms.js'

export function decorPanel(onChange, applyFloor) {
  const $ = (q) => document.querySelector(q)
  const panel = $('#finishPanel')
  function show(open) {
    panel.hidden = !open
    $('#decor').setAttribute('aria-expanded', open)
  }
  $('#decor').onclick = () => show(panel.hidden)
  $('#closeFinish').onclick = () => show(false)
  $('#resetFinish').onclick = () => onChange({ flooring: 0, textiles: 0 })
  $('#allFinish').onclick = applyFloor
  let tiles = makeTiles()
  function sample([, color, id], index) {
    const sw = document.createElement('canvas')
    sw.width = sw.height = 32
    const c = sw.getContext('2d')
    const tile = sampleTile(tiles, id, color)
    const alt = index === 7 ? sampleTile(tiles, 58, color) : tile
    for (const x of [0, 16]) for (const y of [0, 16]) c.drawImage(x === y ? tile : alt, x, y)
    return sw
  }
  const sets = { textiles, flooring }
  for (const [name, items] of Object.entries(sets)) {
    const row = $('#' + name)
    items.forEach((v, i) => {
      const b = document.createElement('button')
      b.title = v[0]
      b.setAttribute('aria-label', v[0])
      b.dataset.value = i
      if (!i) {
        b.classList.add('autoMat')
        b.textContent = 'А'
      } else if (name === 'flooring') b.append(sample(v, i))
      else b.style.background = '#' + v[1]
      b.onclick = () => onChange({ [name]: i })
      row.append(b)
    })
  }
  document.addEventListener('pointerdown', (e) => {
    if (!panel.hidden && !e.target.closest('#finishPanel,#roomPanel,.history')) show(false)
  })
  return {
    hide: () => show(false),
    refresh() {
      tiles = makeTiles()
      for (const b of document.querySelectorAll('#flooring button[data-value]')) {
        const i = +b.dataset.value
        if (i) b.replaceChildren(sample(flooring[i], i))
      }
    },
    sync(lot, level, count) {
      for (const [name, items] of Object.entries(sets)) {
        const active = lot[name]?.[level] || 0
        $('#' + name + 'Name').textContent = items[active][0]
        Array.from($('#' + name).children).forEach((el, i) =>
          el.setAttribute('aria-pressed', active === i),
        )
      }
      $('#allFinish').disabled = count < 2
      $('#resetFinish').disabled = !lot.textiles?.[level] && !lot.flooring?.[level]
    },
  }
}
