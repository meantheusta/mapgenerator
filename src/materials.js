// The choice of surface and paint is independent. The automatic slot
// keeps the original style of existing saves and multicolour roofs.
export const roofChoices = [
  ['Авто', null],
  ['Камень', 3],
  ['Доски', 1],
  ['Черепица', 20],
  ['Медь', 11],
  ['Солома', 23],
]
export const wallChoices = [
  ['Авто', null],
  ['Камень', 3],
  ['Доски', 1],
  ['Кирпич', 19],
  ['Брёвна', 2],
  ['Штукатурка', 0],
]
export function roofSurface(s, color) {
  return (
    roofChoices[s.roofMat || 0][1] ??
    (color === 4 || color === 5
      ? 11
      : color === 7
        ? 4
        : color === 2 && !s.trim
          ? 23
          : [0, 1, 9, 11].includes(color)
            ? 20
            : 1)
  )
}
export function wallSurface(s) {
  return (
    wallChoices[s.wallMat || 0][1] ??
    s.skin ??
    (s.wall === 5 ? 19 : s.wall === 2 || s.wall === 3 ? 1 : 0)
  )
}
