const { chromium } = require('playwright')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const { zipSync } = require('three/addons/libs/fflate.module.js')
// A high-contrast resource pack assembled only from this project's own art.
// Strongly separate the species; a stray selection must be obvious.
function samples(tiles) {
  const result = {}
  function add(name, tile, rgb, opts = {}) {
    const px = new Uint8ClampedArray(1024)
    for (let i = 0; i < 256; i++) {
      const k = 4 * ((tile % 8) * 16 + (i % 16) + 128 * (Math.floor(tile / 8) * 16 + (i >> 4)))
      for (let j = 0; j < 3; j++)
        px[i * 4 + j] = (tiles[k + j] * parseInt(rgb.slice(j * 2, j * 2 + 2), 16)) / 235
      px[i * 4 + 3] =
        opts.pane && i % 16 && i % 16 < 15 && i >> 4 > 0 && i >> 4 < 15 && (i % 16) + (i >> 4) !== 10
          ? 0
          : tiles[k + 3]
    }
    result[name] = Array.from(px)
  }
  for (const [key, c] of Object.entries({
    dark_oak: '533620',
    oak: 'c89a5c',
    acacia: 'bb5f32',
    spruce: '815329',
    birch: 'e2d79c',
    jungle: 'b98665',
    crimson: '882355',
    warped: '26918d',
    cherry: 'f9c0c3',
    mangrove: '812d2d',
  })) {
    add(key + '_planks', 1, c)
    const name = key + (['crimson', 'warped'].includes(key) ? '_stem' : '_log')
    add(name, 2, c)
    add(name + '_top', 5, c)
  }
  add('bookshelf', 13, 'ffffff')
  add('glass', 7, 'cceaf6', { pane: true })
  add('deepslate_tiles', 3, '514d61')
  add('deepslate_bricks', 3, '605d69')
  add('cobbled_deepslate', 4, '5e5863')
  add('stone_bricks', 3, '98979a')
  add('cobblestone', 4, '928f91')
  add('bricks', 19, 'b76547')
  add('sandstone', 0, 'ecd8a3')
  add('white_terracotta', 0, 'd7b6a2')
  add('grass_block_top', 24, 'bcbcbc')
  add('short_grass', 26, 'bbbbbb')
  for (const n of ['short_grass', 'grass_block_top']) {
    const a = result[n]
    for (let i = 0; i < 1024; i += 4) {
      a[i] = a[i + 2] = a[i + 1]
    }
  }
  return result
}
function design(look, grid, custom = {}) {
  const lots = {}
  for (const [k, v] of Object.entries(grid)) {
    const deck = v === 'deck'
    lots[k] = {
      look,
      custom,
      h: deck ? 2 : v,
      ...(deck ? { kind: 'deck', layers: ['build', 'deck'] } : {}),
    }
  }
  return { seed: 42716, lots, version: 1 }
}
const scenes = {
  library: {
    version: 1,
    seed: 42716,
    lots: { 112: { look: 10, h: 2, custom: { color: 13 }, rooms: { 1: 3 } } },
  },
  north: design(22, { 111: 1, 112: 2, 127: 1 }),
  amethyst: design(
    27,
    { 96: 1, 97: 1, 111: 1, 98: 'deck' },
    { chimney: 1, porch: 1, wall: 0, wallMat: 0 },
  ),
  joins: design(27, { 96: 2, 97: 2, 111: 2, 112: 'deck', 113: 1 }, { annex: 1, chimney: 1, porch: 1 }),
  front: design(22, { 111: 1, 112: 2 }),
}
;(async () => {
  const { makeTiles } = await import('../src/surfaces.js')
  const base = samples(makeTiles())
  const dir = process.env.SHOTS || 'dist/review'
  await fs.mkdir(dir, { recursive: true })
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined,
    args: ['--enable-unsafe-swiftshader'],
  })
  try {
    const errors = []
    const p = await browser.newPage({ viewport: { width: 980, height: 810 } })
    p.setDefaultTimeout(50000)
    p.on('pageerror', (e) => errors.push(e.message))
    const pngs = await p.evaluate((raw) => {
      const c = document.createElement('canvas'),
        ctx = c.getContext('2d')
      c.width = c.height = 16
      return Object.entries(raw).map(([name, array]) => {
        ctx.putImageData(new ImageData(new Uint8ClampedArray(array), 16, 16), 0, 0)
        return ['assets/minecraft/textures/block/' + name + '.png', c.toDataURL().split(',')[1]]
      })
    }, base)
    const data = zipSync(
      Object.fromEntries(pngs.map(([name, buf]) => [name, Buffer.from(buf, 'base64')])),
    )
    await p.route('http://localhost:4132/**', (route) =>
      route.fulfill({ contentType: 'text/html', path: process.env.FILE || 'dist/index.html' }),
    )
    const ready = async () => {
      await p.waitForSelector('body[data-ready]')
      await p.waitForSelector('#world[data-building]', { state: 'detached' })
    }
    for (const id of (process.env.SCENES || 'north amethyst joins front').split(' ')) {
      const s = scenes[id]
      const url = 'http://localhost:4132/?view=build&sample=blocks&textures=1'
      if (p.url() === 'about:blank') {
        await p.addInitScript(() => {
          if (location.protocol === 'http:')
            localStorage.setItem('voxel-atlas-project-v3-blocks', window.name)
        })
        await p.evaluate((json) => (window.name = json), JSON.stringify(s))
        await p.goto(url)
        await ready()
        if (!process.env.NO_PACK) {
          await p.setInputFiles('#packFile', {
            name: 'Spectrum.zip',
            mimeType: 'application/zip',
            buffer: Buffer.from(data),
          })
          await p.waitForSelector('#packHint', { state: 'hidden' })
          await ready()
        } else await p.click('#skipPack')
      } else {
        await p.evaluate((json) => (window.name = json), JSON.stringify(s))
        await p.reload()
        await ready()
        if (process.env.NO_PACK) await p.click('#skipPack')
      }
      const pos = await p.evaluate(() => localStorage.getItem('voxel-atlas-project-v3-blocks'))
      assert.deepEqual(JSON.parse(pos), s)
      const { mouse } = p
      if (id === 'library') {
        await p.keyboard.press('i')
        await ready()
        await p.keyboard.press('f')
        await p.waitForSelector('body.walking')
        await ready()
        await p.keyboard.press('PageUp')
        await p.waitForFunction(() => document.querySelector('#walkName').textContent === 'Библиотека')
        await p.keyboard.press('l')
        await p.waitForSelector('body[data-time="1"]')
        await p.screenshot({ path: dir + '/walk-ui.png' })
      } else if (id !== 'front') {
        await mouse.move(455, 420)
        await mouse.down()
        await mouse.move(id === 'north' ? 536 : 426, 448, { steps: 3 })
        await mouse.up()
      }
      if (id !== 'library') {
        await mouse.move(493, 410)
        await mouse.wheel(0, id === 'north' ? -20 : id === 'front' ? -40 : -115)
      }
      await mouse.move(2, 2)
      await p.waitForTimeout(540)
      await p.evaluate(
        () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))),
      )
      const image = await p.evaluate(() => {
        const c = document.createElement('canvas'),
          world = document.querySelector('#world')
        c.width = world.width
        c.height = world.height
        const ctx = c.getContext('2d')
        ctx.drawImage(document.querySelector('.sky'), 0, 0, c.width, c.height)
        ctx.drawImage(world, 0, 0)
        return c.toDataURL().split(',')[1]
      })
      await fs.writeFile(dir + '/' + id + '.png', Buffer.from(image, 'base64'))
      if (!process.env.NO_PACK && (id === 'amethyst' || id === 'north')) {
        const ratio = await p.evaluate(
          async ({ image, id }) => {
            const im = new Image()
            im.src = 'data:image/png;base64,' + image
            await im.decode()
            const c = document.createElement('canvas'),
              ctx = c.getContext('2d')
            c.width = im.width
            c.height = im.height
            ctx.drawImage(im, 0, 0)
            const area = id === 'north' ? [539, 385, 90, 68] : [389, 215, 150, 80]
            const data = ctx.getImageData(...area).data
            let cover = 0
            for (let i = 0; i < data.length; i += 4) {
              const r = data[i],
                g = data[i + 1],
                b = data[i + 2]
              if (id === 'north' ? b > 1.1 * r && b > 1.05 * g : b > g * 1.35 && r > g * 1.6) cover++
            }
            return (cover * 4) / data.length
          },
          { image, id },
        )
        console.log(id, 'dominant material fraction', ratio)
        if (!process.env.BASELINE) assert.ok(ratio > 0.9)
      }
      console.log('Rendered', id)
    }
    assert.deepEqual(errors, [])
  } finally {
    await browser.close()
  }
})()
