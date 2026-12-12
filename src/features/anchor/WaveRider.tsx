import { useEffect, useRef, useState } from 'react'
import { airVolume, BreathAir } from './BreathAir'
import { Volume2, VolumeX } from 'lucide-react'
import { GlassButton } from '@/components/liquid-glass/glass-button'
import { GlassCard } from '@/components/liquid-glass/glass-card'
import { enableAudio, playAirflow, playSoftChime } from '../../audio/synth'
import { getAmbience } from '../../domain/ambience'
import { ANXIETY_SCALE } from '../../domain/catalogs'
import { breathingCycle, type BreathPhase } from '../../domain/breathing'
import type { AppSettings, OutcomeResult } from '../../domain/types'
import { db } from '../../storage/db'
import { GlassPillSelect } from '../../ui/GlassPillSelect'
import { Feedback, OutcomePicker, clock, inputClass, useAction } from '../../ui/primitives'

type AcutePattern = 'exhale-46' | 'calm-4364' | 'calm-555' | 'sigh'

const PATTERN_OPTIONS = [
  { value: 'exhale-46', label: '舒缓呼吸', detail: '吸 4 呼 6' },
  { value: 'calm-4364', label: '长呼气', detail: '吸 4 停 3 呼 6 休 4' },
  { value: 'calm-555', label: '等时呼吸', detail: '吸 5 停 5 呼 5 休 6' },
  { value: 'sigh', label: '生理叹息', detail: '两吸一呼' },
] as const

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
  const [sound, setSound] = useState(true)

  const [elapsed, setElapsed] = useState(0)
  const [cycleElapsed, setCycleElapsed] = useState(0)

  const elapsedRef = useRef(0)
  const cycleStart = useRef(0)
  const soundEnabledRef = useRef(false)
  // Honest optional 0–10 ending level (never fabricated!)
  const [endLevel, setEndLevel] = useState<number | undefined>(undefined)
  const [prediction, setPrediction] = useState('')
  const [outcome, setOutcome] = useState<OutcomeResult>()

  const cfg = getAmbience(settings.ambience)
  const action = useAction()

  soundEnabledRef.current = sound && settings.soundEnabled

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
  const audible = stage === 'active' && !paused && sound && settings.soundEnabled
  useEffect(() => {
    if (!audible) return
    const current = breathingCycle(elapsedRef.current - cycleStart.current, pattern)
    if (current.phase === 'hold' || current.phase === 'rest') return
    return playAirflow(current.phase, current.duration, current.phaseProgress)
  }, [audible, pattern, phase.phase])

  const duration = Math.max(1, Math.round(elapsed))
  const showRingAndTimer = pattern !== 'sigh'

  const volume = airVolume(phase.phase, phase.phaseProgress, pattern === 'sigh')
  const scale = 1 + volume * (pattern === 'sigh' ? 0.26 : 0.24)
  const flow =
    phase.phase === 'hold' || phase.phase === 'rest' ? 0 : Math.min(1, 4 * Math.sin(Math.PI * phase.phaseProgress))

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
              className="relative z-10 flex size-44 flex-col items-center justify-center rounded-full text-white will-change-transform"
              style={{ background: cfg.orbBg, boxShadow: cfg.orbShadow, transform: `scale(${scale})` }}
            >
              <BreathAir color={cfg.accentText} volume={volume} flow={flow} />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-[3%] rounded-full"
                style={{ background: 'linear-gradient(155deg, rgba(255,255,255,0.34), transparent 46%)' }}
              />
              {showRingAndTimer && (
                <svg
                  aria-hidden="true"
                  viewBox="0 0 176 176"
                  opacity={volume}
                  className="pointer-events-none absolute inset-0 size-full -rotate-90"
                >
                  <circle
                    cx="88"
                    cy="88"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.16)"
                    strokeWidth="2.2"
                  />
                  <circle
                    cx="88"
                    cy="88"
                    r={ringRadius}
                    fill="none"
                    stroke="rgba(255,255,255,0.72)"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={ringOffset}
                  />
                </svg>
              )}
              <span aria-live="polite" className="relative z-10 text-2xl font-medium tracking-wider">
                {paused ? '已暂停' : copy.main}
              </span>
              {showRingAndTimer && (
                <span
                  aria-live="off"
                  className="tabular relative z-10 mt-1 text-lg font-light tracking-wide text-white/95"
                >
                  {phaseSec}s
                </span>
              )}
              {!paused && copy.cue && (
                <span className={`relative z-10 ${showRingAndTimer ? 'mt-0.5' : 'mt-1'} text-xs text-white/90`}>
                  {copy.cue}
                </span>
              )}
            </div>
          </div>
        </div>

        <GlassCard
          blur={10}
          tint={cfg.dark ? 0.44 : 0.62}
          className="flex w-full max-w-sm flex-col items-center gap-4 rounded-[32px] p-4"
        >
          <div className="flex w-full flex-wrap items-center justify-between gap-2">
            <GlassPillSelect
              ariaLabel="呼吸方式"
              size="md"
              align="start"
              value={pattern}
              options={PATTERN_OPTIONS}
              renderValue={(sel) => sel?.label ?? '舒缓呼吸'}
              onValueChange={(v) => {
                const next = v as AcutePattern
                setPattern(next)
                cycleStart.current = elapsedRef.current
                setCycleElapsed(0)
              }}
            />

            <div className="flex items-center gap-2">
              <span className={`tabular text-sm font-medium ${cfg.dark ? 'text-white/90' : 'text-ink'}`}>
                {minutes ? '剩余 ' + clock(Math.ceil(limit - elapsed)) : clock(elapsed)}
              </span>

              {settings.soundEnabled && (
                <GlassButton
                  size="md"
                  tint={cfg.dark ? 0.22 : 0.35}
                  aria-pressed={sound}
                  aria-label={sound ? '关闭呼吸声' : '开启呼吸声'}
                  className="w-10 !px-0"
                  onClick={() => {
                    const next = !sound
                    if (next) enableAudio()
                    setSound(next)
                  }}
                >
                  {sound ? <Volume2 /> : <VolumeX />}
                </GlassButton>
              )}
            </div>
          </div>

          <div className="grid w-full grid-cols-2 gap-2.5">
            <GlassButton
              size="md"
              tint={cfg.dark ? 0.2 : 0.4}
              className="w-full"
              onClick={() => {
                if (paused && sound && settings.soundEnabled) enableAudio()
                setPaused((p) => !p)
              }}
            >
              {paused ? '继续' : '暂停'}
            </GlassButton>
            <GlassButton
              size="md"
              material={cfg.dark ? 'clear' : 'tinted'}
              tint={0.35}
              className={cfg.dark ? 'w-full' : 'w-full bg-sage text-white'}
              onClick={() => setStage('reflect')}
            >
              结束练习
            </GlassButton>
            <button
              type="button"
              onClick={() => {
                setPaused(true)
                onSwitchGrounding()
              }}
              className={`col-span-2 min-h-10 w-full rounded-full px-4 py-2 text-sm font-medium transition-colors ${
                cfg.dark
                  ? 'text-white/70 hover:bg-white/10 hover:text-white'
                  : 'text-muted hover:bg-black/5 hover:text-ink'
              }`}
            >
              切换到感官着陆
            </button>
          </div>
        </GlassCard>
      </div>
    )
  }

  const mutedText = cfg.dark ? 'text-white/70' : 'text-muted'

  return (
    <div className="flex min-h-[calc(100dvh-6rem)] w-full flex-col justify-center">
      <GlassCard blur={12} tint={cfg.dark ? 0.58 : 0.78} className="w-full space-y-5 rounded-[34px] p-6">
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
                  className={`min-h-10 rounded-xl border text-sm font-semibold transition-all active:scale-95 ${
                    active
                      ? cfg.dark
                        ? 'border-white/40 bg-white/25 text-white'
                        : 'border-sage bg-sage text-white shadow-sm'
                      : cfg.dark
                        ? 'border-white/12 bg-white/8 text-white/80 hover:bg-white/16'
                        : 'border-black/8 bg-white/65 text-muted hover:bg-sage-light'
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
            cfg.dark ? 'border-white/14 bg-white/8' : 'border-black/8 bg-white/55'
          }`}
        >
          <summary className={`text-xs font-medium ${mutedText}`}>记录刚才担心的事（选填）</summary>
          <div className="mt-3 space-y-3">
            <input
              className={
                cfg.dark
                  ? 'w-full min-w-0 rounded-xl border border-white/15 bg-black/25 px-3.5 py-3 text-sm text-white placeholder:text-white/45'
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
          <GlassButton
            size="lg"
            material={cfg.dark ? 'clear' : 'tinted'}
            tint={0.35}
            className={cfg.dark ? 'w-full' : 'w-full bg-sage text-white'}
            disabled={action.busy}
            onClick={() => void saveAndClose()}
          >
            保存记录
          </GlassButton>
          <button
            type="button"
            disabled={action.busy}
            onClick={onDone}
            className={`min-h-11 w-full rounded-full px-4 py-2.5 text-sm font-medium transition-colors ${
              cfg.dark
                ? 'text-white/70 hover:bg-white/10 hover:text-white'
                : 'text-muted hover:bg-black/5 hover:text-ink'
            }`}
          >
            不保存
          </button>
        </div>
      </GlassCard>
    </div>
  )
}
