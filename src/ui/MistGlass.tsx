import { useEffect, useRef } from 'react'

type Point = { x: number; y: number }

// Each bead has a shaded upper lip and a small caustic at its lower edge.
function bead(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  const g = ctx.createLinearGradient(x, y - r, x, y + r)
  g.addColorStop(0, 'rgba(38,86,81,.28)')
  g.addColorStop(0.55, 'rgba(104,147,135,.05)')
  g.addColorStop(1, 'rgba(255,255,255,.9)')
  ctx.fillStyle = g
  ctx.beginPath()
  ctx.ellipse(x, y, r, r * 1.12, 0, 0, 2 * Math.PI)
  ctx.fill()
  ctx.fillStyle = 'rgba(255,255,255,.86)'
  ctx.beginPath()
  ctx.arc(x - r * 0.28, y - r * 0.49, r * 0.22, 0, 2 * Math.PI)
  ctx.fill()
}

function fog(ctx: CanvasRenderingContext2D, w: number, h: number) {
  const sky = ctx.createLinearGradient(0, 0, w * 0.28, h)
  sky.addColorStop(0, '#c5dcd3')
  sky.addColorStop(0.5, '#e8efea')
  sky.addColorStop(1, '#f5f2ea')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)
  ctx.save()
  ctx.scale(w, h)
  const light = ctx.createRadialGradient(0.76, 0.26, 0, 0.76, 0.26, 0.61)
  light.addColorStop(0, '#fffaf0dd')
  light.addColorStop(1, '#fffaf000')
  ctx.fillStyle = light
  ctx.fillRect(0, 0, 1, 1)
  ctx.restore()
  for (let i = 0; i < (w * h) / 1900; i++) {
    const x = Math.random() * w,
      y = Math.random() * h
    const r = 0.65 + Math.pow(Math.random(), 4) * 3.1
    bead(ctx, x, y, r)
    if (r > 2.1) bead(ctx, x + r * 1.7, y - r * 2, r * 0.32)
  }
}

export function MistGlass() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    const pristine = document.createElement('canvas')
    const source = pristine.getContext('2d')
    const host = canvas?.closest<HTMLElement>('#root')
    if (!canvas || !ctx || !source || !host) return
    let pointer: number | null = null
    let last: Point | null = null
    let timer = 0
    let ratio = 1
    let radius = 32
    function stop() {
      pointer = null
      last = null
    }
    const updateGestures = () => {
      // Keep native vertical panning on scrollable pages.
      host.classList.toggle('mist-still', document.documentElement.scrollHeight <= window.innerHeight + 1)
    }
    const resize = () => {
      stop()
      window.clearTimeout(timer)
      const w = window.innerWidth,
        h = window.innerHeight
      ratio = Math.min(2, window.devicePixelRatio || 1, Math.sqrt(2_500_000 / (w * h)))
      radius = Math.min(52, Math.max(32, w * 0.05))
      canvas.width = pristine.width = Math.round(w * ratio)
      canvas.height = pristine.height = Math.round(h * ratio)
      source.setTransform(ratio, 0, 0, ratio, 0, 0)
      fog(source, w, h)
      ctx.drawImage(pristine, 0, 0)
      updateGestures()
    }
    const condense = () => {
      const begin = performance.now()
      const restore = () => {
        const elapsed = performance.now() - begin
        ctx.globalAlpha = elapsed >= 6000 ? 1 : 0.04
        ctx.drawImage(pristine, 0, 0)
        ctx.globalAlpha = 1
        if (elapsed < 6000) timer = window.setTimeout(restore, 65)
      }
      restore()
    }
    const wipe = (to: Point) => {
      const from = last ?? to
      const dx = to.x - from.x,
        dy = to.y - from.y
      const distance = Math.hypot(dx, dy)
      const steps = Math.max(1, Math.ceil(distance / (radius * 0.24)))
      ctx.save()
      ctx.scale(ratio, ratio)
      ctx.globalCompositeOperation = 'destination-out'
      for (let i = 1; i <= steps; i++) {
        const x = from.x + (dx * i) / steps,
          y = from.y + (dy * i) / steps
        const g = ctx.createRadialGradient(x, y, 0, x, y, radius)
        g.addColorStop(0, 'rgba(0,0,0,.96)')
        g.addColorStop(0.58, 'rgba(0,0,0,.75)')
        g.addColorStop(0.82, 'rgba(0,0,0,.23)')
        g.addColorStop(1, 'transparent')
        ctx.fillStyle = g
        ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2)
      }
      ctx.globalCompositeOperation = 'source-over'
      if (distance > 0) {
        const side = Math.random() > 0.5 ? 1 : -1
        const edge = (side * radius * (0.76 + Math.random() * 0.13)) / distance
        if (Math.random() < Math.min(1, distance / 13))
          bead(ctx, to.x - dy * edge, to.y + dx * edge, 1 + Math.random() * 2.8)
      }
      ctx.restore()
      last = to
      window.clearTimeout(timer)
      timer = window.setTimeout(condense, 2700)
    }
    const down = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) return
      if (
        event.target.closest(
          'button,a,input,textarea,select,label,[role],header,nav,form,.pmr-card,.breathing,[contenteditable]',
        )
      )
        return
      stop()
      pointer = event.pointerId
      wipe({ x: event.clientX, y: event.clientY })
    }
    const move = (event: PointerEvent) => {
      if (event.buttons === 0 && event.pointerId === pointer) return stop()
      if (event.pointerId === pointer) wipe({ x: event.clientX, y: event.clientY })
    }
    const up = (event: PointerEvent) => {
      if (event.pointerId === pointer) stop()
    }
    resize()
    const observer = new ResizeObserver(updateGestures)
    observer.observe(host)
    host.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    window.addEventListener('pointercancel', up)
    window.addEventListener('blur', stop)
    window.addEventListener('resize', resize)
    return () => {
      observer.disconnect()
      host.classList.remove('mist-still')
      window.clearTimeout(timer)
      host.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('blur', stop)
      window.removeEventListener('resize', resize)
    }
  }, [])
  return <canvas ref={ref} className="mist-glass absolute inset-0 block size-full" />
}
