import { useEffect, useRef, useState } from 'react'
import { Volume2, VolumeX } from 'lucide-react'
import { enableAudio, playBreathCue, playSoftChime } from '../../audio/synth'
import { getAmbience } from '../../domain/ambience'
import { ANXIETY_SCALE } from '../../domain/catalogs'
import { breathingCycle, type BreathPhase } from '../../domain/breathing'
import type { AppSettings, OutcomeResult } from '../../domain/types'
import { db } from '../../storage/db'
import { Button, Feedback, OutcomePicker, clock, inputClass, useAction } from '../../ui/primitives'

type AcutePattern = 'exhale-46' | 'calm-4364' | 'calm-555' | 'sigh'

const PHASE_COPY: Record<AcutePattern, Partial<Record<BreathPhase, { main: string; cue: string }>>> = {
  'exhale-46': {
    inhale: { main: '吸气', cue: '按舒服的节奏' },
    exhale: { main: '呼气', cue: '放松双肩' },
  },
  'calm-4364': {
    inhale: { main: '慢吸', cue: '沉到腹部' },
    hold: { main: '轻停', cue: '柔和停顿' },
    exhale: { main: '长呼', cue: '松开肩膀' },
    rest: { main: '休息', cue: '自然放松' },
  },
  'calm-555': {
    inhale: { main: '慢吸', cue: '轻轻吸气' },
    hold: { main: '轻停', cue: '稳稳停住' },
    exhale: { main: '慢呼', cue: '缓缓呼气' },
    rest: { main: '自然呼吸', cue: '两口自然呼吸' },
  },
  sigh: {
    inhale: { main: '慢吸', cue: '轻轻吸气' },
    inhale2: { main: '再补吸', cue: '补一小口' },
    exhale: { main: '长呼', cue: '顺气松肩' },
  },
}

const easeInOutSine = (t: number) => 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, t)))

export function WaveRider({
  minutes,
  settings,
  onSwitchGrounding,
  onDone,
}: {
  minutes: number
  settings: AppSettings
  onSwitchGrounding: () => void
  onDone: () => void
}) {
  const [stage, setStage] = useState<'active' | 'reflect'>('active')
  const [pattern, setPattern] = useState<AcutePattern>('exhale-46')
  const [startWall] = useState(() => Date.now())
  const [paused, setPaused] = useState(false)
  const limit = minutes ? minutes * 60 : Infinity
  const [sound, setSound] = useState(false)

  const [elapsed, setElapsed] = useState(0)
  const [cycleElapsed, setCycleElapsed] = useState(0)

  const elapsedRef = useRef(0)
  const cycleStart = useRef(0)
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
    if (stage !== 'active' || paused) return
    let raf = 0
    const origin = performance.now() - elapsedRef.current * 1000
    const onHide = () => {
      if (document.hidden) setPaused(true)
    }
    document.addEventListener('visibilitychange', onHide)
    const tick = (now: number) => {
      const totalSec = Math.min(limit, Math.max(0, (now - origin) / 1000))
      if (totalSec >= limit) {
        setElapsed(limit)
        playSoftChime(soundEnabledRef.current)
        setStage('reflect')
        return
      }
      const cSec = Math.max(0, totalSec - cycleStart.current)
      const current = breathingCycle(cSec, patternRef.current)

      if (prevPhaseRef.current !== current.phase) {
        prevPhaseRef.current = current.phase
        if (current.phase !== 'rest') {
          playBreathCue(current.phase, soundEnabledRef.current)
        }
      }

      if (totalSec - elapsedRef.current >= 1 / 30) {
        elapsedRef.current = totalSec
        setElapsed(totalSec)
        setCycleElapsed(cSec)
      }
      raf = requestAnimationFrame(tick)
    }

    raf = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', onHide)
    }
  }, [stage, paused, limit])

  const phase = breathingCycle(cycleElapsed, pattern)
  const duration = Math.max(1, Math.round(elapsed))
  const showRingAndTimer = pattern !== 'sigh'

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
        <div className="flex h-[52dvh] min-h-[260px] w-full items-center justify-center">
          <div className="breathing relative flex items-center justify-center">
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
                  <circle cx="88" cy="88" r={ringRadius} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="2" />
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
              <span aria-live="polite" className="text-2xl font-medium tracking-wider">
                {paused ? '已暂停' : copy.main}
              </span>
              {showRingAndTimer && (
                <span aria-live="off" className="tabular mt-1 text-lg font-light tracking-wide text-white/95">
                  {phaseSec}s
                </span>
              )}
              {!paused && copy.cue && (
                <span className={`${showRingAndTimer ? 'mt-0.5' : 'mt-1'} text-xs text-white`}>{copy.cue}</span>
              )}
            </div>
          </div>
        </div>

        <div
          className={`flex w-full max-w-sm flex-col items-center gap-4 rounded-3xl p-4 backdrop-blur-lg ${cfg.dark ? 'bg-black/30' : 'bg-card/80'}`}
        >
          <div className="flex flex-wrap items-center justify-center gap-2">
            <label className={`duration ${cfg.dark ? 'bg-black/40 text-white' : 'text-ink'}`}>
              {{ 'exhale-46': '舒缓呼吸', 'calm-4364': '长呼气', 'calm-555': '等时呼吸', sigh: '生理叹息' }[pattern]} ▾
              <select
                aria-label="呼吸方式"
                value={pattern}
                onChange={(e) => {
                  const next = e.target.value as AcutePattern
                  setPattern(next)
                  patternRef.current = next
                  cycleStart.current = elapsedRef.current
                  prevPhaseRef.current = null
                  setCycleElapsed(0)
                }}
              >
                <option value="exhale-46">舒缓呼吸 · 吸 4 呼 6</option>
                <option value="calm-4364">长呼气 · 吸 4 停 3 呼 6 休 4</option>
                <option value="calm-555">等时呼吸 · 吸 5 停 5 呼 5 休 6</option>
                <option value="sigh">生理叹息 · 两吸一呼</option>
              </select>
            </label>
            <span className={`tabular text-sm ${cfg.dark ? 'text-white' : 'text-ink'}`}>
              {minutes ? '剩余 ' + clock(Math.ceil(limit - elapsed)) : clock(elapsed)}
            </span>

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
                className={`inline-flex size-11 items-center justify-center rounded-full transition-colors ${
                  cfg.dark
                    ? 'text-white/70 hover:bg-white/10 hover:text-white'
                    : 'text-muted hover:bg-sage-light hover:text-sage'
                }`}
              >
                {sound ? <Volume2 size={16} /> : <VolumeX size={16} />}
              </button>
            )}
          </div>

          <div className="grid w-full grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setPaused((p) => !p)}
              className={`min-h-11 rounded-xl border text-sm font-semibold ${cfg.dark ? 'border-white/30 text-white' : 'border-sage text-sage'}`}
            >
              {paused ? '继续' : '暂停'}
            </button>
            <button
              type="button"
              onClick={() => {
                setStage('reflect')
              }}
              className={`min-h-11 w-full rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                cfg.dark
                  ? 'border border-white/18 bg-white/14 text-white backdrop-blur-md hover:bg-white/22'
                  : 'bg-sage text-white hover:bg-[#3d5e52]'
              }`}
            >
              结束练习
            </button>
            <button
              type="button"
              onClick={onSwitchGrounding}
              className={`col-span-2 min-h-11 w-full rounded-xl px-4 py-2.5 text-sm font-medium transition-colors ${
                cfg.dark ? 'text-white/65 hover:bg-white/8 hover:text-white' : 'text-muted hover:bg-sage-light'
              }`}
            >
              切换到感官着陆
            </button>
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
          <h2 className="text-2xl font-semibold">练习结束</h2>
          <p className={`tabular text-xs ${mutedText}`}>练习时长 {clock(duration)}</p>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className={mutedText}>现在有多焦虑？（选填）</span>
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
              placeholder="刚才担心会发生什么？"
              maxLength={300}
              value={prediction}
              onChange={(e) => setPrediction(e.target.value)}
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
              保存记录
            </button>
          ) : (
            <Button className="w-full" disabled={action.busy} onClick={() => void saveAndClose()}>
              保存记录
            </Button>
          )}
          <button
            type="button"
            disabled={action.busy}
            onClick={onDone}
            className={`col-span-2 min-h-11 w-full rounded-xl px-4 py-2.5 text-sm font-medium transition-colors ${
              cfg.dark ? 'text-white/65 hover:bg-white/8 hover:text-white' : 'text-muted hover:bg-sage-light'
            }`}
          >
            不保存
          </button>
        </div>
      </div>
    </div>
  )
}
