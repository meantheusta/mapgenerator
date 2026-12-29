import { autoSurface } from './road-blocks.js'
import { N, H } from './world.js'

// Address paths in survey coordinates, including when the building has
// moved a single block or the whole survey has been rotated.
export function pathAt(plan, i) {
  const { terrain: t, src, ground } = plan
  const j = src[i],
    edit = (plan.streetEdits || t.edits)?.get(j)
  const surface = edit?.material
    ? 'minecraft:' + edit.material
    : t.names[t.voxels[j + ground[i] * t.w * t.d]]
  return edit?.path || (surface === 'minecraft:dirt_path' ? 'dirt_path' : null)
}
export function pathOpenings(plan) {
  const { cols, ground } = plan
  const openings = new Map()
  for (let i = 0; i < cols.length; i++) {
    const c = cols[i]
    if (!c || ground[i] < 0) continue
    const path = pathAt(plan, i)
    if (path) openings.set(i, { path })
  }
  // Recess the sides of the arch by one block. A bend or junction wins
  // over a shoulder and never acquires a column in the middle of the path.
  for (const i of [...openings.keys()]) {
    for (const j of [i - 1, i + 1, i - plan.w, i + plan.w]) {
      if (
        cols[j]?.id !== cols[i].id ||
        !cols[j].foot ||
        openings.has(j) ||
        Math.abs((j % plan.w) - (i % plan.w)) > 1
      )
        continue
      openings.set(j, {})
    }
  }
  return openings
}

// Render precisely the aperture that patch() exported. Do not modify the
// construction cache: moving the building away must restore its entire room.
export function passageWorld(world, plan) {
  if (!plan?.passages?.size) return world
  const next = { ...world },
    stride = N * N
  for (const key of ['data', 'owners', 'top', 'patterns', 'palette', 'finishes'])
    next[key] = world[key].slice()
  const { data, owners, top } = next
  const timber = next.palette.length
  next.palette.push('593922')
  next.patterns.push(1)
  next.finishes.push(null)
  const cuts = new Map()
  for (const [i, pass] of plan.passages) {
    const c = plan.cols[i],
      b = plan.houses[c.id]
    const x = (c.x - b.offset[0]) * 2,
      z = (c.z - b.offset[1]) * 2
    const height = 2 * (pass.cap - b.y)
    for (const dk of [0, 1, N, N + 1]) {
      const k = x + z * N + dk
      cuts.set(k, height)
      let owner = owners[k] || b.keys[0] + 1
      for (let y = 0; y < Math.min(H, height + (pass.beam ? 2 : 0)); y++) {
        const p = k + y * stride
        if (owners[p]) owner = owners[p]
        const header = y >= height
        data[p] = header ? timber : 0
        owners[p] = header ? owner : 0
        if (header) top[k] = Math.max(top[k], y)
      }
      while (top[k] && !data[k + stride * top[k]]) top[k]--
    }
  }
  for (const [items, ids] of [
    ['lights', 'lightOwners'],
    ['facades', 'facadeOwners'],
  ]) {
    next[items] = []
    next[ids] = []
    world[items].forEach(([x, y, z], j) => {
      if (y < (cuts.get(Math.floor(x) + N * Math.floor(z)) ?? 0)) return
      next[items].push(world[items][j])
      next[ids].push(world[ids][j])
    })
  }
  return next
}

// Recover a previously visible automatic route when a new wing covers it.
// Only survey-aligned placements inherit streets. A changed origin, rotation
// or route width starts a new routing pass. Previews cannot edit the terrain.
export function inheritedRoad(plan, previous, width) {
  if (
    !width ||
    !previous?.w ||
    previous.width !== width ||
    previous.turn !== plan.turn ||
    previous.terrain !== plan.terrain
  )
    return
  const { cols, src, terrain } = plan
  const existing = previous.held || new Set()
  const candidates = new Set(existing)
  const oldRoad = new Map()
  for (const i of previous.road) oldRoad.set(previous.src[i], i)
  let crosses = false,
    retained = false
  for (let i = 0; i < cols.length; i++) {
    if (!cols[i]?.foot) continue
    if (existing.has(src[i])) retained = true
    if (oldRoad.has(src[i])) crosses = true
  }
  if (!crosses && !retained) return
  // If an entire plan moved, or either end was demolished, let it reroute.
  const anchors = new Set()
  for (const b of plan.houses) for (const j of b.gates) anchors.add(src[j])
  let matches = 0
  for (const b of previous.houses) if (b.gates.some((i) => anchors.has(previous.src[i]))) matches++
  if (matches < 2) return
  if (!retained) candidates.clear()
  if (crosses) for (const t of oldRoad.keys()) candidates.add(t)
  const edits = new Map(terrain.edits)
  for (const k of candidates) {
    if (edits.get(k)?.path) continue
    const path = oldRoad.has(k)
      ? autoSurface(previous, oldRoad.get(k), plan.site.pavement ?? 'dirt_path')
      : previous.streetEdits?.get(k)?.path ?? 'dirt_path'
    edits.set(k, { ...edits.get(k), path, y: terrain.ground[k] })
  }
  plan.held = candidates
  plan.streetEdits = edits
}
