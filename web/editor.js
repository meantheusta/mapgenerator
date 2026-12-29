import { api } from './api.js'
const $ = (s) => document.querySelector(s)
const param = new URLSearchParams(location.search)
const id = param.get('project'),
  model = param.get('model'),
  shared = param.get('shared')
let draft = param.get('draft'),
  user,
  record,
  saveTimer,
  busy = false,
  changed = false,
  conflict = false,
  again = false,
  leaving = false,
  session
const save = $('#accountSave'),
  label = $('#accountTitle')
function capture() {
  try {
    const src = $('#world'),
      out = document.createElement('canvas')
    out.width = 436
    out.height = 306
    const ctx = out.getContext('2d'),
      s = Math.min(src.width / out.width, src.height / out.height)
    ctx.fillStyle = '#e7eee8'
    ctx.fillRect(0, 0, out.width, out.height)
    ctx.drawImage(
      src,
      (src.width - out.width * s) / 2,
      (src.height - out.height * s) / 2,
      out.width * s,
      out.height * s,
      0,
      0,
      out.width,
      out.height,
    )
    const value = out.toDataURL('image/webp', 0.73)
    if (value.startsWith('data:image/webp;') && value.length < 180000) return value
  } catch {}
}
function status(text) {
  $('#autosave').textContent = text
  save.title = text
}
function local() {
  if (!draft)
    draft = Array.from(crypto.getRandomValues(new Uint32Array(4)), (x) => x.toString(16)).join('')
  localStorage.setItem(
    'atlas-draft-' + draft,
    JSON.stringify({
      title: record.title,
      state: session.current(),
      thumbnail: capture(),
      updated: Date.now(),
    }),
  )
  history.replaceState(null, '', '/editor?draft=' + draft)
}
async function persist(manual = false) {
  if (!session.current) return
  if (busy) {
    again = true
    return
  }
  if (!manual && !changed) return
  clearTimeout(saveTimer)
  busy = true
  save.disabled = true
  try {
    const state = session.current(),
      payload = { state, thumbnail: capture(), title: record.title }
    changed = false
    if ((!id && !manual) || !user) {
      local()
      status('Сохранено в этом браузере')
      if (manual && !user) {
        if (confirm('Копия сохранена в браузере. Войти, чтобы сохранить проект в аккаунте?')) {
          leaving = true
          location.assign('/?login=1&return=' + encodeURIComponent(location.pathname + location.search))
        }
      }
      return
    }
    if (conflict && !manual) return
    status('Сохраняем…')
    if (id && !conflict) {
      const res = await api('projects/' + id, 'PATCH', { ...payload, revision: record.revision })
      record.revision = res.revision
      status('Сохранено в аккаунте')
      if (manual) session.notify('Проект сохранён')
    } else {
      const title = prompt('Название проекта', record.title + (conflict ? ' · копия' : ''))
      if (!title?.trim()) {
        if (id) {
          changed = true
          status('Есть изменения')
        } else {
          local()
          status('Сохранено в браузере')
        }
        return
      }
      const res = await api('projects', 'POST', { ...payload, title: title.trim() })
      if (draft) localStorage.removeItem('atlas-draft-' + draft)
      leaving = true
      location.replace('/editor?project=' + res.id)
    }
  } catch (err) {
    changed = true
    if (err.status === 409) {
      conflict = true
      save.textContent = 'Сохранить копию'
    }
    status(err.message)
    session.notify(err.message)
  } finally {
    busy = false
    save.disabled = false
    if (again && !leaving) {
      again = false
      persist()
    }
  }
}
async function start() {
  const ctx = await api('bootstrap')
  user = ctx.user
  if (id && !user) {
    location.replace('/?login=1&return=' + encodeURIComponent(location.pathname + location.search))
    return
  }
  if (id) record = await api('projects/' + encodeURIComponent(id))
  else if (shared) record = await api('shared/' + encodeURIComponent(shared))
  else if (model) record = await api('catalog/' + encodeURIComponent(model))
  else if (draft) record = JSON.parse(localStorage.getItem('atlas-draft-' + draft))
  else record = { title: 'Новый проект', state: { version: 1, seed: 42716, lots: {} } }
  if (!record?.state) throw Error('Проект не найден')
  label.textContent = record.title
  document.title = record.title + ' · Voxel Atlas'
  save.textContent = id ? 'Сохранить' : shared ? 'Сохранить копию' : 'В аккаунт'
  const button = $('#menuSave')
  button.textContent = id ? 'Сохранить в аккаунте' : 'Сохранить копию в аккаунте'
  save.onclick = button.onclick = () => persist(true)
  const slot = id ? 'account-' + user.id + '-' + id : draft || 'view'
  session = window.atlasSession = {
    state: record.state,
    slot,
    change() {
      changed = true
      status('Есть изменения')
      clearTimeout(saveTimer)
      if (!conflict) saveTimer = setTimeout(() => persist(), 1050)
    },
  }
  await import('/assets/studio.js')
  if (!session.current) throw Error('Редактор не запустился')
  status(id ? 'Автосохранение в аккаунте' : 'Автосохранение в браузере')
  if (!id && !model && !shared && !draft) local()
  addEventListener('beforeunload', (e) => {
    if (!leaving && (changed || busy)) {
      e.preventDefault()
      e.returnValue = ''
    }
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && changed && !busy && !conflict) persist()
  })
  $('#atlasHome').onclick = async (e) => {
    if (e.ctrlKey || e.metaKey) return
    e.preventDefault()
    while (busy) await new Promise((r) => setTimeout(r, 60))
    if (changed && !conflict) await persist()
    if (!busy && !changed) location.assign('/projects')
  }
}
start().catch((e) => {
  const msg = document.createElement('div')
  msg.className = 'atlasError'
  msg.textContent = e.message
  const a = document.createElement('a')
  a.href = '/projects'
  a.textContent = 'Вернуться в проекты'
  msg.append(a)
  document.body.replaceChildren(msg)
})
