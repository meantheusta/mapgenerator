const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
;(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined,
    args: [process.env.SOFT ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
  })
  try {
    const errors = []
    const p = await b.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message)
    })
    await p.route('http://localhost:4132/**', (route) =>
      route.fulfill({ contentType: 'text/html', path: process.env.FILE || 'dist/index.html' }),
    )
    const ready = () => p.waitForSelector('body[data-ready]', { timeout: 60000 })
    const click = async (q) => {
      await p.click(q)
      await ready()
    }
    const base = 'http://localhost:4132/'
    const k = 'voxel-atlas-project-v3'
    const current = () => p.evaluate((key) => localStorage.getItem(key), k)
    const shot = async (n) => {
      if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + n + '.png' })
    }
    const save = async (type, n = 'Palace') => {
      await p.click(['png', 'json'].includes(type) ? '#menuToggle' : '#export')
      const [dl] = await Promise.all([
        p.waitForEvent('download', { timeout: 60000 }),
        p.click('[data-save=' + type + ']'),
      ])
      if (process.env.SHOTS) await dl.saveAs(process.env.SHOTS + '/' + n + '.' + type)
      return fs.readFile(await dl.path())
    }
    await p.goto(base + '?view=rooms')
    await ready()
    await click('#shuffleRoom')
    const before = await current()
    assert.ok(before)
    await p.goto(base + '?sample=palace&view=walk')
    await ready()
    if (!process.env.SOFT) {
      await p.waitForSelector('body.walking')
      assert.equal(await p.textContent('#walkName'), 'Гостиная')
      await shot('palaceWalk')
      await click('#upWalk')
      assert.equal(await p.textContent('#walkName'), 'Тронный зал')
      await shot('palaceThrone')
      await click('#upWalk')
      assert.equal(await p.textContent('#walkName'), 'Алхимическая')
      await shot('palaceTower')
      await click('#endWalk')
      assert.equal(await p.textContent('#levelLabel'), '3 этаж')
      await click('#lower')
      if (process.env.SHOTS) await save('png', 'palaceSecond')
      await click('#lower')
    } else {
      assert.ok(await p.isVisible('#roomPanel'))
      assert.ok(!(await p.isVisible('#walk')))
    }
    if (process.env.SHOTS) await save('png', 'palaceFirst')
    await click('#exitRoom')
    if (process.env.SHOTS) await save('png', 'palace')
    const model = JSON.parse(await save('json'))
    assert.equal(Object.keys(model.lots).length, 9)
    assert.equal(Object.values(model.lots).flatMap((l) => Object.values(l.rooms)).length, 16)
    console.log('Palace rooms OK')
    if (process.env.SHOTS)
      for (const ext of ['nbt', 'litematic', 'mcstructure', 'schem', 'glb']) {
        const blob = await save(ext)
        console.log(ext, blob.length)
      }
    await click('#inside')
    await click('#shuffleRoom')
    assert.ok(await p.evaluate((key) => localStorage.getItem(key + '-palace'), k))
    assert.equal(await current(), before)
    await click('#exitRoom')
    await click('#menuToggle')
    await Promise.all([p.waitForURL(base), p.click('#regular')])
    await ready()
    assert.equal(await current(), before)
    await click('#menuToggle')
    assert.ok(!(await p.isVisible('#regular')))
    await p.selectOption('#sample', 'palace')
    await ready()
    const fromMenu = JSON.parse(await current())
    assert.deepEqual(fromMenu.lots, model.lots)
    await click('#undo')
    assert.deepEqual(JSON.parse(await current()).lots, JSON.parse(before).lots)
    assert.deepEqual(errors, [])
    console.log('Separate autosaves, menu sample and undo PASS')
  } finally {
    await b.close()
  }
})()
