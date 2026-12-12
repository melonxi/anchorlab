import { useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, Pause, Play, RefreshCw, RotateCcw, SkipForward, Volume2, VolumeX } from 'lucide-react'
import { PMR_SEQUENCE, type PmrRegionId } from '../../domain/catalogs'
import {
  CLOSING_WAVE_SEC,
  evaluatePmrStep,
  getPmrSequence,
  INTRO_BREATH_COUNT,
  INTRO_BREATH_SEC,
  totalPmrDurationSec,
  type PmrMode,
  type PmrPhase,
} from '../../domain/pmr'
import { enableAudio, playBreathCue, playSoftChime } from '../../audio/synth'
import type { AppSettings } from '../../domain/types'
import { db } from '../../storage/db'
import { useAppStore } from '../../store/useAppStore'
import { Button, Card, Feedback, Subnav, TapScale, clock, useAction } from '../../ui/primitives'
import { MuscleActionDemo } from './MuscleActionDemo'

interface RegionVisual {
  id: PmrRegionId
  paths: readonly string[]
  anchors: readonly (readonly [number, number])[]
  overlayOnly?: boolean
}

/** Primary non-overlapping silhouette regions (always rendered as base figure) */
const BASE_REGIONS: readonly RegionVisual[] = [
  {
    id: 'forehead',
    paths: ['M 99 39 C 99 20, 141 20, 141 39 L 140 42 Q 120 44 100 42 Z'],
    anchors: [[120, 31]],
  },
  {
    id: 'eyes',
    paths: ['M 100 43 Q 120 45 140 43 L 139 54 Q 120 56 101 54 Z'],
    anchors: [
      [111, 49],
      [129, 49],
    ],
  },
  {
    id: 'jaw',
    paths: ['M 101 55 Q 120 57 139 55 C 138 66 132 73 127 76 L 113 76 C 108 73 102 66 101 55 Z'],
    anchors: [[120, 65]],
  },
  {
    id: 'neck',
    paths: ['M 113 77 L 127 77 L 129 89 Q 120 92 111 89 Z'],
    anchors: [[120, 83]],
  },
  {
    id: 'shoulders',
    paths: [
      'M 91 92 C 74 93 64 102 60 116 L 78 122 L 90 103 Z',
      'M 149 92 C 166 93 176 102 180 116 L 162 122 L 150 103 Z',
    ],
    anchors: [
      [74, 105],
      [166, 105],
    ],
  },
  {
    id: 'biceps',
    paths: [
      'M 60 118 L 78 123 L 69 167 C 66 171 58 171 53 166 Z',
      'M 180 118 L 162 123 L 171 167 C 174 171 182 171 187 166 Z',
    ],
    anchors: [
      [65, 144],
      [175, 144],
    ],
  },
  {
    id: 'fists',
    paths: [
      'M 52 169 C 49 180 43 199 39 213 C 35 224 41 232 49 231 C 55 230 58 223 60 214 L 68 175 C 67 171 56 168 52 169 Z',
      'M 188 169 C 191 180 197 199 201 213 C 205 224 199 232 191 231 C 185 230 182 223 180 214 L 172 175 C 173 171 184 168 188 169 Z',
    ],
    anchors: [
      [48, 212],
      [192, 212],
    ],
  },
  {
    id: 'chest',
    paths: ['M 92 92 Q 120 88 148 92 L 153 116 C 153 132 148 144 145 151 Q 120 154 95 151 C 92 144 87 132 87 116 Z'],
    anchors: [[120, 122]],
  },
  {
    id: 'stomach',
    paths: ['M 95 153 Q 120 156 145 153 L 147 186 C 147 193 146 199 144 203 Q 120 206 96 203 C 94 199 93 193 93 186 Z'],
    anchors: [[120, 179]],
  },
  {
    id: 'buttocks',
    paths: ['M 95 205 Q 120 208 145 205 C 149 212 150 219 148 225 Q 120 230 92 225 C 90 219 91 212 95 205 Z'],
    anchors: [
      [106, 216],
      [134, 216],
    ],
  },
  {
    id: 'thighs',
    paths: [
      'M 92 227 Q 105 231 117 229 L 114 297 C 113 303 107 306 101 306 C 95 306 91 301 90 295 L 88 238 C 88 232 90 228 92 227 Z',
      'M 148 227 Q 135 231 123 229 L 126 297 C 127 303 133 306 139 306 C 145 306 149 301 150 295 L 152 238 C 152 232 150 228 148 227 Z',
    ],
    anchors: [
      [102, 266],
      [138, 266],
    ],
  },
  {
    id: 'calves',
    paths: [
      'M 90 310 C 95 308 109 308 113 310 L 111 376 Q 101 378 91 376 Z',
      'M 150 310 C 145 308 131 308 127 310 L 129 376 Q 139 378 149 376 Z',
    ],
    anchors: [
      [101, 344],
      [139, 344],
    ],
  },
  {
    id: 'feet',
    paths: [
      'M 91 379 Q 101 381 111 379 L 113 394 C 113 400 102 402 92 401 C 83 400 79 396 81 390 C 83 385 88 383 91 379 Z',
      'M 149 379 Q 139 381 129 379 L 127 394 C 127 400 138 402 148 401 C 157 400 161 396 159 390 C 157 385 152 383 149 379 Z',
    ],
    anchors: [
      [97, 392],
      [143, 392],
    ],
  },
]

/** Posterior overlay regions (illuminated with a clean dashed contour when active) */
const POSTERIOR_OVERLAYS: readonly RegionVisual[] = [
  {
    id: 'triceps',
    overlayOnly: true,
    paths: [
      'M 57 120 L 66 122 L 59 170 C 55 171 51 168 51 162 Z',
      'M 183 120 L 174 122 L 181 170 C 185 171 189 168 189 162 Z',
    ],
    anchors: [
      [58, 146],
      [182, 146],
    ],
  },
  {
    id: 'shoulder_blades',
    overlayOnly: true,
    paths: [
      'M 94 100 C 102 98 112 103 114 114 L 111 139 C 103 140 94 132 92 119 Z',
      'M 146 100 C 138 98 128 103 126 114 L 129 139 C 137 140 146 132 148 119 Z',
    ],
    anchors: [
      [104, 119],
      [136, 119],
    ],
  },
  {
    id: 'lower_back',
    overlayOnly: true,
    paths: ['M 96 173 Q 120 170 144 173 L 146 199 Q 120 203 94 199 Z'],
    anchors: [[120, 187]],
  },
]

const ALL_VISUALS = [...BASE_REGIONS, ...POSTERIOR_OVERLAYS]
const REGION_BY_ID = Object.fromEntries(PMR_SEQUENCE.map(r => [r.id, r])) as Record<PmrRegionId, (typeof PMR_SEQUENCE)[number]>
const VISUAL_BY_ID = Object.fromEntries(ALL_VISUALS.map(r => [r.id, r])) as Record<PmrRegionId, RegionVisual>

function BodyMap({
  activeId,
  completedIds,
  phase,
  phaseProgress,
  waveProgress,
  compact = false,
  interactive,
  onSelect,
}: {
  activeId: PmrRegionId | null
  completedIds: ReadonlySet<PmrRegionId>
  phase: PmrPhase | 'idle' | 'wave'
  phaseProgress: number
  waveProgress?: number
  compact?: boolean
  interactive: boolean
  onSelect: (id: PmrRegionId) => void
}) {
  const activeVisual = activeId ? VISUAL_BY_ID[activeId] : null
  const activeMeta = activeId ? REGION_BY_ID[activeId] : null
  const ripple1 = phase === 'release' ? (phaseProgress * 2.6) % 1 : 0
  const ripple2 = phase === 'release' ? (phaseProgress * 2.6 + 0.5) % 1 : 0
  const tensePulse = phase === 'tense' ? 0.5 + 0.5 * Math.sin(phaseProgress * Math.PI * 4) : 0
  const waveY = waveProgress !== undefined ? 14 + waveProgress * 392 : -100

  return (
    <div className="relative flex justify-center">
      {activeMeta?.posterior && phase !== 'wave' && (
        <span className="pointer-events-none absolute top-0 right-1 rounded-full bg-earth-light/85 px-2.5 py-0.5 text-[11px] font-medium text-[#7b5230]">
          后侧肌群
        </span>
      )}
      <svg
        viewBox="0 0 240 416"
        role="group"
        aria-label="全身肌群交互图"
        className={`mx-auto w-auto select-none ${compact ? 'h-[228px] sm:h-[252px]' : 'h-[264px] sm:h-[296px]'}`}
      >
        <defs>
          <radialGradient id="pmr-tense-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#c98850" stopOpacity="0.5" />
            <stop offset="65%" stopColor="#c98850" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#c98850" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="pmr-release-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#4f7265" stopOpacity="0.34" />
            <stop offset="65%" stopColor="#6c9686" stopOpacity="0.12" />
            <stop offset="100%" stopColor="#6c9686" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="pmr-idle-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#5a7684" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#5a7684" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="pmr-wave-sweep" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4f7265" stopOpacity="0" />
            <stop offset="48%" stopColor="#689483" stopOpacity="0.45" />
            <stop offset="52%" stopColor="#e9f5ef" stopOpacity="0.65" />
            <stop offset="100%" stopColor="#4f7265" stopOpacity="0" />
          </linearGradient>
          <clipPath id="pmr-body-clip">
            {BASE_REGIONS.flatMap(r => r.paths.map((d, i) => <path key={`${r.id}-${i}`} d={d} />))}
          </clipPath>
        </defs>

        <ellipse cx="120" cy="405" rx="48" ry="6" fill="#d9d4c7" opacity="0.5" />

        {/* Glow & release ripples behind active region */}
        {activeVisual &&
          phase !== 'wave' &&
          activeVisual.anchors.map(([cx, cy], idx) => (
            <g key={`glow-${idx}`} className="pointer-events-none">
              <circle
                cx={cx}
                cy={cy}
                r={phase === 'tense' ? 36 + tensePulse * 8 : phase === 'release' ? 44 + phaseProgress * 14 : 32}
                fill={
                  phase === 'tense'
                    ? 'url(#pmr-tense-glow)'
                    : phase === 'release'
                      ? 'url(#pmr-release-glow)'
                      : 'url(#pmr-idle-glow)'
                }
              />
              {phase === 'release' && (
                <>
                  <circle
                    cx={cx}
                    cy={cy}
                    r={12 + ripple1 * 42}
                    fill="none"
                    stroke="#4f7265"
                    strokeWidth="1.5"
                    strokeOpacity={Math.max(0, (1 - ripple1) * 0.45)}
                  />
                  <circle
                    cx={cx}
                    cy={cy}
                    r={12 + ripple2 * 42}
                    fill="none"
                    stroke="#6f9988"
                    strokeWidth="1.2"
                    strokeOpacity={Math.max(0, (1 - ripple2) * 0.35)}
                  />
                </>
              )}
            </g>
          ))}

        {/* Base 13 front silhouette regions */}
        {BASE_REGIONS.map(r => {
          const isActive = activeId === r.id
          const isDone = completedIds.has(r.id)
          const meta = REGION_BY_ID[r.id]

          let fill = '#e5dfd3'
          let stroke = '#cfc8b8'
          let strokeWidth = 1.2
          let dashArray: string | undefined

          if (phase === 'wave') {
            fill = '#bdd4c8'
            stroke = '#7ea391'
          } else if (isActive && phase === 'tense') {
            fill = '#c98850'
            stroke = '#a46834'
            strokeWidth = 1.75
            if (meta.posterior) dashArray = '4 2.5'
          } else if (isActive && phase === 'release') {
            fill = '#598172'
            stroke = '#3e6255'
            strokeWidth = 1.65
            if (meta.posterior) dashArray = '4 2.5'
          } else if (isActive) {
            fill = '#8ba99c'
            stroke = '#4f7265'
            strokeWidth = 1.6
            if (meta.posterior) dashArray = '4 2.5'
          } else if (isDone) {
            fill = '#c2d7cc'
            stroke = '#7fa392'
            strokeWidth = 1.25
          }

          return (
            <g
              key={r.id}
              role={interactive ? 'button' : undefined}
              tabIndex={interactive ? 0 : undefined}
              aria-label={`${meta.region}${isActive ? '（当前）' : isDone ? '（已放松）' : ''}`}
              aria-pressed={interactive ? isActive : undefined}
              onClick={() => interactive && onSelect(r.id)}
              onKeyDown={e => {
                if (interactive && (e.key === 'Enter' || e.key === ' ')) {
                  e.preventDefault()
                  onSelect(r.id)
                }
              }}
              className={interactive ? 'cursor-pointer outline-none focus-visible:opacity-90' : undefined}
            >
              {r.paths.map((d, idx) => (
                <path
                  key={idx}
                  d={d}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={strokeWidth}
                  strokeDasharray={dashArray}
                  strokeLinejoin="round"
                  style={{ transition: 'fill 360ms ease, stroke 360ms ease' }}
                />
              ))}
            </g>
          )
        })}

        {/* Posterior overlays (triceps, shoulder blades, lower back) shown when active or completed */}
        {POSTERIOR_OVERLAYS.map(r => {
          const isActive = activeId === r.id
          const isDone = completedIds.has(r.id)
          if (!isActive && !isDone) return null
          if (phase === 'wave') return null

          const fill =
            isActive && phase === 'tense'
              ? 'rgba(201, 136, 80, 0.88)'
              : isActive && phase === 'release'
                ? 'rgba(89, 129, 114, 0.88)'
                : isActive
                  ? 'rgba(139, 169, 156, 0.85)'
                  : 'rgba(127, 163, 146, 0.35)'

          const stroke =
            isActive && phase === 'tense'
              ? '#965d2b'
              : isActive
                ? '#3e6255'
                : '#7fa392'

          return (
            <g key={`overlay-${r.id}`} className="pointer-events-none">
              {r.paths.map((d, idx) => (
                <path
                  key={idx}
                  d={d}
                  fill={fill}
                  stroke={stroke}
                  strokeWidth={isActive ? 1.6 : 1}
                  strokeDasharray="4 2.5"
                  strokeLinejoin="round"
                  style={{ transition: 'fill 360ms ease, stroke 360ms ease' }}
                />
              ))}
            </g>
          )
        })}

        {/* Symmetrical completed dots on relaxed base regions */}
        {phase !== 'wave' &&
          BASE_REGIONS.map(r => {
            if (!completedIds.has(r.id) || activeId === r.id) return null
            return r.anchors.map(([cx, cy], idx) => (
              <circle
                key={`done-${r.id}-${idx}`}
                cx={cx}
                cy={cy}
                r="2.6"
                fill="#4f7265"
                opacity="0.58"
                className="pointer-events-none"
              />
            ))
          })}

        {/* Head-to-toe closing relaxation wave sweep (clipped cleanly to body silhouette) */}
        {phase === 'wave' && (
          <g clipPath="url(#pmr-body-clip)" className="pointer-events-none">
            <rect x="20" y={waveY - 58} width="200" height="116" fill="url(#pmr-wave-sweep)" />
          </g>
        )}
      </svg>
    </div>
  )
}

type Stage = 'ready' | 'intro' | 'active' | 'scan' | 'wave' | 'reflect' | 'done'

export function PmrBodyView({
  settings,
  darkAtmosphere = false,
}: {
  settings: AppSettings
  darkAtmosphere?: boolean
}) {
  const setImmersive = useAppStore(s => s.setImmersive)
  const [mode, setMode] = useState<PmrMode>('active')
  const [stage, setStage] = useState<Stage>('ready')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const [singleOnly, setSingleOnly] = useState(false)
  const [returnToScan, setReturnToScan] = useState(false)
  const [paused, setPaused] = useState(false)
  const [sound, setSound] = useState(false)
  const [completedIds, setCompletedIds] = useState<Set<PmrRegionId>>(() => new Set())
  const [stepElapsed, setStepElapsed] = useState(0)
  const [introElapsed, setIntroElapsed] = useState(0)
  const [waveElapsed, setWaveElapsed] = useState(0)

  const [before, setBefore] = useState<number>()
  const [after, setAfter] = useState<number>()
  const [startedWall, setStartedWall] = useState(0)
  const [totalActiveSec, setTotalActiveSec] = useState(0)

  const action = useAction()
  const sequence = getPmrSequence(mode)
  const safeIndex = Math.min(selectedIndex, sequence.length - 1)
  const activeRegion = sequence[safeIndex]

  // 60fps monotonic refs
  const lastFrameRef = useRef<number | null>(null)
  const stepElapsedRef = useRef(0)
  const introElapsedRef = useRef(0)
  const waveElapsedRef = useRef(0)
  const totalSecRef = useRef(0)
  const indexRef = useRef(safeIndex)
  const modeRef = useRef<PmrMode>(mode)
  const singleRef = useRef(singleOnly)
  const returnToScanRef = useRef(returnToScan)
  const soundEnabledRef = useRef(false)
  const prevCueKeyRef = useRef<string | null>(null)

  indexRef.current = safeIndex
  modeRef.current = mode
  singleRef.current = singleOnly
  returnToScanRef.current = returnToScan
  soundEnabledRef.current = sound && settings.soundEnabled

  const isImmersiveStage = stage === 'intro' || stage === 'active' || stage === 'scan' || stage === 'wave'

  useEffect(() => {
    setImmersive(isImmersiveStage)
    window.scrollTo(0, 0)
    return () => setImmersive(false)
  }, [isImmersiveStage, stage, setImmersive])

  // Opening 3 abdominal breaths (Bourne Ch. 4 Step 1)
  useEffect(() => {
    if (stage !== 'intro' || paused) {
      lastFrameRef.current = null
      return
    }
    let raf = 0
    const totalIntro = INTRO_BREATH_COUNT * INTRO_BREATH_SEC

    const tick = (now: number) => {
      if (lastFrameRef.current === null) lastFrameRef.current = now
      const dt = Math.min(0.1, Math.max(0, (now - lastFrameRef.current) / 1000))
      lastFrameRef.current = now
      introElapsedRef.current += dt
      totalSecRef.current += dt

      if (introElapsedRef.current >= totalIntro) {
        stepElapsedRef.current = 0
        prevCueKeyRef.current = null
        setStepElapsed(0)
        setStage('active')
        return
      }

      const breathIdx = Math.floor(introElapsedRef.current / INTRO_BREATH_SEC)
      const inBreath = introElapsedRef.current % INTRO_BREATH_SEC
      const bPhase = inBreath < 3 ? 'inhale' : 'exhale'
      const cueKey = `intro:${breathIdx}:${bPhase}`
      if (prevCueKeyRef.current !== cueKey) {
        prevCueKeyRef.current = cueKey
        playBreathCue(bPhase, soundEnabledRef.current)
      }

      setIntroElapsed(introElapsedRef.current)
      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [stage, paused])

  // Active 16-group (or 12-group passive) muscle loop
  useEffect(() => {
    if (stage !== 'active' || paused) {
      lastFrameRef.current = null
      return
    }
    let raf = 0

    const tick = (now: number) => {
      if (lastFrameRef.current === null) lastFrameRef.current = now
      const dt = Math.min(0.1, Math.max(0, (now - lastFrameRef.current) / 1000))
      lastFrameRef.current = now

      stepElapsedRef.current += dt
      totalSecRef.current += dt

      const seq = getPmrSequence(modeRef.current)
      const region = seq[Math.min(indexRef.current, seq.length - 1)]
      const state = evaluatePmrStep(stepElapsedRef.current, region, modeRef.current)

      if (state.completed) {
        const finishedId = region.id
        setCompletedIds(prev => {
          const next = new Set(prev)
          next.add(finishedId)
          return next
        })

        if (returnToScanRef.current) {
          returnToScanRef.current = false
          setReturnToScan(false)
          playSoftChime(soundEnabledRef.current)
          setStage('scan')
          return
        }

        if (singleRef.current) {
          setTotalActiveSec(Math.round(totalSecRef.current))
          playSoftChime(soundEnabledRef.current)
          setStage('reflect')
          return
        }

        if (indexRef.current >= seq.length - 1) {
          playSoftChime(soundEnabledRef.current)
          // Active PMR enters Bourne's residual tension body scan; Passive flows straight to head-to-toe wave
          if (modeRef.current === 'active') {
            setStage('scan')
          } else {
            waveElapsedRef.current = 0
            setWaveElapsed(0)
            setStage('wave')
          }
          return
        }

        const nextIdx = indexRef.current + 1
        indexRef.current = nextIdx
        stepElapsedRef.current = 0
        prevCueKeyRef.current = null
        setSelectedIndex(nextIdx)
        setStepElapsed(0)
        raf = requestAnimationFrame(tick)
        return
      }

      const cueKey = `active:${indexRef.current}:${state.phase}`
      if (prevCueKeyRef.current !== cueKey) {
        prevCueKeyRef.current = cueKey
        if (state.phase === 'tense') playBreathCue('inhale', soundEnabledRef.current)
        else if (state.phase === 'release') playBreathCue('exhale', soundEnabledRef.current)
      }

      setStepElapsed(stepElapsedRef.current)
      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [stage, paused])

  // Closing 15s Head-to-Toe Relaxation Wave (Bourne Ch. 4 Step 18)
  useEffect(() => {
    if (stage !== 'wave' || paused) {
      lastFrameRef.current = null
      return
    }
    let raf = 0

    const tick = (now: number) => {
      if (lastFrameRef.current === null) lastFrameRef.current = now
      const dt = Math.min(0.1, Math.max(0, (now - lastFrameRef.current) / 1000))
      lastFrameRef.current = now

      waveElapsedRef.current += dt
      totalSecRef.current += dt

      if (waveElapsedRef.current >= CLOSING_WAVE_SEC) {
        setTotalActiveSec(Math.round(totalSecRef.current))
        playSoftChime(soundEnabledRef.current)
        setStage('reflect')
        return
      }

      setWaveElapsed(waveElapsedRef.current)
      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [stage, paused])

  function startFullSession() {
    if (sound) enableAudio()
    setSelectedIndex(0)
    indexRef.current = 0
    setSingleOnly(false)
    singleRef.current = false
    setReturnToScan(false)
    returnToScanRef.current = false
    setCompletedIds(new Set())
    introElapsedRef.current = 0
    stepElapsedRef.current = 0
    waveElapsedRef.current = 0
    totalSecRef.current = 0
    prevCueKeyRef.current = null
    setIntroElapsed(0)
    setStepElapsed(0)
    setWaveElapsed(0)
    setPaused(false)
    setStartedWall(Date.now())
    setStage('intro')
  }

  function startSingleRegion(idx: number, backToScan = false) {
    if (sound) enableAudio()
    setSelectedIndex(idx)
    indexRef.current = idx
    setSingleOnly(!backToScan)
    singleRef.current = !backToScan
    setReturnToScan(backToScan)
    returnToScanRef.current = backToScan
    if (!backToScan) {
      setCompletedIds(new Set())
      totalSecRef.current = 0
      setStartedWall(Date.now())
    }
    stepElapsedRef.current = 0
    prevCueKeyRef.current = null
    setStepElapsed(0)
    setPaused(false)
    setStage('active')
  }

  function jumpToRegionById(id: PmrRegionId) {
    const idx = sequence.findIndex(r => r.id === id)
    if (idx === -1) return
    if (stage === 'scan') {
      startSingleRegion(idx, true)
      return
    }
    if (stage === 'active') {
      indexRef.current = idx
      stepElapsedRef.current = 0
      prevCueKeyRef.current = null
      setSelectedIndex(idx)
      setStepElapsed(0)
    } else {
      setSelectedIndex(idx)
    }
  }

  function repeatCurrentRegion() {
    stepElapsedRef.current = 0
    prevCueKeyRef.current = null
    setStepElapsed(0)
    setPaused(false)
  }

  function skipCurrent() {
    if (returnToScan) {
      setReturnToScan(false)
      returnToScanRef.current = false
      setStage('scan')
      return
    }
    if (singleOnly) {
      setTotalActiveSec(Math.max(1, Math.round(totalSecRef.current)))
      setStage('reflect')
      return
    }
    if (safeIndex >= sequence.length - 1) {
      if (mode === 'active') {
        setStage('scan')
      } else {
        waveElapsedRef.current = 0
        setWaveElapsed(0)
        setStage('wave')
      }
      return
    }
    const nextIdx = safeIndex + 1
    indexRef.current = nextIdx
    stepElapsedRef.current = 0
    prevCueKeyRef.current = null
    setSelectedIndex(nextIdx)
    setStepElapsed(0)
  }

  function finishEarly() {
    setTotalActiveSec(Math.max(1, Math.round(totalSecRef.current)))
    setStage('reflect')
  }

  function resetSession() {
    setCompletedIds(new Set())
    setBefore(undefined)
    setAfter(undefined)
    setSelectedIndex(0)
    setStage('ready')
  }

  async function saveSession() {
    const ok = await action.run(() =>
      db.baselineSessions.add({
        id: crypto.randomUUID(),
        createdAt: startedWall || Date.now(),
        type: 'pmr',
        durationSec: Math.max(1, totalActiveSec),
        preTension: before,
        postTension: after,
      }),
    )
    if (ok) setStage('done')
  }

  const toggleSound = () => {
    const next = !sound
    if (next) {
      enableAudio()
      playSoftChime(true)
    }
    setSound(next)
  }

  const cardSurface = 'bg-card/92 backdrop-blur-md text-ink'
  const topBtn = darkAtmosphere
    ? 'text-white/75 hover:bg-white/10 hover:text-white'
    : 'text-muted hover:bg-sage-light hover:text-ink'
  const topLabel = darkAtmosphere ? 'text-white/75' : 'text-muted'

  // 1. Opening 3 abdominal breaths
  if (stage === 'intro') {
    const breathIdx = Math.min(INTRO_BREATH_COUNT - 1, Math.floor(introElapsed / INTRO_BREATH_SEC))
    const inBreath = introElapsed % INTRO_BREATH_SEC
    const isInhale = inBreath < 3
    const bProgress = isInhale ? inBreath / 3 : (inBreath - 3) / 5
    const bRemain = Math.max(1, Math.ceil(isInhale ? 3 - inBreath : 8 - inBreath))

    return (
      <div className="flex min-h-[calc(100dvh-5rem)] flex-col justify-between gap-4 pb-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={finishEarly}
            className={`inline-flex min-h-10 items-center gap-1 rounded-xl px-2 text-sm transition-colors ${topBtn}`}
          >
            <ArrowLeft size={16} />
            退出
          </button>
          <span className={`text-xs font-medium ${topLabel}`}>
            开场准备 · 第 {breathIdx + 1} / {INTRO_BREATH_COUNT} 口深呼吸
          </span>
          {settings.soundEnabled ? (
            <button
              type="button"
              aria-pressed={sound}
              aria-label={sound ? '关闭提示音' : '开启提示音'}
              onClick={toggleSound}
              className={`grid size-10 place-items-center rounded-xl transition-colors ${topBtn}`}
            >
              {sound ? <Volume2 size={17} /> : <VolumeX size={17} />}
            </button>
          ) : (
            <span className="size-10" />
          )}
        </div>

        <Card className={`space-y-4 ${cardSurface}`}>
          <BodyMap
            activeId="stomach"
            completedIds={completedIds}
            phase={isInhale ? 'idle' : 'release'}
            phaseProgress={bProgress}
            interactive={false}
            onSelect={() => {}}
          />
          <div className="space-y-2 text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-light px-3.5 py-1 text-sm font-semibold text-sage">
              {isInhale ? '腹式慢吸' : '缓缓长呼'}
              <span className="tabular font-normal">{bRemain}s</span>
            </span>
            <p className="text-sm text-muted">
              {isInhale ? '轻轻吸气至腹部，让身体安稳靠在支撑面上' : '随着呼气，让全身紧绷开始往外流走'}
            </p>
          </div>
        </Card>

        <Button
          variant="ghost"
          className={`w-full ${darkAtmosphere ? 'text-white/75 hover:bg-white/10 hover:text-white' : 'text-muted'}`}
          onClick={() => {
            stepElapsedRef.current = 0
            prevCueKeyRef.current = null
            setStepElapsed(0)
            setStage('active')
          }}
        >
          跳过准备，直接开始
        </Button>
      </div>
    )
  }

  // 2. Active muscle group loop
  if (stage === 'active') {
    const stepState = evaluatePmrStep(stepElapsed, activeRegion, mode)
    const remainingWholeSec = Math.max(1, Math.ceil(stepState.remainingSec))
    const isTense = mode === 'active' && stepState.phase === 'tense'
    const fillPct = isTense ? stepState.phaseProgress * 100 : (1 - stepState.phaseProgress) * 100

    return (
      <div className="flex min-h-[calc(100dvh-5rem)] flex-col justify-between gap-4 pb-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={finishEarly}
            className={`inline-flex min-h-10 items-center gap-1 rounded-xl px-2 text-sm transition-colors ${topBtn}`}
          >
            <ArrowLeft size={16} />
            结束
          </button>

          <span className={`text-xs font-medium ${topLabel}`}>
            {returnToScan
              ? `补练 · ${activeRegion.region}`
              : singleOnly
                ? activeRegion.region
                : `${safeIndex + 1} / ${sequence.length} · ${activeRegion.region}`}
          </span>

          {settings.soundEnabled ? (
            <button
              type="button"
              aria-pressed={sound}
              aria-label={sound ? '关闭提示音' : '开启提示音'}
              onClick={toggleSound}
              className={`grid size-10 place-items-center rounded-xl transition-colors ${topBtn}`}
            >
              {sound ? <Volume2 size={17} /> : <VolumeX size={17} />}
            </button>
          ) : (
            <span className="size-10" />
          )}
        </div>

        <Card className={`space-y-4 ${cardSurface}`}>
          {mode === 'active' ? (
            <div className="grid grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] items-center gap-3">
              <BodyMap
                activeId={activeRegion.id}
                completedIds={completedIds}
                phase={stepState.phase}
                phaseProgress={stepState.phaseProgress}
                compact
                interactive
                onSelect={jumpToRegionById}
              />

              <div className="flex flex-col items-center space-y-3 text-center">
                <MuscleActionDemo
                  regionId={activeRegion.id}
                  phase={paused ? 'release' : stepState.phase}
                  phaseProgress={paused ? 1 : stepState.phaseProgress}
                />

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-sm font-semibold transition-colors ${
                    isTense ? 'bg-earth-light text-[#8b572a]' : 'bg-sage-light text-sage'
                  }`}
                >
                  {paused ? '已暂停' : isTense ? activeRegion.id === 'chest' ? '自然呼吸' : '轻轻收紧' : '松开'}
                  <span className="tabular font-normal">{remainingWholeSec}s</span>
                </span>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-canvas">
                  <div
                    className={`h-full rounded-full ${isTense ? 'bg-[#c98850]' : 'bg-sage'}`}
                    style={{ width: `${Math.min(100, Math.max(0, fillPct))}%` }}
                  />
                </div>

                <p aria-live="polite" className="text-sm text-ink">
                  {paused ? '松开肌肉，自然呼吸' : isTense ? activeRegion.cue : activeRegion.releaseCue}
                </p>

                {isTense && activeRegion.caution && (
                  <p className="text-[11px] leading-4 text-[#8b572a]">{activeRegion.caution}</p>
                )}
              </div>
            </div>
          ) : (
            <>
              <BodyMap
                activeId={activeRegion.id}
                completedIds={completedIds}
                phase={stepState.phase}
                phaseProgress={stepState.phaseProgress}
                interactive
                onSelect={jumpToRegionById}
              />

              <div className="space-y-2 text-center">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-light px-3.5 py-1 text-sm font-semibold text-sage">
                  感受放松
                  <span className="tabular font-normal">{remainingWholeSec}s</span>
                </span>
                <p className="text-sm font-medium text-ink">{activeRegion.passiveCue}</p>
                <div className="mx-auto h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-canvas">
                  <div
                    className="h-full rounded-full bg-sage"
                    style={{ width: `${Math.min(100, Math.max(0, fillPct))}%` }}
                  />
                </div>
              </div>
            </>
          )}

          {!singleOnly && !returnToScan && (
            <div className="flex flex-wrap items-center justify-center gap-1 pt-1" aria-label="全身进度">
              {sequence.map((item, idx) => {
                const done = completedIds.has(item.id)
                const current = idx === safeIndex
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-label={item.region}
                    onClick={() => jumpToRegionById(item.id)}
                    className={`h-2 rounded-full transition-all ${
                      current ? 'w-5 bg-sage' : done ? 'w-2 bg-[#92b4a4]' : 'w-1.5 bg-line'
                    }`}
                  />
                )
              })}
            </div>
          )}
        </Card>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <Button
            variant="secondary"
            className={`flex-1 ${darkAtmosphere ? 'border-white/15 bg-white/12 text-white hover:bg-white/20' : ''}`}
            onClick={() => setPaused(p => !p)}
          >
            {paused ? (
              <>
                <Play size={16} />
                继续
              </>
            ) : (
              <>
                <Pause size={16} />
                暂停
              </>
            )}
          </Button>
          {mode === 'active' && (
            <Button
              variant="ghost"
              className={darkAtmosphere ? 'text-white/80 hover:bg-white/10 hover:text-white' : ''}
              onClick={repeatCurrentRegion}
              title={activeRegion.suggestRepeat ? '再练一次这个部位' : '再练一轮'}
            >
              <RefreshCw size={15} />
              再练一轮
            </Button>
          )}
          <Button
            variant="ghost"
            className={darkAtmosphere ? 'text-white/80 hover:bg-white/10 hover:text-white' : ''}
            onClick={skipCurrent}
          >
            <SkipForward size={16} />
            {returnToScan ? '回扫描' : '跳过'}
          </Button>
        </div>
      </div>
    )
  }

  // 3. Residual tension body scan (Bourne Ch. 4 Step 17)
  if (stage === 'scan') {
    return (
      <div className="flex min-h-[calc(100dvh-5rem)] flex-col justify-between gap-4 pb-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={finishEarly}
            className={`inline-flex min-h-10 items-center gap-1 rounded-xl px-2 text-sm transition-colors ${topBtn}`}
          >
            <ArrowLeft size={16} />
            结束
          </button>
          <span className={`text-xs font-medium ${topLabel}`}>全身残留紧绷扫描</span>
          <span className="size-10" />
        </div>

        <Card className={`space-y-4 ${cardSurface}`}>
          <BodyMap
            activeId={null}
            completedIds={completedIds}
            phase="idle"
            phaseProgress={0}
            interactive
            onSelect={jumpToRegionById}
          />
          <div className="space-y-1.5 text-center">
            <h2 className="text-base font-semibold">静心扫描一遍全身</h2>
            <p className="text-xs leading-5 text-muted">
              若某个部位还有残留紧绷，点选人像或下方标签立刻加练一轮；如果都已放松，进入最后一步。
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-1.5">
            {PMR_SEQUENCE.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => startSingleRegion(idx, true)}
                className="rounded-full bg-canvas px-2.5 py-1 text-xs text-muted hover:bg-sage-light hover:text-sage"
              >
                {item.region}
              </button>
            ))}
          </div>
        </Card>

        <Button
          className="w-full"
          onClick={() => {
            waveElapsedRef.current = 0
            setWaveElapsed(0)
            setPaused(false)
            setStage('wave')
          }}
        >
          进入全身放松波（15s）
        </Button>
      </div>
    )
  }

  // 4. Closing Head-to-Toe Relaxation Wave (Bourne Ch. 4 Step 18)
  if (stage === 'wave') {
    const waveProgress = Math.min(1, waveElapsed / CLOSING_WAVE_SEC)
    const waveRemain = Math.max(1, Math.ceil(CLOSING_WAVE_SEC - waveElapsed))

    return (
      <div className="flex min-h-[calc(100dvh-5rem)] flex-col justify-between gap-4 pb-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={finishEarly}
            className={`inline-flex min-h-10 items-center gap-1 rounded-xl px-2 text-sm transition-colors ${topBtn}`}
          >
            <ArrowLeft size={16} />
            完成
          </button>
          <span className={`text-xs font-medium ${topLabel}`}>全身放松波 · {waveRemain}s</span>
          <span className="size-10" />
        </div>

        <Card className={`space-y-4 ${cardSurface}`}>
          <BodyMap
            activeId={null}
            completedIds={completedIds}
            phase="wave"
            phaseProgress={waveProgress}
            waveProgress={waveProgress}
            interactive={false}
            onSelect={() => {}}
          />
          <div className="space-y-1.5 text-center">
            <h2 className="text-base font-semibold text-sage">从头顶流向脚尖</h2>
            <p className="text-xs leading-5 text-muted">
              想象一股温柔的放松浪潮，从头顶缓缓漫过每一处肌群，一直流向脚尖。
            </p>
          </div>
        </Card>

        <Button
          variant="ghost"
          className={`w-full ${darkAtmosphere ? 'text-white/75 hover:bg-white/10 hover:text-white' : 'text-muted'}`}
          onClick={finishEarly}
        >
          结束并记录
        </Button>
      </div>
    )
  }

  // 5. Reflect & Save
  if (stage === 'reflect') {
    return (
      <Card className={`space-y-5 ${cardSurface}`}>
        <div className="space-y-1 text-center">
          <h2 className="text-lg font-semibold">练习结束</h2>
          <p className="text-xs text-muted">
            完成 {completedIds.size} 组肌群 · 用时 {clock(totalActiveSec)}
          </p>
        </div>

        <BodyMap
          activeId={null}
          completedIds={completedIds}
          phase="idle"
          phaseProgress={0}
          interactive={false}
          onSelect={() => {}}
        />

        <TapScale label="现在的紧绷度（选填）" value={after} onChange={v => setAfter(v === after ? undefined : v)} />

        <div className="flex gap-2">
          <Button className="flex-1" disabled={action.busy} onClick={() => void saveSession()}>
            保存记录
          </Button>
          <Button variant="ghost" disabled={action.busy} onClick={resetSession}>
            不保存
          </Button>
        </div>
        <Feedback message={action.error} />
      </Card>
    )
  }

  // 6. Done
  if (stage === 'done') {
    return (
      <Card className={`space-y-4 text-center ${cardSurface}`}>
        <div className="mx-auto grid size-12 place-items-center rounded-full bg-sage-light text-sage">
          <Check size={22} />
        </div>
        <div className="space-y-1">
          <h2 className="text-base font-semibold">已保存本次渐进放松</h2>

        </div>
        <Button
          variant="secondary"
          className="w-full"
          onClick={resetSession}
        >
          <RotateCcw size={15} />
          返回全身视图
        </Button>
      </Card>
    )
  }

  // Ready state
  const estMin = Math.round(totalPmrDurationSec(mode) / 60)

  return (
    <Card className={`space-y-4 ${cardSurface}`}>
      <Subnav
        label="放松方式"
        items={[
          ['active', '主动收放 · 16组'],
          ['passive', '被动放松 · 脚到头'],
        ]}
        selected={mode}
        onChange={v => {
          setMode(v as PmrMode)
          setSelectedIndex(0)
        }}
      />

      {mode === 'active' ? (
        <div className="grid grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] items-center gap-3">
          <BodyMap
            activeId={activeRegion.id}
            completedIds={completedIds}
            phase="idle"
            phaseProgress={0}
            compact
            interactive
            onSelect={jumpToRegionById}
          />
          <div className="flex flex-col items-center space-y-2.5 text-center">
            <MuscleActionDemo regionId={activeRegion.id} phase="idle" />
            <p className="text-sm font-semibold text-ink">
              {safeIndex + 1} / {sequence.length} · {activeRegion.region}
              {activeRegion.suggestRepeat && (
                <span className="ml-1 inline-block rounded-full bg-earth-light px-1.5 py-0.5 text-[10px] font-medium text-[#8b572a]">
                  可两轮
                </span>
              )}
            </p>
            <p className="tabular whitespace-nowrap text-xs text-muted">
              收紧 {activeRegion.tenseSec}s · 松开 {activeRegion.releaseSec}s
            </p>
          </div>
        </div>
      ) : (
        <>
          <BodyMap
            activeId={activeRegion.id}
            completedIds={completedIds}
            phase="idle"
            phaseProgress={0}
            interactive
            onSelect={jumpToRegionById}
          />
          <div className="rounded-2xl bg-canvas px-4 py-3 text-center">
            <p className="text-sm font-semibold text-ink">
              {safeIndex + 1} / {sequence.length} · {activeRegion.region}
            </p>
            <p className="mt-1 text-xs leading-5 text-muted">{activeRegion.passiveCue}</p>
          </div>
        </>
      )}

      <div className="flex flex-wrap justify-center gap-1.5">
        {sequence.map((item, idx) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={idx === safeIndex}
            onClick={() => setSelectedIndex(idx)}
            className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
              idx === safeIndex ? 'bg-sage-light text-sage' : 'bg-canvas text-muted hover:text-ink'
            }`}
          >
            {item.region}
          </button>
        ))}
      </div>

      <div className="flex gap-2">
        <Button className="flex-1" onClick={startFullSession}>
          全身练习 · {estMin} 分钟
        </Button>
        <Button variant="secondary" onClick={() => startSingleRegion(safeIndex, false)}>
          单练{activeRegion.region}
        </Button>
      </div>

      <details className="rounded-xl border border-line px-3 py-2 text-xs text-muted">
        <summary className="font-medium text-ink">练习准备</summary>
        <ul className="mt-2 list-disc space-y-1 pl-4 leading-5">
          <li>坐稳或躺下，让头和背部有支撑。</li>
          <li>保持自然呼吸，轻轻用力。跳过疼痛或受伤的部位。</li>
        </ul>
      </details>

      <div className="space-y-3 border-t border-line pt-3">
        <TapScale label="当前紧绷度（选填）" value={before} onChange={v => setBefore(v === before ? undefined : v)} />
        {settings.soundEnabled && (
          <label className="flex items-center gap-2 text-xs text-muted">
            <input
              type="checkbox"
              className="size-4 accent-sage"
              checked={sound}
              onChange={e => setSound(e.target.checked)}
            />
            切换动作时播放提示音
          </label>
        )}
      </div>
    </Card>
  )
}
