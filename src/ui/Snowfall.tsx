import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { grow, ledge, profile, settle, type Ledge } from './snowSurface'

const surfaces = [
  'button',
  'input:not([type=hidden])',
  'textarea',
  'select',
  'a[href]',
  '[role=button]',
  '[role=combobox]',
  '[data-glass-host]',
  '[data-glass-popup]',
  '.brand-mark',
  '.pmr-card',
  '.pmr-toggle',
].join(',')

function measure(previous: Map<Element, Ledge>, width: number, height: number) {
  const next = new Map<Element, Ledge>()
  for (const el of document.querySelectorAll<HTMLElement>(surfaces)) {
    if (
      el.closest('.start-orb, .breathing, [hidden], [aria-hidden=true], [inert]') ||
      el.matches('.brand,[role=radio],.pmr-toggle > button')
    )
      continue
    const box = el.getBoundingClientRect()
    if (
      box.width < 15 ||
      box.height < 15 ||
      box.top <= 0 ||
      box.top >= height ||
      box.right <= 0 ||
      box.left >= width
    )
      continue
    const hit = document.elementFromPoint(Math.max(0, Math.min(width - 1, box.left + box.width / 2)), box.top + 4)
    if (hit && !el.contains(hit) && !hit.contains(el)) continue
    const style = getComputedStyle(el)
    if (style.visibility === 'hidden' || style.opacity === '0') continue
    const round = style.borderTopLeftRadius
    const radius = Math.min(
      box.width / 2,
      box.height / 2,
      round.endsWith('%') ? (box.width * parseFloat(round)) / 100 : parseFloat(round) || 0,
    )
    const limit = Math.max(0, Math.min(15, box.height * 0.19, box.width * 0.15, box.top - 1))
    const old = previous.get(el)
    const surface = old ?? ledge(box.left, box.top, box.width, radius, limit)
    Object.assign(surface, { x: box.left, y: box.top, width: box.width, radius, limit })
    if (!old) surface.depth = limit * 0.28
    next.set(el, surface)
  }
  return next
}

function paint(ctx: CanvasRenderingContext2D, edge: Ledge) {
  // Trim the vertical sides rather than drawing a hairline down the whole orb.
  const inset = (edge.radius * 0.17) / edge.width
  const count = Math.ceil(edge.width / 3)
  const ridge = Array.from({ length: count + 1 }, (_, i) => profile(edge, inset + ((1 - 2 * inset) * i) / count))
  const path = new Path2D()
  path.moveTo(ridge[0].x, ridge[0].top)
  for (let i = 1; i < count; i++) {
    const a = ridge[i],
      b = ridge[i + 1]
    path.quadraticCurveTo(a.x, a.top, (a.x + b.x) / 2, (a.top + b.top) / 2)
  }
  path.lineTo(ridge[count].x, ridge[count].top)
  for (let i = count; i >= 0; i--) {
    const p = ridge[i]
    path.lineTo(p.x, p.base + p.taper * (edge.ground ? 2 : 1.6))
  }
  path.closePath()
  const fill = ctx.createLinearGradient(0, edge.y - edge.depth, 0, edge.y + 2 + edge.radius * 0.12)
  fill.addColorStop(0, '#ffffff')
  fill.addColorStop(0.64, '#f8fcff')
  fill.addColorStop(1, edge.ground ? '#d7e7f2' : '#e0edf7')
  ctx.save()
  ctx.fillStyle = fill
  ctx.shadowColor = 'rgba(64,106,139,.32)'
  ctx.shadowBlur = edge.ground ? 10 : 4
  ctx.shadowOffsetY = edge.ground ? -2 : 1.5
  ctx.fill(path)
  ctx.restore()
  ctx.fillStyle = 'white'
  for (let i = 1; i < count; i += 2) {
    const p = ridge[i]
    const r = Math.min((p.base - p.top) * 0.31, 1.55 + 0.85 * Math.sin(i * 0.76 + edge.seed))
    if (r < 0.3) continue
    ctx.beginPath()
    ctx.ellipse(p.x, p.top + r * 0.6, r * 1.75, r, 0, 0, Math.PI * 2)
    ctx.fill()
  }
}

export function Snowfall() {
  const skyRef = useRef<HTMLCanvasElement>(null)
  const capsRef = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const sky = skyRef.current,
      caps = capsRef.current
    const ctx = sky?.getContext('2d'),
      top = caps?.getContext('2d')
    if (!sky || !caps || !ctx || !top) return
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    let width = window.innerWidth,
      height = window.innerHeight
    let ground = ledge(0, height, width, 0, 36, true)
    let edges = new Map<Element, Ledge>()
    let raf = 0,
      previous = 0,
      lastMeasure = -Infinity
    const flakes = Array.from(
      { length: Math.min(190, Math.max(72, Math.round((width * height) / 7800))) },
      (_, i) => {
        const layer = i % 3
        const r =
          layer === 0
            ? 1.1 + Math.random() * 1.1
            : layer === 1
              ? 2.1 + Math.random() * 1.6
              : 3.8 + Math.random() * 2.8
        return {
          x: Math.random() * width,
          y: Math.random() * height,
          r,
          layer,
          speedY:
            layer === 0 ? 10 + Math.random() * 9 : layer === 1 ? 18 + Math.random() * 13 : 26 + Math.random() * 16,
          swayAmp: layer === 0 ? 8 + Math.random() * 10 : 14 + Math.random() * 18,
          swayFreq: 0.35 + Math.random() * 0.45,
          phase: Math.random() * Math.PI * 2,
          alpha:
            layer === 0
              ? 0.38 + Math.random() * 0.25
              : layer === 1
                ? 0.58 + Math.random() * 0.28
                : 0.32 + Math.random() * 0.24,
        }
      },
    )

    const render = (now: number) => {
      raf = 0
      if (document.hidden) return
      const still = !!reduced?.matches
      if (!still) raf = requestAnimationFrame(render)
      if (!still && now - previous < 1000 / 30 && previous && lastMeasure !== -Infinity) return
      const dt = previous ? Math.min(0.1, (now - previous) / 1000) : 0
      previous = now
      if (now - lastMeasure > 160 || still) {
        edges = measure(edges, width, height)
        lastMeasure = now
      }
      ctx.clearRect(0, 0, width, height)
      top.clearRect(0, 0, width, height)
      for (const edge of edges.values()) grow(edge, still ? 60 : dt)
      grow(ground, still ? 60 : dt)
      for (const f of flakes) {
        const x = (width + f.x + Math.sin((still ? 0 : now * 0.001) * f.swayFreq + f.phase) * f.swayAmp) % width
        if (!still) {
          const bottom = f.y + f.r * 0.7
          f.y += f.speedY * dt
          const end = f.y + f.r * 0.7
          let landed = false
          // Distant flakes pass behind controls, keeping the lower screen snowy.
          if (f.layer !== 2)
            for (const edge of edges.values()) {
              if (settle(edge, x, bottom, end, f.r * 0.58)) {
                landed = true
                break
              }
            }
          if (landed || settle(ground, x, bottom, end, f.r * 0.85) || f.y - f.r > height) {
            f.y = -f.r * 2
            f.x = Math.random() * width
            continue
          }
        }
        if (f.layer === 2) {
          const grad = ctx.createRadialGradient(x, f.y, 0, x, f.y, f.r)
          grad.addColorStop(0, 'rgba(255,255,255,' + f.alpha + ')')
          grad.addColorStop(1, 'rgba(255,255,255,0)')
          ctx.fillStyle = grad
        } else ctx.fillStyle = 'rgba(255,255,255,' + f.alpha + ')'
        ctx.beginPath()
        ctx.arc(x, f.y, f.r, 0, Math.PI * 2)
        ctx.fill()
      }
      paint(ctx, ground)
      for (const edge of edges.values()) paint(top, edge)
    }
    const refresh = () => {
      lastMeasure = -Infinity
      if (!raf && !document.hidden) {
        previous = 0
        raf = requestAnimationFrame(render)
      }
    }
    const resize = () => {
      const w = window.innerWidth,
        h = window.innerHeight
      for (const f of flakes) {
        f.x *= w / width
        f.y *= h / height
      }
      width = w
      height = h
      const dpr = Math.min(window.devicePixelRatio || 1, 2)
      for (const canvas of [sky, caps]) {
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(h * dpr)
        canvas.getContext('2d')?.setTransform(dpr, 0, 0, dpr, 0, 0)
      }
      const depth = ground.depth
      ground = ledge(0, h, w, 0, Math.min(44, h * 0.052), true)
      ground.depth = depth || ground.limit * 0.24
      refresh()
    }
    resize()
    const observer = new MutationObserver(refresh)
    observer.observe(document.body, { childList: true, subtree: true })
    document.addEventListener('transitionend', refresh)
    window.addEventListener('resize', resize)
    window.addEventListener('scroll', refresh, true)
    document.addEventListener('visibilitychange', refresh)
    reduced?.addEventListener('change', refresh)
    return () => {
      cancelAnimationFrame(raf)
      observer.disconnect()
      document.removeEventListener('transitionend', refresh)
      window.removeEventListener('resize', resize)
      window.removeEventListener('scroll', refresh, true)
      document.removeEventListener('visibilitychange', refresh)
      reduced?.removeEventListener('change', refresh)
    }
  }, [])
  return (
    <>
      <canvas ref={skyRef} className="absolute inset-0 size-full" />
      {createPortal(
        <canvas
          ref={capsRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-40 size-full no-print"
        />,
        document.body,
      )}
    </>
  )
}
