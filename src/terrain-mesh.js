import { roadHeight } from './road-blocks.js'
import { roadTile } from './road-surfaces.js'
import { faces } from './mesh.js'
import { lookup } from './pack-layout.js'
import { packIndex } from './surfaces.js'
import { EMPTY } from './terrain-file.js'
import { N } from './world.js'

// Use the same atlas as the building mesh, including the player's local ZIP.
// Unknown states are only approximated for display. The source palette is immutable.
function material(name, pack) {
  const id = name.split('[')[0].replace(/^minecraft:/, '')
  const leaf = /_leaves$/.test(id),
    log = /(_log|_wood|_stem)$/.test(id)
  const cross =
    /grass$|fern|poppy|dandelion|daisy|tulip|flower|orchid|sapling|bush|allium|wheat|seagrass|mushroom$/.test(
      id,
    )
  const wet = id === 'water' || id === 'bubble_column'
  let top = 56,
    side,
    tint = 0xbcbcc0,
    edge,
    cap
  if (id === 'grass_block') {
    top = 24
    side = 25
    tint = 0xffffff
    cap = 'grass_block_top'
    edge = 'grass_block_side'
  } else if (leaf) {
    top = 6
    tint = 0x77ae46
  } else if (log) {
    top = 5
    side = id.includes('birch') ? 31 : 2
    tint = id.includes('birch') ? 0xfef5e1 : 0x906843
    cap = id + '_top'
  } else if (cross) {
    top = /poppy|red_tulip/.test(id)
      ? 27
      : /dandelion|sunflower/.test(id)
        ? 28
        : /daisy|flower|tulip|orchid/.test(id)
          ? 29
          : 26
    tint = 0xffffff
  } else if (wet) {
    top = 47
    tint = 0xb3d9fa
    cap = edge = 'water_still'
  } else if (id === 'shroomlight') {
    top = 9
    tint = 0xffe3a4
  } else if (/lava|magma/.test(id)) {
    top = 17
    tint = 0xffac5c
  } else if (id.includes('moss')) {
    top = 24
    tint = 0xc6f594
  } else if (/snow|quartz|calcite/.test(id)) {
    top = 8
    tint = 0xffffff
  } else if (/sand/.test(id)) {
    top = 59
    tint = id.includes('red') ? 0xd19156 : 0xffe6ad
  } else if (/mud|dirt|podzol|farmland|mycelium/.test(id)) {
    top = 4
    tint = 0x916a4b
  } else if (/planks|fence|wooden|door|oak|spruce|birch|barrel|chest/.test(id)) {
    top = 1
    tint = /spruce|dark/.test(id) ? 0x825132 : 0xc49159
  } else if (/stone_brick|stone_stair/.test(id)) {
    top = 3
    tint = 0xa9a7a5
  } else if (id.includes('brick')) {
    top = 19
    tint = 0xad5a3d
  } else if (/cobble|gravel|bedrock|ore|andesite/.test(id)) {
    top = 4
    tint = id === 'bedrock' ? 0x575250 : 0x9b9895
  } else if (/deepslate|blackstone|obsidian|coal/.test(id)) {
    top = 57
    tint = 0x504d5a
  } else if (/glass|ice/.test(id)) {
    top = 7
    tint = 0xa6c6d6
  } else if (/wool|concrete|terracotta/.test(id)) {
    top = 8
    tint =
      {
        white: 0xffffff,
        black: 0x24242f,
        red: 0xbd4836,
        blue: 0x4156af,
        green: 0x587a38,
        yellow: 0xf9ca41,
        orange: 0xdf7c40,
        purple: 0x8c4eb6,
        cyan: 0x298f95,
        brown: 0x835434,
      }[id.split('_')[0]] ?? 0xbdb9ae
  }
  const steps = id.endsWith('_stairs') ? name.match(/facing=(\w+)/)?.[1] : null
  const paving = steps
    ? id
        .replace('_stairs', '')
        .replace(/^stone_brick$/, 'stone_bricks')
        .replace(/^spruce$/, 'spruce_planks')
    : id
  const textures = Array.from({ length: 6 }, (_, f) => {
    const up = f === 0 || f === 5
    const tile = up ? top : (side ?? top)
    const pavement = roadTile(paving, !up)
    const native = pavement ?? pack?.[(up ? cap : edge) ?? id] ?? lookup(pack, tile)
    const n = native ?? tile,
      cols = 16
    const color =
      pavement != null
        ? 0xffffff
        : native != null
          ? leaf || tile === 24 || tile === 26
            ? 0x8cc65e
            : wet
              ? 0x5ca7dc
              : 0xffffff
          : tint
    return {
      x: n % cols,
      y: Math.floor(n / cols),
      cols,
      r: color >> 16,
      g: (color >> 8) & 255,
      b: color & 255,
    }
  })
  return {
    textures,
    height: roadHeight(id),
    steps,
    cross,
    wet,
    leaf,
    slab: id.endsWith('_slab') && !name.includes('type=double'),
    upper: name.includes('type=top') || name.includes('half=top'),
    snow: id === 'snow' ? Number(name.match(/layers=(\d)/)?.[1] || 1) : 0,
  }
}

const size = 32
export function landGeometry(scene, previous, dirty) {
  const { t, coord, yAt, plan, output } = scene,
    { w, d, top } = t,
    P = w * d
  const pack = packIndex()
  const names = t.names.concat(output?.names || [])
  const palette = names.map((n) => n && material(n, pack))
  // Composite only the changed columns. House geometry is drawn separately,
  // at the exact same per-house height used by the schematic writer.
  const changed = new Map(),
    shade = new Int16Array(P)
  const surface = t.ground.slice()
  const occlusion = top.slice()
  // Ignore low grass and flowers when estimating the sunlight on the ground.
  for (let i = 0; i < P; i++) if (top[i] - surface[i] <= 1) occlusion[i] = surface[i]
  if (!t.solid) {
    const closed = (t.solid = new Int16Array(P))
    for (let i = 0; i < P; i++) {
      let y = 0
      while (y <= t.ground[i] && t.kinds[t.voxels[i + y * P]] !== EMPTY) y++
      closed[i] = y - 1
    }
  }
  for (const [i, e] of t.edits) {
    occlusion[i] = e.y
  }
  const clip = new Int16Array(P).fill(-1)
  for (const j of output?.manual?.road || []) surface[j] = occlusion[j] = output.manual.levels[j]
  if (plan?.w) {
    for (const [i, v] of plan.aprons || []) surface[plan.src[i]] = occlusion[plan.src[i]] = v.base
    for (const i of plan.road) surface[plan.src[i]] = occlusion[plan.src[i]] = plan.levels[i]
    for (const b of plan.houses)
      for (const i of b.cols) {
        const c = plan.cols[i],
          k = plan.src[i]
        const passage = plan.passages?.get(i)
        const paving = passage?.floor ?? (plan.road.has(i) ? plan.levels[i] : undefined)
        clip[k] = paving ?? b.y
        surface[k] = paving ?? (c.foot ? b.y : Math.min(b.y, surface[k]))
        occlusion[k] = Math.max(surface[k], b.y + c.top)
      }
  }
  const list = output?.changes || []
  for (let j = 0; j < list.length; j += 3) {
    const k = list[j],
      y = list[j + 1],
      id = list[j + 2]
    // Suppress the compact Java version of a wall, but keep the retaining wall beneath it.
    if (y > surface[k] && id) continue
    if (!changed.has(k)) changed.set(k, new Map())
    changed.get(k).set(y, id ? t.names.length + id : -1)
  }
  // Show the actual final material and Y under the brush, including stairs
  // on a grade. Keep no second copy of the complete map or the edit stack.
  const overlay = new Map()
  for (const [i, column] of changed) {
    const id = column.get(surface[i])
    if (id >= 0) overlay.set(i, names[id])
  }
  scene.groundInfo = { surface, overlay }
  function block(i, y) {
    if (i < 0 || i >= P || y < 0 || (clip[i] >= 0 && y > clip[i])) return null
    const other = changed.get(i)?.get(y)
    if (other !== undefined) return other < 0 ? null : palette[other]
    if (y >= t.h) return null
    const id = t.voxels[i + y * P]
    return t.kinds[id] === EMPTY ? null : palette[id]
  }
  // Small contact shadows plus oblique daylight under roof edges and trees.
  const maxReach = P > 140000 ? 8 : 21
  for (let i = 0; i < P; i++) {
    const x = i % w,
      z = Math.floor(i / w),
      base = surface[i]
    for (let j = 1; j <= maxReach; j++) {
      const a = x - Math.round(0.69 * j),
        b = z + Math.round(0.49 * j)
      if (a < 0 || b >= d) break
      if (occlusion[a + b * w] >= base + j) {
        shade[i] = Math.max(14, 32 - j)
        break
      }
    }
  }
  const side = [0, 1, 2, 3, 4, 0].map((s, f) =>
    f === 0 || f === 5 ? f : 1 + ((s - 1 - coord.turn + 4) % 4),
  )
  const full = new Int16Array(P)
  for (let i = 0; i < P; i++) full[i] = Math.min(surface[i], t.solid[i])
  const chunks = previous || new Map()
  let total = 0
  for (let bz = 0; bz < d; bz += size)
    for (let bx = 0; bx < w; bx += size) {
      const key = bx + w * bz
      if (dirty && !dirty.has(key)) continue
      const a = [],
        c = [],
        uv = [],
        indices = []
      function quad(face, tex, light, offset, base, u, v, extent, ao) {
        const [ex, ey, ez] = extent
        const index = a.length / 3,
          [ox, oy, oz] = offset
        for (let i = 0; i < 4; i++) {
          const s = +(i === 1 || i === 2),
            q = +(i > 1)
          const dx = u[0] * s + v[0] * q,
            dy = u[1] * s + v[1] * q,
            dz = u[2] * s + v[2] * q
          const x = base[0] + ox + dx * ex,
            y = base[1] + oy + dy * ey,
            z = base[2] + oz + dz * ez
          a.push(x, y, z)
          // Sample just the covered texels on stair treads, risers and path
          // edges. Plant sprites always use the full crossed-card image.
          const sprite = u[0] && u[2]
          const U = sprite ? s : (face === 2 || face === 4 ? oz + dz * ez : ox + dx * ex) / 2,
            V = sprite
              ? 1 - dy
              : face === 0 || face === 5
                ? 1 - (oz + dz * ez) / 2
                : 1 - (oy + dy * ey) / 2
          uv.push((tex.x + 0.006 + 0.988 * U) / tex.cols, 1 - (tex.y + 0.006 + 0.988 * V) / tex.cols)
          const l = light * (ao ? 1 - 0.06 * ao[i] : 1)
          c.push(Math.min(255, l * tex.r), Math.min(255, l * tex.g), Math.min(255, l * tex.b))
        }
        indices.push(index, index + 1, index + 2, index, index + 2, index + 3)
        if (a.length > 3600000) throw Error('Слишком много открытых граней. Уменьшите выделение.')
      }
      for (let z = bz; z < Math.min(d, bz + size); z++)
        for (let x = bx; x < Math.min(w, bx + size); x++) {
          const i = x + z * w,
            [gx, gz] = coord.position(i),
            level = surface[i]

          const neighbor = [
            -1,
            z + 1 < d ? i + w : -1,
            x + 1 < w ? i + 1 : -1,
            z ? i - w : -1,
            x ? i - 1 : -1,
            -1,
          ]
          const deep = Math.max(
            0,
            Math.min(
              full[i],
              full[neighbor[1]] ?? -1,
              full[neighbor[2]] ?? -1,
              full[neighbor[3]] ?? -1,
              full[neighbor[4]] ?? -1,
            ),
          )
          const limit = Math.max(level, top[i])
          const bright = 1.015 + (((i * 97) % 43) / 43 - 0.5) * 0.069
          const base = [gx - N / 2, 0, gz - N / 2]
          for (let y = limit; y >= deep; y--) {
            const m = block(i, y)
            if (!m) continue
            base[1] = yAt(y) - 2
            const light = bright * (1 - (y <= level ? shade[i] * 0.0105 : 0))
            if (m.cross) {
              for (const flip of [1, -1])
                for (const axis of [1, -1]) {
                  const dx = flip,
                    dz = axis * flip
                  quad(
                    1,
                    m.textures[1],
                    light,
                    [dx === 1 ? 0.1 : 1.9, 0, dz === 1 ? 0.1 : 1.9],
                    base,
                    [dx, 0, dz],
                    [0, 1, 0],
                    [1.8, 1.85, 1.8],
                  )
                }
              continue
            }
            const neighbors = [
              block(i, y + 1),
              block(neighbor[1], y),
              block(neighbor[2], y),
              block(neighbor[3], y),
              block(neighbor[4], y),
              block(i, y - 1),
            ]
            const parts = m.slab
              ? [[0, m.upper ? 1 : 0, 0, 2, 1, 2]]
              : m.snow
                ? [[0, 0, 0, 2, m.snow / 4, 2]]
                : [[0, 0, 0, 2, m.height * 2, 2]]
            if (m.steps) {
              const face = side[['', 'south', 'east', 'north', 'west'].indexOf(m.steps)]
              parts[0] = [0, m.upper ? 1 : 0, 0, 2, 1, 2]
              parts.push([
                face === 2 ? 1 : 0,
                m.upper ? 0 : 1,
                face === 1 ? 1 : 0,
                face % 2 ? 2 : 1,
                1,
                face % 2 ? 1 : 2,
              ])
            }
            for (const [sx, sy, sz, ex, ey, ez] of parts)
              for (let f = 0; f < 6; f++) {
                if (f === 5 && y === 0) continue
                const adjacent = neighbors[f]
                // Only expose the upper pixel of a full block touching a path.
                let bottom = sy,
                  height = ey
                if (
                  adjacent &&
                  !m.steps &&
                  !m.slab &&
                  !m.snow &&
                  !adjacent.steps &&
                  !adjacent.slab &&
                  !adjacent.snow &&
                  !adjacent.cross &&
                  (!adjacent.wet || m.wet) &&
                  (!adjacent.leaf || m.leaf)
                ) {
                  if (f === 0 || f === 5 || adjacent.height >= m.height) continue
                  bottom = adjacent.height * 2
                  height = ey - bottom
                }
                const [n, u, v, lum] = faces[side[f]]
                const offset = [
                  sx + (n[0] > 0 ? ex : 0),
                  bottom + (n[1] > 0 ? height : 0),
                  sz + (n[2] > 0 ? ez : 0),
                ]
                let ao
                if (f === 0 && y === level) {
                  const h = neighbor.map((j) => Number(j >= 0 && occlusion[j] > y))
                  ao = [h[3] + h[4], h[1] + h[4], h[1] + h[2], h[3] + h[2]]
                  if (coord.turn) ao = ao.slice(4 - coord.turn).concat(ao.slice(0, 4 - coord.turn))
                }
                quad(side[f], m.textures[f], light * lum, offset, base, u, v, [ex, height, ez], ao)
              }
          }
        }
      total += a.length
      if (total > 22000000) throw Error('Слишком сложная поверхность. Выделите меньший участок.')
      chunks.set(key, {
        positions: new Float32Array(a),
        colors: new Uint8Array(c),
        uv: new Float32Array(uv),
        indices: new Uint32Array(indices),
      })
    }
  return chunks
}
export function dirtyChunks(t, x, z, r, set) {
  for (let a = Math.max(0, x - r - 1); a <= Math.min(t.w - 1, x + r + 1); a++)
    for (let b = Math.max(0, z - r - 1); b <= Math.min(t.d - 1, z + r + 1); b++)
      set.add(Math.floor(a / size) * size + Math.floor(b / size) * size * t.w)
}

// Include neighbouring faces and the shadow cast by changed buildings.
export function buildingChunks(t, plans) {
  const dirty = new Set()
  for (const plan of plans)
    if (plan?.w)
      for (let i = 0; i < plan.cols.length; i++)
        if (plan.cols[i] || plan.road.has(i)) {
          const j = plan.src[i],
            x = j % t.w,
            z = Math.floor(j / t.w)
          for (
            let a = Math.floor(Math.max(0, x - 1) / size) * size;
            a <= Math.min(t.w - 1, x + 16);
            a += size
          )
            for (
              let b = Math.floor(Math.max(0, z - 12) / size) * size;
              b <= Math.min(t.d - 1, z + 1);
              b += size
            )
              dirty.add(a + b * t.w)
        }
  return dirty
}
