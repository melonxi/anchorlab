import { useEffect, useRef } from 'react'
import { getAmbience } from '../domain/ambience'
import type { AmbienceTheme } from '../domain/types'

export function AmbienceBackground({ theme }: { theme: AmbienceTheme }) {
  const cfg = getAmbience(theme)

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden transition-all duration-700"
      style={{ background: cfg.bg }}
    >
      {theme === 'mist' && (
        <picture>
          <source media="(max-aspect-ratio: 4/5)" srcSet={`${import.meta.env.BASE_URL}mist-phone.webp`} />
          <img className="landscape" alt="" src={`${import.meta.env.BASE_URL}mist.webp`} />
        </picture>
      )}
      {theme === 'spotlight' && <SpotlightCone />}
      {theme === 'night' && <MoonHaze />}
      {theme !== 'mist' && <AmbientCanvas key={theme} theme={theme} />}
    </div>
  )
}

function SpotlightCone() {
  return (
    <>
      <div
        className="absolute -top-16 left-1/2 h-[88vh] w-[min(140vw,46rem)] -translate-x-1/2 blur-2xl"
        style={{
          background:
            'conic-gradient(from 180deg at 50% 0%, transparent 142deg, rgba(235, 212, 172, 0.19) 172deg, rgba(244, 228, 198, 0.24) 180deg, rgba(235, 212, 172, 0.19) 188deg, transparent 218deg)',
        }}
      />
      <div
        className="absolute top-[36%] left-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(226, 198, 152, 0.14) 0%, transparent 72%)' }}
      />
    </>
  )
}

function MoonHaze() {
  return (
    <>
      <div
        className="absolute -top-16 right-[-4rem] h-96 w-96 rounded-full blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(140, 182, 232, 0.16) 0%, transparent 70%)' }}
      />
      <div
        className="absolute top-[42%] left-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(96, 144, 200, 0.13) 0%, transparent 72%)' }}
      />
    </>
  )
}

function AmbientCanvas({ theme }: { theme: AmbienceTheme }) {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const canvas = ref.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    let width = window.innerWidth
    let height = window.innerHeight
    let dpr = Math.min(window.devicePixelRatio || 1, 2)

    const resize = () => {
      width = window.innerWidth
      height = window.innerHeight
      dpr = Math.min(window.devicePixelRatio || 1, 2)
      canvas.width = Math.floor(width * dpr)
      canvas.height = Math.floor(height * dpr)
      canvas.style.width = `${width}px`
      canvas.style.height = `${height}px`
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }
    resize()
    window.addEventListener('resize', resize)

    const flakes = Array.from({ length: 74 }, (_, i) => {
      const layer = i % 3
      const r =
        layer === 0 ? 1.1 + Math.random() * 1.1 : layer === 1 ? 2.1 + Math.random() * 1.6 : 3.8 + Math.random() * 2.8
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r,
        layer,
        speedY: layer === 0 ? 10 + Math.random() * 9 : layer === 1 ? 18 + Math.random() * 13 : 26 + Math.random() * 16,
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
    })

    const motes = Array.from({ length: 38 }, () => ({
      x: width * (0.2 + Math.random() * 0.6),
      y: height * (0.08 + Math.random() * 0.78),
      r: 0.8 + Math.random() * 1.9,
      vx: (Math.random() - 0.5) * 6,
      vy: -3 - Math.random() * 6,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.16 + Math.random() * 0.32,
    }))

    const stars = Array.from({ length: 88 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height * 0.86,
      r: 0.65 + Math.random() * 1.55,
      baseAlpha: 0.22 + Math.random() * 0.58,
      twinkleSpeed: 0.35 + Math.random() * 0.75,
      phase: Math.random() * Math.PI * 2,
      warm: Math.random() > 0.78,
    }))

    let raf = 0
    let prev = performance.now()

    const renderFrame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - prev) / 1000))
      prev = now
      const t = now / 1000

      ctx.clearRect(0, 0, width, height)

      if (theme === 'snow') {
        for (const f of flakes) {
          if (!reduced) {
            f.y += f.speedY * dt
            if (f.y - f.r > height) {
              f.y = -f.r * 2
              f.x = Math.random() * width
            }
          }
          const drawX = f.x + Math.sin(t * f.swayFreq + f.phase) * f.swayAmp
          if (f.layer === 2) {
            const grad = ctx.createRadialGradient(drawX, f.y, 0, drawX, f.y, f.r)
            grad.addColorStop(0, `rgba(255, 255, 255, ${f.alpha})`)
            grad.addColorStop(1, 'rgba(255, 255, 255, 0)')
            ctx.fillStyle = grad
            ctx.beginPath()
            ctx.arc(drawX, f.y, f.r, 0, Math.PI * 2)
            ctx.fill()
          } else {
            ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha})`
            ctx.beginPath()
            ctx.arc(drawX, f.y, f.r, 0, Math.PI * 2)
            ctx.fill()
          }
        }
      } else if (theme === 'spotlight') {
        const cx = width / 2
        for (const m of motes) {
          if (!reduced) {
            m.x += (m.vx + Math.sin(t * 0.5 + m.phase) * 3) * dt
            m.y += m.vy * dt
            if (m.y < height * 0.05) {
              m.y = height * 0.85
              m.x = width * (0.22 + Math.random() * 0.56)
            }
            if (m.x < width * 0.1 || m.x > width * 0.9) m.vx *= -1
          }
          const distRatio = Math.abs(m.x - cx) / Math.max(width * 0.36, 1)
          const beamMask = Math.max(0, 1 - distRatio * distRatio)
          const pulse = 0.65 + 0.35 * Math.sin(t * 0.9 + m.phase)
          const a = m.alpha * beamMask * pulse
          if (a <= 0.01) continue
          ctx.fillStyle = `rgba(244, 224, 186, ${a})`
          ctx.beginPath()
          ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2)
          ctx.fill()
        }
      } else if (theme === 'ocean') {
        const layers = [
          {
            yRatio: 0.72,
            amp: 14,
            freq: 0.0055,
            speed: 0.34,
            fill: 'rgba(130, 174, 182, 0.24)',
            crest: 'rgba(255,255,255,0.28)',
          },
          {
            yRatio: 0.78,
            amp: 18,
            freq: 0.0044,
            speed: -0.26,
            fill: 'rgba(102, 152, 162, 0.28)',
            crest: 'rgba(255,255,255,0.34)',
          },
          {
            yRatio: 0.85,
            amp: 12,
            freq: 0.0068,
            speed: 0.22,
            fill: 'rgba(79, 128, 138, 0.26)',
            crest: 'rgba(255,255,255,0.22)',
          },
        ]
        const tideLift = Math.sin(t * 0.45) * 10
        for (const l of layers) {
          const baseY = height * l.yRatio + tideLift * 0.6
          ctx.beginPath()
          ctx.moveTo(0, height)
          for (let x = 0; x <= width; x += 8) {
            const y =
              baseY +
              Math.sin(x * l.freq + t * l.speed) * l.amp +
              Math.cos(x * l.freq * 0.55 - t * l.speed * 0.7) * (l.amp * 0.45)
            ctx.lineTo(x, y)
          }
          ctx.lineTo(width, height)
          ctx.closePath()
          ctx.fillStyle = l.fill
          ctx.fill()

          ctx.beginPath()
          for (let x = 0; x <= width; x += 8) {
            const y =
              baseY +
              Math.sin(x * l.freq + t * l.speed) * l.amp +
              Math.cos(x * l.freq * 0.55 - t * l.speed * 0.7) * (l.amp * 0.45)
            if (x === 0) ctx.moveTo(x, y)
            else ctx.lineTo(x, y)
          }
          ctx.strokeStyle = l.crest
          ctx.lineWidth = 1.25
          ctx.stroke()
        }
      } else if (theme === 'night') {
        for (const s of stars) {
          const twinkle = reduced ? 1 : 0.58 + 0.42 * Math.sin(t * s.twinkleSpeed + s.phase)
          const a = s.baseAlpha * twinkle
          ctx.fillStyle = s.warm ? `rgba(244, 232, 206, ${a})` : `rgba(216, 232, 250, ${a})`
          ctx.beginPath()
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2)
          ctx.fill()
        }
      }

      if (!reduced) {
        raf = requestAnimationFrame(loop)
      }
    }

    const loop = (now: number) => {
      if (document.hidden) {
        prev = now
        raf = requestAnimationFrame(loop)
        return
      }
      renderFrame(now)
    }

    renderFrame(performance.now())
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', resize)
    }
  }, [theme])

  return <canvas ref={ref} className="absolute inset-0 block size-full" />
}
