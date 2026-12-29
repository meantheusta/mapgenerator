import { OrthographicCamera } from 'three'

// Fit visible geometry, including offset features such as sails and bell towers.
export function styleCamera(p, a, yaw = 0.49, pitch = 0.34) {
  const s = Math.sin(yaw),
    c = Math.cos(yaw),
    sp = Math.sin(pitch),
    cp = Math.cos(pitch)
  let xmin = Infinity,
    xmax = -Infinity,
    ymin = Infinity,
    ymax = -Infinity
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i] * c - p[i + 2] * s,
      y = p[i + 1] * cp - sp * (p[i] * s + p[i + 2] * c)
    xmin = Math.min(xmin, x)
    xmax = Math.max(xmax, x)
    ymin = Math.min(ymin, y)
    ymax = Math.max(ymax, y)
  }
  const half = 0.535 * Math.max(ymax - ymin, (xmax - xmin) / a)
  const mx = (xmin + xmax) * 0.5,
    my = (ymin + ymax) * 0.5
  const camera = new OrthographicCamera(mx - half * a, mx + half * a, my + half, my - half, 0.05, 1100)
  camera.position.set(s * cp * 520, sp * 520, c * cp * 520)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  return camera
}
