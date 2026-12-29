const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
;(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined,
    args: [process.env.SOFT ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
  })
  try {
    const p = await b.newPage({ viewport: { width: 1166, height: 764 }, acceptDownloads: true })
    p.setDefaultTimeout(60000)
    const errors = []
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message, e.stack)
    })
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text().slice(0, 200))
    })
    await p.route('http://localhost:4132/**', (route) =>
      route.fulfill({ contentType: 'text/html', path: process.env.FILE || 'dist/index.html' }),
    )
    const ready = async () => {
      await p.waitForSelector('body[data-ready]')
      await p.waitForSelector('#world[data-building]', { state: 'detached' })
    }
    const shot = async (n) => {
      if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + n + '.png' })
    }
    const click = async (q) => {
      await p.click(q)
      await ready()
    }
    const save = async (ext, name) => {
      await p.click(['png', 'json'].includes(ext) ? '#menuToggle' : '#export')
      const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-save=' + ext + ']')])
      if (process.env.SHOTS && name) await dl.saveAs(process.env.SHOTS + '/' + name + '.' + ext)
      return fs.readFile(await dl.path())
    }
    await p.goto('http://localhost:4132/?sample=porch')
    await ready()
    const top = JSON.parse(await save('json', 'Porch'))
    const original = await save('schem', 'Porch')
    const tall = await save('png', 'Porch')
    assert.equal(top.lots[97].h, 2)
    assert.equal(top.lots[112].kind, 'stairs')
    if (process.env.MODELS)
      for (const ext of ['glb', 'nbt', 'litematic', 'mcstructure']) await save(ext, 'Porch')
    await p.mouse.click(696, 236, { button: 'right' })
    await ready()
    await p.mouse.move(1, 1)
    const low = JSON.parse(await save('json', 'PorchLow'))
    assert.equal(low.lots[97].h, 1)
    assert.equal(low.lots[112].kind, 'stairs')
    const stoop = await save('png', 'PorchLow')
    assert.ok(!tall.equals(stoop))
    assert.ok(!original.equals(await save('schem')))
    await click('#undo')
    assert.ok(original.equals(await save('schem')))
    await click('#redo')
    await click('#undo')
    await click('#inside')
    await shot('PorchCut')
    if (!process.env.SOFT) {
      await click('#walk')
      await p.waitForSelector('body.walking')
      await click('#endWalk')
    }
    await click('#exitRoom')
    await p.goto('http://localhost:4132/?sample=kiln')
    await ready()
    const kiln = JSON.parse(await save('json', 'Kiln'))
    assert.equal(Object.keys(kiln.lots).length, 10)
    await shot('kilnUI')
    await save('png', 'Kiln')
    if (process.env.MODELS)
      for (const ext of ['glb', 'nbt', 'litematic', 'mcstructure', 'schem']) await save(ext, 'Kiln')
    await p.reload()
    await ready()
    assert.deepEqual(kiln, JSON.parse(await save('json')))
    assert.deepEqual(errors, [])
    console.log('Porch, low stoop, roof replacement, undo and export PASS')
  } finally {
    await b.close()
  }
})()
