// Pattern numbers on the editable voxel grid need not be the same as
// texture indices. Fences share the grain of their supporting timber.
export const POST = 24,
  RAIL_X = 25,
  RAIL_Z = 26,
  POT = 30,
  CROWN = 35,
  BRACKET = 50,
  RAIL_CORNER = 49
export const flower = (roll) => (roll < 0.38 ? 27 : roll < 0.65 ? 28 : 29)
export const isFlower = (id) => id >= 27 && id <= 29
export const isRail = (id) => id === RAIL_X || id === RAIL_Z || id === RAIL_CORNER
export const iron = '595563'

// Horizontal inset, height, depth inset, side texture, base offset, top texture.
// Two grid steps make one full timber. The rail meets the post at 5/16
// from its centre, including when a short fence ends against a solid wall.
export const fittings = {
  [POST]: [0.1875, 1, 0.1875, 2, 0, 5],
  [RAIL_X]: [0, 0.375, 0.375, 1, 0.25, 1],
  [RAIL_Z]: [0.375, 0.375, 0, 1, 0.25, 1],
  [RAIL_CORNER]: [0, 0.375, 0, 1, 0.25, 1],
  [POT]: [0.125, 0.75, 0.125, 42, 0, 21],
  [CROWN]: [0.25, 0.375, 0.25, 3, 0, 3],
  [BRACKET]: [0, 0.25, 0, 3, 0.75, 3],
  9: [0.04, 1, 0.04, 9, 0, 3],
}
