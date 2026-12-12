import { useEffect, useRef } from 'react'
import { mistField, type Point } from './mistField'

export function DriftingMist() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const canvas = ref.current
    const ctx = canvas?.getContext('2d')
    const host = canvas?.closest<HTMLElement>('#root')
    if (!canvas || !ctx || !host) return
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)')
    let pointer: number | null = null
    let last: Point | null = null
    let frame = 0,
      previous = 0,
      time = 0,
      activeUntil = 0
    let field: ReturnType<typeof mistField>
    let image: ImageData
    const draw = (now: number) => {
      frame = 0
      const moving = !reduced?.matches
      if (document.hidden) return
      const elapsed = now - previous
      if (!previous || elapsed >= 1000 / 30) {
        const dt = previous ? Math.min(0.09, elapsed / 1000) : 0
        previous = now
        if (moving) time += dt
        field.draw(image.data, time, dt)
        ctx.putImageData(image, 0, 0)
      }
      if (moving || now < activeUntil) frame = requestAnimationFrame(draw)
    }
    const restart = () => {
      cancelAnimationFrame(frame)
      previous = 0
      draw(performance.now())
    }
    function stop() {
      pointer = null
      last = null
    }
    const updateGestures = () => {
      // Keep native vertical panning on scrollable pages.
      host.classList.toggle('mist-gestures', document.documentElement.scrollHeight <= window.innerHeight + 1)
    }
    const resize = () => {
      stop()
      field = mistField(window.innerWidth, window.innerHeight)
      canvas.width = field.w
      canvas.height = field.h
      image = ctx.createImageData(field.w, field.h)
      updateGestures()
      restart()
    }
    const down = (event: PointerEvent) => {
      if (!event.isPrimary || event.button !== 0 || !(event.target instanceof Element)) return
      if (
        event.target.closest(
          'button,a,input,textarea,select,label,[role],header,nav,form,.pmr-card,.breathing,[contenteditable]',
        )
      )
        return
      pointer = event.pointerId
      last = { x: event.clientX, y: event.clientY }
    }
    const move = (event: PointerEvent) => {
      if (event.buttons === 0 && event.pointerId === pointer) return stop()
      if (event.pointerId !== pointer || !last) return
      const point = { x: event.clientX, y: event.clientY }
      field.scatter(last, point)
      last = point
      activeUntil = performance.now() + 6000
      if (!frame) restart()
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
    document.addEventListener('visibilitychange', restart)
    reduced?.addEventListener?.('change', restart)
    return () => {
      observer.disconnect()
      host.classList.remove('mist-gestures')
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', restart)
      reduced?.removeEventListener?.('change', restart)
      host.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('pointercancel', up)
      window.removeEventListener('blur', stop)
      window.removeEventListener('resize', resize)
    }
  }, [])
  return <canvas ref={ref} className="mist-sky absolute inset-0 block size-full" />
}
