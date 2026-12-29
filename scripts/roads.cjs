const { chromium } = require('playwright')
const fs = require('node:fs/promises')
const assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined,
    args: [process.env.SOFT ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
  })
  try {
    const { readTerrain } = await import('../src/terrain-file.js')
    const { landFixture, landVolume } = await import('../tests/fixtures/land.js')
    const p = await b.newPage({ viewport: { width: 1180, height: 800 } })
    const errors = []
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(e.message)
    })
    p.setDefaultTimeout(60000)
    await p.route('http://localhost:4132/**', (route) =>
      route.fulfill({ contentType: 'text/html', path: process.env.FILE || 'dist/index.html' }),
    )
    const ready = () => p.waitForSelector('body[data-ready=true]')
    const shot = async (n) => {
      if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/roads-' + n + '.png' })
    }
    const save = async (withRoads, name) => {
      await p.click('#export')
      await p.locator('#saveRoads').setChecked(withRoads)
      const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-save=schem]')])
      if (process.env.SHOTS) await dl.saveAs(process.env.SHOTS + '/' + name + '.schem')
      return readTerrain(await fs.readFile(await dl.path()))
    }
    await p.goto('http://localhost:4132/?sample=twinGates')
    await ready()
    await shot('bordered')
    await p.mouse.move(621, 650)
    await p.waitForSelector('#placement small')
    assert.equal(await p.textContent('#placement small'), 'minecraft:stone_bricks')
    await p.mouse.move(645, 650)
    await p.waitForFunction(
      () => document.querySelector('#placement small')?.textContent === 'minecraft:dirt_path',
    )
    await p.waitForFunction(() => getComputedStyle(document.querySelector('#placement')).opacity === '1')
    await shot('hover')
    await p.mouse.move(1, 1)
    const paved = await save(true, 'pagodas-roads')
    const plain = await save(false, 'pagodas')
    assert.ok(
      paved.names.includes('minecraft:dirt_path') && !plain.names.includes('minecraft:dirt_path'),
    )
    assert.ok(paved.d > plain.d)
    console.log('Roads on / off', paved.w, paved.d, plain.w, plain.d)
    await p.click('#menuToggle')
    await shot('menu')
    await p.selectOption('#roadPaving', 'causeway')
    await ready()
    await p.mouse.move(1, 1)
    await shot('causeway')
    await p.keyboard.press('Control+z')
    await ready()
    assert.equal(await p.inputValue('#roadPaving'), 'bordered')
    await p.keyboard.press('Control+y')
    await ready()
    await p.reload()
    await ready()
    assert.equal(await p.inputValue('#roadPaving'), 'causeway')
    const road = await save(true, 'pagodas-stone')
    assert.ok(!road.names.includes('minecraft:dirt_path'))
    assert.equal(road.d, paved.d)
    console.log('Material change, undo, redo, reload and .schem PASS')
    const m = landVolume(56, 56, 40)
    m.voxels.fill(0)
    m.voxels.fill(2, 0, m.w * m.d * 5)
    await p.setInputFiles('#landInput', {
      name: 'grass.schem',
      mimeType: 'application/octet-stream',
      buffer: Buffer.from(await landFixture(2, m)),
    })
    await p.waitForSelector('body.landWorld[data-ready=true]')
    await p.waitForFunction(() => !document.querySelector('#saveLand').disabled)
    await p.selectOption('#landPaving', 'spruce_planks')
    await ready()
    await p.waitForFunction(() => !document.querySelector('#saveLand').disabled)
    await shot('loaded')
    await p.click('#plan')
    await p.click('#landPath')
    await p.selectOption('#pathMaterial', 'gravel')
    await p.mouse.move(330, 535)
    await p.mouse.down()
    await p.mouse.move(905, 535, { steps: 10 })
    await p.mouse.up()
    await p.waitForFunction(() => !document.querySelector('#saveLand').disabled)
    await p.mouse.move(480, 535)
    await p.waitForFunction(() =>
      document.querySelector('#landXY').textContent.includes('minecraft:gravel'),
    )
    await shot('gravel')
    const [download] = await Promise.all([p.waitForEvent('download'), p.click('#saveLand')])
    const result = await readTerrain(await fs.readFile(await download.path()))
    assert.ok(result.names.includes('minecraft:gravel'))
    assert.ok(result.names.includes('minecraft:spruce_planks'))
    assert.deepEqual(errors, [])
    console.log('Loaded terrain, automatic materials, gravel stroke, block readout and export PASS')
  } finally {
    await b.close()
  }
})()
