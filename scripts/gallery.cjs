const { chromium } = require('playwright')
const fs = require('node:fs/promises')
const assert = require('node:assert/strict')
const zlib = require('node:zlib')
;(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined,
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const errors = []
    const p = await b.newPage({ viewport: { width: 1366, height: 934 }, acceptDownloads: true })
    p.setDefaultTimeout(45000)
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message)
    })
    await p.route('http://localhost:4132/**', (route) =>
      route.fulfill({ contentType: 'text/html', path: process.env.FILE || 'dist/index.html' }),
    )
    await p.goto('http://localhost:4132/?view=buildings')
    await p.waitForSelector('#library[open]')
    const cards = p.locator('#buildingGrid article:visible')
    assert.equal(await cards.count(), 20)
    await p.evaluate(() =>
      Promise.all([...document.querySelectorAll('#buildingGrid img')].map((img) => img.decode())),
    )
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/gallery.png' })
    await p.getByRole('button', { name: 'Торговля', exact: true }).click()
    assert.equal(await cards.count(), 6)
    const save = p.locator('[data-name=bakery] .scheme')
    const initial = await p.evaluate(() => localStorage.getItem('voxel-atlas-project-v3'))
    const [file] = await Promise.all([p.waitForEvent('download'), save.click()])
    assert.equal(file.suggestedFilename(), 'voxel-atlas-bakery.schem')
    const raw = zlib.gunzipSync(await fs.readFile(await file.path()))
    for (const item of ['Schematic', 'minecraft:smoker', 'minecraft:spruce_door', 'minecraft:lantern'])
      assert.ok(raw.includes(item), item)
    if (process.env.SHOTS) await file.saveAs(process.env.SHOTS + '/browser-bakery.schem')
    assert.equal(initial, await p.evaluate(() => localStorage.getItem('voxel-atlas-project-v3')))
    await p.locator('[data-name=cornerShop] .primary').click()
    await p.waitForSelector('#library[open]', { state: 'detached' })
    await p.waitForFunction(() =>
      Object.values(JSON.parse(localStorage.getItem('voxel-atlas-project-v3') || '{}').lots || {}).some(
        (l) => l.custom?.shop === 2,
      ),
    )
    await p.locator('#undo').click()
    await p.waitForFunction(
      () =>
        !Object.values(
          JSON.parse(localStorage.getItem('voxel-atlas-project-v3') || '{}').lots || {},
        ).some((l) => l.custom?.shop === 2),
    )
    await p.locator('#buildings').click()
    await p.locator('#buildingFilters button').first().click()
    await p.setViewportSize({ width: 390, height: 844 })
    await p.locator('[data-name=observatory]').scrollIntoViewIfNeeded()
    assert.equal(await cards.count(), 20)
    assert.ok(
      await p.evaluate(
        () =>
          document.querySelector('#buildingGrid').scrollWidth <=
          document.querySelector('#buildingGrid').clientWidth,
      ),
    )
    await p.locator('#closeBuildings').click()
    await p.locator('#menuToggle').click()
    await p.locator('#browse').click()
    await p.keyboard.press('Escape')
    await p.waitForSelector('#library[open]', { state: 'detached' })
    await p.setViewportSize({ width: 1280, height: 880 })
    await p.goto('http://localhost:4132/?sample=gables&view=build')
    await p.waitForSelector('body[data-ready]')
    await p.waitForSelector('#world[data-building]', { state: 'detached' })
    if (process.env.SHOTS) {
      await p.mouse.move(2, 2)
      await p.waitForTimeout(700)
      await p.screenshot({ path: process.env.SHOTS + '/gables-site.png' })
    }
    await p.click('#export')
    await p.selectOption('#foundation', '4')
    const [slope] = await Promise.all([p.waitForEvent('download'), p.click('[data-save=schem]')])
    const support = zlib.gunzipSync(await fs.readFile(await slope.path()))
    assert.equal(support.readInt32BE(support.indexOf('WEOffsetY') + 9), -4)
    assert.ok(support.includes('minecraft:spruce_stairs[facing=north'))
    if (process.env.SHOTS) await slope.saveAs(process.env.SHOTS + '/browser-slope.schem')
    assert.deepEqual(errors, [])
    console.log(
      '20 cards, filtering, preview images, WorldEdit download without edits, opening, undo mobile menu and 4-block foundation passed',
    )
  } finally {
    await b.close()
  }
})().catch((err) => {
  console.error(err)
  process.exitCode = 1
})
