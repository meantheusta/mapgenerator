// The original voxel array never changes. A sparse overlay and an undo log
// store just the edited terrain columns, independently of house placement.
export const surfaces = {
  grass_block: ['Дёрн', '#7ba55a'],
  dirt_path: ['Тропа', '#dfbc70'],
  coarse_dirt: ['Каменистая земля', '#997048'],
  gravel: ['Гравий', '#998d88'],
  stone: ['Камень', '#989b93'],
  cobblestone: ['Булыжник', '#777c78'],
  sand: ['Песок', '#e6ce93'],
  moss_block: ['Мох', '#507b37'],
  spruce_planks: ['Доски', '#956638'],
  stone_bricks: ['Кирпичи', '#84878b'],
}
export function sculpt(terrain) {
  const { w, d, ground } = terrain
  const natural = (terrain.natural = ground.slice()),
    edits = (terrain.edits = new Map())
  const past = [],
    future = []
  let stroke = null
  function set(i, v) {
    if (v) edits.set(i, v)
    else edits.delete(i)
    ground[i] = v?.y ?? natural[i]
  }
  function apply(i, edit) {
    const old = edits.get(i)
    if (
      (!old && !edit) ||
      (old &&
        edit &&
        old.y === edit.y &&
        old.material === edit.material &&
        old.clear === edit.clear &&
        old.path === edit.path)
    )
      return
    stroke.changes.push([i, old, edit])
    set(i, edit)
  }
  function end() {
    if (stroke?.changes.length) {
      past.push(stroke.changes)
      future.length = 0
      let size = 0
      for (let i = past.length - 1; i >= 0; i--) {
        size += past[i].length
        if (past.length - i > 60 || (size > 400000 && i < past.length - 1)) {
          past.splice(0, i + 1)
          break
        }
      }
    }
    stroke = null
  }
  function stamp(x, z) {
    const { seen, tool, radius: r, amount, level, material, initial } = stroke
    for (let dz = -r; dz <= r; dz++)
      for (let dx = -r; dx <= r; dx++) {
        const u = x + dx,
          v = z + dz,
          i = u + v * w
        if (
          dx * dx + dz * dz > (r + 0.25) ** 2 ||
          u < 0 ||
          v < 0 ||
          u >= w ||
          v >= d ||
          seen.has(i) ||
          natural[i] < 0
        )
          continue
        seen.add(i)
        if (tool === 'restore') {
          apply(i, undefined)
          continue
        }
        const old = edits.get(i)
        let y = ground[i]
        if (tool === 'raise') y += amount
        if (tool === 'lower') y -= amount
        if (tool === 'level') y = level
        if (tool === 'smooth') {
          let total = 0,
            weight = 0
          for (let j = Math.max(0, v - 1); j <= Math.min(d - 1, v + 1); j++)
            for (let k = Math.max(0, u - 1); k <= Math.min(w - 1, u + 1); k++) {
              const h = initial[k + j * w]
              if (h >= 0) {
                total += h
                weight++
              }
            }
          y = Math.round(total / weight)
        }
        y = Math.min(terrain.h + 63, Math.max(0, y))
        const cover = tool === 'paint' ? material : old?.material
        const clear = tool === 'clear' || !!old?.clear
        const path = tool === 'path' ? material : tool === 'erasePath' ? undefined : old?.path
        const edit =
          y === natural[i] && !cover && !clear && !path
            ? undefined
            : { y, material: cover, clear, ...(path ? { path } : {}) }
        apply(i, edit)
      }
  }
  function move(x, z) {
    if (!stroke) return
    const dx = x - stroke.x,
      dz = z - stroke.z,
      n = Math.max(1, Math.abs(dx), Math.abs(dz))
    let u = stroke.x,
      v = stroke.z
    for (let k = 1; k <= n; k++) {
      const a = stroke.x + Math.round((dx * k) / n),
        b = stroke.z + Math.round((dz * k) / n)
      // A one-block path needs a shared edge even during fast diagonal drags.
      if (
        (stroke.tool === 'path' || stroke.tool === 'erasePath') &&
        !stroke.radius &&
        a !== u &&
        b !== v
      )
        stamp(Math.min(u, a), a > u ? b : v)
      stamp(a, b)
      u = a
      v = b
    }
    stroke.x = x
    stroke.z = z
  }
  return {
    begin(x, z, { tool, radius = 1, amount = 1, level = ground[x + z * w], material = 'grass_block' }) {
      end()
      if (!Number.isInteger(level) || level < 0 || !(material in surfaces)) return
      stroke = {
        tool,
        x,
        z,
        radius,
        amount,
        level,
        material,
        changes: [],
        seen: new Set(),
        initial: tool === 'smooth' ? ground.slice() : null,
      }
      stamp(x, z)
    },
    move,
    end,
    reset() {
      end()
      stroke = { changes: [] }
      for (const i of edits.keys()) apply(i, undefined)
      end()
    },
    undo() {
      end()
      const item = past.pop()
      if (!item) return
      for (const [i, v] of item) set(i, v)
      future.push(item)
    },
    redo() {
      end()
      const item = future.pop()
      if (!item) return
      for (const [i, , v] of item) set(i, v)
      past.push(item)
    },
    get canUndo() {
      return past.length > 0
    },
    get canRedo() {
      return future.length > 0
    },
  }
}
