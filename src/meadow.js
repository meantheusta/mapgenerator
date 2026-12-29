import * as T from 'three'
import { random } from './world.js'
import { makeTiles, surfaces, packIndex } from './surfaces.js'
const blocks = 32
const side = blocks * 16
const light = [
  [1, 1, 1],
  [1.09, 0.77, 0.61],
  [0.255, 0.32, 0.475],
]

// One block spans two editor units, with sixteen distinct texels per edge.
// Wrap the broad patches on the same boundary as the repeating texture.
export function grassPixels() {
  const imported = !!(packIndex()?.grass_block_top || packIndex()?.moss_block)
  const tiles = makeTiles(),
    r = random(417),
    data = new Uint8ClampedArray(side * side * 4)
  for (let bx = 0; bx < blocks; bx++)
    for (let bz = 0; bz < blocks; bz++) {
      const shift = (r() * 16) | 0,
        turn = r() > 0.5
      const u = (2 * Math.PI * bx) / blocks,
        v = (2 * Math.PI * bz) / blocks
      const patch =
        0.44 * Math.sin(u + 2 * v) + 0.32 * Math.cos(3 * u - v) + 0.24 * Math.sin(4 * v - 5 * u)
      const tone = 0.94 + r() * 0.1 + patch * 0.094
      for (let z = 0; z < 16; z++) {
        const row = 4 * ((bz * 16 + z) * side + bx * 16)
        if (imported) {
          const start = (48 + z) * 128 * 4
          data.set(tiles.subarray(start, start + 64), row)
          continue
        }
        for (let x = 0; x < 16; x++) {
          const source =
            4 * ((48 + (((turn ? x : z) + shift) % 16)) * 128 + (((turn ? z : x) + shift) % 16))
          const i = row + 4 * x
          data[i] = tiles[source] * tone * (0.945 + patch * 0.075)
          data[i + 1] = tiles[source + 1] * tone
          data[i + 2] = tiles[source + 2] * tone * (0.95 - patch * 0.08)
          data[i + 3] = 255
        }
      }
    }
  // Broken highlights and small dark tufts are still visible from overhead.
  if (!imported)
    for (let i = 0; i < blocks * blocks * 4; i++) {
      const x = (r() * side) | 0,
        y = (r() * side) | 0
      const band = i % 5 === 0 ? 32 : i % 3 === 0 ? -19 : 14
      for (let u = 0; u < (i % 3 ? 2 : 3); u++)
        for (let v = 0; v < (i % 4 ? 2 : 4) - (u & 1); v++) {
          const index = 4 * (((x + u) % side) + side * ((y + v) % side))
          data[index] += band * 1.14
          data[index + 1] += band
          data[index + 2] += band * 0.68
        }
    }
  return data
}
// In the canvas renderer each scanline of the ground lies at one depth.
// Sample the very same block texture as WebGL, without building a huge mesh.
export function paintLawn(image, camera, mode, pixels, fogNear) {
  const { width, height, data } = image
  const p = new T.Vector3(),
    q = new T.Vector3(),
    local = new T.Vector3()
  const eye = camera.position
  const tint = packIndex()?.grass_block_top ? 0.865 : 1
  const [red, green, blue] = light[mode].map((c) => c * tint)
  for (let y = 0; y < height; y++) {
    const row = 1 - (2 * (y + 0.5)) / height
    p.set(-1, row, 0).unproject(camera)
    q.set(1, row, 0).unproject(camera)
    let alpha = 255
    if (camera.isPerspectiveCamera) {
      if (p.y >= eye.y) continue
      const t = (eye.y + 0.09) / (eye.y - p.y)
      p.sub(eye).multiplyScalar(t).add(eye)
      q.sub(eye).multiplyScalar(t).add(eye)
      const depth = -local.copy(p).applyMatrix4(camera.matrixWorldInverse).z
      alpha *= 1 - T.MathUtils.smoothstep(depth, fogNear + 78, fogNear + 158)
      if (alpha <= 0) continue
    }
    const dx = ((q.x - p.x) * 8) / width,
      dz = ((q.z - p.z) * 8) / width
    let u = p.x * 8 + dx / 2,
      v = p.z * 8 + dz / 2
    for (let x = 0, dest = y * width * 4; x < width; x++, dest += 4, u += dx, v += dz) {
      const src = 4 * ((Math.floor(u) & (side - 1)) + (Math.floor(v) & (side - 1)) * side)
      data[dest] = pixels[src] * red
      data[dest + 1] = pixels[src + 1] * green
      data[dest + 2] = pixels[src + 2] * blue
      data[dest + 3] = alpha
    }
  }
}

export function groundTexture() {
  const can = document.createElement('canvas')
  can.width = can.height = side
  can.getContext('2d').putImageData(new ImageData(grassPixels(), side, side), 0, 0)
  const map = new T.CanvasTexture(can)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(1024 / blocks, 1024 / blocks)
  map.magFilter = T.NearestFilter
  map.minFilter = T.NearestMipmapLinearFilter
  return map
}
export function meadow(scene, renderer) {
  const r = random(317),
    plane = new T.PlaneGeometry(2048, 2048)
  const tint = { value: new T.Vector3(1, 1, 1) }
  function fade(shader) {
    shader.uniforms.season = tint
    shader.fragmentShader =
      'uniform vec3 season;\n' +
      shader.fragmentShader.replace(
        '#include <fog_fragment>',
        `
    gl_FragColor.rgb*=season;
    gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,.28*smoothstep(fogNear+45.,fogFar,vFogDepth));
    gl_FragColor.a*=1.-smoothstep(fogNear+78.,fogFar,vFogDepth);
   `,
      )
  }
  const ground = new T.MeshBasicMaterial({ map: groundTexture(), transparent: true })
  ground.onBeforeCompile = fade
  const grass = new T.Mesh(plane, ground)
  grass.name = 'lawn'
  grass.renderOrder = -3
  grass.rotation.x = -Math.PI / 2
  grass.position.y = -0.09
  scene.add(grass)
  const p = [],
    uv = [],
    colors = []
  for (let a = -74; a < 74; a++)
    for (let b = -74; b < 74; b++) {
      const x = a * 2 + 1.94 * r(),
        z = b * 2 + 1.94 * r(),
        patch =
          (Math.sin(a * 0.26 + b * 0.12) +
            Math.cos(b * 0.33 - a * 0.09) +
            0.8 * Math.sin(a * 0.53 + b * 0.47)) /
          2.8,
        density = 0.44 + patch * 0.53
      if (r() > density) continue
      const flowerPatch = Math.sin(x * 0.17 + z * 0.13) + Math.sin(z * 0.28 - x * 0.11)
      const bloom = Math.sin(x * 0.111 + z * 0.19)
      const type = flowerPatch > 1 && r() < 0.14 ? (bloom < -0.83 ? 27 : bloom < 0 ? 29 : 28) : 26
      const size = type === 26 ? 0.72 + r() * 0.44 : 0.97 + r() * 0.12
      const tone = 0.93 + r() * 0.12 + patch * 0.065
      const angle = r() * Math.PI * 0.5
      const cos = Math.cos(angle),
        sin = Math.sin(angle)
      for (let d of [-1, 1])
        for (let [f, t] of [
          [-1, 0],
          [1, 0],
          [1, 1],
          [-1, 0],
          [1, 1],
          [-1, 1],
        ]) {
          p.push(
            x + size * f * (cos - d * sin),
            t ? size * (type === 26 ? 1.82 : 1.89) : -0.05,
            z + size * f * (sin + d * cos),
          )
          uv.push(((type % 8) + (f > 0 ? 0.99 : 0.01)) / 8, (4 + (t ? 0.99 : 0.01)) / 8)
          const shade = tone * (t ? 1.09 : 0.8)
          if (type === 26) colors.push(shade * 0.99, shade, shade * 1.1)
          else colors.push(tone, tone, tone)
        }
    }
  const g = new T.BufferGeometry()
  for (const [key, data, len] of [
    ['position', p, 3],
    ['uv', uv, 2],
    ['color', colors, 3],
  ])
    g.setAttribute(key, new T.Float32BufferAttribute(data, len))
  const blades = new T.MeshBasicMaterial({
    map: surfaces(),
    vertexColors: true,
    side: T.DoubleSide,
    transparent: true,
    alphaTest: 0.47,
  })
  blades.onBeforeCompile = (shader) => {
    fade(shader)
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <alphatest_fragment>',
      `if(sampledDiffuseColor.a < .38) discard;
       // The atlas has black transparent texels at the edges of the blades.
       // Compensate for coverage loss when sampling the coarser mip levels.
       diffuseColor.rgb *= mix(1., 1. / sampledDiffuseColor.a, .75);`,
    )
  }
  blades.forceSinglePass = true
  const tufts = new T.Mesh(g, blades)
  tufts.renderOrder = -1
  scene.add(tufts)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.type = T.PCFShadowMap
  const sun = new T.DirectionalLight('white', 1)
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -178, right: 178, bottom: -178, top: 178, far: 560 })
  sun.shadow.mapSize.set(1024, 1024)
  sun.shadow.bias = -0.0002
  sun.shadow.radius = 4.5
  const shadow = new T.Mesh(
    plane,
    new T.ShadowMaterial({ opacity: 0.3, color: 0x101326, depthWrite: false }),
  )
  shadow.rotation.x = -Math.PI / 2
  shadow.position.y = 0.12
  shadow.receiveShadow = true
  scene.add(shadow, sun)
  scene.fog = new T.Fog(new T.Color(0.7, 0.82, 0.97), 230, 465)
  return (mode, unit = 9, pitch = 0) => {
    tufts.visible = pitch < 1.32
    // Fade toward the plan rather than projecting grass into dark crosses.
    tufts.scale.y = 1 + 0.38 * T.MathUtils.smoothstep(pitch, 0.45, 1.18)
    blades.opacity = 1 - 0.988 * T.MathUtils.smoothstep(pitch, 0.59, 1.32)
    tint.value.set(...light[mode])
    // Biome masks are already lit by their green multiplier. Avoid a glowing
    // foreground, especially on the steep camera used to join roof sections.
    if (packIndex()?.grass_block_top) tint.value.multiplyScalar(0.865)
    shadow.material.opacity = [0.43, 0.4, 0.34][mode]
    sun.position.set(
      ...[
        [-119, 216, 82],
        [-207, 105, 73],
        [122, 167, -75],
      ][mode],
    )
  }
}
