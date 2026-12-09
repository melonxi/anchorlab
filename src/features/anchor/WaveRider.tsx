import { useEffect, useRef, useState } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import { enableAudio, playBreathCue, playSoftChime } from '../../audio/synth'
import { getAmbience } from '../../domain/ambience'
import { ANXIETY_SCALE } from '../../domain/catalogs'
import { breathingCycle, type BreathPhase } from '../../domain/breathing'
import type { AppSettings, OutcomeResult } from '../../domain/types'
import { db } from '../../storage/db'
import { Button, Feedback, OutcomePicker, clock, inputClass, useAction } from '../../ui/primitives'

type AcutePattern = 'calm-4364' | 'calm-555' | 'sigh'

const PHASE_COPY: Record<AcutePattern, Partial<Record<BreathPhase, { main: string; cue: string }>>> = {
  'calm-4364': {
    inhale: { main: '慢吸', cue: '沉到腹部' },
    hold: { main: '轻停', cue: '柔和停顿' },
    exhale: { main: '长呼', cue: '松开肩膀' },
    rest: { main: '休息', cue: '自然放松' },
  },
  'calm-555': {
    inhale: { main: '慢吸', cue: '吸满 5 秒' },
    hold: { main: '轻停', cue: '稳稳停住' },
    exhale: { main: '慢呼', cue: '缓缓呼空' },
    rest: { main: '自然呼吸', cue: '两口自然呼吸' },
  },
  sigh: {
    inhale: { main: '慢吸', cue: '先吸八分满' },
    inhale2: { main: '再补吸', cue: '轻轻吸满' },
    exhale: { main: '长呼', cue: '顺气松肩' },
  },
}

const easeInOutSine = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t)))

export function WaveRider({
  settings,
  onSwitchGrounding,
  onDone,
}: {
  settings: AppSettings
  onSwitchGrounding: () => void
  onDone: () => void
}) {
  const [stage, setStage] = useState<'active' | 'reflect'>('active')
  const [pattern, setPattern] = useState<AcutePattern>('calm-4364')
  const [startWall] = useState(() => Date.now())
  const [endTime, setEndTime] = useState<number | null>(null)
  const [sound, setSound] = useState(false)

  const [elapsed, setElapsed] = useState(0)
  const [cycleElapsed, setCycleElapsed] = useState(0)

  const startPerfRef = useRef(performance.now())
  const cycleOriginPerfRef = useRef(performance.now())
  const soundEnabledRef = useRef(false)
  const prevPhaseRef = useRef<BreathPhase | null>(null)
  const patternRef = useRef<AcutePattern>(pattern)

  // Honest optional 0–10 ending level (never fabricated!)
  const [endLevel, setEndLevel] = useState<number | undefined>(undefined)
  const [prediction, setPrediction] = useState('')
  const [outcome, setOutcome] = useState<OutcomeResult>()

  const cfg = getAmbience(settings.ambience)
  const action = useAction()

  soundEnabledRef.current = sound && settings.soundEnabled
  patternRef.current = pattern

  useEffect(() => {
    if (stage !== 'active') return
    let raf = 0

    const tick = (now: number) => {
      const totalSec = Math.max(0, (now - startPerfRef.current) / 1000)
      const cSec = Math.max(0, (now - cycleOriginPerfRef.current) / 1000)
      const current = breathingCycle(cSec, patternRef.current)

      if (prevPhaseRef.current !== current.phase) {
        prevPhaseRef.current = current.phase
        if (current.phase !== 'rest') {
          playBreathCue(current.phase, soundEnabledRef.current)
        }
      }

      setElapsed(totalSec)
      setCycleElapsed(cSec)
      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [stage])

  const phase = breathingCycle(cycleElapsed, pattern)
  const duration = endTime !== null ? Math.max(1, Math.round((endTime - startWall) / 1000)) : Math.floor(elapsed)
  const showRingAndTimer = pattern === 'calm-4364' || pattern === 'calm-555'

  const eased = easeInOutSine(phase.phaseProgress)
  const scale =
    pattern === 'sigh'
      ? phase.phase === 'inhale'
        ? 1 + eased * 0.15
        : phase.phase === 'inhale2'
          ? 1.15 + eased * 0.11
          : 1.26 - eased * 0.26
      : phase.phase === 'inhale'
        ? 1 + eased * 0.24
        : phase.phase === 'hold'
          ? 1.24
          : phase.phase === 'exhale'
            ? 1.24 - eased * 0.24
            : 1

  const copy = PHASE_COPY[pattern][phase.phase] ?? { main: '呼吸', cue: '' }
  const phaseSec = Math.max(1, Math.ceil(phase.remainingInPhaseSec))
  const ringRadius = 82
  const ringCircumference = 2 * Math.PI * ringRadius
  const ringFill =
    phase.phase === 'inhale'
      ? phase.phaseProgress
      : phase.phase === 'hold'
        ? 1
        : phase.phase === 'exhale'
          ? 1 - phase.phaseProgress
          : 0
  const ringOffset = ringCircumference * (1 - ringFill)

  async function saveAndClose() {
    const samples = endLevel !== undefined ? [{ offsetSec: duration, level: endLevel }] : []
    const ok = await action.run(() =>
      db.waveSessions.add({
        id: crypto.randomUUID(),
        createdAt: startWall,
        durationSec: duration,
        samples,
        endLevel,
        prediction: prediction.trim() || undefined,
        outcomeResult: prediction.trim() ? outcome : undefined,
      }),
    )
    if (ok) onDone()
  }

  if (stage === 'active') {
    return (
      <div className="flex min-h-[calc(100dvh-3.5rem)] w-full flex-col items-center justify-between pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        {/* Exact same vertical slot as HomeView's orb for zero jump on entry */}
        <div className="flex h-[52dvh] min-h-[260px] w-full items-center justify-center">
          <div className="relative flex items-center justify-center">
            <span
              aria-hidden="true"
              className="pointer-events-none absolute size-64 rounded-full blur-md opacity-60 will-change-transform"
              style={{ background: cfg.haloOuter, transform: `scale(${scale * 1.06})` }}
            />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute size-52 rounded-full opacity-70 will-change-transform"
              style={{ background: cfg.haloInner, transform: `scale(${scale * 1.03})` }}
            />
            <div
              className="relative z-10 flex size-44 flex-col items-center justify-center rounded-full text-white ring-1 ring-white/25 will-change-transform"
              style={{ background: cfg.orbBg, boxShadow: cfg.orbShadow, transform: `scale(${scale})` }}
            >
              {showRingAndTimer && (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 176 176"
                  className="pointer-events-none absolute inset-0 size-full -rotate-90"
                >
                  <circle
                    cx="88"
                    cy="88"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.14)"
                    strokeWidth="2"
                  />
                  <circle
                    cx="88"
                    cy="88"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.58)"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
              )}
              <span className="text-2xl font-medium tracking-wider">{copy.main}</span>
              {showRingAndTimer && (
                <span aria-live="off" className="tabular mt-1 text-lg font-light tracking-wide text-white/95">
                  {phaseSec}s
                </span>
              )}
              {copy.cue && (
                <span className={`${showRingAndTimer ? 'mt-0.5' : 'mt-1'} text-[11px] text-white/75`}>
                  {copy.cue}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex w-full max-w-xs flex-col items-center gap-4">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <div
              role="group"
              aria-label="呼吸方式"
              className={`inline-flex rounded-full border p-0.5 text-xs backdrop-blur-md ${
                cfg.dark ? 'border-white/15 bg-white/8' : 'border-line bg-card/80'
              }`}
            >
              {(
                [
                  ['calm-4364', '长呼气'],
                  ['calm-555', '平静5-5-5'],
                  ['sigh', '生理叹息'],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={pattern === key}
                  onClick={() => {
                    if (pattern !== key) {
                      setPattern(key)
                      patternRef.current = key
                      cycleOriginPerfRef.current = performance.now()
                      prevPhaseRef.current = null
                      setCycleElapsed(0)
                    }
                  }}
                  className={`min-h-8 rounded-full px-2.5 font-medium transition-colors ${
                    pattern === key
                      ? cfg.dark
                        ? 'bg-white/18 text-white'
                        : 'bg-sage-light text-sage'
                      : cfg.dark
                        ? 'text-white/65 hover:text-white'
                        : 'text-muted hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <span className={`tabular text-xs ${cfg.dark ? 'text-white/65' : 'text-muted'}`}>{clock(elapsed)}</span>

            {settings.soundEnabled && (
              <button
                type="button"
                aria-pressed={sound}
                aria-label={sound ? '关闭提示音' : '开启提示音'}
                onClick={() => {
                  const next = !sound
                  if (next) {
                    enableAudio()
                    playSoftChime(true)
                  }
                  setSound(next)
                }}
                className={`inline-flex size-8 items-center justify-center rounded-full transition-colors ${
                  cfg.dark ? 'text-white/70 hover:bg-white/10 hover:text-white' : 'text-muted hover:bg-sage-light hover:text-sage'
                }`}
              >
                {sound ? <Volume2 size={16} /> : <VolumeX size={16} />}
              </button>
            )}
          </div>

          <div className="flex w-full flex-col gap-2">
            <button
              type="button"
              onClick={() => {
                setEndTime(Date.now())
                setStage('reflect')
              }}
              className={`min-h-11 w-full rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                cfg.dark
                  ? 'border border-white/18 bg-white/14 text-white backdrop-blur-md hover:bg-white/22'
                  : 'bg-sage text-white hover:bg-[#3d5e52]'
              }`}
            >
              结束这次练习
            </button>
            <button
              type="button"
              onClick={onSwitchGrounding}
              className={`min-h-11 w-full rounded-xl px-4 py-2.5 text-sm font-medium transition-colors ${
                cfg.dark ? 'text-white/65 hover:bg-white/8 hover:text-white' : 'text-muted hover:bg-sage-light'
              }`}
            >
              换 5-4-3-2-1 感官着陆
            </button>
            <p className={`pt-1 text-center text-[11px] leading-4 ${cfg.dark ? 'text-white/45' : 'text-muted/75'}`}>
              若出现新发、剧烈或不同寻常的胸痛、呼吸困难等不适，请先就医。
            </p>
          </div>
        </div>
      </div>
    )
  }

  // Reflect card adapts smoothly to dark mindscapes (never blinding white on Spotlight/Night!)
  const reflectCardClass = cfg.dark
    ? 'border-white/14 bg-[#1a1f24]/92 text-white backdrop-blur-md'
    : 'border-line bg-card/95 text-ink backdrop-blur-md'
  const mutedText = cfg.dark ? 'text-white/65' : 'text-muted'

  return (
    <div className="flex min-h-[calc(100dvh-6rem)] w-full flex-col justify-center">
      <div className={`w-full space-y-5 rounded-3xl border p-6 ${reflectCardClass}`}>
        <div className="space-y-1 text-center">
          <h2 className="text-2xl font-semibold">先到这里</h2>
          <p className={`tabular text-xs ${mutedText}`}>刚才呼吸了 {clock(duration)}</p>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className={mutedText}>现在焦虑刻度（选填 · 0–10）</span>
            {endLevel !== undefined && (
              <span className="font-semibold" style={{ color: cfg.accentText }}>
                {endLevel} · {ANXIETY_SCALE[endLevel].label}
              </span>
            )}
          </div>
          <div className="grid grid-cols-6 gap-1.5 min-[420px]:grid-cols-11">
            {Array.from({ length: 11 }, (_, i) => {
              const active = endLevel === i
              return (
                <button
                  key={i}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setEndLevel(active ? undefined : i)}
                  className={`min-h-10 rounded-lg border text-sm font-semibold transition-colors ${
                    active
                      ? cfg.dark
                        ? 'border-white/40 bg-white/25 text-white'
                        : 'border-sage bg-sage text-white'
                      : cfg.dark
                        ? 'border-white/12 bg-white/6 text-white/75 hover:bg-white/14'
                        : 'border-line bg-canvas text-muted hover:bg-sage-light'
                  }`}
                >
                  {i}
                </button>
              )
            })}
          </div>
        </div>

        <details
          className={`rounded-2xl border px-3.5 py-2.5 ${
            cfg.dark ? 'border-white/12 bg-white/6' : 'border-line bg-canvas/60'
          }`}
        >
          <summary className={`text-xs font-medium ${mutedText}`}>记录刚才担心的事（选填）</summary>
          <div className="mt-3 space-y-3">
            <input
              className={
                cfg.dark
                  ? 'w-full min-w-0 rounded-xl border border-white/15 bg-black/25 px-3.5 py-3 text-sm text-white placeholder:text-white/40'
                  : inputClass
              }
              aria-label="刚才最担心什么"
              placeholder="一句就好…"
              maxLength={300}
              value={prediction}
              onChange={e => setPrediction(e.target.value)}
            />
            {prediction.trim() && <OutcomePicker value={outcome} onChange={setOutcome} />}
          </div>
        </details>

        <Feedback message={action.error} />

        <div className="flex flex-col gap-2">
          {cfg.dark ? (
            <button
              type="button"
              disabled={action.busy}
              onClick={() => void saveAndClose()}
              className="min-h-11 w-full rounded-xl border border-white/18 bg-white/16 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/24 disabled:opacity-50"
            >
              记下这次，回首页
            </button>
          ) : (
            <Button className="w-full" disabled={action.busy} onClick={() => void saveAndClose()}>
              记下这次，回首页
            </Button>
          )}
          <button
            type="button"
            disabled={action.busy}
            onClick={onDone}
            className={`min-h-11 w-full rounded-xl px-4 py-2.5 text-sm font-medium transition-colors ${
              cfg.dark ? 'text-white/65 hover:bg-white/8 hover:text-white' : 'text-muted hover:bg-sage-light'
            }`}
          >
            不记了，直接回首页
          </button>
        </div>
      </div>
    </div>
  )
}
