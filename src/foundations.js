import { pathAt } from './passages.js'
// Anchor supports to the room grid, never to world X/Z. Both ends of a
// beam then meet after moving an edited house by just one block.
export function footing(b, c) {
  const a = c.x - b.offset[0],
    d = c.z - b.offset[1]
  const u = b.diagonal ? Math.floor((a + d + 1) / 2) : a
  const v = b.diagonal ? Math.floor((d - a + 8) / 2) : d
  const x = u & 7,
    z = v & 7
  const dist = (k) => Math.min(Math.abs(k - 1), Math.abs(k - 6))
  return { x, z, gap: Math.max(dist(x), dist(z)) }
}

export function foundationColumn(b, c, base, soil, water, put) {
  const mode = b.foundation
  const { x, z, gap } = footing(b, c)
  const rise = base - soil
  const piles = mode === 2 || (!mode && (water || rise > 6))
  const desert = b.sand
  const sill = desert ? 'cut_sandstone' : 'stone_bricks'
  const rough = desert ? 'sandstone' : 'cobblestone'
  const courses = desert ? 'smooth_sandstone' : 'polished_andesite'
  const timber = desert ? 'stripped_acacia_log[axis=y]' : 'spruce_log[axis=y]'
  const cap = desert ? 'cut_sandstone' : 'dark_oak_planks'
  const closed = mode === 3 || (!mode && rise <= 2)
  for (let j = soil + 1; j < base; j++) {
    const below = base - j
    // A continuous sill, a widened capital, a shaft and a weathered foot.
    // Deep openings are air above the existing terrain; do not cut into it.
    if (closed) put(j, below > 2 ? rough : sill)
    else if (below === 1) put(j, piles ? cap : gap === 0 ? courses : sill)
    else if (gap === 0) put(j, j === soil + 1 ? rough : below === 2 ? courses : piles ? timber : sill)
    else if (gap === 1 && below === 2) put(j, piles ? cap : courses)
    else if (!piles && gap === 1 && below === 3 && [1, 6].some((k) => k === x || k === z)) put(j, sill)
    else if (!piles && rise >= 5 && below === 2 && x === 3 && (z === 0 || z === 7)) put(j, 'shroomlight')
  }
}

// Isolated raised entrances have no road solver. Extend their two actual
// thresholds downhill in parallel, stopping at the first accessible contour.
export function entranceSteps(plan) {
  const { w, d, cols, ground, road, houses } = plan
  const steps = new Map()
  for (const b of houses) {
    if (b.district || !b.doors.length || b.gates.some((i) => road.has(i) || pathAt(plan, i))) continue
    for (const gate of b.gates) {
      if (ground[gate] < 0 || b.y - ground[gate] <= 1 || cols[gate]) continue
      const dir = [-w, 1, w, -1].findIndex((d) => cols[gate - d]?.id === b.id && cols[gate - d]?.foot)
      if (dir < 0) continue
      const delta = [-w, 1, w, -1][dir]
      const run = []
      let y = b.y
      for (let i = gate; i >= 0 && i < w * d; i += delta) {
        if (cols[i] || road.has(i) || ground[i] < 0 || pathAt(plan, i)) break
        const below = i + delta
        if (below < 0 || below >= w * d || Math.abs((i % w) - (below % w)) > 1 || ground[below] < 0)
          break
        if (ground[i] >= y || ground[below] >= y) break
        run.push([i, { base: y, face: (dir + 2) % 4 }])
        if (ground[below] >= y - 1) {
          for (const [key, val] of run) steps.set(key, val)
          break
        }
        y--
      }
    }
  }
  return steps
}
