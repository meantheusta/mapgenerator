import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, OrthographicCamera } from 'three'
import { grassPixels, paintLawn } from '../src/meadow.js'
import { useTiles } from '../src/surfaces.js'

test('the meadow has stable, varied grass at sixteen pixels per block', () => {
  const pixels = grassPixels()
  assert.equal(pixels.length, 32 * 32 * 16 * 16 * 4)
  assert.deepEqual(pixels, grassPixels())
  const shades = new Set()
  for (let n = 0; n < pixels.length; n += 4) {
    assert.equal(pixels[n + 3], 255)
    assert.ok(pixels[n + 1] > pixels[n + 2])
    shades.add(pixels[n + 1])
  }
  assert.ok(shades.size > 40)
})

test('custom grass textures keep their original pixels across block edges', () => {
  const tile = new Uint8ClampedArray(16 * 16 * 4)
  for (let n = 0; n < 256; n++) tile.set([n, 155, 91, 255], n * 4)
  useTiles(new Map([[24, tile]]), { grass_block_top: 64 })
  try {
    const pixels = grassPixels()
    for (const z of [0, 15, 16, 511]) {
      for (const x of [0, 15, 16, 511]) {
        const i = 4 * (z * 512 + x)
        assert.deepEqual([...pixels.slice(i, i + 4)], [(z % 16) * 16 + (x % 16), 155, 91, 255])
      }
    }
  } finally {
    useTiles(new Map())
  }
})

test('software grass stays below the horizon, darkens at night and covers the plan', () => {
  const pixels = grassPixels()
  const camera = new PerspectiveCamera(60, 2, 0.1, 2000)
  camera.position.set(0, 10, 50)
  camera.lookAt(0, 0, 0)
  const draw = (camera, time) => {
    camera.updateMatrixWorld()
    const image = { width: 120, height: 60, data: new Uint8ClampedArray(120 * 60 * 4) }
    paintLawn(image, camera, time, pixels, 60)
    return image.data
  }
  const day = draw(camera, 0),
    night = draw(camera, 2)
  assert.equal(day[3], 0)
  assert.equal(day.at(-1), 255)
  assert.ok(night.at(-3) < day.at(-3))
  const plan = new OrthographicCamera(-60, 60, 30, -30, 0.1, 2000)
  plan.position.set(0, 250, 0)
  plan.up.set(0, 0, -1)
  plan.lookAt(0, 0, 0)
  const field = draw(plan, 0)
  for (let n = 3; n < field.length; n += 4) assert.equal(field[n], 255)
})
