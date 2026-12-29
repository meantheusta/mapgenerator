// Partition only roof-bearing rooms at the same elevation. A terrace is a
// boundary even when its deck is at exactly the eave height.
export function planRoofs(
  lots,
  side,
  neighbors,
  covered,
  point = (k) => [k % side, Math.floor(k / side)],
) {
  const plans = new Map()
  for (const id of Object.keys(lots).map(Number)) {
    if (plans.has(id) || !covered(lots[id])) continue
    const keys = new Set([id])
    let x0 = side,
      x1 = -1,
      z0 = side,
      z1 = -Infinity
    for (const k of keys) {
      const [x, z] = point(k)
      x0 = Math.min(x0, x)
      x1 = Math.max(x1, x)
      z0 = Math.min(z0, z)
      z1 = Math.max(z1, z)
      for (const n of neighbors(k)) if (covered(lots[n]) && lots[n].h === lots[id].h) keys.add(n)
    }
    const width = x1 - x0 + 1,
      depth = z1 - z0 + 1
    const rectangle = keys.size === width * depth
    const axis = lots[id].custom?.axis || 0
    const axisX = axis && rectangle ? axis === 1 : width >= depth && width > 1
    // Distance to the footprint boundary, including the sides of notches.
    // Shared tile edges are internal and never count as eaves.
    const spans = []
    for (const k of keys) {
      const [i, j] = point(k)
      const x = (i - x0) * 16,
        z = (j - z0) * 16
      const nb = neighbors(k)
      if (!keys.has(nb[0])) spans.push([x, z + 15, x + 15, z + 15])
      if (!keys.has(nb[1])) spans.push([x + 15, z, x + 15, z + 15])
      if (!keys.has(nb[2])) spans.push([x, z, x + 15, z])
      if (!keys.has(nb[3])) spans.push([x, z, x, z + 15])
    }
    for (const k of keys) {
      const connected = neighbors(k).map((n) => keys.has(n))
      const [front, right, back, left] = connected
      const [i, j] = point(k)
      const x = i - x0,
        z = j - z0
      // Only terminal branches have gable overhangs. Continue a branch
      // through the centre of each junction into the next tile.
      const gable = rectangle
        ? [!axisX, axisX, !axisX, axisX]
        : [
            back && !right && !left,
            left && !back && !front,
            front && !right && !left,
            right && !back && !front,
          ]
      function sample(u, v) {
        if (rectangle) {
          const span = (axisX ? depth : width) * 16
          const t = axisX ? z * 16 + v : x * 16 + u
          const dist = Math.min(t, span - 1 - t) + 3
          return [dist / (span * 0.5 + 2), dist === span * 0.5 + 2]
        }
        let ridge = -3
        if (front || back)
          ridge = Math.max(
            ridge,
            Math.min(u, 15 - u, front || gable[0] ? 7 : 15 - v, back || gable[2] ? 7 : v),
          )
        if (right || left)
          ridge = Math.max(
            ridge,
            Math.min(v, 15 - v, right || gable[1] ? 7 : 15 - u, left || gable[3] ? 7 : u),
          )
        return [(ridge + 3) / 10, ridge === 7]
      }
      const nearby = spans.filter(
        ([a, b, c, d]) => a <= x * 16 + 26 && c >= x * 16 - 11 && b <= z * 16 + 26 && d >= z * 16 - 11,
      )
      function radial(u, v) {
        const i = x * 16 + u,
          j = z * 16 + v
        if (rectangle) {
          const dist = Math.min(i, j, width * 16 - 1 - i, depth * 16 - 1 - j)
          const half = Math.min(width, depth) * 8
          return [Math.max(0, (dist + 3) / (half + 2)), dist === half - 1]
        }
        let dist = 7
        for (const [a, b, c, d] of nearby) dist = Math.min(dist, Math.max(a - i, i - c, b - j, j - d, 0))
        if (u < 0 || u > 15 || v < 0 || v > 15) dist = Math.min(u, 15 - u, v, 15 - v)
        return [(dist + 3) / 10, dist === 7]
      }
      plans.set(k, {
        width,
        depth,
        x,
        z,
        radial,
        gable,
        sample,
        connected,
        axisX,
        rectangle,
        keys,
        height: rectangle ? Math.min(16, 6 + Math.min(width, depth) * 4) : 10,
      })
    }
  }
  return plans
}
