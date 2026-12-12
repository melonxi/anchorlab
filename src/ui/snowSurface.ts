// Uniformly spaced samples along each exposed edge. Coordinates are CSS pixels.
export interface Ledge {
  x: number
  y: number
  width: number
  radius: number
  limit: number
  ground: boolean
  seed: number
  powder: Float32Array
  depth: number
}

export function ledge(x: number, y: number, width: number, radius: number, limit: number, ground = false): Ledge {
  return {
    x,
    y,
    width,
    radius,
    limit,
    ground,
    seed: Math.random() * 100,
    powder: new Float32Array(Math.ceil(width / 6) + 1),
    depth: 0,
  }
}

export function profile(edge: Ledge, t: number) {
  const { x, y, width, radius, seed, ground, powder } = edge
  const offset = t * width
  const corner = Math.max(0, radius - Math.min(t, 1 - t) * width)
  const arc = radius - Math.sqrt(Math.max(0, radius * radius - corner * corner))
  const slope = radius ? corner / radius : 0
  // Powder slides off the steep sides of a sphere or pill.
  const taper = ground ? 1 : Math.min(1, (Math.min(t, 1 - t) * width) / 9) * Math.max(0, 1 - (slope / 0.83) ** 4)
  const u = offset / (ground ? 2.7 : 1) + seed
  const drift = 0.81 + 0.125 * Math.sin(u * 0.096) + 0.075 * Math.sin(u * 0.21 + seed) + 0.046 * Math.sin(u * 0.53)
  const local = powder[Math.round(t * (powder.length - 1))]
  const thickness = taper * Math.min(edge.limit, edge.depth * drift + local)
  return { x: x + offset, base: y + arc, top: y + arc - thickness, taper }
}

export function settle(edge: Ledge, x: number, from: number, to: number, mass: number) {
  if (x < edge.x || x > edge.x + edge.width || to < edge.y - edge.limit) return false
  const t = (x - edge.x) / edge.width
  const { top, taper } = profile(edge, t)
  if (!taper || from > top || to < top) return false
  const center = t * (edge.powder.length - 1)
  for (let i = Math.max(0, Math.floor(center) - 3); i <= Math.min(edge.powder.length - 1, center + 3); i++) {
    edge.powder[i] = Math.min(edge.limit * 0.55, edge.powder[i] + mass * Math.exp(-((i - center) ** 2) / 3))
  }
  return true
}

export function grow(edge: Ledge, seconds: number) {
  // Fine snowfall also settles on ledges sheltered by higher controls.
  const rate = edge.ground ? 0.058 : 0.09
  edge.depth += (edge.limit * 0.92 - edge.depth) * (1 - Math.exp(-rate * seconds))
  const soften = Math.exp(-seconds * 0.056)
  for (let i = 0; i < edge.powder.length; i++) edge.powder[i] *= soften
}
