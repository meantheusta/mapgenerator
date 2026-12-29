const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
;(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined,
    args: [process.env.SOFT ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
  })
  try {
    const p = await b.newPage({ viewport: { width: 1440, height: 900 }, acceptDownloads: true })
    const errors = []
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message)
    })
    await p.route('http://localhost:4132/**', (route) =>
      route.fulfill({ contentType: 'text/html', path: process.env.FILE || 'dist/index.html' }),
    )
    const ready = () => p.waitForSelector('body[data-ready]', { timeout: 60000 })
    const click = async (selector) => {
      await p.click(selector)
      await ready()
    }
    const state = () =>
      p.evaluate(() => JSON.parse(localStorage.getItem('voxel-atlas-project-v3'))?.lots)
    const screenshot = async (name) => {
      if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + name + '.png' })
    }
    const save = async (type, name) => {
      await p.click(['png', 'json'].includes(type) ? '#menuToggle' : '#export')
      const [file] = await Promise.all([
        p.waitForEvent('download', { timeout: 60000 }),
        p.click('[data-save=' + type + ']'),
      ])
      if (process.env.SHOTS && name) await file.saveAs(process.env.SHOTS + '/' + name + '.' + type)
      return fs.readFile(await file.path())
    }
    await p.goto('http://localhost:4132/')
    await ready()
    if (process.env.SHOTS) {
      await save('png', 'outside')
      await click('#light')
      await save('png', 'sunset')
      await click('#light')
      await save('png', 'nighttime')
      await click('#light')
    }
    const before = await save('schem')
    await click('#inside')
    await screenshot('rooms')
    assert.equal(await p.locator('#roomType').inputValue(), '-1')
    if (process.env.SHOTS) await save('png', 'interior')
    await click('#detail')
    if (process.env.SHOTS) await save('png', 'hearth')
    const after = await save('schem')
    assert.ok(before.equals(after), 'schem should always include every storey')
    console.log('Whole home export from cutaway PASS')
    await click('#prevRoom')
    if (process.env.SHOTS) await save('png', 'cooking')
    await p.selectOption('#roomType', '3')
    await ready()
    assert.equal((await state())[111].rooms[0], 3)
    if (process.env.SHOTS) await save('png', 'reading')
    await click('#shuffleRoom')
    assert.equal((await state())[111].arrangements[0], 1)
    await click('#undo')
    assert.equal((await state())[111].arrangements, undefined)
    await click('#redo')
    assert.equal((await state())[111].arrangements[0], 1)
    await click('#higher')
    assert.equal(await p.textContent('#levelLabel'), '2 этаж')
    await click('#lower')
    await click('#exitRoom')
    await click('#styles')
    assert.equal(await p.locator('#cards button').count(), 35)
    await screenshot('catalog')
    await click('#families button:nth-child(4)')
    assert.equal(await p.locator('#cards button:visible').count(), 4)
    await click('#cards button:nth-child(20)')
    await p.selectOption('#variant', '4')
    await click('#useStyle')
    const changed = await state()
    assert.ok(Object.values(changed).every((l) => l.look === 19 && l.custom.variant === 4))
    assert.equal(changed[111].rooms[0], 3)
    const json = await save('json', 'newHome')
    if (process.env.SHOTS) await save('png', 'temple')
    await p.reload()
    await ready()
    assert.deepEqual(await state(), changed)
    await click('#menuToggle')
    await click('#new')
    await p.setInputFiles('#file', { name: 'House.json', mimeType: 'application/json', buffer: json })
    await p.waitForFunction(
      () => JSON.parse(localStorage.getItem('voxel-atlas-project-v3')).lots[111]?.rooms?.[0] === 3,
    )
    await ready()
    assert.deepEqual(await state(), changed)
    console.log('Choose room, rearrange, undo, redo, styles, reload and JSON import PASS')
    await click('#inside')
    for (const [width, height] of [
      [320, 640],
      [390, 844],
      [844, 390],
    ]) {
      await p.setViewportSize({ width, height })
      await p.waitForTimeout(100)
      for (const selector of ['#roomPanel', '.history', '.corner']) {
        let box = await p.locator(selector).boundingBox()
        assert.ok(
          box.x >= 0 && box.y >= 0 && box.x + box.width <= width && box.y + box.height <= height,
          JSON.stringify(box),
        )
      }
      await click('#styles')
      assert.ok(await p.locator('#catalog').evaluate((el) => el.scrollWidth - el.clientWidth < 3))
      await click('#closeStyles')
    }
    assert.deepEqual(errors, [])
    console.log('Narrow and landscape layouts PASS')
  } finally {
    await b.close()
  }
})()
