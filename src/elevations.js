// Place accents on the building's own grid. Survey moves and quarter turns
// preserve the order of the bays, as do edits on other houses.
export function bayFor(plan, face, level, custom, style) {
  const mode = custom.facade || 0
  if (mode === 1) return 0
  const length = face % 2 ? plan?.depth : plan?.width
  if (!length || (!mode && length < 2)) return 0
  const pos = face % 2 ? plan.z : plan.x
  const phase = (pos + level * 2 + (face >= 2 ? 1 : 0)) % 6
  if (mode === 2) return [2, 1, 2, 3, 2, 0][phase]
  if (mode === 3) return [3, 4, 0, 3, 1, 4][phase]
  if (length >= 5 && level === 0 && (pos === 0 || pos === length - 1)) return 2
  if (length === 2) return phase % 2 ? 0 : 1
  return (style % 2 ? [1, 2, 0, 3, 4, 0] : [0, 3, 1, 2, 0, 4])[phase]
}

export function dressBay({
  bay,
  run,
  p,
  lantern,
  oak,
  beams,
  walnut,
  stone,
  leaf,
  roof,
  roofTex,
  finishRoof,
  base,
  postTex,
  masonry,
}) {
  const sill = base ? stone : walnut,
    tex = base ? 3 : 1
  if (bay === 1) {
    // Slatted shutters, brass hinges, and a deep unsupported sill.
    for (const a of [3, 10]) {
      run(a, 3, 2, 3, 6, 1, oak, 10)
      for (const y of [3, 7]) run(a, y, 3, 3, 1, 1, walnut, 1)
      p(a + 1, 5, 3, 'cc9648', 5)
    }
    run(3, 2, 2, 10, 1, 2, sill, tex)
  } else if (bay === 2) {
    // A three-sided oriel. The cheeks are glass, not solid infill.
    run(4, 2, 1, 8, 1, 5, sill, tex)
    for (const a of [4, 10]) run(a, 1, 1, 2, 1, 4, beams, postTex)
    for (const a of [4, 11]) {
      run(a, 3, 2, 1, 6, 3, '344955', 7)
      run(a, 3, 5, 1, 6, 1, beams, postTex)
      run(a, 6, 2, 1, 1, 3, oak, 1)
    }
    run(5, 3, 5, 6, 6, 1, '344955', 7)
    run(7, 3, 5, 2, 6, 1, beams, postTex)
    run(5, 6, 5, 6, 1, 1, oak, 1)
    run(4, 9, 1, 8, 1, 5, beams, 1)
    for (let n = 0; n < 3; n++)
      run(3 + n, 9 + n, 6 - 2 * n, 10 - 2 * n, 1, 2, roof[0], roofTex, finishRoof)
  } else if (bay === 3) {
    // A tiled lean-to shelter with a lit bench.
    for (let n = 0; n < 3; n++) run(2, 11 - n, 2 + n * 2, 12, 1, 2, roof[0], roofTex, finishRoof)
    run(2, 8, 6, 12, 1, 2, walnut, 1)
    for (const a of [3, 12]) {
      run(a, 0, 6, 1, 9, 1, beams, postTex)
      run(a, 0, 6, 1, 2, 1, stone, 3)
      run(a, 7, 4, 1, 1, 2, walnut, 1)
    }
    run(4, 2, 3, 8, 1, 2, oak, 1)
    for (const a of [4, 11]) run(a, 0, 3, 1, 2, 2, walnut, 2)
    lantern(5, 6, 6)
  } else if (bay === 4) {
    // Paired corbels frame a trellis, keeping the centre pane open.
    for (const a of [3, 11]) {
      run(a, 1, 2, 2, 9, 1, beams, masonry ? 3 : 2)
      run(a, 8, 3, 2, 2, 2, oak, 1)
    }
    run(3, 9, 4, 10, 1, 1, walnut, 1)
    for (let a = 3; a <= 12; a++) {
      const n = [5, 4, 2, 1, 0, 1, 1, 2, 3, 2][a - 3]
      if (n) run(a, 10 - n, 5, 1, n, 1, leaf, 6)
    }
    lantern(10, 7, 4)
  }
}

// A full-size transverse gable interrupts the ridge of a long wing. Sample
// the finished roof on each column, so the two pitches meet without a hole.
export function crossGable({
  x,
  z,
  side,
  topAt,
  put,
  roof,
  roofTex,
  finishRoof,
  wall,
  beams,
  oak,
  wallTex,
}) {
  const point = (a, q) => (side ? [x + q, z + a] : [x + a, z + q])
  const sill = Math.max(...[4, 8, 11].map((a) => topAt(...point(a, 16))))
  const block = (a, y, q, c, t = 1, f) => {
    const [u, v] = point(a, q)
    put(u, y, v, c, t, f)
  }
  for (let a = 0; a < 16; a++) {
    const rise = Math.min(a, 15 - a)
    const ridge = sill + 6 + rise
    for (let q = 20; q >= 5; q--) {
      const h = topAt(...point(a, q))
      if (h >= ridge) break
      if (q <= 17 && rise > 0) {
        for (let y = Math.max(sill - 1, h + 1); y < ridge - 1; y++) {
          const post = rise === 1 || rise === 3 || rise === 7
          block(a, y, q, post ? beams : wall, post ? 2 : wallTex)
        }
      }
      if (q <= 18 && rise > 0 && h < sill) block(a, sill, q, beams)
      const edge = q >= 19 || !rise
      for (let y = Math.max(h + 1, ridge - 1); y <= ridge; y++)
        block(a, y, q, edge ? beams : roof[0], edge ? 1 : roofTex, edge ? null : finishRoof)
      if (rise === 7) block(a, ridge + 1, q, beams)
    }
  }
  for (let a = 2; a <= 13; a++) {
    block(a, sill, 18, beams)
    block(a, sill + 1, 18, oak)
    if ([4, 5, 6, 9, 10, 11].includes(a)) {
      for (let t = 2; t <= 6; t++) block(a, sill + t, 17, t === 4 ? oak : '30465a', t === 4 ? 1 : 7)
      block(a, sill + 7, 18, beams)
    }
    if (a === 7 || a === 8) block(a, sill + 10, 18, oak, 5)
  }
}
