const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const h = (look) => ({ h: 2, look, custom: {} })
const state = { version: 1, seed: 42716, lots: { 111: h(30), 113: h(17) } }
;(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined,
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const p = await b.newPage({ viewport: { width: 1180, height: 800 } })
    p.setDefaultTimeout(75000)
    const errors = []
    p.on('pageerror', (e) => errors.push(String(e)))
    await p.route('http://localhost:4132/**', (route) =>
      route.fulfill({ contentType: 'text/html', path: process.env.FILE || 'dist/index.html' }),
    )
    const key = 'voxel-atlas-project-v3'
    await p.addInitScript(
      ([k, s]) => {
        if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(s))
      },
      [key, state],
    )
    await p.goto('http://localhost:4132/')
    const ready = async () => {
      await p.waitForSelector('body[data-ready=true]', { timeout: 50000 })
      await p.waitForTimeout(630)
    }

    const get = () => p.evaluate((k) => JSON.parse(localStorage.getItem(k)).lots, key)
    const turn = async (dx) => {
      await p.mouse.move(512, 500)
      await p.mouse.down()
      await p.mouse.move(512 + dx, 500, { steps: 2 })
      await p.mouse.up()
      await p.mouse.move(1, 1)
      await p.waitForTimeout(720)
    }
    await ready()
    // Aim at the two facing walls, rotating the camera to reveal the opposite one.
    for (const [x, y, t, look] of [
      [549, 354, 'Оазис', 30],
      [647, 361, 'Сакура', 17],
    ]) {
      if (look === 17) await turn(73)
      await p.mouse.move(x, y)
      await p.waitForTimeout(850)
      const tip = await p.textContent('#placement')
      assert.equal(tip, 'Крытый переход · 2 этаж · ' + t)
      await p.mouse.click(x, y)
      await ready()
      await p.mouse.move(1, 1)
      assert.equal((await get())[112].look, look)
      await p.keyboard.press('Control+z')
      await ready()
      assert.deepEqual(await get(), state.lots)
      await p.keyboard.press('Control+y')
      await ready()
      assert.equal((await get())[112].look, look)
      await p.reload()
      await ready()
      await p.click('#styles')
      assert.equal(await p.textContent('#styleTitle'), t)
      await p.click('#closeStyles')
      await p.keyboard.press('Control+z')
      await ready()
      assert.deepEqual(await get(), state.lots)
      console.log('passed', t)
    }
    assert.deepEqual(errors, [])
  } finally {
    await b.close()
  }
})()
