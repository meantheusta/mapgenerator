const { chromium } = require('playwright')
const fs = require('node:fs/promises')
const assert = require('node:assert/strict')
const { gunzipSync } = require('node:zlib')
;(async () => {
  const b = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined,
    args: [process.env.SOFT ? '--disable-webgl' : '--enable-unsafe-swiftshader'],
  })
  try {
    const errors = []
    const p = await b.newPage({ viewport: { width: 1366, height: 855 }, acceptDownloads: true })
    p.setDefaultTimeout(60000)
    p.on('pageerror', (e) => {
      errors.push(e.message)
      console.error(e.message, e.stack?.slice(0, 240))
    })
    await p.route('http://localhost:4132/**', (route) =>
      route.fulfill({ contentType: 'text/html', path: process.env.FILE || 'dist/index.html' }),
    )
    const { landFixture } = await import('../tests/fixtures/land.js')
    const { readTerrain } = await import('../src/terrain-file.js')
    const path = process.env.SHOTS
    const snap = async (label) => {
      if (path) await p.screenshot({ path: path + '/' + label + '.png' })
    }
    const ready = async () => {
      await p.waitForSelector('body.landWorld[data-ready=true]')
      await p.waitForSelector('#saveLand:enabled')
    }
    const upload = async (bytes) =>
      p.setInputFiles('#landInput', {
        name: 'land.schem',
        mimeType: 'application/octet-stream',
        buffer: Buffer.from(bytes),
      })
    const brush = (id) => p.click('[data-brush="' + id + '"]')
    const output = async (name, button = '#saveLand') => {
      if (button !== '#saveLand') await p.click('#export')
      const [file] = await Promise.all([p.waitForEvent('download'), p.click(button)])
      const bytes = await fs.readFile(await file.path())
      if (path) await file.saveAs(path + '/' + name + '.schem')
      await p.waitForSelector('#landMore[open]')
      assert.equal(
        (await p.textContent('#landLoadCmd')) + '.schem',
        '//schem load ' + file.suggestedFilename(),
      )
      if (['changes', 'exact', 'relative'].includes(name)) await snap(name + '-commands')
      await p.locator('#landMore summary').click()
      return bytes
    }
    const stroke = async (x, y, x1, y1) => {
      await p.mouse.move(x, y)
      await p.mouse.down()
      await p.mouse.move(x1, y1, { steps: 4 })
      await p.mouse.up()
    }
    await p.goto('http://localhost:4132/?sample=village&view=terrain')
    await ready()
    await snap('demo')
    assert.equal(await p.locator('dialog[open]').count(), 0)
    assert.equal(await p.locator('#landCanvas').count(), 0)
    const source = await landFixture(2)
    // Simulate dropping onto the primary world canvas rather than using a modal.
    const dt = await p.evaluateHandle(
      (bytes) => {
        const transfer = new DataTransfer()
        transfer.items.add(new File([Uint8Array.from(bytes)], 'server.schem'))
        return transfer
      },
      [...source],
    )
    await p.dispatchEvent('#world', 'drop', { dataTransfer: dt })
    await p.waitForFunction(() => document.querySelector('#landBadge').textContent.includes('v2'))
    await ready()
    await snap('map')
    assert.match(await p.textContent('#landSummary'), /Зданий 7/)
    const a = await output('world2')
    const full = await readTerrain(a)
    assert.ok(full.built)
    assert.equal(full.w, 120)
    assert.equal(full.d, 120)
    assert.equal(full.v, 2)
    assert.deepEqual(full.min, [280, 61, -460])
    assert.ok(full.names.some((s) => s.includes('spruce_door')))
    const patch = await output('changes', '#diffLand')
    assert.ok(!gunzipSync(patch).includes('minecraft:structure_void'))
    const layer = await readTerrain(patch)
    assert.equal(layer.patchKind, 'overlay')
    assert.equal(await p.textContent('#landPasteCmd'), '//paste -ao')
    assert.equal(await p.textContent('#landCheckCmd'), '//paste -on')
    assert.ok((await p.textContent('#landBounds')).includes(layer.min.join(' ')))
    assert.match(await p.textContent('#landStats'), /удалить 0 /)
    const receipt = await p.textContent('#landLoadCmd')
    await p.selectOption('#landWidth', '1')
    await ready()
    assert.equal(await p.textContent('#landLoadCmd'), receipt)
    assert.equal(await p.textContent('#landPasteCmd'), '//paste -ao')
    await p.selectOption('#landWidth', '3')
    await ready()
    const exact = await output('exact', '#exactLand')
    assert.ok(gunzipSync(exact).includes('minecraft:structure_void'))
    assert.equal((await readTerrain(exact)).patchKind, 'exact')
    assert.equal(await p.textContent('#landPasteCmd'), '//paste -o -m !minecraft:structure_void')
    assert.notEqual(await p.textContent('#landLoadCmd'), receipt)
    await upload(patch)
    await p.waitForFunction(() =>
      document.querySelector('#landReport').textContent.includes('слой изменений'),
    )
    await upload(await landFixture(3, undefined, false))
    await p.waitForFunction(() => document.querySelector('#landBadge').textContent.includes('v3'))
    await ready()
    await output('relative', '#diffLand')
    assert.equal(await p.textContent('#landPasteCmd'), '//paste -a')
    assert.equal(await p.textContent('#landCheckCmd'), '//paste -n')
    assert.match(await p.textContent('#landBounds'), /точку \/\/copy/)
    await upload(await landFixture(3))
    await p.waitForFunction(() => document.querySelector('#landBadge').textContent.includes('v3'))
    await ready()
    const bytes = await output('world3', '#wholeLand')
    const three = await readTerrain(bytes)
    assert.equal(await p.textContent('#landPasteCmd'), '//paste -o')
    assert.equal(three.v, 3)
    assert.deepEqual(three.voxels, full.voxels)
    assert.ok(gunzipSync(bytes).includes('ignored'))
    console.log('Both Sponge formats, full and masked exports, NBT preservation passed.')
    await p.click('#landBrush')
    await brush('raise')
    await p.selectOption('#landGain', '3')
    await stroke(823, 638, 880, 658)
    assert.ok(await p.isEnabled('#landUndo'))
    await snap('brush')
    const raised = await output('raised')
    assert.ok(!gunzipSync(raised).equals(gunzipSync(bytes)))
    await p.keyboard.press('Control+z')
    assert.ok(await p.isEnabled('#landRedo'))
    assert.ok(gunzipSync(await output('undo')).equals(gunzipSync(bytes)))
    await p.click('#landRedo')
    assert.ok(gunzipSync(await output('redo')).equals(gunzipSync(raised)))
    await p.click('#landBuild')
    await p.uncheck('#withBuildings')
    await p.click('#landBrush')
    await brush('level')
    await p.keyboard.down('Shift')
    await p.mouse.click(803, 611)
    await p.keyboard.up('Shift')
    assert.ok(Number(await p.inputValue('#landLevel')) > 61)
    await p.fill('#landLevel', '77')
    await stroke(796, 623, 891, 642)
    await brush('paint')
    await p.selectOption('#landMaterial', 'stone_bricks')
    await stroke(796, 623, 891, 642)
    const soil = await readTerrain(await output('earth'))
    assert.ok(!soil.names.some((s) => s.includes('spruce_door')))
    assert.ok(soil.names.includes('minecraft:stone_bricks'))
    await p.click('#landReset')
    await p.click('#landBuild')
    await p.check('#withBuildings')
    await p.selectOption('#landMode', 'median')
    await p.selectOption('#landWidth', '1')
    await p.click('#landTurn')
    assert.ok(!gunzipSync(await output('rotated')).equals(gunzipSync(bytes)))
    console.log('3D brushes, sampled Y, undo, redo, terrain alone and rotation passed.')
    await upload(a)
    await p.waitForFunction(() => document.querySelector('#landBadge').textContent.includes('v2'))
    await ready()
    assert.ok(!(await p.isChecked('#withBuildings')))
    assert.ok(gunzipSync(await output('reopened')).equals(gunzipSync(a)))
    await upload(new Uint8Array([0, 2, 0]))
    await p.waitForSelector('#landReport.warn')
    await p.click('#closeTerrain')
    await p.click('#landMinimized')
    await p.click('#menuToggle')
    await p.click('#new')
    await ready()
    await upload(source)
    await p.waitForFunction(() => document.querySelector('#withBuildings').checked)
    await ready()
    await p.click('#closeTerrain')
    await p.mouse.move(770, 465)
    await snap('placement')
    await p.mouse.click(770, 465)
    await p.waitForFunction(() =>
      document.querySelector('#landSummary').textContent.includes('Зданий 1'),
    )
    await p.click('#landMinimized')
    await ready()
    await p.waitForFunction(() => !document.querySelector('#world').dataset.building)
    await snap('built')
    const town = await readTerrain(await output('built'))
    assert.ok(town.names.some((s) => s.includes('_door[')))
    await p.click('#undo')
    await ready()
    assert.ok(gunzipSync(await output('empty')).equals(gunzipSync(source)))
    await p.setViewportSize({ width: 390, height: 844 })
    await snap('mobile')
    assert.ok(
      await p.evaluate(
        () =>
          document.querySelector('#terrain').scrollWidth <=
          document.querySelector('#terrain').clientWidth + 1,
      ),
    )
    await p.click('#unloadLand')
    await p.waitForSelector('body:not(.landWorld)[data-ready=true]')
    // A road already present in a user's actual Sponge volume must cut
    // through the generated shell in the Worker-backed editor too.
    await p.setViewportSize({ width: 1366, height: 855 })
    await p.goto('http://localhost:4132/?sample=hillsideHouse')
    await p.waitForSelector('body[data-ready=true]')
    const { landVolume } = await import('../tests/fixtures/land.js')
    const hill = landVolume(96, 96, 42)
    hill.voxels.fill(0)
    hill.names.push('minecraft:dirt_path')
    for (let z = 0; z < 96; z++)
      for (let x = 0; x < 96; x++) {
        const h = 14 - Math.floor(x / 8)
        for (let y = 0; y <= h; y++)
          hill.voxels[x + 96 * z + 9216 * y] = y === h ? (x === 48 ? 4 : 2) : 1
      }
    await upload(await landFixture(3, hill))
    await ready()
    await p.waitForFunction(() =>
      document.querySelector('#landSummary').textContent.includes('Сквозной проход'),
    )
    const street = await readTerrain(await output('street'))
    for (let z = 0; z < 96; z++) {
      const at = (y) => street.names[street.voxels[48 + 96 * z + 9216 * y]]
      assert.equal(at(8), 'minecraft:dirt_path')
      for (let y = 9; y < 13; y++) assert.equal(at(y), 'minecraft:air')
    }
    await snap('street')
    console.log('Worker-backed site with existing road, slopes and an exported walkable arch passed.')
    assert.deepEqual(errors, [])
    console.log('Re-open, invalid file, 3D click construction, undo, mobile layout and unload passed.')
  } finally {
    await b.close()
  }
})().catch((err) => {
  console.error(err.message?.slice(0, 300), err.stack?.slice(-500))
  process.exitCode = 1
})
