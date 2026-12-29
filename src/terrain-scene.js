import { terrainSlot } from './site-tools.js'
import { N } from './world.js'
import { fit, patch, settlement, terrainOnly } from './settlement.js'
import { readTerrain } from './terrain-file.js'
import { writeSchematic } from './minecraft.js'
import { random } from './world.js'

// Keep the grid origin fixed on the user's land when the bounds of a house
// change. An editor cell is 8 Java blocks. The view uses two units per block.
export function coordinates(t) {
  let x = 0,
    z = 0,
    turn = 0
  const vector = (a, b, r = turn) =>
    r === 0 ? [a, b] : r === 1 ? [-b, a] : r === 2 ? [-a, -b] : [b, -a]
  function local(a, b) {
    const [u, v] = vector(a - x, b - z, (4 - turn) % 4)
    return [u, v]
  }
  function address(u, v) {
    const [a, b] = vector(u, v)
    return [x + a, z + b]
  }
  function corner(site) {
    if (!site) return [0, 0]
    const [u, v] = site.origin
    const [a, b] = address(u, v),
      [c, d] = address(u + site.w - 1, v + site.d - 1)
    return [Math.min(a, c), Math.min(b, d)]
  }
  function center(site, r = turn) {
    turn = r
    x = z = 0
    const [a, b] = site ? corner(site) : address(60, 60)
    const w = site ? (turn % 2 ? site.d : site.w) : 0,
      d = site ? (turn % 2 ? site.w : site.d) : 0
    x = Math.floor((t.w - w) / 2) - a
    z = Math.floor((t.d - d) / 2) - b
  }
  center(null)
  return {
    address,
    // Preserve the grid-to-map transform independently of the changing
    // building bounds. Never reuse it on a different selection.
    survey() {
      return { bounds: [t.w, t.d, t.min[0], t.min[2]], origin: [x, z], turn }
    },
    restore(s) {
      if (!s || !this.survey().bounds.every((v, i) => v === s.bounds[i])) return false
      ;[x, z] = s.origin
      turn = s.turn
      return true
    },
    local,
    center,
    corner,
    vector,
    get turn() {
      return turn
    },
    move(dx, dz) {
      x += dx
      z += dz
    },
    index(a, b) {
      const [u, v] = address(Math.floor(a / 2), Math.floor(b / 2))
      return u < 0 || u >= t.w || v < 0 || v >= t.d ? -1 : u + v * t.w
    },
    position(i) {
      const [u, v] = local(i % t.w, Math.floor(i / t.w))
      return [u * 2, v * 2]
    },
  }
}
export function terrainScene(t) {
  const coord = coordinates(t)
  let lo = Infinity,
    hi = -Infinity
  for (const y of t.ground)
    if (y >= 0) {
      lo = Math.min(lo, y)
      hi = Math.max(hi, y)
    }
  if (!Number.isFinite(lo))
    throw Error('В выделении нет поверхности. Захватите грунт и сохраните участок заново.')
  const datum = Math.round((lo + hi) / 2)
  const yAt = (y) => 2 * (y - datum)
  const scene = {
    t,
    coord,
    datum,
    yAt,
    lo,
    hi,
    site: null,
    plan: null,
    output: null,
    heights: new Int16Array(225),
    origins: [],
    // Offsets keep the editable building grid local, even on a large map.
    slot(lots, x, z, angle) {
      return terrainSlot(lots, x, z, angle, this)
    },
    origin(key) {
      return this.origins[key] ?? [0, 0, 0]
    },
    // Only rebuild the expensive Java representation when a building changed.
    houses(world, prepared) {
      if (prepared?.error) throw Error(prepared.error)
      this.site =
        prepared !== undefined
          ? prepared
          : world && Object.keys(world.layout.lots).length
            ? settlement(world)
            : null
    },
    evaluate(s, mode, width) {
      const [x, z] = coord.corner(s)
      const plan = s
        ? fit(s, t, { x, z, turn: coord.turn, mode, width, previous: this.plan })
        : terrainOnly(t)
      return { plan, output: s || t.edits?.size ? patch(plan, true) : null }
    },
    calculate(enabled, mode, width, prepared) {
      const s = enabled ? this.site : null
      this.output = null
      this.heights.fill(0)
      this.origins = []
      const { plan, output } = prepared ?? this.evaluate(s, mode, width)
      this.plan = plan
      for (const house of plan.houses)
        for (const k of house.keys) {
          this.heights[k] = yAt(house.y)
          const [dx, dz] = house.offset || [0, 0]
          this.origins[k] = [2 * dx, this.heights[k], 2 * dz]
        }
      this.output = output
      return this.output
    },
    floor(a, b) {
      const i = coord.index(a, b)
      return i < 0 || t.ground[i] < 0 ? null : yAt(t.ground[i])
    },
    // DDA in the horizontal plane. The tested interval includes vertical
    // cliff faces and steep camera angles, even with the overhead camera.
    trace({ p, dir }) {
      const [px, pz] = coord.position(0),
        [qx, qz] = coord.position(t.w * t.d - 1)
      let start = 0,
        end = Infinity
      for (const [a, d, from, to] of [
        [p.x, dir.x, px, qx],
        [p.z, dir.z, pz, qz],
      ]) {
        const l = Math.min(from, to),
          r = Math.max(from, to) + 2
        if (Math.abs(d) < 1e-8) {
          if (a < l || a >= r) return null
          continue
        }
        const b = (l - a) / d,
          c = (r - a) / d
        start = Math.max(start, Math.min(b, c))
        end = Math.min(end, Math.max(b, c))
      }
      if (dir.y >= -1e-8) return null
      const cross = (a, d) =>
        Math.abs(d) < 1e-8 ? Infinity : (2 * (Math.floor(a / 2) + (d > 0)) - a) / d
      for (let q = start + 1e-6; q < end; ) {
        const a = p.x + dir.x * q,
          b = p.z + dir.z * q,
          i = coord.index(a, b)
        const until = Math.min(end, q + Math.min(cross(a, dir.x), cross(b, dir.z)))
        if (i >= 0 && t.ground[i] >= 0) {
          const y = yAt(t.ground[i])
          const at = Math.max(q, (y - p.y) / dir.y)
          if (at <= until + 1e-6) {
            // On a shared edge return the coordinates inside the cell actually hit.
            const inset = (n, origin) =>
              Math.min(
                Math.floor(origin / 2) * 2 + 2 - 1e-7,
                Math.max(Math.floor(origin / 2) * 2 + 1e-7, n),
              )
            return {
              i,
              x: inset(p.x + dir.x * at, a),
              z: inset(p.z + dir.z * at, b),
              y,
              u: i % t.w,
              v: Math.floor(i / t.w),
              distance: at,
            }
          }
        }
        q = until + 1e-6
      }
      return null
    },
    // Vertex ownership also covers projecting roof edges and diagonal lots.
    lift(geo) {
      const p = geo.positions.slice()
      for (let j = 0; j < geo.faceOwners.length; j++) {
        const v = this.origins[geo.faceOwners[j]]
        if (v)
          for (let k = j * 12; k < j * 12 + 12; k += 3) {
            p[k] += v[0]
            p[k + 1] += v[1]
            p[k + 2] += v[2]
          }
      }
      return { ...geo, positions: p, origins: this.origins }
    },
    columns(world) {
      const shifts = new Int16Array(N * N)
      for (let i = 0; i < shifts.length; i++) {
        const k = world.owners[i + world.top[i] * N * N] - 1
        if (k >= 0) shifts[i] = this.heights[k]
      }
      return shifts
    },
  }
  return scene
}

export async function hillside() {
  const w = 120,
    d = 120,
    h = 32,
    P = w * d,
    voxels = new Uint8Array(P * h)
  const names = [
    'air',
    'stone',
    'dirt',
    'grass_block',
    'water',
    'sand',
    'fern',
    'poppy',
    'dandelion',
    'oxeye_daisy',
    'oak_log',
    'oak_leaves[persistent=true]',
  ].map((n) => 'minecraft:' + n)
  const r = random(753),
    trees = []
  for (let z = 0; z < d; z++)
    for (let x = 0; x < w; x++) {
      const bank = 10 + Math.sin(z * 0.09) * 6 + z * 0.065
      const y = Math.max(
        2,
        Math.round(
          7 +
            0.07 * x +
            0.05 * z +
            Math.sin(x * 0.14 + z * 0.055) * 1.45 +
            Math.sin(z * 0.135) -
            Math.max(0, 6 - Math.abs(x - bank) * 0.8),
        ),
      )
      const i = x + z * w
      for (let k = 0; k <= Math.max(8, y); k++)
        voxels[i + k * P] = k > y ? 4 : k === y ? (y < 10 ? 5 : 3) : k >= y - 2 ? 2 : 1
      if (y >= 10) {
        if (r() < 0.14) voxels[i + (y + 1) * P] = r() < 0.86 ? 6 : 7 + Math.floor(r() * 3)
        if (
          (x < 18 || x > w - 15 || z < 13 || z > d - 15) &&
          x > 3 &&
          x < w - 4 &&
          z > 3 &&
          z < d - 4 &&
          r() < 0.013
        )
          trees.push([i, y])
      }
    }
  for (const [i, y] of trees) {
    const n = y + 4 + Math.floor(r() * 3)
    for (let k = n - 2; k <= n + 1; k++)
      for (let a = -2; a <= 2; a++)
        for (let b = -2; b <= 2; b++) {
          if (Math.abs(a) + Math.abs(b) > (k >= n ? 2 : 4) || (a * b && r() < 0.17)) continue
          voxels[i + a + b * w + k * P] = 11
        }
    for (let k = y + 1; k <= n; k++) voxels[i + k * P] = 10
  }
  const t = await readTerrain(await writeSchematic({ w, h, d, names, voxels }, [0, 61, 0], [0, 0, 0]))
  t.demo = true
  t.known = false
  return t
}
