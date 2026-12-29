import http from 'node:http'
import { readFileSync, existsSync, statSync, createReadStream } from 'node:fs'
import { randomUUID } from 'node:crypto'
import { resolve, extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { openStore, passwordHash, checkPassword, secret, digest } from './store.mjs'
import { readProject } from '../src/project.js'
import { models } from '../web/models.mjs'
const dist = fileURLToPath(new URL('../dist/', import.meta.url))
const ttl = 60 * 60 * 24 * 14
const mime = {
  '.js': 'text/javascript; charset=utf-8',
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.schem': 'application/octet-stream',
}
function abort(status, message = 'Некорректные данные') {
  throw Object.assign(Error(message), { status })
}
function string(v, max, min = 1) {
  if (typeof v !== 'string' || v.trim().length < min || v.trim().length > max)
    abort(400, 'Проверьте длину поля')
  return v.trim()
}
function parseProject(raw) {
  try {
    const state = readProject(raw)
    const value = JSON.stringify({ version: 1, ...state })
    if (value.length > 500000) abort(413)
    return value
  } catch {
    abort(400, 'Не удалось прочитать проект Voxel Atlas')
  }
}
function thumbnail(data) {
  if (!data) return null
  if (typeof data !== 'string' || !data.startsWith('data:image/webp;base64,') || data.length > 180000)
    abort(400)
  const bytes = Buffer.from(data.slice(23), 'base64')
  if (bytes.toString('ascii', 0, 4) !== 'RIFF' || bytes.toString('ascii', 8, 12) !== 'WEBP') abort(400)
  return bytes
}
async function body(req) {
  const parts = []
  let n = 0
  for await (const b of req) {
    n += b.length
    if (n > 800000) abort(413, 'Слишком большой запрос')
    parts.push(b)
  }
  try {
    const value = JSON.parse(Buffer.concat(parts).toString())
    if (value && typeof value === 'object' && !Array.isArray(value)) return value
  } catch {}
  abort(400)
}

export function createApp({
  dir,
  origin = process.env.PUBLIC_ORIGIN,
  secure = origin?.startsWith('https://'),
  registration = true,
} = {}) {
  const items = JSON.parse(readFileSync(dist + 'catalog.json'))
  const { db, get, run, all, log } = openStore(dir)
  for (const x of items)
    run('INSERT OR IGNORE INTO models(id,title,description) VALUES(?,?,?)', x.id, x.title, x.description)
  const setting = (k) => get('SELECT value FROM settings WHERE key=?', k).value
  const enabled = () => registration && setting('registration') === '1'
  function catalog(includeHidden = false) {
    const rows = new Map(all('SELECT * FROM models').map((x) => [x.id, x]))
    return items
      .map((item) => ({ ...item, ...rows.get(item.id) }))
      .filter((x) => includeHidden || !x.hidden)
  }
  const limits = new Map()
  function limit(key, max) {
    const now = Date.now()
    let item = limits.get(key)
    if (!item || item.until <= now) {
      if (limits.size > 10000) limits.delete(limits.keys().next().value)
      limits.set(key, (item = { until: now + 60000, count: 0 }))
    }
    if (++item.count > max) abort(429, 'Слишком много запросов. Подождите минуту.')
  }
  const server = http.createServer(async (req, res) => {
    const method = req.method,
      path = req.url.split('?')[0]
    res.setHeader('X-Content-Type-Options', 'nosniff')
    res.setHeader('Referrer-Policy', 'no-referrer')
    res.setHeader('X-Frame-Options', 'DENY')
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; worker-src 'self' blob:; img-src 'self' data: blob:; font-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",
    )
    res.setHeader('Cache-Control', 'no-store')
    const json = (data, code = 200) => {
      res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(data))
    }
    const file = (name, cache = false) => {
      const src = resolve(dist, name)
      if (!src.startsWith(dist) || !mime[extname(name)] || !existsSync(src) || !statSync(src).isFile())
        abort(404, 'Нет такого файла')
      const gzip = /\bgzip\b/.test(req.headers['accept-encoding'] || '') && existsSync(src + '.gz')
      const real = gzip ? src + '.gz' : src
      const info = statSync(real)
      res.setHeader('Content-Type', mime[extname(name)])
      res.setHeader('Vary', 'Accept-Encoding')
      if (cache) {
        const etag = '"' + info.size + '-' + Math.round(info.mtimeMs) + '"'
        res.setHeader('ETag', etag)
        res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate')
        if (req.headers['if-none-match'] === etag) {
          res.writeHead(304)
          return res.end()
        }
      }
      if (gzip) res.setHeader('Content-Encoding', 'gzip')
      res.setHeader('Content-Length', info.size)
      if (method === 'HEAD') return res.end()
      createReadStream(real)
        .on('error', () => res.destroy())
        .pipe(res)
    }
    try {
      const read = method === 'GET' || method === 'HEAD'
      if (read && path === '/health') return json({ ok: get('SELECT 1 AS ok').ok === 1 })
      if (read && /^\/assets\/[a-zA-Z0-9_./-]+$/.test(path) && !path.includes('..'))
        return file(path.slice(1), true)
      if (read && path === '/editor') return file('editor.html')
      if (read && ['/', '/favorites', '/projects', '/help', '/admin', '/account'].includes(path))
        return file('site.html')
      if (!path.startsWith('/api/')) abort(404, 'Страница не найдена')
      const client =
        process.env.TRUST_PROXY === '1'
          ? req.headers['x-real-ip'] || req.socket.remoteAddress
          : req.socket.remoteAddress
      if (!read) {
        limit('write:' + client, 160)
        if (!['POST', 'PATCH', 'PUT', 'DELETE'].includes(method)) abort(405)
        if (
          req.headers.origin !== (origin || 'http://' + req.headers.host) ||
          req.headers['x-atlas'] !== '1' ||
          req.headers['content-type']?.split(';')[0] !== 'application/json'
        )
          abort(403, 'Проверьте адрес сайта и PUBLIC_ORIGIN')
      }
      const token = digest(req.headers.cookie?.match(/(?:^|; *)atlas_sid=([\w-]+)/)?.[1] || '')
      const args = path.slice(5).split('/')
      const [scope, key, action] = args
      if (args.length > 3 || args.includes('')) abort(404)
      const data = read ? {} : await body(req)
      const now = Date.now()
      const user = get(
        'SELECT u.id,u.email,u.name,u.role FROM users u JOIN sessions s ON s.owner=u.id WHERE s.token=? AND s.expires>? AND u.disabled=0',
        token,
        now,
      )
      const login = () => {
        if (!user) abort(401, 'Войдите в аккаунт')
      }
      const cookie = (value, seconds) =>
        res.setHeader(
          'Set-Cookie',
          'atlas_sid=' +
            value +
            '; HttpOnly; Path=/; SameSite=Lax; Max-Age=' +
            seconds +
            (secure ? '; Secure' : ''),
        )
      function issue(id) {
        run('DELETE FROM sessions WHERE token=? OR expires<=?', token, Date.now())
        const raw = secret()
        run('INSERT INTO sessions VALUES(?,?,?)', digest(raw), id, Date.now() + ttl * 1000)
        cookie(raw, ttl)
        return json({ ok: true })
      }
      if (read && scope === 'bootstrap') {
        return json({
          user: user || null,
          registration: enabled(),
          favorites: user
            ? all('SELECT model FROM favorites WHERE owner=?', user.id).map((f) => f.model)
            : [],
          featured: setting('featured'),
          catalog: catalog(),
        })
      }
      if (scope === 'auth' && method === 'POST') {
        if (key === 'logout') {
          run('DELETE FROM sessions WHERE token=?', token)
          cookie('', 0)
          return json({ ok: true })
        }
        limit('auth:' + client, 20)
        const pass = data.password
        if (!pass || typeof pass !== 'string' || pass.length > 128)
          abort(400, 'Введите пароль до 128 символов')
        if (key === 'password') {
          login()
          if (pass.length < 10) abort(400, 'Минимум 10 символов')
          const current = get('SELECT hash FROM users WHERE id=?', user.id).hash
          if (
            typeof data.current !== 'string' ||
            data.current.length > 128 ||
            !(await checkPassword(data.current, current))
          )
            abort(400, 'Проверьте текущий пароль')
          const hash = await passwordHash(pass)
          if (
            !run('UPDATE users SET hash=? WHERE id=? AND hash=? AND disabled=0', hash, user.id, current)
              .changes
          )
            abort(409)
          run('DELETE FROM sessions WHERE owner=?', user.id)
          return issue(user.id)
        }
        const email = string(data.email, 200).toLowerCase()
        if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) abort(400, 'Введите корректную почту')
        if (key === 'register') {
          if (!enabled()) abort(403, 'Регистрация закрыта')
          if (pass.length < 10) abort(400, 'Минимум 10 символов')
          const name = string(data.name, 50)
          const hash = await passwordHash(pass)
          if (!enabled()) abort(403, 'Регистрация закрыта')
          const r = run(
            'INSERT OR IGNORE INTO users(name,email,hash,created) VALUES(?,?,?,?)',
            name,
            email,
            hash,
            now,
          )
          if (!r.changes) abort(409, 'Эта почта уже зарегистрирована')
          return issue(r.lastInsertRowid)
        }
        if (key === 'login') {
          const found = get('SELECT id,hash FROM users WHERE email=? AND disabled=0', email)
          if (
            !(await checkPassword(pass, found?.hash)) ||
            !get('SELECT 1 FROM users WHERE id=? AND hash=? AND disabled=0', found.id, found.hash)
          )
            abort(401, 'Неверные данные или доступ закрыт')
          return issue(found.id)
        }
      }
      if (scope === 'catalog' && key && read) {
        const row = catalog().find((x) => x.id === key)
        if (!row) abort(404, 'Шаблон снят с публикации')
        if (action === 'schem') {
          if (method === 'GET') run('UPDATE models SET downloads=downloads+1 WHERE id=?', key)
          res.setHeader('Content-Disposition', 'attachment; filename="atlas-' + key + '.schem"')
          return file('schematics/' + key + '.schem')
        }
        return json({ title: row.title, state: models[key].state })
      }
      if (scope === 'shared' && read && key) {
        const p = get(
          'SELECT title,state FROM projects p JOIN users u ON p.owner=u.id WHERE p.shared=? AND u.disabled=0',
          key,
        )
        if (!p) abort(404, 'Ссылка недействительна')
        return json({ title: p.title, state: JSON.parse(p.state) })
      }
      login()
      if (scope === 'favorites' && key && method === 'PUT') {
        if (!catalog().some((i) => i.id === key)) abort(404)
        run(
          data.active
            ? 'INSERT OR IGNORE INTO favorites VALUES(?,?)'
            : 'DELETE FROM favorites WHERE owner=? AND model=?',
          user.id,
          key,
        )
        return json({ ok: true })
      }
      if (scope === 'projects') {
        if (!key && read)
          return json(
            all(
              'SELECT id,title,revision,updated,shared,thumbnail IS NOT NULL AS image FROM projects WHERE owner=? ORDER BY updated DESC',
              user.id,
            ),
          )
        if (!key && method === 'POST') {
          if (get('SELECT count(*) n FROM projects WHERE owner=?', user.id).n >= 150)
            abort(409, 'Лимит в 150 проектов')
          const id = randomUUID()
          run(
            'INSERT INTO projects(id,owner,title,state,thumbnail,updated) VALUES(?,?,?,?,?,?)',
            id,
            user.id,
            string(data.title, 80),
            parseProject(data.state),
            thumbnail(data.thumbnail),
            now,
          )
          return json({ id, revision: 1 }, 201)
        }
        const p = get('SELECT * FROM projects WHERE id=? AND owner=?', key || '', user.id)
        if (!p) abort(404, 'Проект не найден')
        if (action === 'image' && read && p.thumbnail) {
          res.setHeader('Content-Type', 'image/webp')
          return res.end(p.thumbnail)
        }
        if (action === 'share' && method === 'PUT') {
          const shared = data.active ? p.shared || secret() : null
          run('UPDATE projects SET shared=? WHERE id=?', shared, key)
          return json({ shared })
        }
        if (!action && read)
          return json({
            id: p.id,
            title: p.title,
            state: JSON.parse(p.state),
            revision: p.revision,
            shared: p.shared,
          })
        if (!action && method === 'DELETE') {
          if (p.revision !== data.revision) abort(409, 'Проект изменён. Обновите список.')
          run('DELETE FROM projects WHERE id=?', key)
          return json({ ok: true })
        }
        if (!action && method === 'PATCH') {
          if (data.revision !== p.revision)
            abort(409, 'Проект изменён в другой вкладке. Сохраните копию.')
          const title = data.title === undefined ? p.title : string(data.title, 80)
          const state = data.state === undefined ? p.state : parseProject(data.state)
          const image = data.state === undefined ? p.thumbnail : thumbnail(data.thumbnail)
          run(
            'UPDATE projects SET title=?,state=?,thumbnail=?,revision=revision+1,updated=? WHERE id=?',
            title,
            state,
            image,
            now,
            key,
          )
          return json({ id: key, revision: p.revision + 1 })
        }
      }
      if (scope === 'admin') {
        if (user.role !== 'admin') abort(403, 'Только для администраторов')
        if (read && !key) {
          const users = all(
            'SELECT u.id,name,email,role,created,disabled,count(p.id) AS total FROM users u LEFT JOIN projects p ON p.owner=u.id GROUP BY u.id ORDER BY created DESC',
          )
          return json({
            users,
            items: catalog(true),
            log: all(
              "SELECT a.action,a.detail,a.created,coalesce(u.name,'Сервер') actor FROM audit a LEFT JOIN users u ON a.actor=u.id ORDER BY a.id DESC LIMIT 60",
            ),
          })
        }
        if (method === 'PATCH' && key === 'users') {
          const target = get('SELECT * FROM users WHERE id=?', action || '')
          if (!target || target.id === user.id) abort(400, 'Свой доступ изменить нельзя')
          if (typeof data.disabled !== 'boolean' || !['user', 'admin'].includes(data.role)) abort(400)
          run('UPDATE users SET role=?,disabled=? WHERE id=?', data.role, +data.disabled, target.id)
          run('DELETE FROM sessions WHERE owner=?', target.id)
          log(
            user.id,
            data.disabled
              ? 'Доступ закрыт'
              : data.role === 'admin'
                ? 'Назначен администратор'
                : 'Открыт доступ пользователя',
            target.email,
          )
          return json({ ok: true })
        }
        if (method === 'PATCH' && key === 'models') {
          if (!items.some((m) => m.id === action) || typeof data.hidden !== 'boolean') abort(400)
          if (data.hidden && setting('featured') === action)
            abort(400, 'Сначала выберите другой проект на главной')
          const title = string(data.title, 56)
          run(
            'UPDATE models SET title=?,description=?,hidden=? WHERE id=?',
            title,
            string(data.description, 180),
            +data.hidden,
            action,
          )
          log(user.id, data.hidden ? 'Шаблон скрыт' : 'Шаблон обновлён', title)
          return json({ ok: true })
        }
        if (method === 'PATCH' && key === 'settings') {
          if (!catalog().some((m) => m.id === data.featured) || typeof data.registration !== 'boolean')
            abort(400)
          run("UPDATE settings SET value=? WHERE key='featured'", data.featured)
          run("UPDATE settings SET value=? WHERE key='registration'", data.registration ? '1' : '0')
          log(
            user.id,
            'Настройки сайта',
            data.featured + ' · регистрация ' + (data.registration ? 'открыта' : 'закрыта'),
          )
          return json({ ok: true })
        }
      }
      abort(404, 'Нет такого адреса')
    } catch (e) {
      if (!e.status) console.error(e)
      if (!res.headersSent) json({ error: e.status ? e.message : 'Ошибка сервера' }, e.status || 500)
    }
  })
  server.requestTimeout = 30000
  server.on('close', () => db.close())
  return server
}
