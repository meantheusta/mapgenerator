// Both lattices use the same integer addresses. In the 45° lattice the two
// basis vectors are (1,1) and (-1,1) so neighboring diamonds share an edge.
export const SIDE = 15,
  STEP = 16
export const cell = (x, z) => (x < 0 || z < 0 || x >= SIDE || z >= SIDE ? -1 : x + z * SIDE)
export function adjacent(k, diagonal = false) {
  const x = k % SIDE,
    z = Math.floor(k / SIDE)
  return diagonal
    ? [cell(x - 1, z + 1), cell(x + 1, z + 1), cell(x + 1, z - 1), cell(x - 1, z - 1)]
    : [cell(x, z + 1), cell(x + 1, z), cell(x, z - 1), cell(x - 1, z)]
}
export function gridPoint(k, diagonal) {
  const x = k % SIDE,
    z = Math.floor(k / SIDE)
  return diagonal ? [(x + z) / 2, (z - x) / 2] : [x, z]
}
export function gridKey(u, v, diagonal) {
  if (!diagonal) return cell(u, v)
  const x = u - v,
    z = u + v
  return x < 1 || z < 1 || x >= SIDE - 1 || z >= SIDE - 1 ? -1 : cell(x, z)
}
export function site(x, z, diagonal = false) {
  if (!diagonal) return cell(Math.floor(x / STEP), Math.floor(z / STEP))
  x = Math.floor(x)
  z = Math.floor(z)
  return gridKey(Math.floor((x + z) / (2 * STEP)), Math.floor((z - x + 15) / (2 * STEP)), true)
}
// Turn a corner or a lamp from room coordinates to absolute world coordinates.
export function corner(k, u, v, diagonal) {
  const x = (k % SIDE) * STEP,
    z = Math.floor(k / SIDE) * STEP
  return diagonal ? [x + 8 + u - v, z - 8 + u + v] : [x + u, z + v]
}
export function local(k, x, z, diagonal) {
  const a = x - (k % SIDE) * STEP,
    b = z - Math.floor(k / SIDE) * STEP
  return diagonal ? [(a + b) / 2, 7.5 + (b - a) / 2] : [a, b]
}
export function compatible(lots, key, diagonal) {
  if (key < 0 || key >= SIDE * SIDE) return false
  if (diagonal && (key % 2 || gridKey(...gridPoint(key, true), true) !== key)) return false
  if (lots[key] && !!lots[key].diagonal !== diagonal) return false
  return !adjacent(key).some((n) => lots[n] && (diagonal || lots[n].diagonal))
}
export function links(lots, key, diagonal = !!lots[key]?.diagonal) {
  return adjacent(key, diagonal).map((n) => (lots[n] && !!lots[n].diagonal !== diagonal ? -1 : n))
}
export function groundKey(lots, x, z, diagonal) {
  const tilted = site(x, z, true)
  if (lots[tilted]?.diagonal) return tilted
  const square = site(x, z)
  if (lots[square] && !lots[square].diagonal) return square
  return diagonal ? tilted : square
}

// Local facade order is south, east, north, west. A diamond room has
// basis vectors (1,1) and (-1,1) in the editor's X/Z plane.
export function outward(face, diagonal = false) {
  const dx = [0, 1, 0, -1][face],
    dz = [1, 0, -1, 0][face]
  return diagonal ? [dx - dz, dx + dz] : [dx, dz]
}

// Quarter turns follow the same order as the four local facade indices.
// A cell uses last=15 (7 at Java scale), a continuous position uses 16.
export function roomTurn(x, z, face, last = STEP - 1) {
  switch (face) {
    case 1:
      return [z, last - x]
    case 2:
      return [last - x, last - z]
    case 3:
      return [last - z, x]
    default:
      return [x, z]
  }
}
