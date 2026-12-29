const { chromium } = require('playwright')
const fs = require('node:fs/promises')
const assert = require('node:assert/strict')
;(async () => {
  const { zipSync } = await import('three/addons/libs/fflate.module.js')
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
    const shot = async (n) => {
      if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + n + '.png' })
    }
    const ready = async () => {
      await p.waitForSelector('body[data-ready]')
      await p.waitForSelector('#world[data-building]', { state: 'detached' })
    }
    await p.route('http://localhost:4132/**', (route) =>
      route.fulfill({ contentType: 'text/html', path: process.env.FILE || 'dist/index.html' }),
    )
    await p.goto('http://localhost:4132/?sample=blocks')
    await ready()
    const png = Buffer.from(
      await p.evaluate(() => {
        const can = document.createElement('canvas'),
          ctx = can.getContext('2d')
        can.width = can.height = 32
        ctx.fillStyle = '#efe9df'
        ctx.fillRect(0, 0, 32, 32)
        ctx.fillStyle = '#443456'
        ctx.fillRect(0, 0, 32, 16)
        return can.toDataURL().split(',')[1]
      }),
      'base64',
    )
    const pack = Buffer.from(
      zipSync(
        Object.fromEntries(
          ['acacia_planks', 'stone_bricks', 'oak_planks', 'oak_log', 'test_unused'].map((n) => [
            'assets/minecraft/textures/block/' + n + '.png',
            png,
          ]),
        ),
      ),
    )
    const save = async (ext) => {
      await p.click(ext === 'glb' ? '#export' : '#menuToggle')
      const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-save=' + ext + ']')])
      return fs.readFile(await dl.path())
    }
    const before = await save('png')
    const orig = JSON.parse(await save('json'))
    const importPack = async (data) => {
      await p.click('#menuToggle')
      const [dialog] = await Promise.all([p.waitForEvent('filechooser'), p.click('#textures')])
      await dialog.setFiles({ name: 'Test.zip', mimeType: 'application/zip', buffer: data })
      await p.waitForFunction(() => !document.querySelector('#textures').disabled)
    }
    await importPack(pack)
    const read = () => p.evaluate(() => JSON.parse(localStorage.getItem('voxel-atlas-pack-v2')))
    const stored = await read()
    assert.deepEqual(Object.keys(stored.images).sort(), [
      'acacia_planks',
      'oak_log',
      'oak_planks',
      'stone_bricks',
    ])
    assert.match(await p.textContent('#packCount'), /Поверхности 8 из 64 · PNG 4/)
    assert.match(await p.textContent('#packReport'), /bookshelf/)
    assert.ok(!before.equals(await save('png')))
    assert.deepEqual(orig, JSON.parse(await save('json')))
    await p.reload()
    await ready()
    assert.equal(await p.textContent('#textureName'), 'Текстуры · Test')
    await importPack(Buffer.from('not a zip'))
    assert.deepEqual(await read(), stored)
    await p.click('#menuToggle')
    await p.click('#defaultPack')
    await ready()
    assert.equal(await read(), null)
    assert.ok(before.equals(await save('png')))
    console.log('Pack changes the image, preserves the project, survives reload and resets cleanly')
    await p.click('[data-tool=repaint]')
    await p.mouse.click(582, 338)
    await p.waitForSelector('#panel')
    await ready()
    await shot('roofMenu')
    await p.click('[data-prop=roofMat]:nth-child(5)')
    await ready()
    await p.click('.tabs button:nth-child(2)')
    await p.click('[data-prop=wallMat]:nth-child(4)')
    await ready()
    await shot('wallMenu')
    const edited = await p.evaluate(() =>
      JSON.parse(localStorage.getItem('voxel-atlas-project-v3-blocks')),
    )
    assert.ok(Object.values(edited.lots).every((l) => l.custom.roofMat === 4 && l.custom.wallMat === 3))
    for (const [width, height] of [
      [320, 640],
      [390, 844],
      [844, 390],
    ]) {
      await p.setViewportSize({ width, height })
      await p.click('.tabs button:first-child')
      await shot('roofMenu' + width)
      assert.ok(
        await p
          .locator('.choice.material .seg button')
          .evaluateAll((bs) => bs.every((b) => b.scrollWidth <= b.clientWidth + 1)),
      )
    }
    assert.deepEqual(errors, [])
    console.log('Material controls, persistence and mobile layout PASS')
  } finally {
    await b.close()
  }
})()
