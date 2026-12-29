import { random } from './world.js'
export const weather = [
  {
    sky: ['#78abfa', '#c4e2ff'],
    mist: '#c2d7ee',
    field: '#74934d',
    cloud: '#fffdf8',
    side: '#cedced',
    sun: '#fffde8',
  },
  {
    sky: ['#636fb6', '#ffb47c'],
    mist: '#ffb88f',
    field: '#96743e',
    cloud: '#ffddbf',
    side: '#c99b93',
    sun: '#fff3ae',
  },
  {
    sky: ['#080b1c', '#263764'],
    mist: '#324473',
    field: '#263944',
    cloud: '#36426b',
    side: '#202c4d',
    sun: '#e5ecff',
  },
]
export function sky() {
  const el = document.querySelector('.sky'),
    r = random(285)
  const stars = Array.from({ length: 510 }, () => [r(), r(), r()])
  const banks = Array.from({ length: 42 }, (_, i) => [
    r(),
    0.12 + r() * 0.71,
    2 + ((r() * 9) | 0),
    i % 4,
  ])
  let last = ''
  return function drawSky(w, h, horizon, angle, time, scenic, meadow = false) {
    const key = [w, h, Math.round(horizon), angle, time, scenic, meadow].join()
    if (key === last) return
    last = key
    const u = h / 820,
      y = Math.min(h * 1.1, Math.max(0, horizon)),
      p = weather[time]
    el.width = w
    el.height = h
    const c = el.getContext('2d')
    if (!scenic) {
      const plain = c.createLinearGradient(0, 0, 0, meadow ? Math.max(y + 65 * u, 140 * u) : h)
      const [top, bottom] = meadow
        ? [
            ['#91bdf0', '#d2e7ec'],
            ['#9689bf', '#ffd29e'],
            ['#0c1932', '#334765'],
          ][time]
        : [
            ['#c6d3cb', '#e3e5d7'],
            ['#c8bbc2', '#e1d0bb'],
            ['#182638', '#415062'],
          ][time]
      plain.addColorStop(0, top)
      plain.addColorStop(1, bottom)
      c.fillStyle = plain
      c.fillRect(0, 0, w, h)
      return
    }
    const grad = c.createLinearGradient(0, 0, 0, Math.max(1, y + 115 * u))
    grad.addColorStop(0, p.sky[0])
    grad.addColorStop(0.83, p.sky[1])
    grad.addColorStop(1, p.field)
    c.fillStyle = grad
    c.fillRect(0, 0, w, h)
    if (y <= 0) return
    const a = (angle - 0.255) / (2 * Math.PI),
      wrap = (x) => x - Math.floor(x)
    if (time === 2)
      for (const [x, v, k] of stars) {
        c.fillStyle = 'rgba(236,246,255,' + (0.35 + 0.65 * k) + ')'
        const wide = k > 0.85 ? 3 : 1
        c.fillRect(Math.floor(w * wrap(x + a)), Math.floor(v * y), wide, wide)
      }
    const size = Math.round((time === 2 ? 40 : 54) * u)
    const sx = Math.floor(w * 0.215 + (wrap(a + 0.5) - 0.5) * h * 9.67),
      sy = Math.floor(y - [224, 120, 207][time] * u)
    c.fillStyle = p.sun
    c.globalAlpha = 0.13
    c.fillRect(sx - size * 0.33, sy - size * 0.33, size * 1.66, size * 1.66)
    c.globalAlpha = 1
    c.fillRect(sx, sy, size, size)
    if (time === 2) {
      c.fillStyle = '#b8c5dc'
      for (const [x, z, n] of [
        [1, 5, 2],
        [5, 4, 2],
        [3, 2, 1],
        [2, 1, 1],
        [6, 1, 1],
      ])
        c.fillRect(sx + (size * x) / 8, sy + (size * z) / 8, (size * n) / 8, (size * n) / 8)
    }
    for (const [vx, vy, n, q] of banks) {
      const x = Math.round((wrap(vx + a * 3.1) - 0.5) * Math.max(w * 1.6, h * 3.1) + w / 2)
      const top = Math.round(y * vy),
        s = Math.max(4, Math.round(34 * (1 - vy) * u))
      if (x > w || x + s * (n + 2) < 0) continue
      c.globalAlpha = 0.82 - vy * 0.39
      c.fillStyle = p.side
      c.fillRect(x, top + s * 0.39, n * s, s * 0.22)
      c.fillStyle = p.cloud
      c.fillRect(x, top, n * s, s * 0.41)
      if (q < 2) {
        c.fillRect(x + s, top - s * 0.33, s * 2, s * 0.33)
        c.fillRect(x + s * 2, top + s * 0.41, s * (q + 1), s * 0.31)
      }
    }
    c.globalAlpha = 1
  }
}
