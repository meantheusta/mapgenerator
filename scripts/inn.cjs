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
    const save = async (type, n = 'Inn') => {
      await p.click(['png', 'json'].includes(type) ? '#menuToggle' : '#export')
      const [dl] = await Promise.all([
        p.waitForEvent('download', { timeout: 60000 }),
        p.click('[data-save=' + type + ']'),
      ])
      if (process.env.SHOTS) await dl.saveAs(process.env.SHOTS + '/' + n + '.' + type)
      return fs.readFile(await dl.path())
    }
    await p.goto(base + '?sample=inn')
    await ready()
    const model = JSON.parse(await save('json'))
    assert.ok(Object.values(model.lots).every((l) => l.custom.annex === 2))
    if (process.env.SHOTS) {
      await save('png', 'Inn')
      await shot('innUI')
      await click('#light')
      await save('png', 'innDusk')
      await click('#light')
      await save('png', 'innNight')
      await click('#light')
      for (const ext of ['nbt', 'litematic', 'mcstructure', 'schem', 'glb']) {
        console.log(ext, (await save(ext)).length)
      }
    }
    await click('#plan')
    await shot('innTop')
    await p.selectOption('#planeLevel', '0')
    await ready()
    await shot('innPlan')
    const before = await save('schem')
    await p.selectOption('#planeLevel', '-1')
    await ready()
    await click('#plan')
    assert.deepEqual(before, await save('schem'))
    await click('[data-tool=repaint]')
    await p.mouse.click(719, 437)
    await p.waitForSelector('#panel')
    await ready()
    await click('#annex')
    await click('[data-prop=annex]:nth-child(5)')
    await shot('paintAnnex')
    const read = () =>
      p.evaluate(() => JSON.parse(localStorage.getItem('voxel-atlas-project-v3-inn')).lots)
    assert.ok(Object.values(await read()).every((l) => l.custom.annex === 4 && l.custom.color === 1))
    await click('#matchRoof')
    assert.ok(Object.values(await read()).every((l) => l.custom.annex === undefined))
    await click('#undo')
    await click('#undo')
    assert.deepEqual(await read(), model.lots)
    await click('#collapse')
    await p.keyboard.press('q')
    await p.waitForTimeout(140)
    await shot('innQuarter')
    await p.keyboard.press('e')
    await click('#inside')
    if (process.env.SHOTS) await save('png', 'InnRooms')
    assert.deepEqual(errors, [])
    console.log('Two-tone roof, reset, undo, rotation and whole model export from fixed floor PASS')
  } finally {
    await b.close()
  }
})()
