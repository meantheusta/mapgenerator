import { walkMap } from './walk.js'
import { layer, cluster, STEP, SIDE, LIMIT } from './town.js'
import { roomType, roomNames } from './rooms.js'

export function tour(view, canvas, close, photo) {
  const $ = (q) => document.querySelector(q)
  const map = $('#walkMap'),
    ctx = map.getContext('2d')
  const stick = $('#stick'),
    pad = stick.firstElementChild
  let player = null,
    nav,
    state,
    keys = [],
    raf = 0,
    previous = 0,
    drag = null,
    thumb = null,
    sx = 0,
    sy = 0
  let plan = null
  const held = new Set()
  function rooms(level) {
    return keys.filter((k) => layer(state.lots[k], level) === 'build')
  }
  function miniMap() {
    const { key, level, x, z, yaw } = player
    const list = rooms(level)
    const xs = keys.map((k) => k % SIDE),
      zs = keys.map((k) => Math.floor(k / SIDE))
    const size = map.width
    const tilted = !!state.lots[key]?.diagonal
    const scale =
      (size - 34) /
      Math.max(
        3,
        Math.max(...xs) - Math.min(...xs) + (tilted ? 2 : 1),
        Math.max(...zs) - Math.min(...zs) + (tilted ? 2 : 1),
      )
    const ox = (size - (Math.min(...xs) + Math.max(...xs) + 1) * scale) / 2
    const oz = (size - (Math.min(...zs) + Math.max(...zs) + 1) * scale) / 2
    plan = { ox, oz, scale, list }
    ctx.clearRect(0, 0, size, size)
    for (const k of keys) {
      const kind = layer(state.lots[k], level)
      if (!kind) continue
      const u = ox + (k % SIDE) * scale,
        v = oz + Math.floor(k / SIDE) * scale
      ctx.fillStyle = k === key ? '#fac87d' : kind === 'build' ? '#fff5daab' : '#bfa782a0'
      if (tilted) {
        ctx.save()
        ctx.translate(u + scale / 2, v + scale / 2)
        ctx.rotate(Math.PI / 4)
        const r = scale * Math.SQRT1_2 - 2
        ctx.fillRect(-r, -r, r * 2, r * 2)
        ctx.restore()
      } else ctx.fillRect(u + 2, v + 2, scale - 4, scale - 4)
    }
    ctx.save()
    ctx.translate(ox + (x / STEP) * scale, oz + (z / STEP) * scale)
    ctx.rotate(yaw)
    ctx.strokeStyle = '#fffcdf'
    ctx.lineWidth = 4
    ctx.lineJoin = 'round'
    ctx.fillStyle = '#175849'
    ctx.beginPath()
    ctx.moveTo(0, -16)
    ctx.lineTo(11, 12)
    ctx.lineTo(0, 8)
    ctx.lineTo(-11, 12)
    ctx.closePath()
    ctx.stroke()
    ctx.fill()
    ctx.restore()
    const label =
      { stairs: 'Лестница', deck: 'Терраса', canopy: 'Навес' }[layer(state.lots[key], level)] ??
      roomNames[roomType(state.lots[key], key, level, state.seed)]
    $('#walkName').textContent = label
    $('#walkLevel').textContent = level + 1 + ' этаж'
    $('#walkPrev').disabled = $('#walkNext').disabled = list.length <= 1
    $('#upWalk').disabled = !floor(1)
    $('#downWalk').disabled = !floor(-1)
  }
  function draw() {
    view.walk(player)
    miniMap()
  }
  function go(key, level) {
    const p = nav.spawn(key, level)
    if (!p) return false
    player = { ...p, eye: p.y + 3.24 }
    draw()
    return true
  }
  function floor(step) {
    if (!player) return null
    for (let i = player.level + step; i >= 0 && i < LIMIT; i += step) {
      const list = rooms(i)
      if (list.length) return { key: list.includes(player.key) ? player.key : list[0], level: i }
    }
    return null
  }
  function goFloor(step) {
    if (!player) return
    const other = floor(step)
    if (other) go(other.key, other.level)
  }
  function moveRoom(step) {
    if (!player) return
    const list = rooms(player.level)
    if (!list.length) return
    go(list[(list.indexOf(player.key) + list.length + step) % list.length], player.level)
  }
  function invalidate() {
    if (!raf) {
      previous = performance.now()
      raf = requestAnimationFrame(tick)
    }
  }
  const pressed = (key) => Number(held.has(key))
  function tick(now) {
    raf = 0
    if (!player) return
    const dt = Math.max(0.005, Math.min(0.08, (now - previous) / 1000))
    previous = now
    const strafe = sx + pressed('KeyD') - pressed('KeyA')
    const forward = sy + pressed('KeyW') - pressed('KeyS') + pressed('ArrowUp') - pressed('ArrowDown')
    const dist = ((held.has('ShiftLeft') ? 9 : 5.8) * dt) / Math.max(1, Math.hypot(strafe, forward))
    player.yaw += dt * 1.9 * (pressed('ArrowRight') - pressed('ArrowLeft'))
    if (strafe || forward) {
      const s = Math.sin(player.yaw),
        c = Math.cos(player.yaw)
      nav.advance(player, (forward * s + strafe * c) * dist, (-forward * c + strafe * s) * dist)
    }
    const dy = player.y + 3.24 - player.eye
    player.eye += dy * (1 - Math.exp(-20 * dt))
    draw()
    if (held.size || sx || sy || Math.abs(dy) > 0.006) raf = requestAnimationFrame(tick)
  }
  function reset() {
    held.clear()
    drag = thumb = null
    sx = sy = 0
    pad.style.transform = ''
    cancelAnimationFrame(raf)
    raf = 0
  }
  window.addEventListener('blur', reset)
  window.addEventListener('keyup', (e) => held.delete(e.code))
  function keydown(e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return
    if (e.code === 'Escape' || e.code === 'KeyI') return close()
    if (!player) return
    if (e.code === 'KeyL') return $('#light').click()
    if (e.code === 'KeyR' && player) return go(player.key, player.level)
    if (e.code === 'PageUp' || e.code === 'PageDown') {
      e.preventDefault()
      return goFloor(e.code === 'PageUp' ? 1 : -1)
    }
    if (
      [
        'KeyW',
        'KeyS',
        'KeyA',
        'KeyD',
        'ArrowLeft',
        'ArrowRight',
        'ArrowUp',
        'ArrowDown',
        'ShiftLeft',
      ].includes(e.code)
    ) {
      e.preventDefault()
      held.add(e.code)
      invalidate()
    }
  }
  function pointer(e) {
    if (e.type === 'pointerdown') {
      canvas.setPointerCapture(e.pointerId)
      drag = { x: e.clientX, y: e.clientY, id: e.pointerId }
    } else if (drag?.id === e.pointerId) {
      if (e.type !== 'pointermove') {
        drag = null
        return
      }
      if (!player) return
      const factor = 2.1 / Math.max(300, Math.min(innerHeight, innerWidth))
      player.yaw -= (e.clientX - drag.x) * factor
      player.pitch = Math.max(-1.28, Math.min(1.28, player.pitch + (e.clientY - drag.y) * factor))
      drag.x = e.clientX
      drag.y = e.clientY
      invalidate()
    }
  }
  function joystick(e) {
    if (e.pointerId !== thumb) return
    const r = stick.getBoundingClientRect()
    const dx = e.clientX - r.left - r.width / 2,
      dy = e.clientY - r.top - r.height / 2
    const cap = r.width * 0.31
    const scale = Math.max(cap, Math.hypot(dx, dy))
    sx = dx / scale
    sy = -dy / scale
    pad.style.transform = 'translate(' + sx * cap + 'px,' + -sy * cap + 'px)'
    invalidate()
  }
  stick.onpointerdown = (e) => {
    thumb = e.pointerId
    stick.setPointerCapture(e.pointerId)
    joystick(e)
  }
  stick.onpointermove = joystick
  stick.onpointerup =
    stick.onpointercancel =
    stick.onlostpointercapture =
      (e) => {
        if (e.pointerId === thumb) {
          thumb = null
          sx = sy = 0
          pad.style.transform = ''
        }
      }
  map.onclick = (e) => {
    if (!player || !plan) return
    const r = map.getBoundingClientRect()
    for (const k of plan.list) {
      const dx =
        (((e.clientX - r.left) * map.width) / r.width - plan.ox) / plan.scale - ((k % SIDE) + 0.5)
      const dz =
        (((e.clientY - r.top) * map.height) / r.height - plan.oz) / plan.scale -
        (Math.floor(k / SIDE) + 0.5)
      if (
        state.lots[k].diagonal
          ? Math.abs(dx) + Math.abs(dz) <= 1
          : Math.max(Math.abs(dx), Math.abs(dz)) <= 0.5
      )
        return go(k, player.level)
    }
  }
  $('#walkPrev').onclick = () => moveRoom(-1)
  $('#walkNext').onclick = () => moveRoom(1)
  $('#upWalk').onclick = () => goFloor(1)
  $('#downWalk').onclick = () => goFloor(-1)
  $('#endWalk').onclick = close
  $('#photo').onclick = photo
  return {
    keydown,
    pointer,
    start(world, model, key, level) {
      reset()
      state = model
      keys = cluster(state.lots, key).sort((a, b) => a - b)
      nav = walkMap(world, state)
      return go(key, level)
    },
    stop() {
      const last = player
      reset()
      player = nav = state = plan = null
      view.walk(null)
      return last
    },
  }
}
