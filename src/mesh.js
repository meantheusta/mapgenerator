import { lookup } from './pack-layout.js'
import { N, H } from './world.js'
import { fittings, isFlower, isRail, POST, RAIL_X, RAIL_Z, RAIL_CORNER } from './details.js'
// Build exposed quads only. The local axes wind counterclockwise seen from outside.
export const faces = [
  [[0, 1, 0], [0, 0, 1], [1, 0, 0], 1],
  [[0, 0, 1], [1, 0, 0], [0, 1, 0], 0.84],
  [[1, 0, 0], [0, 1, 0], [0, 0, 1], 0.62],
  [[0, 0, -1], [0, 1, 0], [1, 0, 0], 0.61],
  [[-1, 0, 0], [0, 0, 1], [0, 1, 0], 0.82],
  [[0, -1, 0], [1, 0, 0], [0, 0, 1], 0.52],
]
const stride = N * N
// A prop still occupies one editable cell but its visible faces can be inset.
// Expose the supporting tabletop and adjacent wall when it is narrower.
const props = {
  ...fittings,
  32: [0.03, 0.15, 0.12, 50],
  33: [0.04, 0.45, 0.04, 49],
  34: [0.06, 0.39, 0.06, 49],
  41: [0.21, 0.66, 0.21, 48],
  16: [0, 1, 0, 61],
  39: [0, 1, 0, 61],
}
function shadowMap({ data, top }) {
  // Sweep layers downwards to project the sunlight in voxel space.
  const shade = new Uint8Array(data.length)
  let maxY = 0,
    xMin = N,
    zMin = N,
    xMax = 0,
    zMax = 0
  for (let i = 0; i < top.length; i++) {
    if (!top[i] && !data[i]) continue
    maxY = Math.max(maxY, top[i])
    const x = i % N,
      z = (i / N) | 0
    xMin = Math.min(xMin, x - 1)
    xMax = Math.max(xMax, x + 1)
    zMin = Math.min(zMin, z - 1)
    zMax = Math.max(zMax, z + 1)
  }
  for (let y = maxY - 1; y >= 0; y--) {
    let dx = Math.round(y * 0.65) - Math.round((y + 1) * 0.65),
      dz = Math.round((y + 1) * 0.48) - Math.round(y * 0.48)
    for (let z = Math.max(0, zMin); z <= Math.min(zMax, N - dz - 1); z++)
      for (let x = Math.max(xMin, -dx); x <= Math.min(xMax, N - 1); x++) {
        let k = x + z * N + y * stride,
          q = k + stride + dx + dz * N
        shade[k] = data[q] ? 1 : shade[q]
      }
  }
  return shade
}
export function geometry({ data, palette, top, patterns, lights, owners, finishes }, pack = null) {
  const columns = pack ? 16 : 8
  // Resolve swatches once per palette entry, face type and optional door half.
  // Never run a material search inside the vertex loop.
  const bindings = pack ? new Map() : null
  function mapSurface(id, tile, pattern, face, high) {
    const key = ((id * 64 + tile) * 6 + face) * 2 + Number(high)
    let source = bindings.get(key)
    if (source === undefined) {
      source = lookup(pack, tile, palette[id], pattern, face, high, finishes?.[id]) ?? tile
      bindings.set(key, source)
    }
    return source
  }
  const shade = shadowMap({ data, top })
  const rgb = palette.map((c) => [0, 2, 4].map((i) => parseInt(c.slice(i, i + 2), 16)))
  const solid = (x, y, z) =>
    x >= 0 && z >= 0 && x < N && z < N && y >= 0 && y < H && data[x + z * N + y * stride] ? 1 : 0
  let estimate = 0
  for (const height of top) if (height) estimate += height + 1
  let capacity = Math.min(800000, Math.max(8192, Math.round(estimate * 0.61)))
  let pos = new Float32Array(capacity * 12),
    col = new Uint8Array(capacity * 12),
    idx = new Uint32Array(capacity * 6)
  let faceOwners = new Uint8Array(capacity)
  let faceIds = new Uint32Array(capacity)
  let uv = new Float32Array(capacity * 8)
  const glow = new Uint8ClampedArray(data.length)
  for (const [a, b, d] of lights) {
    for (let i = -6; i <= 6; i++)
      for (let j = -6; j <= 6; j++)
        for (let k = -6; k <= 6; k++) {
          const dist = i * i + j * j + k * k
          const x = Math.floor(a) + i,
            y = Math.floor(b) + k,
            z = Math.floor(d) + j
          if (dist < 36 && x >= 0 && x < N && y >= 0 && y < H && z >= 0 && z < N)
            glow[x + z * N + y * stride] += 128 * (1.7 / (1 + dist * 0.45) - 0.09)
        }
  }
  const panes = !!lookup(pack, 7)
  const blocksFace = (i) => data[i] && !(panes && patterns[data[i]] === 7)
  let pv = 0,
    pi = 0
  function grow() {
    capacity *= 2
    const copy = (a, n) => {
      const b = new a.constructor(n)
      b.set(a)
      return b
    }
    faceOwners = copy(faceOwners, capacity)
    faceIds = copy(faceIds, capacity)
    uv = copy(uv, capacity * 8)
    pos = copy(pos, capacity * 12)
    col = copy(col, capacity * 12)
    idx = copy(idx, capacity * 6)
  }
  for (let z = 0; z < N; z++)
    for (let x = 0; x < N; x++)
      for (let y = 0; y <= top[x + z * N]; y++) {
        let k = x + z * N + y * stride
        if (!data[k]) continue
        const pattern = patterns[data[k]],
          prop = props[pattern],
          flower = isFlower(pattern),
          fitting = fittings[pattern],
          rail = isRail(pattern)
        const c = rgb[data[k]],
          tile = ((((x * 7919) ^ (z * 37813) ^ (y * 9973)) % 93) / 93 - 0.5) * 0.018
        if (
          !prop &&
          !flower &&
          y > 0 &&
          x > 0 &&
          z > 0 &&
          z < N - 1 &&
          x < N - 1 &&
          blocksFace(k + stride) &&
          blocksFace(k - stride) &&
          blocksFace(k - 1) &&
          blocksFace(k + 1) &&
          blocksFace(k - N) &&
          blocksFace(k + N)
        )
          continue
        for (let face = 0; face < 6; face++) {
          const info = faces[face],
            normal = info[0],
            a = normal[0],
            b = normal[1],
            d = normal[2],
            u = info[1],
            v = info[2],
            bright = info[3]
          const l = x + a,
            m = y + b,
            n = z + d
          if (flower && b < 0) continue
          if (!flower && solid(l, m, n)) {
            const other = patterns[data[l + n * N + m * stride]]
            if (
              (!prop && !props[other] && !isFlower(other) && !(panes && other === 7)) ||
              (pattern === other &&
                (!fitting ||
                  (pattern === POST && b) ||
                  (rail && ((a && pattern !== RAIL_Z) || (d && pattern !== RAIL_X))))) ||
              (prop && !fitting && b < 0 && pattern !== 16 && pattern !== 39)
            )
              continue
          }
          if (pv === pos.length) grow()
          faceOwners[pv / 12] = owners[k] - 1
          faceIds[pv / 12] = 6 * k + face
          const offset = pv / 3,
            ox = x - N / 2 + (a > 0),
            oy = y + (b > 0),
            oz = z - N / 2 + (d > 0)
          const dark = l >= 0 && l < N && n >= 0 && n < N && shade[l + n * N + m * stride]
          const tex = fitting
              ? fitting[b ? 5 : 3]
              : prop && (pattern === 16 ? !d : pattern === 39 ? !a : !b)
                ? prop[3]
                : (pattern === 2 || pattern === 31) && b
                  ? 5
                  : pattern === 15 && a
                    ? 35
                    : b &&
                        (pattern === 13 ||
                          pattern === 15 ||
                          pattern === 16 ||
                          pattern === 37 ||
                          pattern === 39)
                      ? 1
                      : b && pattern === 14
                        ? 40
                        : pattern,
            heat = Math.min(0.38, glow[k] / 245)
          const image = pack
            ? mapSurface(data[k], tex, pattern, face, pattern === 18 && y % 12 >= 5)
            : tex
          const native = image !== tex
          // A small sun disc softens projected shadows at the edge. Preserve
          // individual step shadows where two courses meet.
          let penumbra = dark ? 1 : 0
          if (l > 0 && n > 0 && l < N - 1 && n < N - 1 && m > 0 && m < H - 1) {
            const q = l + n * N + m * stride
            penumbra =
              0.44 * penumbra + 0.14 * (shade[q - 1] + shade[q + 1] + shade[q - N] + shade[q + N])
          }
          const light = flower ? 1 : (bright + tile) * (1 - 0.29 * penumbra) * 1.145
          const U = (a ? z : x) + (pattern === 13 && !b ? 1 : 0),
            V = b ? z : y
          const bank = l + n * N + m * stride
          const interior = l > 0 && n > 0 && l < N - 1 && n < N - 1 && m > 0 && m < H - 1
          const su = u[0] + u[1] * stride + u[2] * N,
            sv = v[0] + v[1] * stride + v[2] * N
          let diag = 0
          for (let i = 0; i < 4; i++) {
            let s = i === 1 || i === 2 ? 1 : -1,
              t = i >= 2 ? 1 : -1
            const ux = u[0] * s,
              uy = u[1] * s,
              uz = u[2] * s,
              vx = v[0] * t,
              vy = v[1] * t,
              vz = v[2] * t
            const e = interior ? +!!data[bank + su * s] : solid(l + ux, m + uy, n + uz)
            const f = interior ? +!!data[bank + sv * t] : solid(l + vx, m + vy, n + vz)
            const corner = interior
              ? +!!data[bank + su * s + sv * t]
              : solid(l + ux + vx, m + uy + vy, n + uz + vz)
            const ao = e && f ? 3 : e + f + corner
            diag += (i % 2 === 0 ? -1 : 1) * ao
            const lum =
              light * (1 - (flower ? 0 : fitting ? 0.035 : tex === 20 || tex === 1 ? 0.115 : 0.083) * ao)
            const wash = Math.max(0, 1 - lum)
            if (native) {
              // RGB is in the image. Vertex colours only encode shadow,
              // directional lighting and the light of nearby lanterns.
              const ambient = flower || tex === 9 || tex === 38 || tex === 17 ? 255 : 255 * lum
              col[pv] = Math.min(255, ambient + heat * 110)
              col[pv + 1] = Math.min(255, ambient + heat * 64)
              col[pv + 2] = Math.min(255, ambient + heat * 24)
            } else if (flower) {
              col[pv] = col[pv + 1] = col[pv + 2] = 255
            } else if (tex === 9 || tex === 38) {
              col[pv] = 255
              col[pv + 1] = 254
              col[pv + 2] = 202
            } else {
              col[pv] = Math.min(255, c[0] * lum + heat * 168 + wash * 15)
              col[pv + 1] = Math.min(255, c[1] * lum + heat * 92 + wash * 17)
              col[pv + 2] = Math.min(255, c[2] * lum + heat * 38 + wash * 30)
            }
            const du = s > 0 ? 1 : 0,
              dv = t > 0 ? 1 : 0
            const offU = a ? u[2] * du + v[2] * dv : u[0] * du + v[0] * dv
            const offV = b ? u[2] * du + v[2] * dv : u[1] * du + v[1] * dv
            const q = (pv / 3) * 2
            const small =
              fitting ||
              flower ||
              tex === 9 ||
              [32, 33, 34, 36, 38, 41, 42, 46, 48, 49, 50].includes(tex)
            // One 16px texture per two half-blocks. Cut through the source
            // tile for a slab, so the end grain and joints keep their scale.
            const repeat = small ? 1 : 2
            let tu = ((U % repeat) + offU) / repeat
            let tv = ((V % repeat) + offV) / repeat
            if (rail || (pattern === POST && !b)) {
              tu = ((U & 1) + offU) / 2
              tv = rail ? 0.73 + offV * 0.23 : ((V & 1) + offV) / 2
            } else if (flower && b) {
              tu = 0.18 + 0.64 * offU
              tv = 0.55 + 0.44 * offV
            }
            uv[q] = ((image % columns) + 0.007 + tu * 0.986) / columns
            uv[q + 1] = 1 - (Math.floor(image / columns) + 0.993 - tv * 0.986) / columns
            pos[pv++] = ox + (s > 0 ? u[0] : 0) + (t > 0 ? v[0] : 0)
            pos[pv++] = oy + (s > 0 ? u[1] : 0) + (t > 0 ? v[1] : 0)
            pos[pv++] = oz + (s > 0 ? u[2] : 0) + (t > 0 ? v[2] : 0)
            if (flower) {
              // Two intersecting, double-sided cutouts and a horizontal
              // corolla for the plan camera use the same five face slots.
              const xx = x - N / 2 + 0.5,
                zz = z - N / 2 + 0.5
              if (b) {
                pos[pv - 3] = xx + (offU - 0.5) * 1.12
                pos[pv - 2] = y + 1.51
                pos[pv - 1] = zz + (offV - 0.5) * 1.04
              } else {
                const dx = (offU - 0.5) * 1.84
                pos[pv - 3] = xx + dx
                pos[pv - 2] = y - 0.25 + offV * 2.22
                pos[pv - 1] = zz + (d ? dx : -dx)
              }
            } else if (prop) {
              const fx = x - N / 2,
                fz = z - N / 2
              if (pattern === 39) pos[pv - 3] = fx + 0.2 * (pos[pv - 3] - fx)
              else if (pattern === 16) pos[pv - 1] = fz + 0.2 * (pos[pv - 1] - fz)
              else {
                pos[pv - 3] = fx + prop[0] + (1 - 2 * prop[0]) * (pos[pv - 3] - fx)
                pos[pv - 2] = y + (prop[4] || 0) + prop[1] * (pos[pv - 2] - y)
                pos[pv - 1] = fz + prop[2] + (1 - 2 * prop[2]) * (pos[pv - 1] - fz)
                if (rail && pattern !== RAIL_CORNER) {
                  const alongX = pattern === RAIL_X
                  const index = pv - (alongX ? 3 : 1)
                  const sign = pos[index] > (alongX ? fx : fz) + 0.5 ? 1 : -1
                  if (patterns[data[k + sign * (alongX ? 1 : N)]] === POST) pos[index] += sign * 0.1875
                }
              }
            }
          }
          idx[pi++] = offset
          idx[pi++] = offset + 1
          idx[pi++] = offset + (diag > 0 ? 2 : 3)
          idx[pi++] = offset + (diag > 0 ? 0 : 1)
          idx[pi++] = offset + 2
          idx[pi++] = offset + 3
        }
      }
  return {
    pack,
    faceIds: faceIds.subarray(0, pv / 12),
    faceOwners: faceOwners.subarray(0, pv / 12),
    uv: uv.subarray(0, (pv / 3) * 2),
    positions: pos.subarray(0, pv),
    colors: col.subarray(0, pv),
    indices: idx.subarray(0, pi),
  }
}
