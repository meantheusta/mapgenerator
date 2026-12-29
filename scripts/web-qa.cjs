const { chromium } = require('playwright')
const { mkdtemp, rm, mkdir } = require('node:fs/promises')
const { tmpdir } = require('node:os')
const { join } = require('node:path')
const { once } = require('node:events')
const assert = require('node:assert/strict')
;(async () => {
  const { createApp } = await import('../server/app.mjs')
  const { openStore, passwordHash, secret } = await import('../server/store.mjs')
  const dir = await mkdtemp(join(tmpdir(), 'atlas-ui-'))
  const password = secret(),
    email = 'admin@example.org'
  const store = openStore(dir)
  store.run(
    "INSERT INTO users(email,name,hash,role,created) VALUES(?,'Оператор',?,'admin',?)",
    email,
    await passwordHash(password),
    Date.now(),
  )
  store.db.close()
  const app = createApp({ dir })
  app.listen(0, '127.0.0.1')
  await once(app, 'listening')
  const url = 'http://127.0.0.1:' + app.address().port
  const errors = []
  const shots = process.env.SHOTS
  let b, page
  try {
    b = await chromium.launch({
      executablePath: process.env.CHROMIUM || undefined,
      args: ['--enable-unsafe-swiftshader'],
    })
    const open = async () => {
      const p = await b.newPage({ viewport: { width: 1440, height: 960 }, acceptDownloads: true })
      p.setDefaultTimeout(25000)
      p.on('pageerror', (e) => {
        console.error(e.message)
        errors.push(e.message)
      })
      p.on('response', (r) => {
        if (r.status() >= 400) {
          console.error(r.status(), r.url())
          errors.push(r.url())
        }
      })
      return p
    }
    page = await open()
    const act = (key, id = '') => '[data-act="' + key + '"]' + (id ? '[data-id="' + id + '"]' : '')
    const shot = async (name) => {
      if (!shots) return
      await mkdir(shots, { recursive: true })
      await page.screenshot({ path: shots + '/' + name + '.png' })
    }
    const login = async (register) => {
      await page.click('#profile')
      if (register) {
        await page.click(act('register'))
        await page.fill('input[name=name]', 'Ольга')
      }
      await page.fill('input[name=email]', register ? 'owner@example.org' : email)
      await page.fill('input[name=password]', password)
      await page.click('#dialog [type=submit]')
      await page.waitForSelector('#profile .avatar')
    }
    await page.goto(url, { waitUntil: 'networkidle' })
    await shot('home')
    await page.setViewportSize({ width: 390, height: 844 })
    assert.ok(await page.evaluate(() => document.body.scrollWidth <= innerWidth))
    await shot('mobile')
    await page.setViewportSize({ width: 1440, height: 925 })
    await page.click(act('favorite', 'crossing'))
    await login(true)
    await page.goto(url + '/favorites')
    await page.click(act('detail', 'crossing'))
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.click('#dialog a[download]'),
    ])
    assert.match(download.suggestedFilename(), /crossing\.schem/)
    console.log('Registration, favorites, download and responsive layout passed')
    await page.click('#dialog a.primary')
    await page.waitForSelector('body[data-ready=true]')
    await shot('bridge')
    page.on('dialog', async (d) => {
      if (d.type() === 'prompt') await d.accept('Две башни')
      else {
        errors.push(d.type())
        await d.accept()
      }
    })
    await page.click('#accountSave')
    await page.waitForURL(/editor\?project=/)
    await page.waitForSelector('body[data-ready=true]')
    // Load a different layout using the editor's own sample handler and verify autosave.
    await page.selectOption('#sample', 'arch', { force: true })
    await page.waitForFunction(
      () => document.querySelector('#autosave').textContent === 'Сохранено в аккаунте',
    )
    await page.click('#atlasHome')
    await page.waitForSelector('a[href*="project="]')
    assert.equal(await page.textContent('article h3'), 'Две башни')
    await shot('projects')
    await page.click(act('options'))
    await page.click(act('share'))
    const link = await page.inputValue('#dialog input')
    assert.match(link, /shared=/)
    const guest = await open()
    await guest.goto(link)
    await guest.waitForSelector('body[data-ready=true]')
    await guest.close()
    await page.click(act('unshare'))
    await page.waitForSelector('#dialog', { state: 'hidden' })
    console.log('Model import, save, autosave, project list, shared view and revocation passed')
    await page.close()
    page = await open()
    await page.goto(url + '/admin')
    await login(false)
    await page.waitForSelector('#usersSearch')
    await shot('admin')
    await page.click(act('tab', 'models'))
    await page.click(act('modelEdit', 'crossing'))
    await page.fill('#dialog [name=title]', 'Галерея над улицей')
    await page.click('#dialog [type=submit]')
    await page.waitForSelector('text=Галерея над улицей')
    await page.click(act('tab', 'settings'))
    await page.selectOption('[name=featured]', 'crossing')
    await page.click('#adminBody [type=submit]')
    await page.waitForSelector('#toast:not([hidden])')
    await page.goto(url)
    await page.waitForSelector('h1:has-text("Галерея над улицей")')
    console.log('Admin permissions, catalog edits and featured model passed')
    assert.deepEqual(errors, [])
  } catch (e) {
    if (page && !page.isClosed())
      console.log(page.url(), (await page.locator('body').innerText()).slice(-330))
    throw e
  } finally {
    if (b) await b.close()
    app.close()
    await once(app, 'close')
    await rm(dir, { recursive: true, force: true })
  }
})().catch((e) => {
  console.error(e)
  process.exitCode = 1
})
