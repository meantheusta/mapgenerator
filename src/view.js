import { lookup } from './pack-layout.js'
import { surfaces, modelPixels, packIndex } from './surfaces.js'
import { grassPixels, groundTexture, meadow, paintLawn } from './meadow.js'
import { sky, weather } from './sky.js'
import { woodland, paving } from './landscape.js'
import * as T from 'three'
import { N, H } from './world.js'
import { construction } from './construction.js'
import { SIDE, STEP, FLOOR } from './town.js'
export function view(canvas) {
  const scene = new T.Scene(),
    orbit = new T.PerspectiveCamera(36, 1, 0.25, 4000),
    plan = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 4000)
  const eye = new T.PerspectiveCamera(76, 1, 0.065, 650)
  let pose = null
  const walking = { value: 0 }
  let camera = orbit
  const grid = new T.GridHelper(N, SIDE, 0xf5ebca, 0xf5ebca)
  grid.material.opacity = 0.52
  grid.material.transparent = true
  grid.position.y = 0.25
  grid.visible = false
  scene.add(grid)
  const lamps = new T.Group()
  scene.add(lamps)
  const bulb = document.createElement('canvas')
  bulb.width = bulb.height = 64
  const glow = bulb.getContext('2d'),
    radius = glow.createRadialGradient(32, 32, 1, 32, 32, 31)
  radius.addColorStop(0, 'rgba(255,230,144,.89)')
  radius.addColorStop(0.21, 'rgba(255,148,48,.43)')
  radius.addColorStop(0.6, 'rgba(250,110,26,.1)')
  radius.addColorStop(1, 'rgba(255,130,0,0)')
  glow.fillStyle = radius
  glow.fillRect(0, 0, 64, 64)
  const shine = new T.SpriteMaterial({
    map: new T.CanvasTexture(bulb),
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
  })
  shine.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader.replace(
      'gl_Position = projectionMatrix * mvPosition;',
      'mvPosition.z+=.95;gl_Position = projectionMatrix * mvPosition;',
    )
  }
  // The warm falloff is a visual effect. It follows the actual window
  // openings, without adding billboards to the exported house mesh.
  const gleam = new T.SpriteMaterial({
    map: shine.map,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
  })
  const spill = new T.MeshBasicMaterial({
    map: shine.map,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
  })
  const pool = new T.PlaneGeometry(1, 1)
  pool.rotateX(-Math.PI / 2)
  const windows = new T.Group()
  lamps.add(windows)
  function lampGlows(world) {
    lamps.clear()
    windows.clear()
    lamps.add(windows)
    for (const [id, [u, y, v, face, kind, diagonal]] of world.facades.entries()) {
      const [dx0, dy, dz0] = land?.origin(world.facadeOwners?.[id]) || [0, 0, 0]
      const x = u + dx0,
        z = v + dz0
      const spark = new T.Sprite(gleam)
      spark.position.set(x - N / 2, y + dy, z - N / 2)
      const size = kind === 2 ? 10 : 13
      spark.scale.set(size, size * 0.86, 1)
      spark.renderOrder = 2
      windows.add(spark)
      if (y > FLOOR) continue
      const dir = face < 2 ? 1 : -1
      const offset = kind === 2 ? 6 : 3
      const patch = new T.Mesh(pool, spill)
      const radius = kind === 2 ? 23 : 16
      const dx = face % 2 ? dir * offset : 0,
        dz = face % 2 ? 0 : dir * offset
      patch.position.set(
        x - N / 2 + (diagonal ? dx - dz : dx),
        0.105 + dy,
        z - N / 2 + (diagonal ? dz + dx : dz),
      )
      patch.scale.set(radius, 1, radius)
      patch.renderOrder = 1
      windows.add(patch)
    }
    for (const [id, [u, y, v]] of world.lights.entries()) {
      const [dx0, dy, dz0] = land?.origin(world.lightOwners?.[id]) || [0, 0, 0]
      const x = u + dx0,
        z = v + dz0
      const sprite = new T.Sprite(shine)
      sprite.scale.set(6, 6, 1)
      sprite.position.set(x - N / 2, y + dy, z - N / 2)
      sprite.renderOrder = 2
      lamps.add(sprite)
    }
  }
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, preserveDrawingBuffer: true })
  const renderer = gl
    ? new T.WebGLRenderer({
        canvas,
        context: gl,
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
      })
    : null
  if (renderer) renderer.outputColorSpace = T.LinearSRGBColorSpace
  const drawSky = sky()
  let setField,
    trees,
    road,
    lawnPixels,
    softRoad,
    scenic = false,
    time = 0
  const atmosphere = { value: 0 }
  const field = new T.Scene()
  const cache = renderer ? new T.WebGLRenderTarget(1, 1, { depthBuffer: true }) : null
  let backdrop = ''
  let land = null,
    showHouses = true
  const slopes = new Map()
  function landscape(data, chunks = new Map(), visible = true, continuing = false) {
    if (!continuing) settle?.(false)
    cancelPreview(false)
    land = data
    grid.visible = !land && camera === plan && !document.body.classList.contains('tilted')
    showHouses = visible
    if (renderer) {
      scene.background = land ? null : cache.texture
      road.visible = !land
      backdrop = ''
    }
    for (const [key, object] of slopes) {
      if (chunks.get(key) === object.userData.raw) continue
      object.geometry.dispose()
      scene.remove(object)
      slopes.delete(key)
    }
    for (const [key, raw] of chunks) {
      if (slopes.has(key)) continue
      const object = new T.Mesh(buffer(raw), renderer ? road.material : material)
      object.geometry.userData.terrain = true
      object.userData.raw = raw
      slopes.set(key, object)
      scene.add(object)
    }
    if (mesh) mesh.visible = visible
    lamps.visible = visible
  }
  function seeLand(full = false) {
    if (!land) return
    const { t, coord } = land
    const [x, z] = coord.position(Math.floor(t.w / 2) + Math.floor(t.d / 2) * t.w)
    centerX = x - N / 2
    centerZ = z - N / 2
    const span = Math.max(t.w, t.d)
    pitch = full ? 0.97 : 0.735
    angle = 0.29
    aim = land.plan?.houses.length ? 8 : 0
    zoom = Math.max(
      0.025,
      Math.min(1.7, (full ? 29 : 42) / span, w / (scale * span * (full ? 2.8 : 1.8))),
    )
    panX = w > 900 ? 110 : 0
    panY = full ? 0 : 10
    draw()
  }
  if (renderer) {
    setField = meadow(scene, renderer)
    field.fog = scene.fog
    for (const child of [...scene.children]) if (child.renderOrder < 0) field.add(child)
    road = new T.Mesh(
      new T.BufferGeometry(),
      new T.MeshBasicMaterial({ vertexColors: true, map: surfaces(true, true), alphaTest: 0.39 }),
    )
    scene.add(road)
    scene.background = cache.texture
  }
  function renderScene() {
    // The grass, flowers and distant haze only change when the camera moves.
    const key = [
      w,
      h,
      camera === plan,
      pose?.x,
      pose?.z,
      pose?.eye,
      pose?.yaw,
      pose?.pitch,
      scale,
      zoom,
      cx,
      cy,
      panX,
      panY,
      angle,
      pitch,
      aim,
      centerX,
      centerZ,
      canvas.width,
      canvas.height,
    ].join()
    if (!land && backdrop !== key) {
      backdrop = key
      setField(time, scale * zoom, pose ? 0 : camera === plan ? Math.PI / 2 : pitch)
      cache.setSize(canvas.width, canvas.height)
      renderer.shadowMap.enabled = false
      renderer.setRenderTarget(cache)
      renderer.render(field, camera)
      renderer.setRenderTarget(null)
      renderer.shadowMap.enabled = true
    }
    renderer.render(scene, camera)
  }
  const soft = renderer ? null : canvas.getContext('2d')
  const pane = { value: -1 }
  const gridWidth = { value: packIndex() ? 16 : 8 }
  const material = new T.MeshBasicMaterial({ vertexColors: true, map: surfaces(true), alphaTest: 0.39 })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.pane = pane
    shader.uniforms.cells = gridWidth
    shader.uniforms.timeMode = atmosphere
    shader.uniforms.walking = walking
    // Edge samples in multisampled WebGL can lie just outside a triangle.
    // Keep the material ID flat and cap LOD at one mip texel per atlas tile.
    shader.vertexShader =
      'uniform float cells;flat out vec2 atlasCell;\n' +
      shader.vertexShader.replace(
        '#include <uv_vertex>',
        '#include <uv_vertex>\n atlasCell=floor(vMapUv*cells);',
      )
    shader.fragmentShader =
      'uniform float cells;flat in vec2 atlasCell; uniform float pane; uniform float walking;uniform float timeMode;\n' +
      shader.fragmentShader
        .replace(
          '#include <map_fragment>',
          `
        vec2 st=(atlasCell+clamp(vMapUv*cells-atlasCell,.005,.995))/cells;
        float rho=max(length(dFdx(vMapUv)),length(dFdy(vMapUv))) * cells * 16.;
        vec4 sampledDiffuseColor=textureLod(map,st,clamp(log2(max(.01,rho)),0.,4.));
        // Seen from outdoors, clear texels reflect the sky and the dark
        // recess of the room. Keep painted edges and highlights from the PNG.
        // Cutaway and walk mode remain optically open.
        float faceCell=atlasCell.x+cells*(cells-1.-atlasCell.y);
        if (abs(faceCell-pane)<.1 && sampledDiffuseColor.a < 1.) {
          vec3 sky=mix(vec3(.09,.15,.19),vec3(.18,.295,.33),step(.51,fract(st.y*cells)));
          vec3 reflection=timeMode<.5?sky:vec3(1.,.66,.25)*(.68+.28*fract(st.y*cells));
          sampledDiffuseColor=vec4(mix(reflection,sampledDiffuseColor.rgb,sampledDiffuseColor.a),1.);
        }
        diffuseColor *= sampledDiffuseColor;
      `,
        )
        .replace(
          '#include <opaque_fragment>',
          `
    float tile=atlasCell.x+cells*(cells-1.-atlasCell.y);
    vec3 tint=timeMode<0.5?vec3(1.016,1.,.992):timeMode<1.5?vec3(1.22,.84,.72):vec3(.445,.529,.81);
    if(walking>.5){
      // Interior illumination stays close to the texture colour. Do not
      // multiply exterior sunset, torch glow and exposure a second time.
      vec3 room=timeMode<.5?vec3(1.):timeMode<1.5?vec3(1.,.945,.885):vec3(.69,.73,.81);
      outgoingLight=room*mix(outgoingLight,sampledDiffuseColor.rgb,.21);
    }else outgoingLight*=tint;
    if(abs(tile-7.)<.1) {
      vec3 panel=sampledDiffuseColor.rgb;
      if(walking>.5&&panel.r>.4&&panel.r<.74)discard;
      float gleam=step(.77,panel.r);
      vec3 dark=mix(vec3(.24,.34,.37),vec3(.09,.17,.21)+.045*step(.55,panel.r),step(.4,panel.r));
      vec3 inside=timeMode<.5?dark:vec3(1.,.62,.24)*(.38+panel.g);
      outgoingLight=mix(inside,vec3(.79,.92,.96),gleam*.87);
    }
    if(abs(tile-9.)<.1||abs(tile-17.)<.1||abs(tile-38.)<.1)outgoingLight=sampledDiffuseColor.rgb;
    #include <opaque_fragment>`,
        )
  }
  if (road) {
    // Clamp mipmaps to a single face on both terrain and flat paths, too.
    // The terrain atlas reserves its last row even without a resource pack.
    road.material.onBeforeCompile = (shader) => {
      material.onBeforeCompile(shader)
      shader.uniforms.cells = { value: 16 }
    }
  }
  function lighting(mode, redraw = true) {
    time = mode
    shine.opacity = (pose ? [0.04, 0.11, 0.18] : [0.14, 0.71, 1])[mode]
    gleam.opacity = [0, 0.18, 0.33][mode]
    spill.opacity = [0, 0.36, 0.78][mode]
    windows.visible = mode > 0
    atmosphere.value = time
    document.body.dataset.time = String(time)
    if (renderer) {
      setField(mode, scale * zoom, pitch)
      scene.fog.color.setStyle(weather[mode].mist).convertLinearToSRGB()
      trees?.material.color.setRGB(
        ...[
          [1, 1, 1],
          [1.12, 0.77, 0.71],
          [0.31, 0.45, 0.68],
        ][mode],
      )
      renderer.shadowMap.needsUpdate = true
    }
    backdrop = ''
    if (w && redraw) draw()
  }
  function scenery(on) {
    scenic = on
    if (renderer && on && !trees) {
      trees = woodland(field)
      lighting(time, false)
    }
    if (trees) trees.visible = on
    backdrop = ''
    draw()
  }
  let mesh,
    zoom = 0.86,
    angle = 0.255,
    pitch = 0.335,
    panX = 0,
    panY = 0,
    w,
    h,
    cx,
    cy,
    scale
  let aim = 26,
    centerX = 0,
    centerZ = -6,
    backup,
    focusWidth = 56,
    focusHeight = 48
  function focus(keys, lots) {
    settle?.(false)
    if (keys) {
      if (!backup && camera === plan) {
        camera = orbit
        grid.visible = false
      }
      if (!backup)
        backup = {
          centerX,
          centerZ,
          aim,
          zoom,
          panX,
          panY,
          plan: document.body.classList.contains('planning'),
        }
      const xs = keys.map((k) => ((k % SIDE) + 0.5) * STEP - N / 2),
        zs = keys.map((k) => (Math.floor(k / SIDE) + 0.5) * STEP - N / 2)
      const width = Math.max(...xs) - Math.min(...xs) + STEP,
        depth = Math.max(...zs) - Math.min(...zs) + STEP
      const [dx, , dz] = land?.origin(keys[0]) || [0, 0, 0]
      centerX = (Math.max(...xs) + Math.min(...xs)) / 2 + dx
      centerZ = (Math.max(...zs) + Math.min(...zs)) / 2 + dz
      focusHeight = Math.max(...keys.map((k) => lots[k].h)) * FLOOR + 9
      focusWidth = Math.hypot(width, depth) + (lots[keys[0]]?.diagonal ? 24 : 8)
      aim = focusHeight * 0.48 + (land?.heights[keys[0]] || 0)
      panX = panY = 0
      zoom = 1
    } else if (backup) {
      ;({ centerX, centerZ, aim, zoom, panX, panY } = backup)
      if (backup.plan) {
        camera = plan
        grid.visible = !land && !document.body.classList.contains('tilted')
      }
      backup = null
    }
    resize()
  }
  lighting(0)
  function resize() {
    w = innerWidth
    h = innerHeight
    const edit = document.body.classList.contains('editing')
    const mobile = w <= 740
    cx = w * 0.5
    cy = edit ? Math.max(50, (h - 355) * 0.518) : h * (mobile ? 0.46 : 0.466)
    scale = edit
      ? Math.min(
          w / (focusWidth * 1.36),
          Math.max(1, (h - 373) / Math.max(focusHeight * 1.54, focusWidth * 0.94)),
        )
      : Math.min(w / 96, h / 90)
    if (edit && h < 525 && w > 700) {
      cx = w * 0.5 + 180
      cy = h * 0.5
      scale = Math.min((w - 366) / (focusWidth * 1.2), h / (focusHeight * 1.45))
    }
    const ratio = Math.min(2, devicePixelRatio, Math.sqrt(3600000 / (w * h)))
    if (renderer) {
      renderer.setPixelRatio(ratio)
      renderer.setSize(w, h, false)
    } else {
      canvas.width = Math.round(w * ratio)
      canvas.height = Math.round(h * ratio)
    }
    draw()
  }
  function draw() {
    pane.value = beforeCut || pose ? -1 : (lookup(packIndex(), 7) ?? -1)
    if (pose) {
      camera = eye
      eye.aspect = w / h
      eye.fov = Math.min(89, Math.max(70, 88 - 15 * eye.aspect))
      eye.position.set(pose.x - N / 2, pose.eye, pose.z - N / 2)
      eye.rotation.set(pose.pitch, -pose.yaw, 0, 'YXZ')
      eye.updateProjectionMatrix()
      eye.updateMatrixWorld()
      scene.fog.near = 52
      scene.fog.far = 240
      drawSky(w, h, h * (0.54 + pose.pitch * 0.6), -pose.yaw, time, scenic, !land)
      if (mesh) renderScene()
      return
    }
    const unit = scale * zoom
    const distance = h / (2 * unit * Math.tan(Math.PI / 10))
    const cp = Math.cos(pitch)
    if (camera === plan) {
      camera.left = -cx / unit
      camera.right = (w - cx) / unit
      camera.bottom = -(h - cy) / unit
      camera.top = cy / unit
      camera.up.set(0, 0, -1)
      camera.position.set(centerX, aim + distance + 120, centerZ)
      camera.lookAt(centerX, aim, centerZ)
      camera.updateProjectionMatrix()
    } else {
      camera.aspect = w / h
      camera.setViewOffset(w, h, w / 2 - cx - panX, h / 2 - cy - panY, w, h)
      camera.position.set(
        centerX + Math.sin(angle) * cp * distance,
        aim + Math.sin(pitch) * distance,
        centerZ + Math.cos(angle) * cp * distance,
      )
      camera.lookAt(centerX, aim, centerZ)
    }
    const overview = camera === plan ? 1 : T.MathUtils.smoothstep(pitch, 0.28, 0.98)
    const fogNear = distance + 16 + overview * Math.max(64, distance * 0.23)
    if (scene.fog) {
      scene.fog.near = fogNear
      scene.fog.far = scene.fog.near + (land ? Math.max(260, land.t.w * 3, land.t.d * 3) : 158)
    }
    camera.updateMatrixWorld()
    const fadeRange = 121 + overview * Math.max(64, distance * 0.23)
    const horizon =
      cy + panY + ((aim - fadeRange * Math.sin(pitch)) * h) / (0.65 * (distance + fadeRange) * cp)
    drawSky(w, h, camera === plan ? 0 : horizon, angle, time, scenic, !land)
    if (renderer && (mesh || land)) renderScene()
    else if (mesh || land)
      raster(
        soft,
        camera,
        [
          ...Array.from(slopes.values(), (o) => o.geometry),
          ...(!land && softRoad ? [softRoad] : []),
          ...(mesh?.visible ? [mesh.geometry] : []),
          ...(marker?.visible ? [marker.geometry] : []),
        ],
        time,
        !beforeCut,
        land ? null : { pixels: (lawnPixels ??= grassPixels()), fogNear },
      )
    canvas.dispatchEvent(new Event('draw'))
  }
  let settle, lastScene, playing
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const speed = document.querySelector('#motion')
  function canAnimate(hit) {
    return (
      hit &&
      lastScene &&
      !backup &&
      !beforeCut &&
      !pose &&
      camera !== plan &&
      !reduced.matches &&
      +speed.value > 0
    )
  }
  function prepare(geo, state, world, hit) {
    if (!playing && canAnimate(hit)) return construction(lastScene, { geo, state, world }, hit)
  }
  function animate(sequence, finished, world) {
    const temp = buffer(sequence.geo)
    temp.attributes.position.setUsage(T.DynamicDrawUsage)
    mesh.geometry = temp
    mesh.frustumCulled = false
    playing = sequence
    canvas.dataset.building = 'true'
    const rate = +speed.value
    let frame,
      lastShadow = 0,
      lit = false
    const start = performance.now()
    let last = start,
      ms = 18
    const finish = (redraw = true) => {
      cancelAnimationFrame(frame)
      mesh.geometry = finished
      mesh.visible = showHouses
      mesh.frustumCulled = true
      temp.dispose()
      if (renderer) {
        renderer.shadowMap.needsUpdate = true
        if (!lit) lampGlows(world)
      }
      playing = settle = null
      delete canvas.dataset.building
      if (redraw) {
        draw()
        canvas.dispatchEvent(new Event('assembled'))
      }
    }
    function step(time) {
      // Even if a shader compiles on the first frame, keep the marker and
      // the roof wave visible. Never queue unfinished builds behind a click.
      ms += Math.min(62, Math.max(0, time - last) * rate)
      last = Math.max(last, time)
      if (ms >= sequence.duration) return finish()
      sequence.sample(ms)
      temp.attributes.position.needsUpdate = true
      if (renderer) {
        if (ms - lastShadow >= 72) {
          renderer.shadowMap.needsUpdate = true
          lastShadow = ms
        }
        if (!lit && ms >= 152) {
          lampGlows(world)
          lit = true
        }
      }
      draw()
      frame = requestAnimationFrame(step)
    }
    settle = finish
    step(start)
  }
  reduced.addEventListener('change', () => {
    if (reduced.matches) settle?.()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) settle?.()
  })
  speed.addEventListener('change', () => settle?.())
  function buffer({ positions, colors, indices, uv, faceOwners }) {
    const g = new T.BufferGeometry()
    g.owners = faceOwners
    g.setAttribute('uv', new T.BufferAttribute(uv, 2))
    g.setAttribute('position', new T.BufferAttribute(positions, 3))
    g.setAttribute('color', new T.BufferAttribute(colors, 3, true))
    g.setIndex(new T.BufferAttribute(indices, 1))
    return g
  }
  let marker
  function stamp(geo, point) {
    if (marker && marker.source !== geo) {
      scene.remove(marker)
      marker.geometry.dispose()
      marker.material.dispose()
      marker = null
      if (!geo) draw()
    }
    if (!geo) return
    if (!marker) {
      marker = new T.Mesh(
        buffer(geo),
        new T.MeshBasicMaterial({
          map: material.map,
          vertexColors: true,
          transparent: true,
          opacity: 0.73,
          alphaTest: 0.2,
          depthWrite: false,
        }),
      )
      marker.source = geo
      marker.renderOrder = 3
      scene.add(marker)
    }
    marker.visible = !!point
    if (point) {
      marker.position.set(point.dx, point.dy, point.dz)
      marker.material.color.setHex(point.error ? 0xff5945 : 0xbaffdc)
      marker.geometry.userData.stamp = point
    }
    draw()
  }
  let original
  let removal
  function markRemoval(key, level, highest) {
    if (!mesh || settle || original) return
    if (removal?.key === key && removal.level === level) return
    cancelPreview(false)
    const geo = mesh.geometry
    const saved = geo.attributes.color
    const colors = saved.array.slice()
    const pos = geo.attributes.position.array
    for (let i = 0; i < geo.owners.length; i++) {
      if (geo.owners[i] !== key) continue
      const start = i * 12
      const y = (pos[start + 1] + pos[start + 7]) / 2 - (land?.heights[key] || 0)
      if (y < level * FLOOR || (!highest && y >= (level + 1) * FLOOR)) continue
      for (let j = start; j < start + 12; j += 3) {
        colors[j] = Math.min(255, colors[j] * 0.5 + 155)
        colors[j + 1] = colors[j + 1] * 0.32 + 32
        colors[j + 2] = colors[j + 2] * 0.32 + 22
      }
    }
    removal = { key, level, saved: saved.array }
    saved.array = colors
    saved.needsUpdate = true
    draw()
  }
  function cancelPreview(redraw = true) {
    if (removal) {
      mesh.geometry.attributes.color.array = removal.saved
      mesh.geometry.attributes.color.needsUpdate = true
      removal = null
      if (redraw) draw()
    }
    if (!original) return
    mesh.geometry.dispose()
    lamps.visible = showHouses
    mesh.geometry = original
    original = null
    if (redraw) draw()
  }
  function preview(geo, key, level) {
    if (!mesh || settle) return false
    cancelPreview(false)
    lamps.visible = false
    original = mesh.geometry
    // Tint only surfaces belonging to the candidate floor. The rest of the
    // preview, including adjoining roof changes, is the actual future mesh.
    const keys = new Set(Array.isArray(key) ? key : [key])
    const colors = geo.colors.slice(),
      positions = geo.positions
    for (let i = 0; i < geo.faceOwners.length; i++) {
      if (!keys.has(geo.faceOwners[i])) continue
      const start = i * 12
      if (positions[start + 1] < level * FLOOR && positions[start + 7] < level * FLOOR) continue
      for (let j = start; j < start + 12; j += 3) {
        colors[j] = Math.min(255, colors[j] * 0.56 + 91)
        colors[j + 1] = Math.min(255, colors[j + 1] * 0.6 + 120)
        colors[j + 2] = Math.min(255, colors[j + 2] * 0.59 + 108)
      }
    }
    mesh.geometry = buffer({ ...geo, colors })
    draw()
    return true
  }
  function update(geo, animation, state, world, prepared) {
    cancelPreview(false)
    const snapshot = { geo, state, world }
    const sequence = canAnimate(animation)
      ? (prepared ?? construction(lastScene, snapshot, animation, playing?.active))
      : null
    settle?.(false)
    lastScene = snapshot
    if (mesh) {
      scene.remove(mesh)
      mesh.geometry.dispose()
    }
    if (renderer && !sequence) lampGlows(world)
    if (!land) {
      const paths = paving(state.lots, world.entrances, state.districts, state.pavement)
      if (renderer) {
        road.geometry.dispose()
        road.geometry = paths
      } else {
        paths.setIndex(Array.from({ length: paths.attributes.position.count }, (_, i) => i))
        softRoad = paths
      }
    }
    const g = buffer(geo)
    mesh = new T.Mesh(g, material)
    mesh.visible = lamps.visible = showHouses
    if (sequence && land) mesh.visible = true
    mesh.castShadow = true
    scene.add(mesh)
    if (renderer) renderer.shadowMap.needsUpdate = true
    if (
      !land &&
      animation &&
      animation.action !== 'remove' &&
      !backup &&
      !beforeCut &&
      camera === orbit
    ) {
      const topY = (animation.level + 1) * FLOOR + 10
      const [, py] = project(
        ((animation.key % SIDE) + 0.5) * STEP,
        topY,
        (Math.floor(animation.key / SIDE) + 0.5) * STEP,
      )
      if (py < 50) {
        aim = Math.max(aim, topY * 0.47)
        zoom = Math.max(0.245, Math.min(zoom, (h - 160) / (scale * (topY + 14))))
      }
    }
    if (sequence) animate(sequence, g, world)
    else draw()
  }
  function setPlan(on) {
    settle?.(false)
    camera = on ? plan : orbit
    grid.visible = !land && on && !document.body.classList.contains('tilted')
    document.body.classList.toggle('planning', on)
    document.querySelector('#plan').setAttribute('aria-pressed', String(on))
    draw()
  }
  function districtCamera() {
    const saved = { centerX, centerZ, aim, zoom, panX, panY, angle, pitch, plan: camera === plan }
    return {
      fit(points, flat, inset = 0, bottom = 0) {
        const xs = points.map((p) => 2 * p[0] - N / 2),
          zs = points.map((p) => 2 * p[1] - N / 2)
        centerX = (Math.min(...xs) + Math.max(...xs)) / 2
        centerZ = (Math.min(...zs) + Math.max(...zs)) / 2
        const a = Math.max(24, Math.max(...xs) - Math.min(...xs)),
          b = Math.max(24, Math.max(...zs) - Math.min(...zs))
        const aw = Math.max(100, w - inset - 32),
          ah = Math.max(90, h - bottom - 119)
        const pixels = flat
          ? Math.min(aw / a, ah / b)
          : Math.min(aw / (a + 0.38 * b), ah / (0.8 * b + 0.27 * a + 44)) * 0.87
        zoom = Math.min(3.2, pixels / scale)
        panX = (w + inset) / 2 - cx
        panY = (h - bottom + 52) / 2 - cy
        if (flat) {
          centerX -= panX / (zoom * scale)
          centerZ -= panY / (zoom * scale)
          panX = panY = 0
        }
        pitch = 0.72
        angle = 0.32
        aim = flat ? 0 : 8
        setPlan(flat)
      },
      restore() {
        ;({ centerX, centerZ, aim, zoom, panX, panY, angle, pitch } = saved)
        setPlan(saved.plan)
      },
      wasPlan: saved.plan,
    }
  }
  function frame(lots) {
    if (land) return seeLand()
    const keys = Object.keys(lots).map(Number)
    if (!keys.length) {
      home(true)
      return
    }
    const xs = keys.map((k) => ((k % SIDE) + 0.5) * STEP - N / 2),
      zs = keys.map((k) => (Math.floor(k / SIDE) + 0.5) * STEP - N / 2)
    const tilted = keys.some((k) => lots[k].diagonal),
      margin = tilted ? 26 : 10
    const spanX = Math.max(...xs) - Math.min(...xs) + STEP + margin,
      spanZ = Math.max(...zs) - Math.min(...zs) + STEP + margin
    const height = Math.max(...keys.map((k) => lots[k].h)) * FLOOR + 11
    centerX = (Math.max(...xs) + Math.min(...xs)) / 2
    centerZ = (Math.max(...zs) + Math.min(...zs)) / 2
    aim = height * 0.42
    angle = 0.29
    pitch = keys.length > 10 || tilted ? 0.61 : 0.3
    const length = Math.hypot(spanX, spanZ)
    zoom = T.MathUtils.clamp(
      Math.min(
        (w * 0.86) / (length * scale),
        (h * 0.69) / ((height + length * Math.sin(pitch)) * scale),
      ),
      0.18,
      1.44,
    )
    draw()
  }
  function home(clear = false, view = {}) {
    if (land) return seeLand()
    centerX = view.centerX ?? (view.plan?.[0].length % 2 === 0 ? -8 : 0)
    centerZ = clear === true ? 0 : (view.centerZ ?? (view.plan?.length % 2 === 1 ? 0 : -6))
    aim = clear === true ? 5 : (view.aim ?? 20)
    zoom = view.zoom ?? 1
    angle = view.angle ?? 0.255
    pitch = clear === true ? 0.5 : (view.pitch ?? 0.17)
    panX = panY = 0
    draw()
  }
  let beforeCut
  function inside(keys, level, detail = false, tilted = false) {
    settle?.(false)
    if (!keys) {
      if (!beforeCut) return
      ;({ centerX, centerZ, aim, zoom, panX, panY, angle, pitch } = beforeCut)
      const wasPlan = beforeCut.planning
      beforeCut = null
      setPlan(wasPlan)
      return
    }
    beforeCut ??= { centerX, centerZ, aim, zoom, panX, panY, angle, pitch, planning: camera === plan }
    if (camera === plan) setPlan(false)
    const xs = keys.map((k) => ((k % SIDE) + 0.5) * STEP - N / 2),
      zs = keys.map((k) => (Math.floor(k / SIDE) + 0.5) * STEP - N / 2)
    const width = Math.max(...xs) - Math.min(...xs) + STEP + (tilted ? 16 : 0),
      depth = Math.max(...zs) - Math.min(...zs) + STEP + (tilted ? 16 : 0)
    centerX = (Math.max(...xs) + Math.min(...xs)) * 0.5
    centerZ = (Math.max(...zs) + Math.min(...zs)) * 0.5
    aim = level * FLOOR + (detail ? 4.7 : 3.1)
    panX = 0
    panY = 0
    angle = detail ? 0.39 : 0.24
    pitch = detail ? 0.66 : 1.04
    zoom = detail
      ? Math.min(5, (w * 0.92) / ((tilted ? 36 : 23) * scale), (h * 0.74) / ((tilted ? 30 : 21) * scale))
      : Math.max(
          0.16,
          Math.min(
            5,
            (w * 0.9) / ((width + depth * 0.22 + 3) * scale),
            (h * 0.75) / ((depth + width * 0.19 + 5) * scale),
          ),
        )
    draw()
  }
  function magnify(ratio, px = cx + panX, py = cy + panY) {
    const value = T.MathUtils.clamp(zoom * ratio, land ? 0.022 : 0.16, beforeCut ? 6 : 3.2)
    const factor = 1 - value / zoom
    zoom = value
    pan((px - cx) * factor, (py - cy) * factor)
  }
  let moving
  function moveDraw() {
    if (!moving)
      moving = requestAnimationFrame(() => {
        moving = 0
        draw()
      })
  }
  function rotate(dx, dy) {
    if (camera === plan) return pan(dx, dy)
    angle -= dx * 0.008
    pitch = T.MathUtils.clamp(pitch + dy * 0.007, 0.07, Math.PI / 2 - 0.0001)
    moveDraw()
  }
  function pan(dx, dy) {
    const reach = land ? 2400 : 120
    if (camera === plan) {
      centerX = T.MathUtils.clamp(centerX - dx / (scale * zoom), -reach, reach)
      centerZ = T.MathUtils.clamp(centerZ - dy / (scale * zoom), -reach, reach)
      moveDraw()
      return
    }
    const ux = dx / (scale * zoom),
      uz = dy / (scale * zoom * Math.max(0.27, Math.sin(pitch)))
    centerX = T.MathUtils.clamp(centerX - ux * Math.cos(angle) - uz * Math.sin(angle), -reach, reach)
    centerZ = T.MathUtils.clamp(centerZ + ux * Math.sin(angle) - uz * Math.cos(angle), -reach, reach)
    moveDraw()
  }
  function ray(px, py) {
    if (moving) {
      cancelAnimationFrame(moving)
      moving = 0
      draw()
    }
    const p = new T.Vector3((px / w) * 2 - 1, 1 - (py / h) * 2, 0).unproject(camera)
    if (camera === plan) {
      p.x += N / 2
      p.z += N / 2
      p.y = land ? 2 * (land.t.h + 160) : H - 0.01
      return { p, dir: new T.Vector3(0, -1, 0) }
    }
    const dir = p.clone().sub(camera.position).normalize()
    p.x += N / 2
    p.z += N / 2
    return { p, dir }
  }
  function project(x, y, z) {
    const p = new T.Vector3(x - N / 2, y, z - N / 2).project(camera)
    return [((p.x + 1) * w) / 2, ((1 - p.y) * h) / 2]
  }
  return {
    landscape,
    roadAt(x, y) {
      const cells = (renderer ? road.geometry : softRoad)?.userData.cells
      if (land || !cells?.size) return
      const { p, dir } = ray(x, y)
      if (dir.y >= 0) return
      p.addScaledVector(dir, -p.y / dir.y)
      if (p.x < 0 || p.z < 0 || p.x >= N || p.z >= N) return
      return cells.get(Math.floor(p.x / 2) + Math.floor(p.z / 2) * (N / 2))
    },
    districtCamera,
    seeLand,
    shiftSite(dx, dz) {
      centerX -= dx * 2
      centerZ -= dz * 2
    },
    walkable: !!renderer,
    refreshSurfaces() {
      const replace = (mat, map) => {
        mat.map.dispose()
        mat.map = map
      }
      gridWidth.value = packIndex() ? 16 : 8
      replace(material, surfaces(true))
      if (renderer) {
        if (trees) {
          field.remove(trees)
          trees.geometry.dispose()
          trees.material.map.dispose()
          trees.material.dispose()
          trees = null
        }
        field.traverse((node) => {
          if (node.material?.map)
            replace(node.material, node.name === 'lawn' ? groundTexture() : surfaces())
        })
        if (scenic) trees = woodland(field)
        replace(road.material, surfaces(true, true))
        lighting(time, false)
        backdrop = ''
      }
      lawnPixels = null
      modelAtlas = landAtlas = null
    },
    walk(player) {
      pose = player
      walking.value = player ? 1 : 0
      shine.opacity = (player ? [0.04, 0.11, 0.18] : [0.14, 0.71, 1])[time]
      if (!pose) {
        camera = orbit
        backdrop = ''
        return
      }
      draw()
    },
    settle() {
      settle?.()
    },
    get planning() {
      return camera === plan
    },
    frame,
    setPlan,
    preview,
    stamp,
    markRemoval,
    cancelPreview,
    lighting,
    scenery,
    focus,
    inside,
    resize,
    update,
    prepare,
    home,
    magnify,
    rotate,
    pan,
    ray,
    project,
    draw,
    turn(step) {
      angle += (step * Math.PI) / 2
      draw()
    },
    north() {
      angle = 0
      draw()
    },
    exportMesh(geo) {
      return new T.Mesh(buffer(geo), material)
    },
    get mesh() {
      return mesh
    },
    get unit() {
      return scale * zoom
    },
    get pitch() {
      return pitch
    },
  }
}

// Software rendering for browsers where hardware acceleration is off.
let modelAtlas, landAtlas
export function raster(ctx, camera, g, time, outside = true, lawn = null) {
  const pane = outside ? lookup(packIndex(), 7) : null
  const w = ctx.canvas.width,
    h = ctx.canvas.height,
    buf = ctx.createImageData(w, h)
  if (lawn) paintLawn(buf, camera, time, lawn.pixels, lawn.fogNear)
  const depth = new Float32Array(w * h).fill(Infinity)
  for (const geometry of Array.isArray(g) ? g : [g]) {
    const terrain = geometry.userData?.terrain
    const columns = terrain || packIndex() ? 16 : 8
    const side = columns * 16
    const pixels = terrain ? (landAtlas ??= modelPixels(true)) : (modelAtlas ??= modelPixels())
    const p = geometry.attributes.position.array,
      c = geometry.attributes.color.array,
      idx = geometry.index.array
    const tint = [
      [1, 1, 1],
      [1.21, 0.84, 0.72],
      [0.445, 0.54, 0.79],
    ][time]
    const uv = geometry.attributes.uv.array
    const matrix = new T.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    const placement = geometry.userData?.stamp
    if (placement)
      matrix.multiply(new T.Matrix4().makeTranslation(placement.dx, placement.dy, placement.dz))
    const projected = new Float32Array(p.length),
      vec = new T.Vector3()
    for (let i = 0; i < p.length; i += 3) {
      vec.fromArray(p, i).applyMatrix4(matrix)
      projected[i] = ((vec.x + 1) * w) / 2
      projected[i + 1] = ((1 - vec.y) * h) / 2
      projected[i + 2] = vec.z
    }
    for (let i = 0; i < idx.length; i += 3) {
      let a = 3 * idx[i],
        b = 3 * idx[i + 1],
        d = 3 * idx[i + 2]
      const tex =
        Math.floor(uv[(a / 3) * 2] * columns) + Math.floor((1 - uv[(a / 3) * 2 + 1]) * columns) * columns
      const light = tex === 7 && time ? [253, 188, 89] : null
      const x = projected[a],
        y = projected[a + 1],
        bx = projected[b] - x,
        by = projected[b + 1] - y,
        dx = projected[d] - x,
        dy = projected[d + 1] - y
      const det = bx * dy - by * dx
      if (det >= 0) continue
      let x1 = Math.max(0, Math.floor(x + Math.min(0, bx, dx))),
        x2 = Math.min(w, x + Math.max(0, bx, dx))
      let y1 = Math.max(0, Math.floor(y + Math.min(0, by, dy))),
        y2 = Math.min(h, y + Math.max(0, by, dy))
      for (let j = y1; j < y2; j++)
        for (let k = x1; k < x2; k++) {
          const u = ((k + 0.5 - x) * dy - (j + 0.5 - y) * dx) / det,
            v = ((j + 0.5 - y) * bx - (k + 0.5 - x) * by) / det,
            t = 1 - u - v
          if (Math.min(u, v, t) < -0.000001) continue
          const z = projected[a + 2] * t + projected[b + 2] * u + projected[d + 2] * v,
            q = j * w + k
          if (z >= depth[q]) continue
          const A = idx[i] * 2,
            B = idx[i + 1] * 2,
            D = idx[i + 2] * 2
          const tx = Math.floor(side * (t * uv[A] + u * uv[B] + v * uv[D]))
          const ty = Math.floor(side * (1 - t * uv[A + 1] - u * uv[B + 1] - v * uv[D + 1]))
          const tile = (ty * side + tx) * 4
          if (pixels[tile + 3] < 100) {
            if (tex !== pane) continue
            depth[q] = z
            buf.data.set(
              time ? [234, 139, 47, 255] : ty % 16 < 8 ? [38, 64, 76, 255] : [21, 33, 43, 255],
              q * 4,
            )
            continue
          }
          depth[q] = z
          for (let l = 0; l < 3; l++)
            buf.data[q * 4 + l] =
              tex === 9 || tex === 17 || tex === 38
                ? pixels[tile + l]
                : tex === 7 && pixels[tile] > 193
                  ? pixels[tile + l]
                  : light
                    ? light[l]
                    : (pixels[tile + l] / 255) * tint[l] * (c[a + l] * t + c[b + l] * u + c[d + l] * v)
          if (placement) {
            const tint = placement.error ? [253, 71, 55] : [101, 232, 174]
            for (let c = 0; c < 3; c++) buf.data[q * 4 + c] = 0.58 * buf.data[q * 4 + c] + 0.42 * tint[c]
          }
          buf.data[q * 4 + 3] = 255
        }
    }
  }
  ctx.putImageData(buf, 0, 0)
}
