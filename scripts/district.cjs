const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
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
    const wait = async () => {
      await p.waitForFunction(() => !document.querySelector('#fillApply').disabled)
      return Number(await p.textContent('#fillCount'))
    }
    const range = async (s, value) =>
      p.locator(s).evaluate((el, n) => {
        el.value = n
        el.dispatchEvent(new Event('input', { bubbles: true }))
      }, value)
    const ready = async () => p.waitForSelector('body[data-ready]')
    await p.goto('http://localhost:4132/?view=fill')
    await p.waitForSelector('#fillPanel')
    await snap('flat')
    // No space for a roof. Widen the lasso, close it with Enter and reshape it.
    for (const pt of [
      [655, 222],
      [689, 222],
      [670, 258],
    ])
      await p.mouse.click(...pt)
    await click('#fillSeal')
    await p.waitForFunction(() => document.querySelector('#fillCount').textContent === '0')
    assert.ok(await p.isDisabled('#fillApply'))
    await click('#fillRedraw')
    for (const pt of [
      [642, 238],
      [1032, 238],
      [1032, 612],
      [642, 612],
    ])
      await p.mouse.click(...pt)
    await p.keyboard.press('Enter')
    await wait()
    const area = await p.textContent('#fillArea')
    const start = await p.locator('#fillHandles circle').first().boundingBox()
    await p.mouse.move(start.x + start.width / 2, start.y + start.height / 2)
    await p.mouse.down()
    await p.mouse.move(737, 320, { steps: 7 })
    await p.mouse.up()
    await wait()
    assert.notEqual(await p.textContent('#fillArea'), area)
    console.log('Too small, point selection, keyboard close and node drag')
    await click('#fillAll')
    const flat = await wait()
    assert.ok(flat > 0)
    assert.equal(await p.getAttribute('#scenic', 'aria-pressed'), 'false')
    assert.equal(await p.locator('#fillDoors path').count(), flat)
    assert.equal(+(await p.textContent('#fillAngled')), Math.round(flat / 4))
    await snap('flat-full')
    await click('#fillArrows')
    assert.equal(await p.locator('#fillDoors path').count(), 0)
    await click('#fillArrows')
    await range('#fillAngle', 100)
    assert.equal(await wait(), +(await p.textContent('#fillAngled')))
    await snap('diamonds')
    await range('#fillAngle', 0)
    await p.selectOption('#fillFacing', '2')
    await wait()
    assert.equal(+(await p.textContent('#fillAngled')), 0)
    assert.ok(
      await p
        .locator('#fillDoors path')
        .evaluateAll(
          (nodes) =>
            nodes.length > 0 && nodes.every((n) => n.getAttribute('transform').includes('rotate(0)')),
        ),
    )
    const arrow = p.locator('#fillDoors g').first()
    const anchor = await arrow.getAttribute('data-entry')
    await arrow.click()
    await wait()
    assert.equal(
      await p.locator('#fillDoors g[data-entry="' + anchor + '"]').getAttribute('data-face'),
      '1',
    )
    assert.equal(
      await p.locator('#fillDoors g[data-face="2"]').count(),
      Number(await p.textContent('#fillCount')) - 1,
    )
    await click('#fillResetDoors')
    await wait()
    assert.equal(await p.locator('#fillDoors g.fixedEntrance').count(), 0)
    console.log('0%, 25%, 100%, entrance overlays, north, manual turn and reset')
    await range('#fillAngle', 25)
    await p.selectOption('#fillFacing', 'mixed')
    await wait()
    await click('#fillOrbit')
    await snap('orbit')
    await click('#fillPlan')
    assert.deepEqual(await lots(), {})
    await p.keyboard.press('Escape')
    assert.deepEqual(await lots(), {})
    await click('#menuToggle')
    await click('#scenic')
    assert.equal(await p.getAttribute('#scenic', 'aria-pressed'), 'true')
    await snap('scenery')
    await click('#menuToggle')
    await click('#scenic')
    assert.equal(await p.getAttribute('#scenic', 'aria-pressed'), 'false')
    await snap('plain')
    await p.setInputFiles('#landInput', {
      name: 'slope.schem',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from(await landFixture(3)),
    })
    await p.waitForSelector('body.landWorld[data-ready]')
    await click('#landFill')
    await snap('empty')
    const points = [
      [540, 135],
      [1112, 148],
      [1145, 430],
      [870, 425],
      [882, 730],
      [545, 738],
      [540, 135],
    ]
    await p.mouse.move(...points[0])
    await p.mouse.down()
    for (const point of points.slice(1)) await p.mouse.move(...point, { steps: 9 })
    await p.mouse.up()
    const count = await wait()
    assert.ok(count > 0)
    console.log('Freehand on imported terrain', count)
    await snap('lasso')
    await click('#fillRoads')
    assert.equal(await wait(), count)
    await click('#fillRoads')
    await range('#fillDensity', 5)
    const low = await wait()
    await range('#fillDensity', 100)
    const high = await wait()
    assert.ok(high > low)
    console.log('Density', low, high)
    await click('#fillShuffle')
    await p.selectOption('#fillPurpose', 'shop')
    await p.selectOption('#fillSize', 'small')
    await p.selectOption('#fillStyle', 'look:26')
    await p.selectOption('#fillHeight', '3')
    await p.selectOption('#fillLayout', 'rows')
    await range('#fillAngle', 50)
    await p.selectOption('#fillFacing', 'in')
    const total = await wait()
    assert.equal(+(await p.textContent('#fillAngled')), Math.round(total / 2))
    assert.equal(await p.locator('#fillDoors path').count(), total)
    await snap('inward')
    await click('#fillOrbit')
    await p.waitForTimeout(360)
    await snap('three')
    assert.deepEqual(await lots(), {})
    await click('#fillApply')
    await ready()
    const applied = await lots()
    const save = await p.evaluate((key) => JSON.parse(localStorage.getItem(key)), storage)
    const { readProject } = await import('../src/files.js')
    assert.deepEqual(readProject(save).districts, save.districts)
    assert.ok(Object.keys(save.districts).length === 1)
    assert.equal(Object.values(applied).filter((l) => l.diagonal).length, Math.round(total / 2))
    assert.ok(new Set(Object.values(applied).map((l) => l.front)).size > 1)
    assert.deepEqual(readProject(save).lots, applied)
    assert.equal(Object.keys(applied).length, total)
    assert.ok(Object.values(applied).every((l) => l.look === 26 && l.custom.shop))
    console.log('Editable houses applied', total)
    await snap('applied')
    await click('#undo')
    await ready()
    assert.deepEqual(await lots(), {})
    await click('#redo')
    await ready()
    assert.deepEqual(await lots(), applied)
    const [file] = await Promise.all([p.waitForEvent('download'), click('#saveLand')])
    const full = await readTerrain(await fs.readFile(await file.path()))
    assert.ok(full.built && full.names.some((name) => name.includes('_door[')))
    const directions = new Set(
      full.names
        .filter((n) => n.includes('_door[') && n.includes('half=lower'))
        .map((n) => n.match(/facing=(\w+)/)[1]),
    )
    assert.ok(directions.size > 1)
    console.log('Door states in .schem:', Array.from(directions))
    await click('#closeTerrain')
    await p.keyboard.press('f')
    await click('#fillAll')
    await wait()
    await p.keyboard.press('Escape')
    assert.deepEqual(await lots(), applied)
    console.log('Terrain export, undo, redo and cancelled second pass')
    await p.setViewportSize({ width: 390, height: 844 })
    await click('#menuToggle')
    await click('#fillMenu')
    await snap('phone')
    await click('#fillAll')
    await wait()
    await snap('phone-full')
    assert.ok(
      await p.evaluate(
        () =>
          document.querySelector('#fillPanel').scrollWidth <=
          document.querySelector('#fillPanel').clientWidth,
      ),
    )
    await click('#fillClose')
    assert.deepEqual(errors, [])
  } catch (e) {
    console.error(
      e.message?.slice(0, 530),
      e.stack?.split('\n').slice(-2),
      await p
        .locator('#fillStatus')
        .textContent({ timeout: 2000 })
        .catch(() => ''),
    )
    await snap('error')
    process.exitCode = 1
  } finally {
    await b.close()
  }
})()
