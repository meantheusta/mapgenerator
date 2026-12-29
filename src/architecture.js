import { flower } from './details.js'
// The first entry in each picker inherits the architectural style.
export const structures = [
  ['По стилю', ''],
  ['Двускатная', 'gable'],
  ['Альпийская', 'steep'],
  ['Мансардная', 'gambrel'],
  ['Вальмовая', 'hip'],
  ['Пагода', 'pagoda'],
  ['Купол', 'dome'],
  ['Шатровая', 'spire'],
  ['Бастион', 'fort'],
  ['Плоская', 'flat'],
]
export const windows = ['По стилю', 'Ставни', 'Арка', 'Парные', 'Решётка', 'Панорама', 'Круглое']
export const axes = ['Авто', '↔ По X', '↕ По Z']
export function windowFor(s) {
  return (
    s.windowType ||
    (s.profile === 'pagoda'
      ? 4
      : s.profile === 'fort'
        ? 3
        : s.profile === 'dome'
          ? 6
          : s.profile === 'flat' || s.profile === 'spire' || s.desert
            ? 2
            : s.profile === 'steep'
              ? 3
              : 1)
  )
}

// Window trim lives outside the wall plane. Glass stays in the opening, so
// the same panes are visible from inside and the window lights up at dusk.
export function windowBay({
  kind,
  p,
  run,
  beams,
  walnut,
  oak,
  stone,
  base,
  openAir,
  stall,
  leaf,
  pot,
  rng,
  narrow,
  roof,
  gold,
}) {
  const rim = kind === 4 ? beams : walnut
  const sill = base ? stone : oak
  const width = kind === 5 ? 10 : kind === 3 || kind === 4 ? 8 : kind === 1 && narrow ? 4 : 6
  const left = 8 - width / 2,
    right = 15 - left
  const round = kind === 6
  for (let u = left; u <= right; u++)
    for (let y = 3; y <= 8; y++) {
      const dx = Math.abs(u - 7.5)
      const r = dx * dx + (y - 5.5) ** 2
      const cap = (kind === 2 && ((y === 8 && dx > 1) || (y === 7 && dx > 2))) || (round && r > 9)
      if (cap) continue
      run(u, y, 0, 1, 1, 1, '35434b', 7)
      if (round && r >= 6) p(u, y, 1, oak, 2)
    }
  if (round) {
    for (let u = 5; u <= 10; u++)
      for (let y = 3; y <= 8; y++) {
        const r = (u - 7.5) ** 2 + (y - 5.5) ** 2
        if (r > 9) p(u, y, 1, rim, 1)
      }
    for (const a of [4, 11]) run(a, 4, 1, 1, 4, 1, rim, 2)
    for (const t of [2, 9]) run(6, t, 1, 4, 1, 1, rim, 1)
    for (const a of [5, 10]) for (const t of [3, 8]) p(a, t, 2, gold ? 'ffbc46' : roof[0], 10)
    return
  }
  for (const a of [left - 1, right + 1])
    run(a, 3, 1, 1, kind === 2 ? 4 : 6, 1, kind === 4 ? beams : oak, 2)
  run(left - 1, 2, 1, width + 2, 1, 2, sill, base ? 3 : 1)
  if (kind === 2) {
    for (const a of [5, 10]) run(a, 7, 1, 1, 2, 1, oak, 2)
    for (const a of [6, 9]) p(a, 8, 1, oak, 2)
    run(6, 9, 1, 4, 1, 2, rim, 1)
    run(7, 9, 2, 2, 1, 1, gold ? 'ffc44d' : stone, 3)
    run(5, 6, 1, 6, 1, 1, rim, 1)
  } else {
    run(left - 1, 9, 1, width + 2, 1, 2, rim, 1)
    if (kind === 3) {
      run(7, 3, 0, 2, 6, 2, beams, 2)
      run(7, 8, 2, 2, 1, 1, oak, 1)
      for (const a of [4, 9]) run(a, 6, 1, 3, 1, 1, rim, 1)
    } else if (kind === 4) {
      for (const a of [6, 9]) run(a, 3, 1, 1, 6, 1, rim, 2)
      for (const t of [5, 8]) run(4, t, 1, 8, 1, 1, rim, 1)
      for (const a of [3, 12]) run(a, 8, 2, 1, 2, 1, gold ? 'f9b743' : oak, 10)
    } else if (kind === 5) {
      for (const a of [5, 10]) run(a, 3, 1, 1, 6, 1, beams, 2)
      run(3, 7, 1, 10, 1, 1, beams, 1)
    } else {
      run(left, 6, 1, width, 1, 1, rim, 1)
      if (!narrow) run(7, 3, 1, 1, 6, 1, rim, 2)
    }
  }
  if (!openAir || stall) return
  if (!base || kind === 2 || kind === 3 || kind === 5) {
    const len = Math.min(8, width + 2),
      u = 8 - len / 2
    // Timber trough with two metal bands and alternating clumps.
    run(u, 2, 3, len, 1, 1, 'f6dcc0', 63)
    let previous = 0
    for (let a = u; a < u + len; a++) {
      if (a === u || a === u + len - 1) p(a, 2, 3, oak, 5)
      const raised = rng() > 0.57
      p(a, 3, 2, raised ? leaf : '578036', 6)
      p(a, 3, 3, raised ? '779b3e' : '65943b', 6)
      if (a % 2 === 0 || raised) {
        let bloom = flower(rng())
        if (a % 2 === 0) {
          if (bloom === previous) bloom = bloom === 29 ? 27 : bloom + 1
          previous = bloom
          p(a, 4, 3, 'ffffff', bloom)
        }
      }
    }
  } else if (kind === 1) {
    pot(6, 3, 2)
    for (const a of [left - 2, right + 1]) {
      run(a, 3, 2, 2, 6, 1, '805b40', 10)
      for (const t of [3, 7]) run(a, t, 3, 2, 1, 1, 'b28658', 1)
    }
  }
}

// A large gable is shared by every section on its edge. Measure braces,
// windows and posts in roof coordinates to keep a single centre across joins.
export function gableEnd({ plan, exposed, peak, x, z, put, topAt, beams, oak, walnut, roof, s }) {
  for (let face = 0; face < 4; face++) {
    if (!plan.gable[face] || !exposed[face]) continue
    const side = face % 2
    const start = plan.rectangle ? (side ? plan.z : plan.x) * 16 : 0
    const span = plan.rectangle ? (side ? plan.depth : plan.width) * 16 : 16
    for (let a = 0; a < 16; a++) {
      const d = Math.floor(Math.abs(start + a + 0.5 - span / 2))
      const q = face < 2 ? 15 : 0
      const u = x + (side ? q : a),
        v = z + (side ? a : q)
      const cap = topAt(u, v) - peak - 2
      if (cap < 1) continue
      const p = (b, out, c, t = 1) => {
        const offset = out * (face < 2 ? 1 : -1)
        put(u + (side ? offset : 0), peak + b, v + (side ? 0 : offset), c, t)
      }
      p(0, 1, beams)
      if (d === 0 || (d + 1) % 8 === 0) for (let y = 1; y <= cap; y++) p(y, 0, beams, 2)
      if (cap > 1) p(cap, 0, walnut)
      if (d >= 3 && d < 8 && 8 - d <= cap) p(8 - d, 0, beams, 2)
      if (cap > 7) p(6, 0, beams)
      const centre = d % 16
      const twin = span >= 48 && centre <= 2 && cap >= 5
      if (d > 2 && !twin) continue
      if (cap < 3) continue
      if (centre === 2) {
        for (let y = 1; y <= Math.min(3, cap); y++) p(y, 1, oak, 2)
        p(0, 2, walnut, 5)
      } else {
        for (let y = 1; y <= Math.min(centre === 0 ? 4 : 3, cap); y++) p(y, 0, '35434b', 7)
        p(2, 1, walnut)
        if (centre === 0 && cap >= 5) p(5, 1, s.gold ? 'f3be5b' : oak, 5)
      }
      p(0, 1, oak)
      p(0, 2, oak)
      if (centre === 2 && s.trim && cap >= 4) p(4, 1, roof[0], 10)
    }
  }
}

// Keep each patch together across tile boundaries. Reroofing changes
// elevation, but it does not reroll the colours of all existing blocks.
export function patch(x, z) {
  let v = Math.imul(x, 73856093) ^ Math.imul(z, 19349663)
  v = Math.imul(v ^ (v >>> 15), 0x45d9f3b)
  return (v ^ (v >>> 16)) >>> 0
}
export function roofPalette(color, fired = false) {
  const rgb = color.match(/../g).map((s) => parseInt(s, 16))
  const shades = [0.82, 0.89, 0.955, 1, 1.055, 1.12, 1.18].map((n) =>
    rgb
      .map((v, i) =>
        Math.min(255, Math.round(v * n + (n - 1) * (fired ? [0, 34, 41] : [0, 12, 22])[i]))
          .toString(16)
          .padStart(2, '0'),
      )
      .join(''),
  )
  return (a, b) => {
    const x = a >> 1,
      z = b >> 1
    const base = patch(x, z) % 19,
      fleck = patch(z + 6, x - 5) % 13
    const spread = base === 0 ? -2 : base < 4 ? -1 : base >= 18 ? 2 : base >= 14 ? 1 : 0
    const noise = fleck === 0 ? -1 : fleck === 12 ? 1 : 0
    return shades[3 + spread + noise]
  }
}

// Sample the finished slope at the sill, then run each row of the little
// gable into the parent roof. Clipping against that surface keeps the ridge
// intact on wide, steep, snowy and shallow roofs.
export function dormer({
  x,
  z,
  side,
  peak,
  roof,
  roofTex,
  finishRoof,
  s,
  topAt,
  put,
  wall,
  wallTex,
  beams,
  walnut,
  oak,
}) {
  const at = (u, v) => (side ? [x + v, z + u] : [x + u, z + v])
  const height = (u, v) => topAt(...at(u, v))
  const sill = Math.max(peak, ...[5, 6, 7, 8, 9, 10].map((i) => height(i, 16)))
  const p = (u, y, v, c, t = 1, finish) => {
    const [a, b] = at(u, v)
    put(a, y, b, c, t, finish)
  }
  for (let u = 4; u <= 11; u++) {
    const h = Math.min(u - 4, 11 - u)
    const tip = sill + 5 + h
    for (let v = 18; v >= 7; v--) {
      const base = height(u, v)
      if (base >= tip) break
      if (v < 17 && h > 0)
        for (let y = base + 1; y < tip; y++) p(u, y, v, h === 1 ? beams : wall, h === 1 ? 2 : wallTex)
      for (let y = Math.max(base + 1, tip - 1); y <= tip; y++)
        s.carved && (v >= 17 || h === 0)
          ? p(u, y, v, walnut, 1)
          : p(u, y, v, roof[0], roofTex, finishRoof)
      if (s.snow) p(u, tip + 1, v, 'f0f7ff', 8)
    }
  }
  for (let u = 5; u <= 10; u++) {
    p(u, sill + 1, 17, oak)
    for (let y = 2; y <= 5; y++)
      p(u, sill + y, 17, u === 5 || u === 10 ? beams : '35434b', u === 5 || u === 10 ? 2 : 7)
    if (u > 5 && u < 10) p(u, sill + 6, 17, walnut)
    p(u, sill + 1, 18, walnut)
  }
}
