const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const { crc32 } = require('node:zlib')

;(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined,
    args: [process.env.SOFT ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
  })
  try {
    const { styleNames } = await import('../src/styles.js')
    const p = await b.newPage({ viewport: { width: 1366, height: 890 } })
    p.setDefaultTimeout(60000)
    const errors = []
    p.on('pageerror', (e) => errors.push(e.message))
    await p.route('http://localhost:4132/**', (route) =>
      route.fulfill({ contentType: 'text/html', path: process.env.FILE || 'dist/index.html' }),
    )
    const key = 'voxel-atlas-project-v3'
    await p.addInitScript((key) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(
          key,
          JSON.stringify({
            seed: 42716,
            version: 1,
            lots: {
              112: { look: 2, h: 2, custom: { structure: 3 }, rooms: { 0: 7 } },
              115: { look: 4, h: 1, custom: {} },
            },
          }),
        )
    }, key)
    const saved = () => p.evaluate((key) => JSON.parse(localStorage.getItem(key)).lots, key)
    const model = () => p.waitForSelector('#styleRender[data-ready]')
    const shot = async (n) => {
      if (process.env.SHOTS) {
        await p.waitForTimeout(170)
        await p.screenshot({ path: process.env.SHOTS + '/' + n + '.png' })
      }
    }
    const pixels = async () => crc32(await p.locator('#styleRender').evaluate((el) => el.toDataURL()))
    await p.goto('http://localhost:4132/?view=styles&look=9')
    await model()
    const original = await saved()
    assert.equal(await p.textContent('#styleTitle'), styleNames[9])
    await shot('mill')
    const start = await pixels()
    const c = await p.locator('#styleRender').boundingBox()
    await p.mouse.move(c.x + c.width / 2, c.y + c.height / 2)
    await p.mouse.down()
    await p.mouse.move(c.x + c.width * 0.8, c.y + c.height / 2)
    await p.mouse.up()
    await p.waitForTimeout(200)
    assert.notEqual(await pixels(), start)
    await p.click('#closeStyles')
    await p.click('#styles')
    const pictures = new Set(),
      titles = new Set()
    const cards = p.locator('#cards button')
    assert.equal(await cards.count(), styleNames.length)
    for (const [i, name] of styleNames.entries()) {
      await cards.nth(i).click()
      await model()
      assert.equal(await p.textContent('#styleTitle'), name)
      titles.add(await p.textContent('#styleFeatures'))
      pictures.add(await pixels())
      if ([14, 25, 26, 28, 33].includes(i)) await shot('style' + i)
    }
    assert.equal(titles.size, 35)
    assert.equal(pictures.size, 35)
    assert.deepEqual(await saved(), original)
    await p.click('#useStyle')
    assert.equal((await saved())[112].look, 34)
    assert.equal((await saved())[112].rooms[0], 7)
    assert.equal((await saved())[115].look, 4)
    await p.click('#styles')
    await cards.nth(19).click()
    await p.selectOption('#scope', 'all')
    await model()
    await shot('all')
    await p.click('#useStyle')
    await p.waitForSelector('body[data-ready]')
    const edited = await saved()
    assert.deepEqual(
      Object.values(edited).map((lot) => lot.look),
      [19, 19],
    )
    await p.click('#undo')
    assert.deepEqual(
      Object.values(await saved()).map((lot) => lot.look),
      [34, 4],
    )
    await p.click('#redo')
    assert.deepEqual(await saved(), edited)
    await p.reload()
    await model()
    assert.deepEqual(await saved(), edited)
    assert.deepEqual(errors, [])
    console.log(
      'PASS',
      pictures.size,
      'live previews, drag, descriptions, target, all, undo, redo, reload',
    )
  } finally {
    await b.close()
  }
})().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
