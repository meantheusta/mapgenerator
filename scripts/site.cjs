const { chromium } = require('playwright')
const fs = require('node:fs/promises')
const assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined,
    args: [process.env.SOFT ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
  })
  const p = await b.newPage({ viewport: { width: 1366, height: 855 }, acceptDownloads: true })
  p.setDefaultTimeout(45000)
  const errors = []
  const snap = async (label) => {
    if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + label + '.png' })
  }
  try {
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message, e.stack?.slice(0, 200))
    })
    await p.route('http://localhost:4132/**', (route) =>
      route.fulfill({ contentType: 'text/html', path: process.env.FILE || 'dist/index.html' }),
    )
    const { landFixture } = await import('../tests/fixtures/land.js')
    const { readTerrain } = await import('../src/terrain-file.js')
    const storage = 'voxel-atlas-project-v3'
    await p.addInitScript(
      (key) => localStorage.setItem(key, JSON.stringify({ seed: 42716, version: 1, lots: {} })),
      storage,
    )
    const lots = () => p.evaluate((key) => JSON.parse(localStorage.getItem(key)).lots, storage)
    const click = (s) => p.locator(s).click()
    const ready = async () => {
      await p.waitForSelector('body.landWorld[data-ready=true]')
      await p.waitForFunction(() => !document.querySelector('#saveLand').disabled)
    }
    const card = async (name, op) => {
      await click('#buildings')
      await click('[data-name=' + name + '] .' + op)
      await p.waitForSelector('#siteBar:visible')
    }
    await p.goto('http://localhost:4132/')
    await p.waitForSelector('body[data-ready]')
    await p.setInputFiles('#landInput', {
      name: 'map.schem',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from(await landFixture(3)),
    })
    await ready()
    await snap('site-map')
    await click('#plan')
    await click('#closeTerrain')
    // Placing a house against the very edge would cut off the roof.
    await p.mouse.click(287, 248)
    await ready()
    assert.equal(Object.keys(await lots()).length, 0)
    await click('#landMinimized')
    await click('#landPlace')
    await click('[data-name=bakery] .place')
    await p.mouse.move(550, 340)
    await p.waitForSelector('#placement:visible')
    await snap('site-preview')
    assert.equal(Object.keys(await lots()).length, 0)
    await p.mouse.click(550, 340)
    await ready()
    const first = await lots()
    assert.equal(Object.keys(first).length, 4)
    console.log('Placed bakery', Object.keys(first))
    await card('cornerShop', 'place')
    await p.mouse.click(550, 340)
    assert.deepEqual(await lots(), first)
    await p.mouse.click(864, 373)
    await ready()
    const both = await lots()
    assert.equal(Object.keys(both).length, 8)
    assert.match(await p.textContent('#landSummary'), /Зданий 2/)
    await snap('site-pair')
    await click('[data-tool=relocate]')
    await p.mouse.click(550, 340)
    await p.mouse.move(493, 570)
    await snap('site-moving')
    await p.mouse.click(493, 570)
    await ready()
    const moved = await lots()
    assert.notDeepEqual(moved, both)
    assert.equal(Object.keys(moved).length, 8)
    for (const [k, l] of Object.entries(both)) {
      if (l.custom.shop === 2) assert.deepEqual(moved[k], l)
      else {
        assert.notDeepEqual(moved[k].offset, l.offset)
        assert.deepEqual(moved[k].rooms, l.rooms)
      }
    }
    await click('#undo')
    await ready()
    assert.deepEqual(await lots(), both)
    await click('#redo')
    await ready()
    assert.deepEqual(await lots(), moved)
    console.log('Moved only bakery, preserved interiors and undo/redo')
    await p.mouse.click(493, 570)
    await ready()
    assert.equal(Object.keys(await lots()).length, 8)
    assert.ok(Object.entries(await lots()).some(([k, l]) => l.h > moved[k].h))
    await card('bakery', 'manual')
    await click('#recipePlan summary')
    await snap('site-manual')
    await p.locator('#recipeFloors button').filter({ hasText: 'Пекарня' }).first().click()
    assert.equal(await p.inputValue('#siteRoom'), '11')
    await p.mouse.click(825, 604)
    await ready()
    const self = await lots()
    const custom = Object.keys(self).find((k) => !moved[k])
    assert.equal(self[custom].rooms[0], 11)
    assert.equal(self[custom].custom.shop, 1)
    await click('#siteCancel')
    console.log('Custom bakery, hand-drawn floor plan')
    await click('#landMinimized')
    await p.selectOption('#landWidth', '0')
    await click('#landPath')
    await p.selectOption('#pathMaterial', 'cobblestone')
    await p.mouse.move(622, 504)
    await p.mouse.down()
    await p.mouse.move(814, 478, { steps: 5 })
    await p.mouse.up()
    await ready()
    await snap('site-path')
    assert.ok(await p.isEnabled('#landUndo'))
    const exportLand = async () => {
      const [file] = await Promise.all([p.waitForEvent('download'), click('#saveLand')])
      const bytes = await fs.readFile(await file.path())
      await click('#landMore summary')
      return await readTerrain(bytes)
    }
    const a = await exportLand()
    assert.ok(a.built)
    assert.ok(a.names.some((s) => s.includes('smoker')))
    assert.ok(a.names.some((s) => s.includes('spruce_door')))
    await click('#landUndo')
    const before = await exportLand()
    let count = 0
    for (let i = 0; i < a.voxels.length; i++)
      if (
        a.names[a.voxels[i]] !== before.names[before.voxels[i]] &&
        a.names[a.voxels[i]].includes('cobblestone')
      )
        count++
    assert.ok(count > 25)
    await click('#landRedo')
    const restored = await exportLand()
    assert.deepEqual(restored.voxels, a.voxels)
    console.log('Export includes', count, 'new cobble path blocks. Redo matches byte for byte.')
    await click('#landBuild')
    await click('#closeTerrain')
    await click('#plan')
    await snap('site-built')
    await p.setViewportSize({ width: 390, height: 844 })
    await click('#landMinimized')
    await click('#landPath')
    await snap('site-mobile')
    assert.ok(
      await p.evaluate(
        () =>
          document.querySelector('#terrain').scrollWidth <=
          document.querySelector('#terrain').clientWidth,
      ),
    )
    await p.setViewportSize({ width: 1366, height: 855 })
    await click('#landBuild')
    if (await p.isVisible('#closeTerrain')) await click('#closeTerrain')
    await click('#menuToggle')
    await click('#new')
    await ready()
    await p.evaluate(() => {
      document.querySelector('#motion').value = '0.25'
      window.starts = 0
      new MutationObserver((list) => {
        for (const entry of list) if (entry.oldValue === null) window.starts++
      }).observe(document.querySelector('#world'), {
        attributes: true,
        attributeFilter: ['data-building'],
        attributeOldValue: true,
      })
    })
    await p.mouse.click(714, 442)
    await p.waitForSelector('#world[data-building]')
    await p.mouse.dblclick(714, 442)
    await ready()
    await snap('site-assembly')
    await p.waitForSelector('#world[data-building]', { state: 'detached' })
    assert.ok(await p.evaluate(() => window.starts >= 2))
    const stacked = await lots()
    assert.ok(Object.values(stacked).some((l) => l.h >= 2))
    console.log(
      'Rapid 3D assembly on a slope',
      Object.values(stacked).map((l) => l.h),
    )
    await snap('site-assembled')
    assert.deepEqual(errors, [])
  } catch (e) {
    console.error(
      e.message?.slice(0, 650),
      e.stack?.split('\n').slice(-2),
      await p
        .locator('#landReport')
        .textContent()
        .catch(() => ''),
    )
    await snap('site-error')
    process.exitCode = 1
  } finally {
    await b.close()
  }
})()
