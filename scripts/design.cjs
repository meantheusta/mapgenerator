const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  let b = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined,
    args: [process.env.SOFT ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
  })
  let errors = []
  try {
    let p = await b.newPage({
      viewport: { width: 1376, height: 840 },
      acceptDownloads: true,
      hasTouch: true,
    })
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message, e.stack?.slice(0, 200))
    })
    p.on('console', (e) => {
      if (e.type() === 'error') console.log(e.text().slice(0, 480))
    })
    await p.route('http://localhost:4132/**', (route) =>
      route.fulfill({ contentType: 'text/html', path: process.env.FILE || 'dist/index.html' }),
    )
    await p.goto('http://localhost:4132/?view=styles')
    const ready = () => p.waitForSelector('body[data-ready]', { timeout: 50000 })
    const model = () => p.waitForSelector('#styleRender[data-ready]', { timeout: 20000 })
    const shot = async (n) => {
      await ready()
      await p.waitForTimeout(150)
      if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + n + '.png' })
      console.log(n)
    }
    const click = async (q) => {
      await p.click(q)
      await ready()
    }
    const state = () =>
      p.evaluate(() => JSON.parse(localStorage.getItem('voxel-atlas-project-v3'))?.lots)
    const bounds = async (q, w, h) => {
      const box = await p.locator(q).boundingBox()
      assert.ok(
        box && box.x >= 0 && box.y >= 0 && box.x + box.width <= w + 0.2 && box.y + box.height <= h + 0.2,
        q + ' ' + JSON.stringify(box),
      )
    }
    await ready()
    await model()
    await shot('catalog')
    await click('#families button:nth-child(4)')
    await click('#cards button:nth-child(20)')
    await click('#reroll')
    await model()
    await shot('pagoda')
    const firstAngle = await p.locator('#styleRender').evaluate((el) => el.toDataURL())
    await click('#turnRight')
    assert.notEqual(firstAngle, await p.locator('#styleRender').evaluate((el) => el.toDataURL()))
    await p.selectOption('#scope', 'new')
    await model()
    assert.equal(await p.textContent('#useStyle'), 'Для новых домов')
    await p.selectOption('#scope', 'house')
    await model()
    assert.equal(await state(), undefined)
    for (const [width, height] of [
      [320, 640],
      [390, 844],
      [800, 390],
    ]) {
      await p.setViewportSize({ width, height })
      await shot('cat' + width)
      for (const q of ['#useStyle', '#variant', '#scope', '#styleRender', '#cards'])
        await bounds(q, width, height)
    }
    await p.setViewportSize({ width: 1376, height: 840 })
    await click('#closeStyles')
    await click('#inside')
    await click('#decor')
    await click('#flooring button:nth-child(9)')
    await click('#textiles button:nth-child(2)')
    await shot('decor')
    assert.equal((await state())[112].flooring[0], 8)
    assert.equal((await state())[112].textiles[0], 1)
    assert.ok(!(await state())[111].textiles)
    await click('#allFinish')
    assert.ok(Object.values(await state()).every((l) => l.flooring[0] === 8 && l.textiles[0] === 1))
    await click('#undo')
    assert.ok(!(await state())[111].textiles)
    await click('#redo')
    await click('#closeFinish')
    await click('#detail')
    await shot('hearth')
    for (const [width, height] of [
      [320, 640],
      [390, 844],
      [800, 390],
    ]) {
      await p.setViewportSize({ width, height })
      await click('#decor')
      await shot('decor' + width)
      for (const q of ['#finishPanel', '#roomPanel', '#exitRoom', '#closeFinish'])
        await bounds(q, width, height)
      await click('#closeFinish')
    }
    if (!process.env.SOFT) {
      await p.setViewportSize({ width: 1280, height: 800 })
      await click('#walk')
      await shot('fp')
      assert.equal(await p.textContent('#walkName'), 'Гостиная')

      const plan = () => p.locator('#walkMap').evaluate((el) => el.toDataURL())
      const start = await plan()
      await p.keyboard.down('w')
      await p.waitForTimeout(600)
      await p.keyboard.up('w')
      assert.notEqual(await plan(), start)
      await p.keyboard.press('r')
      assert.equal(await plan(), start)
      const pad = await p.locator('#stick').boundingBox()
      const touch = await p.context().newCDPSession(p)
      const down = { x: pad.x + pad.width * 0.5, y: pad.y + pad.height * 0.2, id: 1 }
      await touch.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [down] })
      await p.waitForTimeout(600)
      await touch.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
      assert.notEqual(await plan(), start)
      await p.keyboard.press('r')
      await click('#walkPrev')
      assert.equal(await p.textContent('#walkName'), 'Кухня')
      await click('#walkNext')
      assert.equal(await p.textContent('#walkName'), 'Гостиная')
      await click('#upWalk')
      assert.equal(await p.textContent('#walkLevel'), '2 этаж')
      await p.keyboard.press('Escape')
      await ready()
      assert.equal(await p.textContent('#levelLabel'), '2 этаж')
    }
    await click('#exitRoom')
    const saved = await state()
    await p.setInputFiles('#file', {
      name: 'bad.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"version":1,"seed":45,"lots":[]}'),
    })
    await p.waitForSelector('#toast:visible')
    assert.deepEqual(saved, await state())
    await p.reload()
    await ready()
    assert.ok(Object.values(await state()).every((l) => l.flooring[0] === 8 && l.textiles[0] === 1))
    assert.deepEqual(errors, [])
    console.log('PASS')
  } finally {
    await b.close()
  }
})()
