import { fillDistrict } from './district.js'
import { settlement } from './settlement.js'
import { lookup } from './pack-layout.js'
import { town } from './town.js'
import { geometry } from './mesh.js'
let survey
self.onmessage = ({ data }) => {
  if (data.survey) {
    survey = data.survey
    return
  }
  if (!data.district) return generate(data)
  const { ticket, polygon, options } = data
  try {
    const { base, map, pack } = survey
    const { state, stats } = fillDistrict(base, map, polygon, options)
    self.postMessage({ ticket, stats })
    if (stats.count)
      generate({
        state,
        pack,
        ticket,
        cut: -1,
        isolate: -1,
        terrain: map.terrain,
        exterior: !map.terrain,
        district: true,
      })
  } catch (e) {
    self.postMessage({ ticket, error: e.message })
  }
}
function generate({
  state,
  ticket,
  cut,
  isolate,
  preview,
  exterior,
  volumeOnly,
  pack,
  terrain,
  district,
}) {
  const world = town(state, cut, isolate, (exterior || preview) && !lookup(pack, 7))
  if (volumeOnly) {
    self.postMessage({ world, ticket }, [
      world.data.buffer,
      world.owners.buffer,
      world.top.buffer,
      world.heights.buffer,
    ])
    return
  }
  const geo = geometry(world, pack)
  if (preview) {
    self.postMessage({ geo, ticket }, [
      geo.colors.buffer,
      geo.faceIds.buffer,
      geo.faceOwners.buffer,
      geo.positions.buffer,
      geo.uv.buffer,
      geo.indices.buffer,
    ])
    return
  }
  let site
  if (terrain) {
    try {
      site = Object.keys(state.lots).length ? settlement(world) : null
    } catch (e) {
      site = { error: e.message }
    }
  }
  self.postMessage({ world, geo, ticket, site, ...(district ? { state } : {}) }, [
    ...(site?.model ? [site.model.voxels.buffer] : []),
    geo.colors.buffer,
    geo.faceIds.buffer,
    geo.uv.buffer,
    geo.faceOwners.buffer,
    world.owners.buffer,
    geo.positions.buffer,
    geo.indices.buffer,
    world.top.buffer,
    world.heights.buffer,
    world.data.buffer,
  ])
}
