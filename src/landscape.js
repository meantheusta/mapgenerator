import { roadSurface, roadHeight } from './road-blocks.js'
import { roadTile } from './road-surfaces.js'
import { skybridges } from './access.js'
import { layer } from './town.js'
import { parcelMask } from './district.js'
import { lookup } from './pack-layout.js'
import * as T from 'three'
import { N, random } from './world.js'
import { outward, adjacent, groundKey, SIDE, STEP } from './grid.js'
import { surfaces, packIndex } from './surfaces.js'

// A stepped grass-and-soil border. Keep all trees outside the building area.
export function woodland(scene) {
  const r = random(6276),
    p = [],
    uv = [],
    col = []
  const at = (x, z) => Math.max(Math.abs(x), Math.abs(z))
  const height = (x, z) => {
    const d = at(x, z) - 61
    return d < 0
      ? 0
      : Math.min(
          17,
          Math.max(
            0,
            Math.floor(
              d * 0.38 + Math.sin(x * 0.17 + z * 0.13) * 2 + Math.cos(x * 0.043 - z * 0.19) * 1.5,
            ),
          ),
        )
  }
  const pack = packIndex(),
    cols = pack ? 16 : 8
  const sceneMap = pack
    ? [24, 25, 4, 31, 2, 6].reduce((map, id) => {
        map[id] = lookup(pack, id)
        return map
      }, {})
    : {}
  function face(a, b, c, material, color, light) {
    let target = sceneMap[material]
    if (pack && material === 6) {
      target =
        (color === 0x4c883f
          ? pack.spruce_leaves
          : color === 0x92be4d
            ? pack.birch_leaves
            : pack.oak_leaves) ?? target
    }
    if (pack && material === 2) target = (color === 0x815b33 ? pack.oak_log : pack.spruce_log) ?? target
    if (target) {
      color = 0xffffff
      material = target
    }
    const u = material % cols,
      v = Math.floor(material / cols)
    for (const [m, n] of [
      [0, 0],
      [1, 0],
      [1, 1],
      [0, 0],
      [1, 1],
      [0, 1],
    ]) {
      p.push(
        2 * (a[0] + b[0] * m + c[0] * n),
        2 * (a[1] + b[1] * m + c[1] * n),
        2 * (a[2] + b[2] * m + c[2] * n),
      )
      uv.push((u + (m ? 0.99 : 0.01)) / cols, 1 - (v + (n ? 0.01 : 0.99)) / cols)
      col.push((color >> 16) * light, ((color >> 8) & 255) * light, (color & 255) * light)
    }
  }
  const X = [1, 0, 0],
    Z = [0, 0, 1],
    Y = [0, 1, 0]
  const blocks = new Map()
  const key = (x, y, z) => x + z * 384 + y * 384 * 384
  function add(x, y, z, t, c) {
    blocks.set(key(x, y, z), { x, y, z, t, c })
  }
  const step = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]
  for (let x = -93; x < 93; x++)
    for (let z = -93; z < 93; z++) {
      if (at(x, z) < 61) continue
      const h = height(x, z)
      face([x, h, z], X, Z, 24, 0xffffff, 0.91 + 0.08 * r())
      for (const [i, j] of step) {
        const n = height(x + i, z + j)
        for (let q = n; q < h; q++)
          face(
            [x + (i > 0 ? 1 : 0), q, z + (j > 0 ? 1 : 0)],
            i ? Z : X,
            Y,
            q === h - 1 ? 25 : 4,
            q === h - 1 ? 0xffffff : 0xad7951,
            i ? 0.73 : 0.88,
          )
      }
      if (at(x, z) < 65 || r() > 0.026 || at(x, z) > 86) continue
      const pine = r() < 0.38,
        birch = !pine && r() < 0.32,
        l = pine ? 7 + ((r() * 5) | 0) : 4 + ((r() * 3) | 0)
      const leaf = pine ? 0x4c883f : birch ? 0x92be4d : 0x69a639
      for (let i = 0; i < l; i++)
        add(x, h + i, z, birch ? 31 : 2, birch ? 0xffffff : pine && pack ? 0x836043 : 0x815b33)
      for (let y = pine ? 3 : l - 2; y <= l + 1; y++) {
        const radius = pine ? (y === l + 1 ? 0 : y % 2 === 0 ? 1 : y < l - 2 ? 2 : 1) : y < l ? 2 : 1
        for (let i = -radius; i <= radius; i++)
          for (let j = -radius; j <= radius; j++) {
            if (
              radius &&
              Math.abs(i) === radius &&
              Math.abs(j) === radius &&
              (r() < 0.65 || y === l + 1)
            )
              continue
            if (!i && !j && y < l) continue
            add(x + i, y + h, z + j, 6, leaf)
          }
      }
    }
  for (const { x, y, z, t, c } of blocks.values()) {
    if (!blocks.has(key(x, y + 1, z))) face([x, y + 1, z], X, Z, t, c, 0.97)
    for (const [i, j] of step) {
      if (blocks.has(key(x + i, y, z + j))) continue
      face([x + (i > 0 ? 1 : 0), y, z + (j > 0 ? 1 : 0)], i ? Z : X, Y, t, c, i ? 0.73 : 0.9)
    }
  }
  const geo = new T.BufferGeometry()
  for (const [k, d, size] of [
    ['position', p, 3],
    ['uv', uv, 2],
  ])
    geo.setAttribute(k, new T.Float32BufferAttribute(d, size))
  geo.setAttribute('color', new T.Uint8BufferAttribute(col, 3, true))
  const material = new T.MeshBasicMaterial({
    map: surfaces(true),
    alphaTest: pack ? 0.4 : 0,
    vertexColors: true,
    side: T.DoubleSide,
    transparent: true,
  })
  material.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <fog_fragment>',
      `
    float dist=vFogDepth-fogNear;
    gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,.10+.82*smoothstep(27.,172.,dist));
    gl_FragColor.a=smoothstep(-28.,14.,dist)*(1.-smoothstep(145.,206.,dist));
   `,
    )
  }
  material.forceSinglePass = true
  const trees = new T.Mesh(geo, material)
  trees.renderOrder = -2
  scene.add(trees)
  return trees
}
// The routing graph and the paving brush must see the same ground plan.
// A top-floor link can also have a real room several floors below it.
function groundPlan(lots) {
  const ground = { ...lots }
  for (const k of skybridges(lots, layer).keys()) {
    if (!layer(lots[k], 0)) delete ground[k]
  }
  return ground
}
export function trails(lots, doors, inside = () => true) {
  return connectDoors(groundPlan(lots), doors, inside)
}
function connectDoors(lots, doors, inside) {
  const gates = [],
    angledGates = new Set(),
    approaches = []
  for (const k of doors) {
    const tilted = !!lots[k]?.diagonal
    const face = lots[k]?.front || 0
    let key = adjacent(k, tilted)[face]
    while (['deck', 'stairs'].includes(lots[key]?.kind)) key = adjacent(key, tilted)[face]
    if (key !== -1 && !lots[key] && inside(key)) {
      gates.push(key)
      approaches.push([key, ...outward(face, tilted)])
      if (tilted) angledGates.add(key)
    }
  }
  const links = [],
    road = new Set()
  for (const gate of gates) {
    const parents = new Map([[gate, -1]])
    let end = -1
    for (const [key] of parents) {
      if (road.has(key)) {
        end = key
        break
      }
      for (const a of adjacent(key))
        if (a >= 0 && !lots[a] && !parents.has(a) && inside(a)) parents.set(a, key)
    }
    while (end >= 0) {
      road.add(end)
      if (parents.get(end) >= 0) links.push([end, parents.get(end)])
      end = parents.get(end)
    }
    road.add(gate)
  }
  return { gates, links, angledGates, approaches }
}
export function roadCells(buildings, doors, districts, style = 'bordered') {
  const lots = groundPlan(buildings)
  // Route between doorways, then snap to Java blocks *before* testing
  // boundaries. The same addresses go into the mesh and the .schem.
  const groups = new Map()
  for (const k of doors) {
    const id = lots[k]?.district || 0
    if (!groups.has(id)) groups.set(id, [])
    groups.get(id).push(k)
  }
  const w = N / 2
  let mask
  function inside(a, b) {
    if (!mask) return true
    const u = Math.floor((a + w) / 2),
      v = Math.floor((b + w) / 2)
    return u >= 0 && u < w && v >= 0 && v < w && mask[u + w * v]
  }
  const cells = new Map()
  const x = (k) => ((k % SIDE) + 0.5) * STEP - w,
    z = (k) => (Math.floor(k / SIDE) + 0.5) * STEP - w
  function stamp(cx, cz, rad) {
    for (let i = Math.max(0, Math.floor((cx - rad + w) / 2)); i < w && i * 2 < cx + rad + w; i++)
      for (let j = Math.max(0, Math.floor((cz - rad + w) / 2)); j < w && j * 2 < cz + rad + w; j++) {
        const a = i * 2 + 1,
          b = j * 2 + 1
        const dist = Math.hypot(a - w - cx, b - w - cz)
        if (dist > rad || !inside(a - w, b - w) || lots[groundKey(lots, a, b, false)]) continue
        const key = i + w * j
        cells.set(key, Math.min(cells.get(key) ?? Infinity, dist))
      }
  }
  for (const [id, group] of groups) {
    const parcel = districts?.[id]
    if (parcel && !parcel.roads) continue
    mask = parcel ? parcelMask({ left: 0, back: 0, w, d: w }, parcel.points) : null
    const { gates, links, approaches } = connectDoors(lots, group, (k) => inside(x(k), z(k)))
    for (const [k, dx, dz] of approaches) {
      for (let d = -8; d <= 0; d++) stamp(x(k) + dx * d, z(k) + dz * d, 4)
    }
    for (const [a, b] of links)
      for (let d = 0; d <= STEP; d++) {
        stamp(x(a) + ((x(b) - x(a)) * d) / STEP, z(a) + ((z(b) - z(a)) * d) / STEP, 4)
      }
    if (!mask && gates.length) {
      const k = gates.reduce((a, b) => (a > b ? a : b))
      // Opposite doors sharing a landing need a through street perpendicular
      // to the gallery. The usual southbound trail would run into a wall.
      const [, dx, dz] = approaches[0]
      const opposite =
        gates.length === 2 &&
        gates[0] === gates[1] &&
        dx === -approaches[1][1] &&
        dz === -approaches[1][2]
      const length = Math.hypot(dx, dz)
      const directions = opposite
        ? [
            [-dz / length, dx / length],
            [dz / length, -dx / length],
          ]
        : [[0, 1]]
      for (const [u, v] of directions) {
        for (let d = 0; d < 53; d++) {
          const bend = 7 * Math.sin(d * 0.115) * Math.min(Math.max(0, d - (opposite ? 10 : 0)) / 20, 1)
          const a = x(k) + u * d + v * bend,
            b = z(k) + v * d - u * bend
          const c = groundKey(lots, a + N / 2, b + N / 2, false)
          if (c < 0 || lots[c]) break
          stamp(a, b, 4)
        }
      }
    }
  }
  for (const [i, dist] of cells) cells.set(i, roadSurface(style, dist > 2.12))
  return cells
}

export function paving(buildings, doors, districts, style) {
  const cells = roadCells(buildings, doors, districts, style)
  const pos = [],
    uv = [],
    col = []
  const w = N / 2
  // Six vertices per face, counter-clockwise seen from the outside.
  function face(id, x, y, z, ux, uz, vx, vy, vz, shade, turns = 0) {
    for (const n of [0, 1, 2, 0, 2, 3]) {
      const u = +(n === 1 || n === 2),
        v = +(n >= 2)
      pos.push(x + ux * u + vx * v, y + vy * v, z + uz * u + vz * v)
      const corner = (n + turns) % 4
      const a = +(corner === 1 || corner === 2),
        b = +(corner >= 2)
      uv.push(
        ((id % 16) + 0.006 + 0.988 * a) / 16,
        1 - (Math.floor(id / 16) + 0.006 + 0.988 * (vy ? (1 - b) / 16 : b)) / 16,
      )
      col.push(shade, shade, shade)
    }
  }
  for (const [i, block] of cells) {
    const x = (i % w) * 2 - w,
      z = Math.floor(i / w) * 2 - w
    const top = 2 * (roadHeight(block) - 1)
    const r = random(i + 1284)
    const turns = ['dirt_path', 'coarse_dirt', 'gravel', 'stone'].includes(block)
      ? Math.floor(r() * 4)
      : 1
    const shade = Math.round(255 - r() * 17)
    face(roadTile(block), x, top, z, 0, 2, 2, 0, 0, shade, turns)
    if (top === 0) continue
    // A dirt path sits one texel below the surrounding turf or stone.
    for (const [dx, dz] of [
      [1, 0],
      [0, 1],
      [-1, 0],
      [0, -1],
    ]) {
      const j = i + dx + w * dz
      const adjacent = Math.abs((j % w) - (i % w)) <= 1 ? cells.get(j) : null
      if (adjacent === 'dirt_path') continue
      face(
        adjacent ? roadTile(adjacent) : 25,
        x + 1 + dx + dz,
        top,
        z + 1 + dz - dx,
        -dz * 2,
        dx * 2,
        0,
        -top,
        0,
        dx ? 137 : 166,
      )
    }
  }
  const g = new T.BufferGeometry()
  g.userData.terrain = true
  g.userData.cells = cells
  g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  g.setAttribute('color', new T.Uint8BufferAttribute(col, 3, true))
  return g
}
