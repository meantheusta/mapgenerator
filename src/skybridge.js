import { POST, RAIL_X, RAIL_Z, BRACKET, CROWN, iron } from './details.js'

// Resolve once per span. The Java writer uses the same frame and roof
// as the mesh, but reconstructs railings and lanterns at block scale.
export function bridgeFrame(s, style) {
  const fort = s.profile === 'fort'
  const flat = s.profile === 'flat'
  const pagoda = s.profile === 'pagoda'
  const stone = fort || flat || style.key === 'island'
  const timber = s.timber ?? (s.wallMat === 1 ? '67636a' : '50352a')
  const color = stone ? style.base : timber
  const tile = fort ? (style.skin === 19 ? 19 : 3) : flat ? 59 : style.key === 'island' ? 56 : 2
  const block = !stone
    ? null
    : fort
      ? tile === 19
        ? 'bricks'
        : 'stone_bricks'
      : flat
        ? 'sandstone'
        : 'smooth_quartz'
  return { color, tile, timber, block, stone, fort, flat, pagoda }
}

function slope(profile, edge) {
  switch (profile) {
    case 'pagoda':
      return [1, 0, 0, 0, 1, 1, 2, 3][edge]
    case 'flat':
    case 'fort':
      return 0
    case 'steep':
    case 'spire':
      return Math.max(0, edge - 1)
    case 'dome':
      return [0, 1, 2, 3, 3, 4, 4, 4][edge]
    case 'gambrel':
      return [0, 1, 2, 3, 4, 4, 5, 5][edge]
    case 'hip':
      return Math.floor(edge / 3)
    default:
      return Math.floor(edge / 2)
  }
}

export function buildGallery({
  frame,
  s,
  span,
  cut,
  put,
  x,
  y,
  z,
  roof,
  roofTex,
  finishRoof,
  lights,
}) {
  const { color, tile, timber, stone, fort, flat, pagoda } = frame
  const along = span.axis
  const point = (u, v, h) => [x + (along ? u : v), y + h, z + (along ? v : u)]
  const place = (u, v, h, c, tex = 1, finish) => put(...point(u, v, h), c, tex, finish)
  const beam = (u, v, h) => place(u, v, h, color, stone ? tile : 1)
  const cover = (u, v, h) => place(u, v, h, roof[0], roofTex, finishRoof)
  const gold = (u, v, h) => place(u, v, h, 'efb34d', 11)
  const parapet = flat || fort
  const wide = pagoda || s.profile === 'steep'
  for (let u = 0; u < 16; u++) {
    // All details stay outside the central walking lanes in either orientation.
    for (let v = 4; v <= 11; v++) place(u, v, 0, 'bc9259')
    for (const v of [3, 12]) {
      const out = v === 3 ? 2 : 13
      const end = Math.min(u, 15 - u)
      const pillar = end < 2 || (!stone && end === 7)
      beam(u, v, 0)
      for (let j = 1; j <= (pillar ? 10 : 3); j++) {
        if (pillar) place(u, v, j, color, tile)
        else if (stone) beam(u, v, j)
        else place(u, v, j, timber, along ? RAIL_X : RAIL_Z)
      }
      if (!pillar && !stone && u % 2 === 0) place(u, v, 2, timber, POST)
      if (pagoda) {
        beam(u, out, 0)
        if (s.gold && pillar) gold(u, out, 1)
      }
      if (cut) continue
      beam(u, v, 10)
      if (stone) {
        // Stepped voussoirs span one large opening between the end piers.
        for (let h = 7 + Math.min(3, end - 2); h < 10; h++) beam(u, v, h)
        beam(u, out, 10)
      } else {
        if (end === 2 || end === 6) place(u, v, 9, color, tile)
        if (s.gold && pillar) gold(u, out, 8)
        if (pagoda) beam(u, out, 10)
      }
      if (end === 4) {
        const lamp = pagoda ? out : v
        place(u, lamp, 9, iron, CROWN)
        place(u, lamp, 8, 'fff1aa', 9)
        place(u, lamp, 7, iron, BRACKET)
        lights.push(point(u + 0.5, lamp + 0.5, 8.5))
      }
    }
    if (cut) continue
    for (let v = wide ? 0 : 1; v <= (wide ? 15 : 14); v++) {
      const edge = Math.min(v, 15 - v)
      const rise = slope(s.profile, edge)
      const top = 11 + rise
      if (parapet) {
        beam(u, v, top - 1)
        if (edge === 1 || (fort && edge === 2)) {
          const merlon = fort && (u + 1) % 6 < 3
          beam(u, v, top)
          if (merlon) beam(u, v, top + 1)
          cover(u, v, top + 1 + Number(merlon))
        } else if (s.roofMat || fort) cover(u, v, top)
        else beam(u, v, top)
      } else {
        if (edge < 2 && !pagoda && s.trim) beam(u, v, top - 1)
        else cover(u, v, top - 1)
        cover(u, v, top)
        if (edge === 7 && (s.gold || pagoda)) {
          if (s.gold) gold(u, v, top + 1)
          else cover(u, v, top + 1)
        }
        if (s.snow) place(u, v, top + 1, 'f0f7ff', 8)
      }
    }
  }
}
