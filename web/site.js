import { api, escapeHtml as esc } from './api.js'
import {
  createIcons,
  Plus,
  UserRound,
  Box,
  Bookmark,
  Search,
  X,
  ArrowUpRight,
  Download,
  Heart,
  ArrowRight,
  ChevronDown,
  LogOut,
  Copy,
  Share2,
  Trash2,
  PenLine,
  MoreHorizontal,
  Lock,
  Blocks,
  Upload,
  Layers,
  FolderOpen,
  UserCog,
  Check,
  Move3d,
  Monitor,
  LayoutGrid,
  Rows3,
  Star,
  Settings2,
  Users,
  BookOpen,
  History,
  Map,
  ChevronLeft,
  ChevronRight,
} from 'lucide'
const icons = {
  Plus,
  UserRound,
  Box,
  Bookmark,
  Search,
  X,
  ArrowUpRight,
  Download,
  Heart,
  ArrowRight,
  ChevronDown,
  LogOut,
  Copy,
  Share2,
  Trash2,
  PenLine,
  MoreHorizontal,
  Lock,
  Blocks,
  Upload,
  Layers,
  FolderOpen,
  UserCog,
  Check,
  Move3d,
  Monitor,
  LayoutGrid,
  Rows3,
  Star,
  Settings2,
  Users,
  BookOpen,
  History,
  Map,
  ChevronLeft,
  ChevronRight,
}
const $ = (s) => document.querySelector(s),
  all = (s) => [...document.querySelectorAll(s)]
const icon = (n) => '<i data-lucide="' + n + '"></i>'
const draw = () => createIcons({ icons })
const el = $('#main'),
  dialog = $('#dialog'),
  content = $('#content')
const url = new URL(location.href),
  page = url.pathname.slice(1) || 'catalog'
const fmt = (n) => n.toLocaleString('ru-RU')
const date = (v) =>
  new Date(v).toLocaleString('ru-RU', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
const act = (a, label, i = '', css = '', id = '') =>
  '<button type="button" class="' +
  css +
  '" data-act="' +
  a +
  '" data-id="' +
  esc(id) +
  '">' +
  (i ? icon(i) : '') +
  esc(label) +
  '</button>'
const field = (name, label, value = '', type = 'text', extra = '') =>
  '<label>' +
  label +
  '<input type="' +
  type +
  '" name="' +
  name +
  '" value="' +
  esc(value) +
  '" required ' +
  extra +
  '></label>'
const submit = (label) => '<button class="primary" type="submit">' + label + '</button>'
const art = (id) => '/assets/art/' + encodeURIComponent(id) + '.webp'
const storage = {
  get(key, def) {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? def
    } catch {
      return def
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value))
      return true
    } catch {
      return false
    }
  },
}
let ctx,
  user,
  items,
  projects = [],
  favorites,
  admin,
  activeTab = 'users',
  toastTimer
function toast(msg) {
  clearTimeout(toastTimer)
  $('#toast').hidden = false
  $('#toast').textContent = msg
  toastTimer = setTimeout(() => ($('#toast').hidden = true), 3800)
}
function popup(html, handler, wide = false) {
  dialog.className = wide ? 'wide' : ''
  content.innerHTML = html + '<p id="error" role="alert"></p>'
  draw()
  const form = content.querySelector('form')
  if (form && handler)
    form.onsubmit = async (e) => {
      e.preventDefault()
      const b = form.querySelector('[type=submit]')
      b.disabled = true
      try {
        await handler(Object.fromEntries(new FormData(form)))
      } catch (err) {
        $('#error').textContent = err.message
      } finally {
        b.disabled = false
      }
    }
  if (!dialog.open) dialog.showModal()
  const input = content.querySelector('input:not([type=hidden])')
  if (input) {
    input.focus()
    input.select?.()
  }
}
$('#close').innerHTML = icon('x')
$('#close').onclick = () => dialog.close()
dialog.onclick = (e) => {
  if (e.target === dialog && e.clientX !== 0) {
    const d = dialog.getBoundingClientRect()
    if (e.clientX < d.left || e.clientX > d.right || e.clientY < d.top || e.clientY > d.bottom)
      dialog.close()
  }
}
function heading(title, tail = '') {
  document.title = title + ' · Voxel Atlas'
  return '<div class="heading"><h1>' + title + '</h1>' + tail + '</div>'
}
function empty(head, msg, btn) {
  return '<div class="empty"><h2>' + esc(head) + '</h2><p>' + esc(msg) + '</p>' + btn + '</div>'
}
function header() {
  const nav = [
    ['catalog', 'Каталог'],
    ['projects', 'Мои проекты'],
    ['favorites', 'Избранное'],
    ['help', 'Справка'],
  ]
  if (user?.role === 'admin') nav.push(['admin', 'Управление'])
  $('#nav').innerHTML = nav
    .map(
      ([key, title]) =>
        '<a href="/' +
        (key === 'catalog' ? '' : key) +
        '" ' +
        (page === key ? 'aria-current="page"' : '') +
        '>' +
        title +
        '</a>',
    )
    .join('')
  $('#profile').innerHTML = user
    ? '<b class="avatar">' +
      esc(user.name.slice(0, 1).toUpperCase()) +
      '</b><span>' +
      esc(user.name) +
      '</span>'
    : icon('user-round') + '<span>Войти</span>'
  $('#profile').ariaLabel = user ? 'Мой аккаунт' : 'Войти'
  $('#profile').onclick = () => (user ? location.assign('/account') : auth(false))
}
function auth(create) {
  const label = create ? 'Создать аккаунт' : 'Войти'
  popup(
    '<h2>' +
      (create ? 'Регистрация' : 'Вход в Voxel Atlas') +
      '</h2><form>' +
      (create ? field('name', 'Имя', '', 'text', 'maxlength="50" autocomplete="nickname"') : '') +
      field('email', 'Электронная почта', '', 'email', 'autocomplete="username" maxlength="200"') +
      field(
        'password',
        create ? 'Пароль, от 10 символов' : 'Пароль',
        '',
        'password',
        'maxlength="128" autocomplete="' + (create ? 'new-password' : 'current-password') + '"',
      ) +
      submit(label) +
      '</form>' +
      (ctx.registration
        ? act(
            create ? 'login' : 'register',
            create ? 'Уже есть аккаунт? Войти' : 'Создать аккаунт',
            '',
            'subtle block',
          )
        : '<p>Регистрация закрыта.</p>'),
    async (data) => {
      await api('auth/' + (create ? 'register' : 'login'), 'POST', data)
      const marks = storage.get('atlas-favorites', [])
      if (Array.isArray(marks) && marks.length) {
        const imported = await Promise.allSettled(
          marks
            .filter((m) => items.some((i) => i.id === m))
            .map((id) => api('favorites/' + id, 'PUT', { active: true })),
        )
        if (imported.every((x) => x.status === 'fulfilled')) storage.set('atlas-favorites', [])
      }
      const back = url.searchParams.get('return')
      location.replace(back && /^\/editor(\?|$)/.test(back) ? back : location.pathname)
    },
  )
}
const newId = () =>
  crypto.randomUUID?.() ||
  Array.from(crypto.getRandomValues(new Uint32Array(4)), (v) => v.toString(16)).join('')
function newProject() {
  popup(
    '<h2>Новый проект</h2><form>' +
      field('title', 'Название', 'Моя постройка', 'text', 'maxlength="80"') +
      '<label>Начать с<select name="base"><option value="">Чистое поле</option>' +
      items.map((i) => '<option value="' + i.id + '">' + esc(i.title) + '</option>').join('') +
      '</select></label>' +
      (user
        ? ''
        : '<p>Проект сохранится в этом браузере. После входа можно перенести его в аккаунт.</p>') +
      submit('Открыть редактор') +
      '</form>' +
      act('import', 'Загрузить JSON', 'upload', 'subtle block'),
    async (d) => {
      const state = d.base
        ? (await api('catalog/' + d.base)).state
        : { version: 1, seed: Math.trunc(Math.random() * 1e8), lots: {} }
      await createProject(d.title, state)
    },
  )
}
async function createProject(title, state) {
  if (!title.trim()) throw Error('Введите название проекта')
  if (user) {
    const out = await api('projects', 'POST', { title, state })
    location.assign('/editor?project=' + out.id)
  } else {
    const id = newId()
    if (!storage.set('atlas-draft-' + id, { title, state, updated: Date.now() }))
      throw Error('Недостаточно места в браузере')
    location.assign('/editor?draft=' + id)
  }
}
const order = [
  'bakery',
  'copper',
  'gables',
  'sunCourt',
  'crossing',
  'florist',
  'hillsideHouse',
  'tavern',
  'lodge',
  'citadel',
  'observatory',
  'forge',
  'archway',
  'cornerShop',
]
const tones = ['wheat', 'blue', 'sage', 'sand', 'sage', 'peach', 'blue', 'wheat']
const rank = (id) =>
  order.includes(id) ? order.indexOf(id) : order.length + items.findIndex((x) => x.id === id)
function meta(x) {
  return (
    '<span>' +
    icon('box') +
    x.dims.join(' × ') +
    '</span><span>' +
    icon('blocks') +
    fmt(x.count) +
    ' бл.</span>'
  )
}
function saveBtn(x) {
  const on = favorites.has(x.id)
  return (
    '<button class="mark icon" data-act="favorite" data-id="' +
    x.id +
    '" aria-label="' +
    (on ? 'Убрать из избранного' : 'В избранное') +
    ' · ' +
    esc(x.title) +
    '" aria-pressed="' +
    on +
    '">' +
    icon('bookmark') +
    '</button>'
  )
}
function modelCard(x, index) {
  return (
    '<article class="card"><a class="tile" href="/editor?model=' +
    x.id +
    '" data-act="detail" data-id="' +
    x.id +
    '"><div class="preview ' +
    tones[rank(x.id) % 8] +
    '"><img src="' +
    art(x.id) +
    '" alt="" ' +
    (index >= 8 ? 'loading="lazy"' : '') +
    '></div><div class="caption"><h3>' +
    esc(x.title) +
    '</h3><div class="meta">' +
    meta(x) +
    '</div></div></a>' +
    saveBtn(x) +
    '</article>'
  )
}
function detail(x) {
  popup(
    '<div class="preview big ' +
      tones[rank(x.id) % 8] +
      '"><img src="' +
      art(x.id) +
      '" alt=""></div><p class="eyebrow">' +
      esc(x.group) +
      '</p><h2>' +
      esc(x.title) +
      '</h2><div class="meta">' +
      meta(x) +
      '</div><p>' +
      esc(x.description) +
      '</p><div class="row"><a class="primary" href="/editor?model=' +
      x.id +
      '">Открыть в редакторе' +
      icon('arrow-up-right') +
      '</a><a class="outline" href="/api/catalog/' +
      x.id +
      '/schem" download>' +
      icon('download') +
      ' .schem</a>' +
      saveBtn(x) +
      '</div>',
    null,
    true,
  )
}
function hero() {
  const model = items.find((x) => x.id === ctx.featured) || items[0]
  if (!model) return ''
  const cover = model.id === 'coast'
  return (
    '<section class="hero ' +
    (cover ? 'coast' : 'alt') +
    '"><img class="heroArt" alt="" fetchpriority="high" src="' +
    art(cover ? 'cover' : model.id) +
    '"><div class="heroText"><div class="eyebrow">' +
    icon('star') +
    'Выбор редакции</div><h1>' +
    esc(model.title) +
    '</h1><div class="meta">' +
    meta(model) +
    '</div><div class="row"><a class="primary" href="/editor?model=' +
    model.id +
    '">Открыть в редакторе' +
    icon('arrow-up-right') +
    '</a><a class="outline" href="/api/catalog/' +
    model.id +
    '/schem" download>' +
    icon('download') +
    ' .schem</a></div></div></section>'
  )
}
function listing(only) {
  const groupNames = ['Все', 'Жильё', 'Торговля', 'Ремёсла', 'Пустыня', 'Поселения']
  const collection = items.filter((i) => !only || favorites.has(i.id))
  let group = 'Все',
    list = storage.get('atlas-list', false)
  if (only && !collection.length) {
    el.innerHTML =
      heading('Избранное') +
      empty(
        'Здесь пока пусто',
        'Нажмите на закладку рядом с постройкой, чтобы сохранить её.',
        '<a class="primary" href="/">В каталог</a>',
      )
    return
  }
  el.innerHTML =
    (only ? '' : hero()) +
    '<section class="listing"><div class="heading"><h' +
    (only ? '1' : '2') +
    '>' +
    (only ? 'Избранное' : 'Каталог построек') +
    ' <span id="count">' +
    collection.length +
    '</span></h' +
    (only ? '1' : '2') +
    '><div class="filters"><label class="search">' +
    icon('search') +
    '<input type="search" id="search" placeholder="Поиск по названию" aria-label="Поиск по названию"></label><div class="order"><select id="sort" aria-label="Сортировка"><option value="default">Рекомендуемые</option><option value="popular">По скачиваниям</option><option value="size">Меньше блоков</option><option value="desc">Больше блоков</option><option value="alpha">По названию</option></select>' +
    icon('chevron-down') +
    '</div></div></div><div class="toolbar"><div class="tabs" id="groups">' +
    groupNames
      .filter((g) => g === 'Все' || collection.some((i) => i.group === g))
      .map((g) => '<button type="button" aria-pressed="' + (g === group) + '">' + g + '</button>')
      .join('') +
    '</div><div class="switch"><button aria-label="Плитка">' +
    icon('layout-grid') +
    '</button><button aria-label="Список">' +
    icon('rows-3') +
    '</button></div></div><div class="grid" id="cards"></div></section>'
  function refresh() {
    const query = $('#search').value.toLowerCase().trim().replaceAll('ё', 'е')
    const sort = $('#sort').value
    const visible = collection.filter(
      (i) =>
        (group === 'Все' || group === i.group) &&
        i.title.toLowerCase().replaceAll('ё', 'е').includes(query),
    )
    visible.sort(
      (a, b) =>
        ({
          popular: b.downloads - a.downloads,
          size: a.count - b.count,
          desc: b.count - a.count,
          alpha: a.title.localeCompare(b.title, 'ru'),
        })[sort] || rank(a.id) - rank(b.id),
    )
    $('#count').textContent = visible.length
    $('#cards').classList.toggle('list', list)
    $('#cards').innerHTML =
      visible.map(modelCard).join('') ||
      empty(
        'Ничего не найдено',
        'Измените запрос или выберите другую категорию.',
        act('reset', 'Сбросить фильтры', '', 'outline'),
      )
    all('#groups button').forEach((b) => b.setAttribute('aria-pressed', b.textContent === group))
    all('.switch button').forEach((b, i) => b.setAttribute('aria-pressed', !!i === list))
    draw()
  }
  all('#groups button').forEach(
    (b) =>
      (b.onclick = () => {
        group = b.textContent
        refresh()
      }),
  )
  all('.switch button').forEach(
    (b, i) =>
      (b.onclick = () => {
        list = !!i
        storage.set('atlas-list', list)
        refresh()
      }),
  )
  $('#search').oninput = refresh
  $('#sort').onchange = refresh
  refresh()
}
function localProjects() {
  try {
    return Object.keys(localStorage)
      .filter((k) => k.startsWith('atlas-draft-'))
      .map((k) => {
        const d = storage.get(k, null)
        return d && { ...d, id: k.slice(12), local: true }
      })
      .filter(Boolean)
      .sort((a, b) => b.updated - a.updated)
  } catch {
    return []
  }
}
async function projectPage() {
  const local = localProjects()
  const cloud = user ? await api('projects') : []
  projects = [...cloud, ...local]
  const cards = (list) =>
    list
      .map((p) => {
        const href = '/editor?' + (p.local ? 'draft' : 'project') + '=' + encodeURIComponent(p.id)
        const src = p.image ? '/api/projects/' + p.id + '/image?v=' + p.revision : p.thumbnail
        return (
          '<article class="card"><a class="tile" href="' +
          href +
          '"><div class="preview neutral">' +
          (src ? '<img class="shot" loading="lazy" src="' + esc(src) + '" alt="">' : icon('box')) +
          '</div><div class="caption"><h3>' +
          esc(p.title) +
          '</h3><div class="meta">' +
          date(p.updated) +
          (p.shared ? ' · По ссылке' : '') +
          '</div></div></a><button type="button" aria-label="Действия с проектом" data-act="options" data-id="' +
          esc(p.id) +
          '" class="mark icon">' +
          icon('more-horizontal') +
          '</button></article>'
        )
      })
      .join('')
  el.innerHTML =
    heading('Мои проекты', act('import', 'Импорт JSON', 'upload', 'outline')) +
    (!user
      ? '<div class="notice"><span>Локальные проекты доступны только в этом браузере.</span>' +
        act('login', 'Войти в аккаунт', 'user-round', 'subtle') +
        '</div>'
      : '') +
    (projects.length
      ? (cloud.length ? '<div class="grid">' + cards(cloud) + '</div>' : '') +
        (local.length
          ? (user ? '<h2 class="minor">В этом браузере</h2>' : '') +
            '<div class="grid">' +
            cards(local) +
            '</div>'
          : '')
      : empty(
          'Нет проектов',
          'Начните с чистого поля или выберите постройку в каталоге.',
          act('new', 'Новый проект', 'plus', 'primary'),
        ))
  draw()
}
function projectActions(p) {
  const btn = (a, t, i) => act(a, t, i, 'menuitem', p.id)
  popup(
    '<h2>' +
      esc(p.title) +
      '</h2>' +
      btn('rename', 'Переименовать', 'pen-line') +
      btn('duplicate', p.local && user ? 'Сохранить в аккаунте' : 'Создать копию', 'copy') +
      btn('json', 'Скачать JSON', 'download') +
      (!p.local ? btn('share', p.shared ? 'Управление ссылкой' : 'Поделиться', 'share-2') : '') +
      btn('delete', 'Удалить проект', 'trash-2'),
  )
}
function share(p) {
  const address = location.origin + '/editor?shared=' + p.shared
  popup(
    '<h2>Ссылка на проект</h2><p>По ссылке можно открыть текущую версию и сохранить свою копию. Исходный проект доступен для записи только вам. Рельеф не передаётся.</p><input aria-label="Ссылка" readonly value="' +
      esc(address) +
      '"><div class="row">' +
      act('copyurl', 'Скопировать', 'copy', 'primary') +
      act('unshare', 'Закрыть доступ', 'lock', 'outline', p.id) +
      '</div>',
  )
}
function account() {
  if (!user) {
    el.innerHTML = empty(
      'Аккаунт',
      'Войдите для доступа к проектам.',
      act('login', 'Войти', 'user-round', 'primary'),
    )
    return
  }
  el.innerHTML =
    heading('Аккаунт') +
    '<section class="simple"><h2>' +
    esc(user.name) +
    '</h2><p>' +
    esc(user.email) +
    '</p><div class="row">' +
    act('password', 'Сменить пароль', 'lock', 'outline') +
    act('logout', 'Выйти', 'log-out', 'subtle') +
    '</div></section>'
}
function help() {
  el.innerHTML =
    heading('Справка') +
    '<div class="guide">' +
    [
      [
        'Начало работы',
        'Создайте проект с чистого поля или откройте любую модель из каталога. Левой кнопкой мыши добавляйте секции и этажи, правой вращайте камеру. Колесо меняет масштаб. Нажмите G, чтобы перейти к плану.',
      ],
      [
        'Проекты и доступ',
        'Гостевые проекты хранятся в этом браузере. Войдите, чтобы сохранить копию в аккаунте. В разделе «Мои проекты» откройте меню проекта для переименования, дублирования или создания ссылки. Ссылку можно отключить.',
      ],
      [
        'Рельеф и дорожки',
        'Перетащите исходный .schem из WorldEdit в редактор. Используйте кисти и дорожки на панели «Рельеф». Скачайте отредактированную карту до закрытия страницы. Проект хранит план построек и привязку. Блоки участка и ручные тропы остаются на вашем устройстве.',
      ],
      [
        'Вставка в Minecraft',
        'Сделайте резервную копию мира. Поместите .schem в папку schematics и загрузите через //schem load имя. Проверьте границы командой //paste -n. Для обычных построек используйте //paste -a. Для участка берите команды из панели сразу после экспорта.',
      ],
      [
        'Только изменения',
        'В новом файле без срезов флаг -a пропускает воздух. Для срезов необходима маска -m !minecraft:structure_void. Старые файлы atlas-…-changes.schem нужно пересобрать через редактор. Не применяйте -o, пока не сверили координаты исходного выделения.',
      ],
    ]
      .map(([h, p]) => '<section><h2>' + h + '</h2><p>' + p + '</p></section>')
      .join('') +
    '</div>'
}
async function administration() {
  if (user?.role !== 'admin') {
    el.innerHTML = empty(
      'Управление сайтом',
      'Этот раздел доступен только администраторам.',
      user
        ? '<a href="/" class="outline">В каталог</a>'
        : act('login', 'Войти', 'user-round', 'primary'),
    )
    return
  }
  admin = await api('admin')
  el.innerHTML =
    heading('Управление сайтом') +
    '<div class="tabs adminNav">' +
    [
      ['users', 'Пользователи', 'users'],
      ['models', 'Каталог', 'book-open'],
      ['settings', 'Настройки', 'settings-2'],
      ['log', 'Журнал', 'history'],
    ]
      .map(
        ([k, t, i]) =>
          '<button data-act="tab" data-id="' +
          k +
          '" aria-pressed="' +
          (k === activeTab) +
          '">' +
          icon(i) +
          t +
          '</button>',
      )
      .join('') +
    '</div><section id="adminBody"></section>'
  const a = $('#adminBody')
  const table = (names, rows) =>
    '<div class="table"><table><thead><tr>' +
    names.map((n) => '<th>' + n + '</th>').join('') +
    '</tr></thead><tbody>' +
    rows.map((cols) => '<tr>' + cols.map((c) => '<td>' + c + '</td>').join('') + '</tr>').join('') +
    '</tbody></table></div>'
  if (activeTab === 'users') {
    a.innerHTML =
      '<label class="search">' +
      icon('search') +
      '<input id="usersSearch" placeholder="Имя или почта" type="search"></label>' +
      table(
        ['Пользователь', 'Роль', 'Проекты', 'Доступ', ''],
        admin.users.map((u) => [
          '<b>' + esc(u.name) + '</b><small>' + esc(u.email) + '</small>',
          u.role === 'admin' ? 'Администратор' : 'Пользователь',
          u.total,
          u.disabled ? 'Закрыт' : 'Открыт',
          u.id === user.id ? 'Вы' : act('userEdit', 'Изменить', '', 'outline compact', u.id),
        ]),
      )
    $('#usersSearch').oninput = (e) =>
      all('tbody tr').forEach(
        (row) =>
          (row.hidden = !row.children[0].textContent
            .toLowerCase()
            .includes(e.target.value.trim().toLowerCase())),
      )
  }
  if (activeTab === 'models')
    a.innerHTML = table(
      ['Шаблон', 'Категория', 'Скачивания', 'Публикация', ''],
      admin.items.map((i) => [
        '<b>' + esc(i.title) + '</b>',
        esc(i.group),
        fmt(i.downloads),
        i.hidden ? 'Скрыт' : ctx.featured === i.id ? 'На главной' : 'В каталоге',
        act('modelEdit', 'Изменить', '', 'outline compact', i.id),
      ]),
    )
  if (activeTab === 'log')
    a.innerHTML = table(
      ['Когда', 'Кто', 'Действие', 'Подробности'],
      admin.log.map((l) => [date(l.created), esc(l.actor), esc(l.action), esc(l.detail)]),
    )
  if (activeTab === 'settings') {
    a.innerHTML =
      '<form class="simple"><label>Проект на главной<select name="featured">' +
      items
        .map(
          (i) =>
            '<option value="' +
            i.id +
            '" ' +
            (i.id === ctx.featured ? 'selected' : '') +
            '>' +
            esc(i.title) +
            '</option>',
        )
        .join('') +
      '</select></label><label class="check"><input type="checkbox" name="registration" ' +
      (ctx.registration ? 'checked' : '') +
      '> Разрешить регистрацию</label>' +
      submit('Сохранить') +
      '</form>'
    a.querySelector('form').onsubmit = async (e) => {
      e.preventDefault()
      const form = new FormData(e.target)
      try {
        await api('admin/settings', 'PATCH', {
          featured: form.get('featured'),
          registration: form.has('registration'),
        })
        await init()
        toast('Настройки сохранены')
      } catch (e) {
        toast(e.message)
      }
    }
  }
  draw()
}
function editAccount(u) {
  popup(
    '<h2>' +
      esc(u.name) +
      '</h2><p>' +
      esc(u.email) +
      '</p><form><label>Роль<select name="role"><option value="user">Пользователь</option><option value="admin" ' +
      (u.role === 'admin' ? 'selected' : '') +
      '>Администратор</option></select></label><label class="check"><input type="checkbox" name="disabled" ' +
      (u.disabled ? 'checked' : '') +
      '> Заблокировать аккаунт</label><p>Сохранение завершит все сеансы пользователя.</p>' +
      submit('Сохранить доступ') +
      '</form>',
    async (data) => {
      await api('admin/users/' + u.id, 'PATCH', { role: data.role, disabled: !!data.disabled })
      dialog.close()
      await administration()
    },
  )
}
function editModel(m) {
  popup(
    '<h2>Шаблон каталога</h2><form>' +
      field('title', 'Название', m.title, 'text', 'maxlength="56"') +
      '<label>Описание<textarea name="description" rows="3" required maxlength="180">' +
      esc(m.description) +
      '</textarea></label><label class="check"><input type="checkbox" name="hidden" ' +
      (m.hidden ? 'checked' : '') +
      '> Скрыть из каталога</label>' +
      submit('Сохранить') +
      '</form>',
    async (data) => {
      await api('admin/models/' + m.id, 'PATCH', { ...data, hidden: !!data.hidden })
      dialog.close()
      await init()
    },
  )
}
function importProject() {
  const f = document.createElement('input')
  f.type = 'file'
  f.accept = '.json'
  f.onchange = async () => {
    try {
      const file = f.files[0]
      if (!file || file.size > 1000000) throw Error()
      const state = JSON.parse(await file.text())
      if (state.version !== 1 || !state.lots || typeof state.lots !== 'object') throw Error()
      await createProject(file.name.replace(/\.json$/i, '').slice(0, 80), state)
    } catch {
      dialog.close()
      toast('Проверьте файл проекта JSON')
    }
  }
  f.click()
}
document.addEventListener('click', async (e) => {
  const b = e.target.closest('[data-act]')
  if (!b || e.ctrlKey || e.metaKey) return
  e.preventDefault()
  const { act: a, id } = b.dataset
  const p = projects.find((x) => x.id === id)
  const item = items?.find((x) => x.id === id)
  b.disabled = true
  try {
    switch (a) {
      case 'login':
        auth(false)
        break
      case 'register':
        auth(true)
        break
      case 'new':
        newProject()
        break
      case 'import':
        importProject()
        break
      case 'logout':
        await api('auth/logout', 'POST')
        location.assign('/')
        break
      case 'password':
        popup(
          '<h2>Новый пароль</h2><form>' +
            field('current', 'Текущий пароль', '', 'password', 'autocomplete="current-password"') +
            field(
              'password',
              'Новый пароль',
              '',
              'password',
              'minlength="10" autocomplete="new-password"',
            ) +
            submit('Сохранить') +
            '</form>',
          async (d) => {
            await api('auth/password', 'POST', d)
            dialog.close()
            toast('Пароль изменён')
          },
        )
        break
      case 'detail':
        detail(item)
        break
      case 'reset':
        listing(page === 'favorites')
        break
      case 'favorite': {
        const active = !favorites.has(id)
        if (user) await api('favorites/' + id, 'PUT', { active })
        if (active) favorites.add(id)
        else favorites.delete(id)
        if (!user) storage.set('atlas-favorites', [...favorites])
        all('[data-act="favorite"][data-id="' + id + '"]').forEach((node) => {
          node.setAttribute('aria-pressed', active)
          node.setAttribute(
            'aria-label',
            (active ? 'Убрать из избранного' : 'В избранное') + ' · ' + item.title,
          )
        })
        if (page === 'favorites') listing(true)
        toast(active ? 'Добавлено в избранное' : 'Убрано из избранного')
        break
      }
      case 'options':
        projectActions(p)
        break
      case 'rename':
        popup(
          '<h2>Переименовать</h2><form>' +
            field('title', 'Название', p.title, 'text', 'maxlength="80"') +
            submit('Сохранить') +
            '</form>',
          async (d) => {
            if (p.local) storage.set('atlas-draft-' + id, { ...p, title: d.title, updated: Date.now() })
            else await api('projects/' + id, 'PATCH', { title: d.title, revision: p.revision })
            dialog.close()
            await projectPage()
          },
        )
        break
      case 'delete':
        popup(
          '<h2>Удалить проект?</h2><p>«' +
            esc(p.title) +
            '» будет удалён. Восстановить проект нельзя.</p><form>' +
            submit('Удалить навсегда') +
            '</form>',
          async () => {
            if (p.local) localStorage.removeItem('atlas-draft-' + id)
            else await api('projects/' + id, 'DELETE', { revision: p.revision })
            dialog.close()
            await projectPage()
          },
        )
        break
      case 'duplicate':
      case 'json': {
        const full = p.local ? p : await api('projects/' + id)
        if (a === 'duplicate')
          await createProject(full.title.slice(0, 68) + (p.local && user ? '' : ' · копия'), full.state)
        else {
          const link = document.createElement('a')
          link.href = URL.createObjectURL(
            new Blob([JSON.stringify(full.state)], { type: 'application/json' }),
          )
          link.download = full.title + '.json'
          link.click()
          setTimeout(() => URL.revokeObjectURL(link.href), 60000)
        }
        break
      }
      case 'share':
        if (!p.shared) {
          p.shared = (await api('projects/' + id + '/share', 'PUT', { active: true })).shared
          await projectPage()
        }
        share(p)
        break
      case 'unshare':
        await api('projects/' + id + '/share', 'PUT', { active: false })
        dialog.close()
        await projectPage()
        toast('Ссылка отключена')
        break
      case 'copyurl':
        try {
          await navigator.clipboard.writeText(content.querySelector('input').value)
          b.textContent = 'Скопировано'
        } catch {
          content.querySelector('input').select()
          b.textContent = 'Нажмите Ctrl+C'
        }
        break
      case 'tab':
        activeTab = id
        await administration()
        break
      case 'userEdit':
        editAccount(admin.users.find((u) => u.id === Number(id)))
        break
      case 'modelEdit':
        editModel(admin.items.find((i) => i.id === id))
        break
    }
  } catch (err) {
    if (dialog.open) $('#error').textContent = err.message
    else toast(err.message)
  } finally {
    b.disabled = false
  }
})
async function init() {
  try {
    ctx = await api('bootstrap')
    user = ctx.user
    items = ctx.catalog
    favorites = new Set(user ? ctx.favorites : storage.get('atlas-favorites', []))
    header()
    if (page === 'projects') await projectPage()
    else if (page === 'admin') await administration()
    else if (page === 'help') help()
    else if (page === 'account') account()
    else listing(page === 'favorites')
    if (!user && url.searchParams.has('login')) auth(false)
    draw()
  } catch (e) {
    el.innerHTML = empty(
      'Не удалось открыть страницу',
      e.message,
      '<a href="" class="outline">Повторить</a>',
    )
  }
}
init()
