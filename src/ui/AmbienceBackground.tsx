import { useEffect, useRef } from 'react'
import { motion, MotionConfig } from 'motion/react'
import { getAmbience } from '../domain/ambience'
import type { AmbienceTheme } from '../domain/types'

export function AmbienceBackground({ theme }: { theme: AmbienceTheme }) {
  const cfg = getAmbience(theme)

  return (
    <MotionConfig reducedMotion="user">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden transition-all duration-700"
        style={{ background: cfg.bg }}
      >
        {theme === 'mist' && <MistScatterGlow />}
        {theme === 'spotlight' && <SpotlightCone />}
        {theme === 'night' && <MoonHaze />}
        <AmbientCanvas key={theme} theme={theme} />
      </div>
    </MotionConfig>
  )
}

function MistScatterGlow() {
  return (
    <>
      {/* Soft backlit morning sun scattering through upper mist */}
      <motion.div
        className="absolute -top-24 left-1/2 h-[34rem] w-[36rem] -translate-x-1/2 rounded-full blur-3xl"
        style={{
          background:
            'radial-gradient(circle at 50% 38%, rgba(255, 253, 244, 0.88) 0%, rgba(250, 247, 236, 0.42) 45%, transparent 74%)',
        }}
        animate={{ scale: [0.96, 1.08, 0.96], opacity: [0.75, 1, 0.75] }}
        transition={{ duration: 12, repeat: Infinity, ease: 'easeInOut' }}
      />
      {/* Gentle diagonal Tyndall-like morning light veil */}
      <motion.div
        className="absolute -top-12 left-1/2 h-[76vh] w-[min(150vw,48rem)] -translate-x-1/2 blur-3xl"
        style={{
          background:
            'conic-gradient(from 180deg at 46% 0%, transparent 136deg, rgba(255, 252, 242, 0.46) 168deg, rgba(255, 254, 248, 0.62) 180deg, rgba(226, 239, 231, 0.34) 196deg, transparent 226deg)',
        }}
        animate={{ opacity: [0.62, 0.95, 0.62], scaleX: [0.96, 1.05, 0.96] }}
        transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
      />
    </>
  )
}

function SpotlightCone() {
  return (
    <>
      <motion.div
        className="absolute -top-16 left-1/2 h-[88vh] w-[min(140vw,46rem)] -translate-x-1/2 blur-2xl"
        style={{
          background:
            'conic-gradient(from 180deg at 50% 0%, transparent 142deg, rgba(235, 212, 172, 0.19) 172deg, rgba(244, 228, 198, 0.24) 180deg, rgba(235, 212, 172, 0.19) 188deg, transparent 218deg)',
        }}
        animate={{ opacity: [0.76, 1, 0.76], scaleX: [0.97, 1.04, 0.97] }}
        transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute top-[36%] left-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(226, 198, 152, 0.14) 0%, transparent 72%)' }}
        animate={{ opacity: [0.55, 0.95, 0.55], scale: [0.95, 1.08, 0.95] }}
        transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
      />
    </>
  )
}

function MoonHaze() {
  return (
    <>
      <motion.div
        className="absolute -top-16 right-[-4rem] h-96 w-96 rounded-full blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(140, 182, 232, 0.16) 0%, transparent 70%)' }}
        animate={{ opacity: [0.65, 1, 0.65], scale: [1, 1.06, 1] }}
        transition={{ duration: 14, repeat: Infinity, ease: 'easeInOut' }}
      />
      <motion.div
        className="absolute top-[42%] left-1/2 h-80 w-80 -translate-x-1/2 -translate-y-1/2 rounded-full blur-3xl"
        style={{ background: 'radial-gradient(circle, rgba(96, 144, 200, 0.13) 0%, transparent 72%)' }}
        animate={{ opacity: [0.5, 0.85, 0.5], scale: [0.96, 1.07, 0.96] }}
        transition={{ duration: 10, repeat: Infinity, ease: 'easeInOut' }}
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

    // Layered horizontal morning mist plumes (warm sunlit pearl + cool sage shadow)
    const mistPuffs = Array.from({ length: 16 }, (_, i) => {
      const layer = i % 3 // 0: distant sage mist, 1: mid luminous veil, 2: foreground drifting vapor
      const baseR = layer === 0 ? 170 + Math.random() * 90 : layer === 1 ? 140 + Math.random() * 80 : 120 + Math.random() * 75
      const dir = layer === 1 ? -1 : 1
      return {
        x: Math.random() * (width + baseR * 2) - baseR,
        y: height * (layer === 0 ? 0.16 + Math.random() * 0.42 : layer === 1 ? 0.34 + Math.random() * 0.44 : 0.52 + Math.random() * 0.42),
        r: baseR,
        stretchX: 1.55 + Math.random() * 0.65,
        stretchY: 0.72 + Math.random() * 0.25,
        vx: dir * (layer === 0 ? 5 + Math.random() * 4 : layer === 1 ? 8 + Math.random() * 6 : 12 + Math.random() * 7),
        bobAmp: 6 + Math.random() * 10,
        bobFreq: 0.18 + Math.random() * 0.16,
        phase: Math.random() * Math.PI * 2,
        warm: layer !== 0 || Math.random() > 0.55,
        alpha: layer === 0 ? 0.28 + Math.random() * 0.14 : layer === 1 ? 0.46 + Math.random() * 0.2 : 0.36 + Math.random() * 0.18,
      }
    })

    // Fine dew/vapor droplets catching scattered morning light
    const mistDroplets = Array.from({ length: 30 }, () => ({
      x: Math.random() * width,
      y: Math.random() * height * 0.85,
      r: 1 + Math.random() * 2.2,
      vx: 3 + Math.random() * 5,
      vy: -1.5 + Math.random() * 3,
      phase: Math.random() * Math.PI * 2,
      alpha: 0.22 + Math.random() * 0.34,
    }))

    const flakes = Array.from({ length: 74 }, (_, i) => {
      const layer = i % 3
      const r = layer === 0 ? 1.1 + Math.random() * 1.1 : layer === 1 ? 2.1 + Math.random() * 1.6 : 3.8 + Math.random() * 2.8
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r,
        layer,
        speedY: layer === 0 ? 10 + Math.random() * 9 : layer === 1 ? 18 + Math.random() * 13 : 26 + Math.random() * 16,
        swayAmp: layer === 0 ? 8 + Math.random() * 10 : 14 + Math.random() * 18,
        swayFreq: 0.35 + Math.random() * 0.45,
        phase: Math.random() * Math.PI * 2,
        alpha: layer === 0 ? 0.38 + Math.random() * 0.25 : layer === 1 ? 0.58 + Math.random() * 0.28 : 0.32 + Math.random() * 0.24,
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

      if (theme === 'mist') {
        for (const p of mistPuffs) {
          const spanX = p.r * p.stretchX
          if (!reduced) {
            p.x += p.vx * dt
            if (p.vx > 0 && p.x - spanX > width + 40) p.x = -spanX - 40
            if (p.vx < 0 && p.x + spanX < -40) p.x = width + spanX + 40
          }
          const drawY = p.y + Math.sin(t * p.bobFreq + p.phase) * p.bobAmp
          // Scatter brightening as mist passes near upper-center sunlit zone
          const distToCenter = Math.hypot((p.x - width * 0.5) / Math.max(width, 1), (drawY - height * 0.36) / Math.max(height, 1))
          const scatterBoost = Math.max(0, 1 - distToCenter * 1.25) * 0.18
          const breathe = 0.88 + 0.12 * Math.sin(t * 0.45 + p.phase)
          const a = Math.min(0.76, (p.alpha + scatterBoost) * breathe)

          ctx.save()
          ctx.translate(p.x, drawY)
          ctx.scale(p.stretchX, p.stretchY)
          const grad = ctx.createRadialGradient(0, 0, p.r * 0.08, 0, 0, p.r)
          if (p.warm) {
            grad.addColorStop(0, `rgba(255, 254, 249, ${a})`)
            grad.addColorStop(0.48, `rgba(248, 250, 246, ${a * 0.52})`)
            grad.addColorStop(1, 'rgba(248, 250, 246, 0)')
          } else {
            grad.addColorStop(0, `rgba(156, 189, 173, ${a})`)
            grad.addColorStop(0.52, `rgba(182, 208, 195, ${a * 0.44})`)
            grad.addColorStop(1, 'rgba(182, 208, 195, 0)')
          }
          ctx.fillStyle = grad
          ctx.beginPath()
          ctx.arc(0, 0, p.r, 0, Math.PI * 2)
          ctx.fill()
          ctx.restore()
        }

        for (const d of mistDroplets) {
          if (!reduced) {
            d.x += d.vx * dt
            d.y += (d.vy + Math.sin(t * 0.5 + d.phase) * 2) * dt
            if (d.x - d.r > width) d.x = -d.r
            if (d.y < -10) d.y = height * 0.85
            if (d.y > height * 0.9) d.y = 0
          }
          const pulse = 0.6 + 0.4 * Math.sin(t * 0.7 + d.phase)
          const grad = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, d.r * 2.2)
          grad.addColorStop(0, `rgba(255, 254, 248, ${d.alpha * pulse})`)
          grad.addColorStop(1, 'rgba(255, 254, 248, 0)')
          ctx.fillStyle = grad
          ctx.beginPath()
          ctx.arc(d.x, d.y, d.r * 2.2, 0, Math.PI * 2)
          ctx.fill()
        }
      } else if (theme === 'snow') {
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
          { yRatio: 0.72, amp: 14, freq: 0.0055, speed: 0.34, fill: 'rgba(130, 174, 182, 0.24)', crest: 'rgba(255,255,255,0.28)' },
          { yRatio: 0.78, amp: 18, freq: 0.0044, speed: -0.26, fill: 'rgba(102, 152, 162, 0.28)', crest: 'rgba(255,255,255,0.34)' },
          { yRatio: 0.85, amp: 12, freq: 0.0068, speed: 0.22, fill: 'rgba(79, 128, 138, 0.26)', crest: 'rgba(255,255,255,0.22)' },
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
