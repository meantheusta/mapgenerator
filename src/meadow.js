import * as T from 'three'
import { random } from './world.js'
import { makeTiles, surfaces, packIndex } from './surfaces.js'
export function groundTexture() {
  const imported = !!(packIndex()?.grass_block_top || packIndex()?.moss_block)
  const tiles = makeTiles(),
    r = random(417)
  const side = 256,
    can = document.createElement('canvas')
  can.width = can.height = side
  const ctx = can.getContext('2d'),
    im = ctx.createImageData(side, side)
  for (let bx = 0; bx < 16; bx++)
    for (let bz = 0; bz < 16; bz++) {
      const shift = imported ? 0 : (r() * 16) | 0,
        turn = !imported && r() > 0.5
      const warm = Math.sin(((bx - bz) * Math.PI) / 8) * 0.04 + Math.sin((bz * Math.PI) / 4) * 0.03,
        light = 0.957 + r() * 0.08
      for (let x = 0; x < 16; x++)
        for (let z = 0; z < 16; z++) {
          const source =
            4 * ((48 + (((turn ? x : z) + shift) % 16)) * 128 + (((turn ? z : x) + shift) % 16))
          const q = ((bz * 16 + z) * side + bx * 16 + x) * 4
          if (imported) {
            im.data.set(tiles.subarray(source, source + 4), q)
            continue
          }
          im.data[q] = tiles[source] * light * (0.924 + warm)
          im.data[q + 1] = tiles[source + 1] * light * 0.947
          im.data[q + 2] = tiles[source + 2] * light * 0.973
          im.data[q + 3] = 255
        }
    }
  // Clusters of pale blades span more than one texel. Keep a little
  // detail in plan view even when the crossed grass cards are edge-on.
  if (!imported)
    for (let i = 0; i < 560; i++) {
      const x = (r() * side) | 0,
        y = (r() * side) | 0
      const band = i % 6 === 0 ? 36 : i % 3 === 0 ? -14 : 15
      for (let u = 0; u < (i % 3 ? 2 : 3); u++)
        for (let v = 0; v < (i % 4 ? 3 : 5); v++) {
          const index = 4 * (((x + u) & 255) + side * ((y + v) & 255))
          im.data[index] += band * 1.14
          im.data[index + 1] += band
          im.data[index + 2] += band * 0.68
        }
    }
  ctx.putImageData(im, 0, 0)
  const map = new T.CanvasTexture(can)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(64, 64)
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
        density = 0.48 + patch * 0.54
      if (r() > density) continue
      const flowerPatch = Math.sin(x * 0.17 + z * 0.13) + Math.sin(z * 0.28 - x * 0.11)
      const type = flowerPatch > 1.1 && r() < 0.17 ? (Math.sin(x * 0.111 + z * 0.19) > 0 ? 28 : 29) : 26
      const size = type === 26 ? 0.83 + r() * 0.29 : 1.14
      const tone = 0.968 + r() * 0.08 + patch * 0.043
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
          if (type === 26) colors.push(tone, tone, tone * 1.04)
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
      'if(sampledDiffuseColor.a < .46) discard;',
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
    tint.value.set(
      ...[
        [1, 1, 1],
        [1.09, 0.77, 0.61],
        [0.255, 0.32, 0.475],
      ][mode],
    )
    // Biome masks are already lit by their green multiplier. Avoid a glowing
    // foreground, especially on the steep camera used to join roof sections.
    if (packIndex()?.grass_block_top) tint.value.multiplyScalar(0.865)
    shadow.material.opacity = [0.515, 0.42, 0.34][mode]
    sun.position.set(
      ...[
        [-119, 216, 82],
        [-207, 105, 73],
        [122, 167, -75],
      ][mode],
    )
  }
}
