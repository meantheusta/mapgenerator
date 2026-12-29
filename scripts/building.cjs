const { chromium } = require('playwright')
const assert = require('node:assert/strict')
;(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined,
    args: [process.env.SOFT ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
  })
  try {
    const errors = []
    const p = await b.newPage({
      viewport: { width: 1366, height: 820 },
      hasTouch: true,
      acceptDownloads: true,
    })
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
    const choose = async (q, v) => {
      await p.selectOption(q, String(v))
      await ready()
    }
    const state = () =>
      p.evaluate(() => JSON.parse(localStorage.getItem('voxel-atlas-project-v3'))?.lots)
    const shot = async (n) => {
      console.log(n)
      if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + n + '.png' })
    }
    await p.goto('http://localhost:4132/')
    await ready()
    await shot('start')
    await click('#menuToggle')
    await click('#new')
    await p.keyboard.press('b')
    await p.mouse.move(531, 230)
    await p.mouse.down()
    await p.mouse.move(985, 530, { steps: 5 })
    await p.mouse.move(834, 390, { steps: 4 })
    await p.waitForSelector('#placement.visible')
    assert.match(await p.textContent('#placement'), /3 × 2.*\+6/)
    assert.equal(Object.keys(await state()).length, 0)
    await shot('drag')
    await p.mouse.up()
    await ready()
    let six = await state()
    assert.equal(Object.keys(six).length, 6)
    await click('#undo')
    assert.equal(Object.keys(await state()).length, 0)
    await click('#redo')
    assert.deepEqual(await state(), six)
    await choose('#planeLevel', 0)
    await p.mouse.move(680, 384)
    await p.mouse.down()
    await p.mouse.move(978, 380, { steps: 4 })
    assert.match(await p.textContent('#placement'), /\+1$/)
    await p.keyboard.press('Escape')
    await p.mouse.up()
    assert.deepEqual(await state(), six)
    assert.ok(!(await p.isVisible('#zone')))
    await choose('#planeLevel', 1)
    await p.mouse.move(530, 230)
    await p.mouse.down()
    await p.mouse.move(828, 235, { steps: 3 })
    await p.mouse.up()
    await ready()
    const nine = await state()
    assert.equal(Object.values(nine).filter((l) => l.h === 2).length, 3)
    await shot('secondLevel')
    await choose('#planeLevel', 0)
    await click('[data-tool=remove]')
    await p.mouse.move(525, 230)
    await p.mouse.down()
    await p.mouse.move(685, 230)
    await p.mouse.up()
    await ready()
    assert.equal(Object.values(await state()).filter((l) => l.layers[0] === null).length, 2)
    await click('#undo')
    assert.deepEqual(await state(), nine)
    await choose('#planeLevel', -1)
    await click('[data-tool=build]')
    await click('#plan')
    await p.mouse.move(10, 10)
    await shot('wide')
    await click('[data-tool=repaint]')
    await p.mouse.click(683, 395)
    await p.waitForSelector('#panel')
    await ready()
    await choose('#structure', 3)
    await choose('#axis', 1)
    await click('.tabs button:nth-child(2)')
    await choose('#windowType', 2)
    await shot('archPanel')
    let changed = await state()
    assert.ok(
      Object.values(changed).every(
        (l) => l.custom.axis === 1 && l.custom.structure === 3 && l.custom.windowType === 2,
      ),
    )
    await click('.tabs button:first-child')
    await choose('#axis', 2)
    await shot('axisZ')
    await choose('#structure', 4)
    assert.ok(!(await p.isVisible('#axis')))
    await click('#undo')
    assert.equal(await p.inputValue('#axis'), '2')
    await choose('#axis', 1)
    await shot('roofPanel')
    await click('#collapse')
    await shot('newHouse')
    await p.reload()
    await ready()
    assert.deepEqual(await state(), changed)
    console.log('Area, reversal, fixed levels, erase, undo and architecture PASS')
    await click('#menuToggle')
    await click('#new')
    await p.setViewportSize({ width: 375, height: 760 })
    await click('#plan')
    await click('#boxBuild')
    const cd = await p.context().newCDPSession(p)
    const touch = (type, ...touchPoints) => cd.send('Input.dispatchTouchEvent', { type, touchPoints })
    await touch('touchStart', { x: 126, y: 275 })
    await touch('touchMove', { x: 252, y: 351 })
    await p.waitForSelector('#zone:visible')
    await shot('dragPhone')
    await touch('touchMove', { x: 176, y: 724 })
    await p.waitForSelector('#dropCancel.active')
    await shot('cancelPhone')
    await touch('touchEnd')
    assert.deepEqual(await state(), {})
    await touch('touchStart', { x: 126, y: 275 })
    await touch('touchMove', { x: 252, y: 351 })
    await touch('touchEnd')
    await ready()
    assert.equal(Object.keys(await state()).length, 6)
    await click('#undo')
    assert.deepEqual(await state(), {})
    await click('#single')
    await touch('touchStart', { x: 185, y: 352 })
    await p.waitForSelector('#placement.visible')
    await touch('touchMove', { x: 188, y: 735 })
    await touch('touchEnd')
    assert.deepEqual(await state(), {})
    for (const [width, height] of [
      [320, 640],
      [375, 760],
      [680, 355],
      [844, 390],
      [1024, 768],
    ]) {
      await p.setViewportSize({ width, height })
      await p.waitForTimeout(90)
      const bounds = await p.locator('#planTools').boundingBox()
      const tools = await p.locator('.tools').boundingBox()
      assert.ok(
        bounds.x >= 0 &&
          bounds.y >= 0 &&
          bounds.x + bounds.width <= width &&
          bounds.y + bounds.height <= height,
      )
      assert.ok(bounds.y + bounds.height <= tools.y || bounds.x + bounds.width <= tools.x)
      await shot('plan' + width)
    }
    assert.deepEqual(errors, [])
    console.log('Touch drag, cancellation and five screen sizes PASS')
  } finally {
    await b.close()
  }
})()
