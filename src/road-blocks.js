// The same material names drive the two road planners and the Sponge writer.
export const pavements = {
  bordered: 'Тропа с каменным краем',
  causeway: 'Мостовая с бордюром',
  dirt_path: 'Тропа',
  stone_bricks: 'Каменные кирпичи',
  cobblestone: 'Булыжник',
  gravel: 'Гравий',
  coarse_dirt: 'Каменистая земля',
  stone: 'Камень',
  spruce_planks: 'Еловые доски',
}

export function roadSurface(style, edge) {
  if (style === 'bordered') return edge ? 'stone_bricks' : 'dirt_path'
  if (style === 'causeway') return edge ? 'stone_bricks' : 'cobblestone'
  return Object.hasOwn(pavements, style) ? style : 'dirt_path'
}

export function roadHeight(name) {
  return name === 'dirt_path' || name === 'grass_path' ? 15 / 16 : 1
}

// Widened roads retain their centre line at bends, junctions and doorsteps.
// A one-block road never consists of border alone.
export function autoSurface(plan, i, style = plan.site.pavement) {
  const edge =
    plan.width > 1 &&
    !plan.edges.has(i) &&
    (i % plan.w === 0 ||
      i % plan.w === plan.w - 1 ||
      [1, -1, plan.w, -plan.w].some((d) => !plan.road.has(i + d)))
  return roadSurface(style, edge)
}
