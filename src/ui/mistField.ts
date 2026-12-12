// Tileable, multi-scale density map. Build once, then sample it as layers drift.
const size = 256
const smooth = (x: number) => x * x * (3 - 2 * x)
const mix = (a: number, b: number, t: number) => a + (b - a) * t
function makeClouds() {
  const cloud = new Float32Array(size * size)
  for (let n = 4, weight = 0.48; n <= 128; n *= 2, weight *= 0.56) {
    const grid = Float32Array.from({ length: n * n }, () => Math.random() - 0.5)
    for (let y = 0; y < size; y++) {
      const v = (y * n) / size,
        row = Math.floor(v),
        next = (row + 1) % n
      for (let x = 0; x < size; x++) {
        const u = (x * n) / size,
          col = Math.floor(u),
          right = (col + 1) % n,
          f = smooth(u - col)
        cloud[y * size + x] +=
          weight *
          mix(
            mix(grid[row * n + col], grid[row * n + right], f),
            mix(grid[next * n + col], grid[next * n + right], f),
            smooth(v - row),
          )
      }
    }
  }
  return cloud
}

let clouds: Float32Array
function sample(x: number, y: number) {
  const ix = Math.floor(x),
    iy = Math.floor(y)
  const a = ix & 255,
    b = (ix + 1) & 255,
    r = (iy & 255) * size,
    s = ((iy + 1) & 255) * size
  return mix(mix(clouds[r + a], clouds[r + b], x - ix), mix(clouds[s + a], clouds[s + b], x - ix), y - iy)
}

export type Point = { x: number; y: number }

export function mistField(width: number, height: number) {
  clouds ??= makeClouds()
  // Work in coarse cells. The browser interpolates the soft fog up to screen size.
  const step = Math.max(3, Math.sqrt((width * height) / 95000))
  const w = Math.ceil(width / step),
    h = Math.ceil(height / step)
  const radius = Math.max(66, Math.min(120, width * 0.16)) / step
  const scale = step / Math.min(4.8, Math.max(2.6, width / 290))
  let wake = new Float32Array(w * h),
    next = new Float32Array(w * h)
  const dx = new Float32Array(w * h),
    dy = new Float32Array(w * h)
  function scatter(from: Point, to: Point) {
    const x0 = from.x / step,
      y0 = from.y / step,
      x1 = to.x / step,
      y1 = to.y / step
    const u = x1 - x0,
      v = y1 - y0,
      length = Math.hypot(u, v)
    if (length === 0) return
    const left = Math.max(0, Math.floor(Math.min(x0, x1) - radius))
    const top = Math.max(0, Math.floor(Math.min(y0, y1) - radius))
    const right = Math.min(w, Math.ceil(Math.max(x0, x1) + radius))
    const bottom = Math.min(h, Math.ceil(Math.max(y0, y1) + radius))
    // Push away from the entire swept segment, even on a fast swipe.
    for (let y = top; y < bottom; y++)
      for (let x = left; x < right; x++) {
        const t = Math.max(0, Math.min(1, ((x - x0) * u + (y - y0) * v) / (length * length)))
        const nx = (x - x0 - u * t) / radius,
          ny = (y - y0 - v * t) / radius
        const d = nx * nx + ny * ny
        if (d >= 1) continue
        const i = y * w + x
        const force = (1 - d) ** 3
        wake[i] = Math.max(wake[i], force)
        dx[i] = mix(dx[i], radius * (nx * 1.6 + (0.23 * u) / length), force)
        dy[i] = mix(dy[i], radius * (ny * 1.6 + (0.23 * v) / length), force)
      }
  }

  function draw(pixels: Uint8ClampedArray, time: number, dt: number) {
    const fade = Math.exp(-dt * 0.85)
    const drift = Math.min(0.65, (dt * 11) / step)
    for (let y = 0; y < h; y++) {
      const sy = y * scale * 1.38
      const breeze = drift * (0.75 + 0.24 * Math.sin(sy * 0.08 + time * 0.4))
      for (let x = 0; x < w; x++) {
        const i = y * w + x
        const sx = x * scale
        // Carry the opening sideways while nearby wisps roll into it.
        const air = (next[i] = mix(wake[i], x ? wake[i - 1] : 0, breeze) * fade)
        dx[i] *= fade
        dy[i] *= fade
        const px = sx - dx[i] * scale,
          py = sy - dy[i] * scale * 1.38
        const billow = sample(px * 0.55 - time * 2, py * 0.72 + time * 0.55)
        const veil = sample(px - time * 4.8 + billow * 48, py + billow * 53 - time * 0.8)
        const wisp = sample(px * 1.6 + time * 2.2, py * 1.9 + veil * 44)
        const density = 0.68 + 0.82 * billow + 0.88 * veil + 0.34 * wisp
        // Break up the edges with the same turbulence that moves the surrounding fog.
        const gap = Math.min(1, air * Math.max(0, 1.42 + (1 - air) * (veil * 2.8 + wisp * 1.6)))
        const edge = air * (1 - air) * 0.47
        pixels[4 * i] = 251
        pixels[4 * i + 1] = 253
        pixels[4 * i + 2] = 248
        pixels[4 * i + 3] = 255 * (density * (1 - gap) + edge)
      }
    }
    const previous = wake
    wake = next
    next = previous
  }
  return { w, h, scatter, draw }
}
