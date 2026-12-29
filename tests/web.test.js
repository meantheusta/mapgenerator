import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { once } from 'node:events'
import { createApp } from '../server/app.mjs'
import { openStore, secret } from '../server/store.mjs'
import { readTerrain } from '../src/terrain-file.js'

test('web accounts, private projects, conflict detection, sharing, operator actions and persistence', async (t) => {
  const dir = await mkdtemp(join(tmpdir(), 'atlas-test-'))
  let app, url
  const start = async () => {
    app = createApp({ dir })
    app.listen(0, '127.0.0.1')
    await once(app, 'listening')
    url = 'http://127.0.0.1:' + app.address().port
  }
  const stop = async () => {
    app.close()
    await once(app, 'close')
  }
  t.after(async () => {
    if (app?.listening) await stop()
    await rm(dir, { recursive: true, force: true })
  })
  await start()
  function agent() {
    let cookie = ''
    return async (path, method = 'GET', data = {}, code = 200, extra = {}) => {
      const res = await fetch(url + '/api/' + path, {
        method,
        headers: {
          Cookie: cookie,
          Origin: url,
          'Content-Type': 'application/json',
          'X-Atlas': '1',
          ...extra,
        },
        body: method === 'GET' ? undefined : JSON.stringify(data),
      })
      const response = await res.json()
      assert.equal(res.status, code, method + ' ' + path + ' ' + (response.error || ''))
      if (res.headers.has('set-cookie')) {
        const raw = res.headers.get('set-cookie')
        assert.match(raw, /HttpOnly.*SameSite=Lax/)
        cookie = raw.split(';')[0]
      }
      return response
    }
  }
  const alice = agent(),
    bob = agent(),
    anon = agent()
  const details = { name: 'Ирина', password: secret(), email: 'owner@example.org' }
  const { catalog } = await anon('bootstrap')
  assert.ok(catalog.length >= 26)
  for (const m of catalog) {
    const response = await fetch(url + '/assets/art/' + m.id + '.webp')
    assert.ok(response.ok, m.id)
    await response.arrayBuffer()
  }
  const raw = await fetch(url + '/api/catalog/crossing/schem')
  const schem = await readTerrain(new Uint8Array(await raw.arrayBuffer()))
  assert.ok(schem.w > 16)
  await anon('projects', 'GET', {}, 401)
  await alice('auth/register', 'POST', details, 403, { Origin: 'https://elsewhere.invalid' })
  await alice('auth/register', 'POST', details, 403, { 'X-Atlas': '' })
  await alice('auth/register', 'POST', details)
  await bob('auth/register', 'POST', { ...details, email: 'bob@example.org' })
  await bob('admin', 'GET', {}, 403)
  await alice('favorites/crossing', 'PUT', { active: true })
  assert.deepEqual((await alice('bootstrap')).favorites, ['crossing'])
  const { state } = await alice('catalog/crossing')
  await alice('projects', 'POST', { title: 'error', state: {} }, 400)
  const { id } = await alice('projects', 'POST', { title: 'Дом', state }, 201)
  const key = 'projects/' + id
  assert.deepEqual((await alice(key)).state, state)
  await bob(key, 'GET', {}, 404)
  await bob(key, 'PATCH', { title: 'Чужой', revision: 1 }, 404)
  await alice(key, 'PATCH', { title: 'Мой дом', revision: 1 })
  await alice(key, 'PATCH', { title: 'Устаревшая запись', revision: 1 }, 409)
  const { shared } = await alice(key + '/share', 'PUT', { active: true })
  assert.deepEqual((await anon('shared/' + shared)).state, state)
  await alice(key + '/share', 'PUT', { active: false })
  await anon('shared/' + shared, 'GET', {}, 404)
  const visitor = (await bob('bootstrap')).user
  await stop()
  const op = openStore(dir)
  op.run("UPDATE users SET role='admin' WHERE email=?", details.email)
  op.db.close()
  await start()
  assert.equal((await alice(key)).revision, 2)
  await alice('admin/users/' + visitor.id, 'PATCH', { disabled: true, role: 'user' })
  await bob('projects', 'GET', {}, 401)
  await alice('admin/settings', 'PATCH', { registration: false, featured: 'crossing' })
  await anon('auth/register', 'POST', { ...details, email: 'new@example.org' }, 403)
  await alice('admin/models/inn', 'PATCH', { title: 'Двор', description: 'Тест', hidden: true })
  await anon('catalog/inn/schem', 'GET', {}, 404)
  assert.ok((await alice('admin')).log.length >= 3)
  await alice(key, 'DELETE', { revision: 2 })
  assert.equal((await alice('projects')).length, 0)
  await alice('auth/logout', 'POST')
  await alice('admin', 'GET', {}, 401)
  await alice('auth/login', 'POST', details)
  assert.equal((await alice('bootstrap')).user.role, 'admin')
})
