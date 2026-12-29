const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
;(async () => {
  const { names, indexPack } = await import('../src/pack-layout.js')
  const { zipSync } = await import('three/addons/libs/fflate.module.js')
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined,
    args: [process.env.SOFT ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
  })
  try {
    const p = await browser.newPage({ viewport: { width: 1166, height: 764 }, acceptDownloads: true })
    const errors = []
    p.setDefaultTimeout(75000)
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.log(String(e).slice(0, 200))
    })
    p.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text().slice(0, 260))
    })
    const shot = async (n) => {
      if (process.env.SHOTS) await p.screenshot({ path: process.env.SHOTS + '/' + n + '.png' })
    }
    await p.route('http://localhost:4132/**', (route) =>
      route.fulfill({ contentType: 'text/html', path: process.env.FILE || 'dist/index.html' }),
    )
    const ready = async () => {
      await p.waitForSelector('body[data-ready]')
      await p.waitForSelector('#world[data-building]', { state: 'detached' })
    }
    await p.goto('http://localhost:4132/?sample=blocks&textures=1')
    await ready()
    await p.waitForSelector('#packHint')
    await shot('import')
    // Each test tile is a flat, identifiable colour with a different mark
    // on its left edge. It contains no artwork from any game.
    const palette = [...names].map((name, i) => [
      40 + 23 * (i % 9),
      40 + 19 * (i % 10),
      70 + (i % 7) * 24,
    ])
    const pngs = await p.evaluate((colors) => {
      const can = document.createElement('canvas'),
        ctx = can.getContext('2d')
      can.width = can.height = 16
      return colors.map((rgb) => {
        ctx.fillStyle = 'rgb(' + rgb.join(',') + ')'
        ctx.fillRect(0, 0, 16, 16)
        ctx.fillStyle = 'rgb(25,63,14)'
        ctx.fillRect(0, 0, 2, 16)
        return can.toDataURL().split(',')[1]
      })
    }, palette)
    const files = Object.fromEntries(
      [...names].map((n, i) => [
        'demo/assets/minecraft/textures/' + (n.includes('/') ? '' : 'block/') + n + '.png',
        Buffer.from(pngs[i], 'base64'),
      ]),
    )
    const [dialog] = await Promise.all([p.waitForEvent('filechooser'), p.click('#choosePack')])
    await dialog.setFiles({
      name: 'Diagnostic.zip',
      mimeType: 'application/zip',
      buffer: Buffer.from(zipSync(files)),
    })
    await p.waitForSelector('#packHint', { state: 'hidden' })
    await ready()
    assert.match(await p.textContent('#packCount'), /64 из 64/)
    await p.mouse.move(2, 2)
    await shot('applied')
    console.log('All 64 surface groups bound')
    const download = async () => {
      await p.click('#export')
      const [dl] = await Promise.all([p.waitForEvent('download'), p.click('[data-save=glb]')])
      return fs.readFile(await dl.path())
    }
    const bytes = await download()
    const header = bytes.readUInt32LE(12)
    const model = JSON.parse(bytes.toString('utf8', 20, 20 + header))
    const bv = model.bufferViews[model.images[0].bufferView]
    const at = 28 + header + (bv.byteOffset ?? 0)
    const png = bytes.subarray(at, at + bv.byteLength)
    assert.equal(png.readUInt32BE(16), 256)
    const view =
      model.bufferViews[model.accessors[model.meshes[0].primitives[0].attributes.TEXCOORD_0].bufferView]
    const used = new Set()
    for (let i = 0; i < view.byteLength; i += 8) {
      const q = 28 + header + (view.byteOffset ?? 0) + i
      const id =
        Math.floor(bytes.readFloatLE(q) * 16) + Math.floor((1 - bytes.readFloatLE(q + 4)) * 16) * 16
      used.add(id)
    }
    assert.ok([...used].every((id) => id >= 64 && id < 64 + names.size))
    const saved = await p.evaluate(() => JSON.parse(localStorage.getItem('voxel-atlas-pack-v2')))
    const index = indexPack(Object.keys(saved.images))
    for (const name of [
      'spruce_planks',
      'oak_planks',
      'acacia_planks',
      'dark_oak_log',
      'poppy',
      'lantern',
      'glass',
      'stone_bricks',
    ]) {
      assert.ok(used.has(index[name]), name + ' absent')
    }
    const check = await p.evaluate(
      async ({ png, cells }) => {
        const img = new Image()
        img.src = 'data:image/png;base64,' + png
        await img.decode()
        const c = document.createElement('canvas')
        c.width = c.height = 256
        const ctx = c.getContext('2d', { willReadFrequently: true })
        ctx.drawImage(img, 0, 0)
        return cells.map((i) =>
          Array.from(
            ctx
              .getImageData((i % 16) * 16 + 8, 255 - (Math.floor(i / 16) * 16 + 8), 1, 1)
              .data.slice(0, 3),
          ),
        )
      },
      { png: png.toString('base64'), cells: [...names].map((n) => index[n]) },
    )
    assert.deepEqual(check, palette)
    console.log('GLB references only supplied images and every sampled RGB triplet matches the input')
    await p.reload()
    await ready()
    assert.ok(await p.isHidden('#packHint'))
    await p.click('#styles')
    await p.waitForSelector('#styleRender[data-ready]')
    await p.waitForSelector('#cards i[data-painted]')
    await shot('catalog')
    await p.click('#closeStyles')
    await p.mouse.click(582, 270)
    await ready()
    await shot('changed')
    await p.click('#undo')
    await ready()
    await p.click('#inside')
    await ready()
    await shot('room')
    if (!process.env.SOFT) {
      await p.click('#walk')
      await p.waitForSelector('body.walking')
      await shot('walking')
      await p.click('#endWalk')
    }
    assert.deepEqual(errors, [])
    console.log('Automatic restore, live thumbnails, click, undo and interior PASS')
  } finally {
    await browser.close()
  }
})()
