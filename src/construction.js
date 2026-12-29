import { lookup } from './pack-layout.js'
import { fittings, isFlower } from './details.js'
import { corner as gridCorner } from './grid.js'
import { N, H } from './world.js'
import { FLOOR, SIDE, STEP } from './town.js'
import { faces } from './mesh.js'

const plane = N * N
const clamp = (v) => Math.min(1, Math.max(0, v))
const smooth = (t) => t * t * (3 - 2 * t)
const cellAt = (ids, i) => Math.floor(ids[i] / 6)
const order = (k) => (k % plane) * H + Math.floor(k / plane)
const matches = (a, b, k) => {
  const x = a.data[k],
    y = b.data[k]
  return (
    x &&
    y &&
    a.palette[x] === b.palette[y] &&
    a.patterns[x] === b.patterns[y] &&
    a.finishes?.[x]?.hex === b.finishes?.[y]?.hex
  )
}
function noise(x, y, z) {
  let n = Math.imul(x, 73856093) ^ Math.imul(z, 19349663) ^ Math.imul(y, 83492791)
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

// Two exterior meshes in the same column order (z, x, y, normal). Merge their
// visible surfaces without scanning the whole build volume. A face that becomes
// hidden by the addition stays as a temporary cap until the new neighbour lands.
export function construction(before, after, hit, carry) {
  const a = before.geo,
    b = after.geo,
    old = before.world,
    next = after.world
  const ai = a.faceIds,
    bi = b.faceIds
  // Bound scratch memory for town-sized edits. Large changes go straight to
  // the finished mesh, using the same picking, undo and export paths.
  if (Math.max(ai.length, bi.length) > 280000) return null
  const x0 = ((hit.key % SIDE) + 0.5) * STEP
  const z0 = (Math.floor(hit.key / SIDE) + 0.5) * STEP
  const floor = hit.level * FLOOR
  const adding = hit.action !== 'remove'
  // A ground edit can rebase an entire connected house. Pivots, occluded
  // faces and moving tiles must all use the same world coordinates.
  const elevation = (g, owner) => g.origins?.[owner]?.[1] ?? 0
  const blocks = []
  const active = new Map()
  const keep = new Uint32Array(ai.length)
  let kept = 0,
    count = 0
  let ia = 0,
    ib = 0

  function track(source, start, end, k, phase, dy = 0, previous) {
    const x = k % N,
      z = Math.floor(k / N) % N,
      y = Math.floor(k / plane)
    const lot = source === a ? before.state.lots : after.state.lots
    const owner = source.faceOwners[start]
    const [dx, lift, dz] = source.origins?.[owner] ?? [0, 0, 0]
    const height = (lot[owner]?.h ?? 1) * FLOOR
    const roof = y >= height - 2 && !['deck', 'stairs'].includes(lot[owner]?.kind)
    const bx = x & ~1,
      bz = z & ~1,
      by = roof ? y : y & ~1
    const r = noise(bx, by, bz)
    const distance = Math.min(1, Math.hypot(bx + 1 - x0, bz + 1 - z0) / 40)
    const row = clamp((y - height + 2) / 13)
    const course = clamp((by - floor + 2) / 12)
    let delay, length
    if (phase === 'out') {
      delay = adding
        ? 27 + 70 * distance + 25 * (1 - row) + 14 * r
        : 10 + (roof ? 40 * (1 - row) : 65 + 64 * (1 - course)) + 36 * distance + 12 * r
      length = roof ? 86 : 72
    } else if (phase === 'slide') {
      delay = (adding ? 72 : 48) + 86 * distance + 26 * row + 8 * r
      length = 132
    } else if (phase === 'rebase') {
      delay = 0
      length = 132
    } else if (phase === 'resume') {
      delay = 0
      length = 115
    } else if (roof) {
      // Work up the pitch. The run along the eaves starts at the join and the
      // ridge closes last. Paired half blocks form one visible Minecraft tile.
      delay = (adding ? 143 : 122) + 68 * row + 55 * distance + 17 * r
      length = 99
    } else {
      delay = (adding ? 39 : 82) + 78 * course + 46 * distance + 23 * r
      length = 96
    }
    const block = {
      source,
      start,
      end,
      k,
      phase,
      roof,
      delay,
      length,
      dy,
      previous: previous && { scale: previous.scale, offset: previous.offset },
      x: x + 0.5 - N / 2 + dx,
      y: y + 0.5 + lift,
      z: z + 0.5 - N / 2 + dz,
      size: 1,
      scale: 1,
      offset: 0,
    }
    blocks.push(block)
    if (phase !== 'out') active.set(k, block)
    const world = source === a ? old : next
    const id = world.patterns[world.data[k]]
    if (!isFlower(id) && !fittings[id]) count += 6 - (end - start)
  }

  while (ia < ai.length || ib < bi.length) {
    const ka = ia < ai.length ? cellAt(ai, ia) : Infinity
    const kb = ib < bi.length ? cellAt(bi, ib) : Infinity
    const k = kb === Infinity || (ka !== Infinity && order(ka) < order(kb)) ? ka : kb
    const la = ia,
      lb = ib
    while (ia < ai.length && cellAt(ai, ia) === k) ia++
    while (ib < bi.length && cellAt(bi, ib) === k) ib++
    const prev = carry?.get(k)
    const moving = prev && (prev.scale !== 1 || prev.offset !== 0)
    const same = matches(old, next, k)
    const delta = elevation(a, old.owners[k] - 1) - elevation(b, next.owners[k] - 1)
    if (same && delta && ib > lb) {
      track(b, lb, ib, k, 'rebase', delta, prev)
      continue
    }
    if (same && !moving) {
      let j = lb
      for (let i = la; i < ia; i++) {
        while (j < ib && bi[j] < ai[i]) j++
        if (j === ib || ai[i] !== bi[j]) keep[kept++] = i
      }
      continue
    }
    if (same && moving && ib > lb) {
      track(b, lb, ib, k, 'resume', 0, prev)
      continue
    }
    // Follow the exposed top tile through changes of pitch at the same storey.
    // Avoid pairing chimneys, stepped storeys and stationary end caps.
    const q = k % plane,
      y = Math.floor(k / plane)
    const topA = old.top[q],
      topB = next.top[q],
      dy = topA - topB
    let slide = false
    if (dy && Math.abs(dy) <= 11 && (y === topA || y === topB)) {
      const from = q + topA * plane,
        to = q + topB * plane
      const one = before.state.lots[old.owners[from] - 1],
        two = after.state.lots[next.owners[to] - 1]
      slide =
        one &&
        two &&
        one.look === two.look &&
        one.h === two.h &&
        Math.min(topA, topB) >= one.h * FLOOR - 2 &&
        !['stairs', 'deck'].includes(one.kind) &&
        !['stairs', 'deck'].includes(two.kind) &&
        !matches(old, next, from) &&
        !matches(old, next, to)
    }
    if (ia > la && !(slide && y === topA) && prev?.scale !== 0) {
      track(a, la, ia, k, 'out', 0, moving ? prev : null)
      count += ia - la
    }
    if (ib > lb) {
      if (slide && y === topB)
        track(
          b,
          lb,
          ib,
          k,
          'slide',
          dy + elevation(a, old.owners[q + topA * plane] - 1) - elevation(b, next.owners[k] - 1),
          carry?.get(q + topA * plane),
        )
      else track(b, lb, ib, k, 'in')
    }
    if (blocks.length > 20000) return null
  }
  if (!blocks.length) return null
  // The short-lived room marker is made of the same two-unit blocks as the
  // house. Its open corners, timber centre and rim remain legible from above.
  // On a surveyed site use real courses from the foundation up. The
  // placeholder frame can intersect banks, existing rooms and stairs.
  if (hit.action === 'build' && !b.origins) {
    const tilted = !!after.state.lots[hit.key]?.diagonal
    for (let i = 0; i < 8; i++)
      for (let j = 0; j < 8; j++)
        for (let h = 0; h < 6; h++) {
          const dx = Math.min(i, 7 - i),
            dz = Math.min(j, 7 - j)
          const cap = h === 5,
            wood = cap && dx >= 2 && dz >= 2
          const corner = !dx && !dz
          const side = !dx || !dz
          if (!cap && !(side && (h === 0 || corner || h === 4 || (dx + dz === 1 && h < 3)))) continue
          const r = noise(i, h, j)
          const [px, pz] = gridCorner(hit.key, 2 * i + 1, 2 * j + 1, tilted)
          for (const dx of tilted ? [-1, 1] : [0])
            blocks.push({
              phase: 'frame',
              start: 0,
              end: 0,
              x: px - N / 2 + dx,
              y: floor + 1 + 2 * h,
              z: pz - N / 2,
              size: 2,
              delay: 5 + h * 8 + 9 * r,
              length: 47,
              release: 118 + 9 * h + 15 * r,
              color: wood ? 0xbd8453 : cap || corner ? 0xfffefa : 0xc2bcc0,
              tile: wood ? 1 : cap || corner ? 0 : 3,
            })
          count += tilted ? 12 : 6
        }
  }

  // Immutable finished mesh, one temporary draw call. Close the other sides
  // of moving blocks so the surface never looks like a collection of sheets.
  count += bi.length + kept
  const positions = new Float32Array(count * 12),
    colors = new Uint8Array(count * 12),
    uv = new Float32Array(count * 8),
    indices = new Uint32Array(count * 6)
  positions.set(b.positions)
  colors.set(b.colors)
  uv.set(b.uv)
  indices.set(b.indices)
  let cursor = bi.length
  function copyFace(i) {
    const delta = (cursor - i) * 4
    for (let j = 0; j < 12; j++) {
      positions[12 * cursor + j] = a.positions[12 * i + j]
      colors[12 * cursor + j] = a.colors[12 * i + j]
    }
    for (let j = 0; j < 8; j++) uv[8 * cursor + j] = a.uv[8 * i + j]
    for (let j = 0; j < 6; j++) indices[6 * cursor + j] = a.indices[6 * i + j] + delta
    cursor++
  }
  for (let i = 0; i < kept; i++) copyFace(keep[i])
  const columns = b.pack ? 16 : 8
  function sideFace(block, f, rgb, tex, finish) {
    if (b.pack) {
      const id = lookup(b.pack, tex, rgb.toString(16).padStart(6, '0'), tex, f, false, finish)
      if (id) {
        tex = id
        rgb = 0xffffff
      }
    }
    const [n, u, v, light] = faces[f]
    const start = cursor * 4,
      h = block.size * 0.5
    for (let j = 0; j < 4; j++) {
      const s = j === 1 || j === 2 ? 1 : -1,
        t = j >= 2 ? 1 : -1
      const x = n[0] + s * u[0] + t * v[0],
        y = n[1] + s * u[1] + t * v[1],
        z = n[2] + s * u[2] + t * v[2]
      const p = 3 * (start + j)
      positions[p] = block.x + h * x
      positions[p + 1] = block.y + h * y
      positions[p + 2] = block.z + h * z
      const lum = light * (block.phase === 'frame' ? 1.14 : 1.04)
      for (let d = 0; d < 3; d++) colors[p + d] = Math.min(255, ((rgb >> (16 - d * 8)) & 255) * lum)
      uv[(start + j) * 2] = ((tex % columns) + 0.5 + 0.49 * (n[0] ? z : x)) / columns
      uv[(start + j) * 2 + 1] = 1 - (Math.floor(tex / columns) + 0.5 - 0.49 * (n[1] ? z : y)) / columns
    }
    const offset = cursor * 6
    indices[offset] = start
    indices[offset + 1] = start + 1
    indices[offset + 2] = start + 2
    indices[offset + 3] = start
    indices[offset + 4] = start + 2
    indices[offset + 5] = start + 3
    cursor++
  }
  let duration = 0
  for (const block of blocks) {
    const { source, start, end, k } = block
    let mask = 0
    block.first = cursor
    for (let i = start; i < end; i++) {
      mask |= 1 << source.faceIds[i] % 6
      if (source === a) copyFace(i)
    }
    const world = source === a ? old : next
    const mat = source ? world.data[k] : 0
    const rgb = block.color ?? parseInt(world.palette[mat], 16)
    const tile = block.tile ?? world.patterns[mat]
    if (!isFlower(tile) && !fittings[tile])
      for (let f = 0; f < 6; f++)
        if (!(mask & (1 << f))) sideFace(block, f, rgb, tile, world.finishes?.[mat])
    block.last = cursor
    duration = Math.max(duration, block.delay + block.length)
  }
  const rest = positions.slice()
  function pose(b, from, to) {
    const s = b.scale,
      tx = b.x * (1 - s),
      ty = b.y * (1 - s) + b.offset,
      tz = b.z * (1 - s)
    for (let i = from * 12; i < to * 12; i += 3) {
      positions[i] = rest[i] * s + tx
      positions[i + 1] = rest[i + 1] * s + ty
      positions[i + 2] = rest[i + 2] * s + tz
    }
  }
  function sample(ms) {
    for (const block of blocks) {
      const { delay, length, phase, previous } = block
      const t = clamp((ms - delay) / length),
        u = smooth(t)
      let s, offset
      if (phase === 'out') {
        s = (previous?.scale ?? 1) * (1 - u)
        offset = (previous?.offset ?? 0) * (1 - u) + (block.roof ? 0.68 : -0.55) * u
      } else if (phase === 'rebase') {
        s = 1 + ((previous?.scale ?? 1) - 1) * (1 - u)
        offset = (block.dy + (previous?.offset ?? 0)) * (1 - u)
      } else if (phase === 'slide' || phase === 'resume') {
        const lift = phase === 'slide' ? 4 * t * (1 - t) : 0
        s = 1 + ((previous?.scale ?? 1) - 1) * (1 - u) - 0.09 * lift
        offset = (block.dy + (previous?.offset ?? 0)) * (1 - u) + 0.52 * lift
      } else if (phase === 'frame') {
        const fade = smooth(clamp((ms - block.release) / 59))
        s = (1 - (1 - t) ** 3) * (1 - fade)
        offset = -1.85 * (1 - u) - 0.9 * fade
      } else {
        const tail = 1 - t
        s = 1 - tail * tail * (1 - 1.6 * t)
        offset = (block.roof ? -1.56 : b.origins ? -0.48 : -1.18) * tail * tail + 0.15 * (4 * t * tail)
      }
      if (s === block.scale && offset === block.offset) continue
      block.scale = s
      block.offset = offset
      if (block.source === b) pose(block, block.start, block.end)
      pose(block, block.first, block.last)
    }
  }
  return { geo: { positions, colors, uv, indices }, sample, duration, active }
}
