import { slot, stepHeight, rampProfile } from './access.js'
import { site, groundKey, corner, local, roomTurn } from './grid.js'
import { N, H } from './world.js'
import { STEP, FLOOR, SIDE, layer } from './town.js'

// A walking surface is either a finished floor or a tread. Decorative blocks
// are never standable. Verify headroom against the same voxels as the mesh.
const slice = N * N
export function walkMap(world, state) {
  const flights = new Set(world.flights || [])
  const angled = Object.values(state.lots).some((l) => l.diagonal)
  const room = (x, z) => (angled ? groundKey(state.lots, x, z, false) : site(x, z))
  function surface(x, z, y) {
    x = Math.floor(x)
    z = Math.floor(z)
    const key = room(x, z)
    if (key < 0) return null
    const lot = state.lots[key]
    const [u, v] = lot?.diagonal ? local(key, x, z, true).map(Math.floor) : [x % STEP, z % STEP]
    const [sx, sz] = roomTurn(u, v, (4 - (lot?.front || 0)) % 4)
    const offset = x + N * z
    for (
      let f = Math.max(0, Math.floor((y - FLOOR - 2) / FLOOR));
      f <= Math.floor((y + 1) / FLOOR);
      f++
    ) {
      const kind = layer(lot, f)
      if (!kind) continue
      const base = f * FLOOR
      const staircase = flights.has(key + SIDE * SIDE * f) && sx >= 3 && sx <= 5 && sz >= 4 && sz <= 12
      let feet = base + 1
      if (kind === 'stairs') {
        const ramp = world.ramps?.get(slot(key, f))
        if (!ramp) continue
        const along = [15 - v, 15 - u, v, u][ramp.turn]
        const across = [15 - u, v, u, v][ramp.turn]
        const { first, last } = rampProfile(lot.custom.stairStyle)
        if (across < first || across > last) continue
        feet += stepHeight(ramp, along, FLOOR)
      } else if (kind === 'deck' || kind === 'canopy') feet++
      else if (staircase) feet += 1 + Math.round(((12 - sz) * 10) / 9)
      if (Math.abs(feet - y) > 2 || feet + 4 >= H || !world.data[offset + (feet - 1) * slice]) continue
      let clear = true
      for (let d = 0; d < 5; d++)
        if (world.data[offset + (feet + d) * slice]) {
          clear = false
          break
        }
      if (clear) return { x: x + 0.5, z: z + 0.5, y: feet, key, level: f }
    }
    return null
  }
  function spawn(key, level) {
    const tilted = state.lots[key]?.diagonal
    const width = tilted ? 32 : STEP
    const x = (key % SIDE) * STEP - (tilted ? 8 : 0),
      z = Math.floor(key / SIDE) * STEP - (tilted ? 8 : 0)
    const face = state.lots[key]?.front
    const [goalX, goalZ] = corner(key, ...roomTurn(8.8, 12.6, face, STEP), tilted)
    const [lookX, lookZ] = corner(key, ...roomTurn(8, 6, face, STEP), tilted)
    let best,
      cost = Infinity
    const checked = new Set()
    // Prefer the main open part of the room over an alcove behind furniture.
    let largest = 0
    for (let u = 1; u < width - 1; u++)
      for (let v = 1; v < width - 1; v++) {
        const target = surface(x + u, z + v, level * FLOOR + 1)
        if (!target || target.key !== key || target.level !== level || target.y !== level * FLOOR + 1)
          continue
        if (checked.has(u + width * v)) continue
        const group = [target]
        checked.add(u + width * v)
        for (const t of group) {
          for (const [a, b] of [
            [0, 1],
            [0, -1],
            [1, 0],
            [-1, 0],
          ]) {
            const i = Math.floor(t.x) - x + a,
              j = Math.floor(t.z) - z + b
            if (i < 0 || j < 0 || i >= width || j >= width || checked.has(i + j * width)) continue
            const next = surface(x + i, z + j, t.y)
            if (next && next.key === key && next.level === level && next.y === t.y) {
              checked.add(i + j * width)
              group.push(next)
            }
          }
        }
        if (group.length <= largest) continue
        largest = group.length
        cost = Infinity
        for (const t of group) {
          const rank = (t.x - goalX) ** 2 + (t.z - goalZ) ** 2
          if (rank < cost) {
            best = t
            cost = rank
          }
        }
      }
    if (!best) return null
    return { ...best, yaw: Math.atan2(lookX - best.x, best.z - lookZ), pitch: -0.28 }
  }
  function advance(p, dx, dz) {
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.16))
    for (let q = 0; q < n; q++) {
      for (const axis of ['x', 'z']) {
        const delta = (axis === 'x' ? dx : dz) / n
        if (!delta) continue
        const nx = p.x + (axis === 'x' ? delta : 0),
          nz = p.z + (axis === 'z' ? delta : 0)
        const center = surface(nx, nz, p.y)
        if (!center) continue
        let valid = true
        for (const a of [-0.22, 0.22])
          for (const b of [-0.22, 0.22]) if (!surface(nx + a, nz + b, center.y)) valid = false
        if (valid) Object.assign(p, center, { x: nx, z: nz })
      }
    }
  }
  return { surface, spawn, advance }
}
