import { buildings } from './buildings.js'
import cards from './building-cards.js'

export function gallery(load, download, place, manual) {
  const dialog = document.querySelector('#library')
  const grid = dialog.querySelector('#buildingGrid')
  const filters = dialog.querySelector('#buildingFilters')
  const format = new Intl.NumberFormat('ru-RU')
  const categories = ['Все', ...new Set(Object.values(buildings).map((b) => b.group))]
  dialog.querySelector('#closeBuildings').onclick = () => dialog.close()
  dialog.onclick = (e) => {
    if (e.target !== dialog) return
    const r = dialog.getBoundingClientRect()
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      dialog.close()
  }
  function filter(group) {
    for (const b of filters.children) b.setAttribute('aria-pressed', group === b.textContent)
    for (const card of grid.children)
      card.hidden = group !== 'Все' && buildings[card.dataset.name].group !== group
    grid.scrollTop = 0
  }
  function create() {
    for (const group of categories) {
      const b = document.createElement('button')
      b.textContent = group
      b.onclick = () => filter(group)
      filters.append(b)
    }
    for (const [name, { title, description }] of Object.entries(buildings)) {
      const [url, w, h, d, count] = cards[name]
      const card = document.createElement('article')
      card.dataset.name = name
      card.innerHTML = `
       <button class="buildingPreview" aria-label="Поставить · ${title}">
        <img alt="" src="${url}" width="432" height="328"/>
        <span><strong>${title}</strong>
        <small title="Ширина × высота × длина">${w} × ${h} × ${d} <b>·</b> ${format.format(count)} бл.</small></span>
       </button>
       <p>${description}</p>
       <div><button class="place">Поставить</button><button class="manual">Строить самому</button>
       <button class="primary" title="Заменить текущий проект">Открыть отдельно</button>
       <button class="scheme" aria-label="Скачать ${title} в формате .schem"><svg viewBox="0 0 24 24"><path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/></svg>.schem</button></div>`
      const [image, put, build, edit, save] = card.querySelectorAll('button')
      image.onclick = put.onclick = () => {
        dialog.close()
        place(name)
      }
      build.onclick = () => {
        dialog.close()
        manual(name)
      }
      edit.onclick = () => {
        dialog.close()
        load(name)
      }
      save.onclick = async () => {
        const initial = save.innerHTML
        save.disabled = true
        save.textContent = 'Сборка…'
        try {
          await download(name)
          save.innerHTML = initial
        } catch (err) {
          console.error(err)
          save.textContent = 'Повторить'
        } finally {
          save.disabled = false
        }
      }
      grid.append(card)
    }
    filter('Все')
  }
  return () => {
    if (!grid.children.length) create()
    dialog.showModal()
  }
}
