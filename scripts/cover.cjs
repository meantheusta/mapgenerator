// Retained source of the catalog illustration. The houses are rendered by web-art.cjs.
const { chromium } = require('playwright')
const fs = require('node:fs/promises')
async function main() {
  const b = await chromium.launch({ executablePath: process.env.CHROMIUM || '/usr/bin/chromium' })
  try {
    const page = await b.newPage()
    const pics = {}
    for (let key of ['bakery', 'copper', 'gables', 'lodge', 'tavern'])
      pics[key] =
        'data:image/webp;base64,' + (await fs.readFile('web/art/' + key + '.webp')).toString('base64')
    const data = await page.evaluate(async (pics) => {
      const c = document.createElement('canvas'),
        g = c.getContext('2d')
      const W = 1280,
        H = 320
      c.width = W * 2
      c.height = H * 2
      g.scale(2, 2)
      const img = {}
      for (let [name, src] of Object.entries(pics)) {
        img[name] = new Image()
        img[name].src = src
        await img[name].decode()
      }
      let seed = 1337
      const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647
      function rect(x, y, w, h, col) {
        g.fillStyle = col
        g.fillRect(Math.round(x), Math.round(y), Math.ceil(w), Math.ceil(h))
      }
      function grad(x1, y1, x2, y2, ...colors) {
        const v = g.createLinearGradient(x1, y1, x2, y2)
        colors.forEach((c, i) => v.addColorStop(i / (colors.length - 1), c))
        return v
      }
      rect(0, 0, W, H, grad(0, 0, 0, 250, '#a4d7e8', '#d3ebeb', '#f5edc3'))
      for (let i = 0; i < 24; i++) {
        let x = r() * 1300,
          y = 5 + r() * 91,
          u = 5 + r() * 6
        rect(x, y, 8 * u, 1.1 * u, '#ffffff60')
        rect(x + 2 * u, y - 0.65 * u, 4.6 * u, u, '#ffffff85')
        rect(x + 3.1 * u, y - 1.4 * u, 2 * u, u, '#ffffff77')
      }
      function peak(x, y, h, col, side) {
        for (let i = 0; i < h; i += 5) {
          const left = x - i * 1.1 + r() * 9,
            right = x + i * 0.89 + r() * 10
          rect(left, y + i, right - left, 6, col)
          rect(x + i * 0.15, y + i, right - x - i * 0.15, 6, side)
          if (i < h * 0.25) {
            rect(left, y + i, (right - left) * 0.62, 6, '#f8fff4')
            rect(left + (right - left) * 0.62, y + i, (right - left) * 0.38, 6, '#daeff0')
          }
        }
      }
      peak(615, 59, 101, '#acd4cf', '#99c2c8')
      peak(766, 10, 183, '#b9d8d5', '#96bfc2')
      peak(1150, 55, 132, '#c2ddcf', '#8ab6b6')
      peak(1240, 18, 127, '#a6cfca', '#92bbbf')
      function ranges(y, col, sin, height) {
        for (let x = 0; x < W; x += 5) {
          const z = y + Math.sin(x * 0.019 + sin) * height + Math.cos(x * 0.045 + sin) * 9
          rect(x, z, 5, 160, col)
          if (r() < 0.44) {
            let t = r() * 17
            rect(x, z - t, 3, t + 7, col)
            rect(x - 2, z - t * 0.64, 7, t * 0.7 + 5, col)
          }
        }
      }
      ranges(110, '#9cc7b4', 4, 13)
      ranges(136, '#71a695', -0.8, 14)
      ranges(155, '#578c78', 3, 11)
      rect(0, 161, W, 180, grad(0, 161, 0, 320, '#79c5c7', '#359daa', '#53bbc1'))
      for (let i = 0; i < 1100; i++)
        rect(
          r() * W,
          r() * 159 + 162,
          5 + r() * 38,
          1 + r() * 2,
          ['#effffb70', '#246d7e36', '#a3e5cd52'][i % 3],
        )
      function pine(x, y, h, fog = false) {
        let t = h / 24,
          light = fog ? '#719c78' : '#367649',
          dark = fog ? '#487c66' : '#184b39',
          mid = fog ? '#5f9069' : '#2a6044'
        rect(x - t, y - h * 0.67, t * 2, h * 0.67, '#5d4431')
        for (let i = 0; i < 6; i++) {
          const a = (6 - i) * 0.85,
            b = y - h * 0.17 - i * h * 0.135
          rect(x - a * t, b - 2 * t, a * 2 * t, t * 2.2, dark)
          rect(x - (a - 0.7) * t, b - 4 * t, (a - 0.7) * t * 2, 2.2 * t, mid)
          rect(x - a * t, b - 2 * t, (a - 0.1) * t, t, mid)
          rect(x - (a - 0.72) * t, b - 4 * t, (a - 0.3) * t, t * 1.25, light)
          if (i < 5)
            rect(x - (a - 0.7) * t, b - 4 * t, (a - 0.4) * t, t * 0.36, fog ? '#98b876' : '#639347')
        }
        rect(x - t * 0.42, y - h, 0.84 * t, 4 * t, mid)
      }
      for (let i = 0; i < 60; i++) {
        const x = 290 + r() * 415
        pine(x, 160 + r() * 4, 11 + r() * 17, true)
      }
      function land(x, y, w, h, edge) {
        function top(q) {
          return y + (Math.abs(q - x) / w) * h + Math.sin(q / 18) * 2
        }
        for (let q = x - w; q <= x + w; q += 6) {
          const z = Math.round(top(q) / 4) * 4
          if (edge) {
            rect(q, z + h, 6, 22 + r() * 12, '#725944')
            rect(q, z + h, 6, 11 + r() * 6, '#936d44')
            rect(q, z + h - 1, 6, r() * 9 + 2, '#558438')
            if (r() < 0.55) rect(q, z + h + 28, 7, 3, '#b9e5d2')
          }
          rect(q, z, 6, h, grad(0, y, 0, y + 1.8 * h, '#649249', '#91b547', '#a1bf58'))
        }
        for (let i = 0; i < w * h * 0.07; i++) {
          const q = x - w + r() * w * 2,
            z = top(q) + h * r()
          rect(q, z, 1 + r() * 6, 1 + r() * 2, ['#f6ea833f', '#4b722638', '#e4f06b45'][i % 3])
        }
      }
      land(1000, 122, 332, 43, true)
      for (let i = 0; i < 68; i++) {
        let x = 660 + r() * 671
        pine(x, 162 + r() * 14, 30 + r() ** 2 * 78, r() < 0.8)
      }
      land(1010, 128, 339, 66, true)
      const house = (key, x, y, h) => {
        let obj = img[key],
          w = (obj.width * h) / obj.height
        g.drawImage(obj, x - w / 2, y - h, w, h)
      }
      house('gables', 851, 172, 114)
      house('copper', 1034, 177, 151)
      for (let [x, y, h] of [
        [716, 205, 101],
        [755, 196, 76],
        [947, 185, 54],
        [1144, 190, 89],
        [1225, 182, 123],
        [1182, 214, 89],
      ])
        pine(x, y, h)
      land(1005, 168, 340, 84, true)
      land(996, 239, 295, 101, false)
      function path(x, y, len, sw) {
        for (let i = 0; i < len; i += 4) {
          let w = sw + i * 0.08,
            t = x + Math.cos((y + i) / 22) * 15 - i * 0.25
          rect(t - w * 0.5, y + i, w, 5, '#d8b469')
          rect(t - w * 0.5 + r() * w, y + i, 4 + r() * 4, 2, '#bd9557')
        }
      }
      path(944, 207, 133, 29)
      path(1110, 209, 90, 20)
      function bushes(x, y, h) {
        rect(x, y - h, h, h, '#7a9b2b')
        rect(x + h * 0.63, y - h, h * 0.4, h, '#547828')
        rect(x, y - h, h, h * 0.3, '#abbe38')
        for (let i = 0; i < h * 0.8; i++)
          rect(x + r() * h, y - h * r(), 2, 2, i % 3 ? '#54772977' : '#f6db70')
      }
      const flowers = (x, y, len, h) => {
        for (let i = 0; i < len * 0.46; i++) {
          const a = x + r() * len,
            b = y + r() * h
          rect(a, b, 2, 5, '#5f8533')
          if (r() < 0.63) rect(a - 1, b - 2, 3, 3, ['#fff8cd', '#f5ce3e', '#ff995d'][i % 3])
        }
      }
      flowers(702, 238, 104, 30)
      house('lodge', 766, 245, 114)
      pine(854, 234, 82)
      house('tavern', 1144, 243, 144)
      house('bakery', 949, 262, 185)
      for (let [x, y, h] of [
        [691, 260, 76],
        [667, 265, 46],
        [1234, 258, 112],
        [1265, 276, 164],
        [1290, 282, 109],
      ])
        pine(x, y, h)
      for (let x = 684; x < 906; x += 11) if (r() < 0.51) bushes(x, 265 + r() * 11, 10 + 9 * r())
      for (let x = 1018; x < 1254; x += 13) if (r() < 0.54) bushes(x, 263 + r() * 9, 13 + 9 * r())
      flowers(688, 271, 175, 18)
      flowers(1011, 268, 172, 24)
      for (let i = 0; i < 8; i++) {
        let x = 585 + i * 25
        rect(x, 293, 26, 16, '#835f39')
        rect(x, 295, 25, 9, '#cf9b5d')
        rect(x, 282, 4, i % 3 === 0 ? 54 : 27, '#603e28')
        rect(x, 285, 25, 3, '#966532')
      }
      land(516, 257, 110, 74, false)
      pine(562, 312, 72)
      pine(516, 309, 118)
      land(1190, 276, 262, 99, false)
      pine(1035, 341, 75)
      pine(1063, 369, 116)
      pine(1256, 347, 118)
      flowers(883, 305, 190, 25)
      for (let [x, y] of [
        [518, 101],
        [544, 87],
        [572, 94],
        [1065, 51],
      ]) {
        for (let i = -2; i <= 2; i++) rect(x + i * 3, y - Math.abs(i) * 2, 3, 2, '#355852')
      }
      rect(
        0,
        0,
        746,
        H,
        grad(0, 0, 746, 0, '#e3efe6', '#e3efe6', '#e3efe6f5', '#e3efe6de', '#e3efe678', '#e3efe600'),
      )
      return c.toDataURL('image/webp', 0.9)
    }, pics)
    await fs.writeFile('web/art/cover.webp', Buffer.from(data.split(',')[1], 'base64'))
  } finally {
    await b.close()
  }
}
main()
