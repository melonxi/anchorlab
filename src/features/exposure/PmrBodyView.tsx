import { useCallback, useEffect, useRef, useState } from 'react'
import { Maximize2, Check, ChevronDown, Pause, Play, RotateCcw, SkipForward, Volume2 } from 'lucide-react'
import { guideCue, preferredGuide, type Guide, type Tone } from '../../audio/pmrGuide'
import { enableAudio, playAirflow } from '../../audio/synth'
import {
  CLOSING_WAVE_SEC,
  evaluatePmrStep,
  getPmrSequence,
  INTRO_BREATH_SEC,
  PASSIVE_STEP_SEC,
  totalPmrDurationSec,
  type PmrMode,
} from '../../domain/pmr'
import { PREP_SEC, startPmr, updatePmr, type PmrSession } from '../../domain/pmrSession'
import type { AppSettings, BaselineSession } from '../../domain/types'
import type { PmrRegion } from '../../domain/catalogs'
import { db } from '../../storage/db'
import { useAppStore } from '../../store/useAppStore'
import { Button, Feedback, ModalSheet, TapScale, clock, useAction } from '../../ui/primitives'
import { anatomy, AnatomyDetail, MuscleActionDemo } from './MuscleActionDemo'
import { PmrFigure } from './PmrFigure'
import './pmr.css'

const guides = { silent: '静音', tones: '提示音', voice: '语音' }
const backView = (region: PmrRegion, active = false) =>
  active
    ? ['shoulders', 'shoulder_blades', 'triceps', 'lower_back', 'buttocks'].includes(region.id)
    : region.posterior || region.id === 'calves'
const instruction = (r: PmrRegion) => r.cue
const title = (r: PmrRegion) => (r.id === 'chest' ? '自然呼吸' : '轻轻收紧')
const seconds = (n: number) => Math.max(1, Math.ceil(n))
const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

function Rating({ before, value, set }: { before?: boolean; value?: number; set: (v?: number) => void }) {
  return (
    <div className="pmr-rating">
      <TapScale
        label={(before ? '练习前' : '练习后') + '紧绷度（选填）'}
        value={value}
        onChange={(v) => set(v === value ? undefined : v)}
      />
      <div className="flex justify-between text-xs text-muted">
        <span>0 完全放松</span>
        <span>10 非常紧绷</span>
      </div>
    </div>
  )
}

function Regions({
  items,
  current,
  completed = [],
  choose,
}: {
  items: readonly PmrRegion[]
  current?: number
  completed?: PmrSession['completed']
  choose: (i: number) => void
}) {
  return (
    <div className="pmr-regions">
      {items.map((r, i) => (
        <button type="button" key={r.id} aria-pressed={i === current} onClick={() => choose(i)}>
          {r.region}
          {i === current ? ' · 当前' : completed.includes(r.id) ? ' · 已练' : ''}
        </button>
      ))}
    </div>
  )
}

function Sound({
  guide,
  change,
  failed,
  failedPreview,
}: {
  failedPreview: () => void
  guide: Guide
  change: (value: Guide) => void
  failed: boolean
}) {
  const stop = useRef<(() => void) | undefined>(undefined)

  useEffect(() => () => stop.current?.(), [guide])
  return (
    <div>
      <div className="pmr-sound">
        <div className="pmr-toggle" role="group" aria-label="声音引导">
          {(Object.keys(guides) as Guide[]).map((g) => (
            <button key={g} aria-pressed={g === guide} onClick={() => change(g)}>
              {guides[g]}
            </button>
          ))}
        </div>
        {guide !== 'silent' && (
          <button
            className="pmr-text"
            onClick={() => {
              stop.current?.()
              enableAudio()
              stop.current = guideCue(guide, '放松双肩，保持自然呼吸。', 'release', failedPreview)
            }}
          >
            <Volume2 size={16} />
            试听
          </button>
        )}
      </div>
      {failed && (
        <p role="status" className="pmr-note">
          此设备未能播放中文语音，已切换到提示音。
        </p>
      )}
      {guide === 'tones' && <p className="pmr-note">上行音提示收紧，下行音提示松开。开场跟随呼吸声。</p>}
    </div>
  )
}

function guidance(s: PmrSession, r: PmrRegion, next?: PmrRegion): [string, Tone?] {
  if (s.paused) return ['']
  if (s.countdown > 0) return ['准备继续', 'chime']
  switch (s.stage) {
    case 'intro':
      return [s.elapsed % INTRO_BREATH_SEC < 3 ? '慢慢吸气' : '缓缓呼气']
    case 'scan':
      return ['全身扫描。如果还有紧绷，可以选择一个部位再练一遍。', 'chime']
    case 'wave':
      return ['让放松的感觉，从头顶慢慢流向脚尖。', 'chime']
    case 'reflect':
      return s.previous ? [''] : ['练习结束。', 'chime']
    case 'prepare':
      return [
        '准备，' + r.region + '。' + (s.mode === 'active' ? (r.caution ?? '保持自然呼吸') : '只感受，不用力'),
        'chime',
      ]
    case 'active': {
      const step = evaluatePmrStep(s.elapsed, r, s.mode)
      if (step.phase === 'tense') return [r.region + '。' + instruction(r), 'tense']
      if (next && step.remainingSec <= PREP_SEC)
        return ['接下来，' + next.region + '。' + (s.mode === 'active' ? (next.caution ?? '') : '')]
      return [s.mode === 'passive' ? r.region + '。' + r.passiveCue : r.releaseCue, 'release']
    }
  }
}

function useGuide(s: PmrSession | null, guide: Guide, failed: () => void) {
  const seq = s ? getPmrSequence(s.mode) : []
  const [words, tone] = s
    ? guidance(s, seq[s.index], s.single || s.extra ? undefined : seq[s.index + 1])
    : ['', undefined]
  const breath =
    s?.stage === 'intro' && !s.paused && !s.countdown && guide === 'tones' ? s.elapsed % INTRO_BREATH_SEC : null
  const inhale = breath === null ? null : breath < 3
  const offset = useRef(breath)
  offset.current = breath
  useEffect(() => {
    if (inhale === null || offset.current === null) return
    return inhale
      ? playAirflow('inhale', 3, offset.current / 3)
      : playAirflow('exhale', 5, (offset.current - 3) / 5)
  }, [inhale])
  useEffect(() => guideCue(guide, words, tone, failed), [guide, words, tone, failed])
}

function Demo({
  onOpen,
  region,
  tense,
  progress,
  preview,
}: {
  onOpen: () => void
  region: PmrRegion
  tense?: boolean
  progress: number
  preview?: boolean
}) {
  return (
    <button
      type="button"
      className="pmr-art"
      onClick={onOpen}
      aria-label={'查看动作分解，' + anatomy[region.id].join('，')}
    >
      <span className="pmr-scene">
        <span className="pmr-locator">
          <PmrFigure back={backView(region, true)} region={region.id} tense={tense} className="h-full" />
          <span>{backView(region, true) ? '背面' : '正面'}</span>
        </span>
        <span className="pmr-demo">
          <MuscleActionDemo region={region.id} progress={progress} preview={preview} tense={tense} />
        </span>
      </span>
      <span className="pmr-muscle">
        {anatomy[region.id][0]}
        <Maximize2 size={14} />
      </span>
    </button>
  )
}

export function PmrBodyView({ settings }: { settings: AppSettings }) {
  const [mode, setMode] = useState<PmrMode>('active')
  const [single, setSingle] = useState(false)
  const [index, setIndex] = useState(0)
  const [session, setSession] = useState<PmrSession | null>(null)
  const [saved, setSaved] = useState(false)
  const [panel, setPanel] = useState<'region' | 'sound' | 'rating' | 'detail' | null>(null)
  const [before, setBefore] = useState<number>()
  const [after, setAfter] = useState<number>()
  const [sound, setSound] = useState(preferredGuide)
  const [failed, setFailed] = useState(false)
  const guide = settings.soundEnabled ? sound : 'silent'
  const action = useAction()
  const setImmersive = useAppStore((s) => s.setImmersive)
  const stage = session?.stage
  const immersive = !!stage && stage !== 'reflect'
  const ref = useRef<HTMLDivElement>(null)
  const items = getPmrSequence(mode)
  const current = session?.index ?? index
  const r = items[current]
  const active = mode === 'active'
  const scheduled = single ? 1 : items.length
  const dispatch = useCallback((event: Parameters<typeof updatePmr>[1]) => {
    setSession((s) => (s ? updatePmr(s, event) : s))
  }, [])
  const fallback = useCallback(() => {
    setSound('tones')
    setFailed(true)
  }, [])
  useGuide(panel ? null : session, guide, fallback)
  useEffect(() => {
    setImmersive(immersive)
    return () => setImmersive(false)
  }, [immersive, setImmersive])
  useEffect(() => {
    window.scrollTo(0, 0)
    if (ref.current?.parentElement) ref.current.parentElement.scrollTop = 0
    if (stage) ref.current?.focus({ preventScroll: true })
  }, [stage, saved])
  const running = immersive && stage !== 'scan' && !session?.paused && !panel
  useEffect(() => {
    if (!running) return
    let frame = 0
    let last = performance.now()
    const tick = (now: number) => {
      const dt = (now - last) / 1000
      if (dt >= 1 / 30) {
        dispatch({ type: 'tick', dt: Math.min(dt, 0.25) })
        last = now
      }
      frame = requestAnimationFrame(tick)
    }
    const pause = () => {
      if (document.hidden) dispatch({ type: 'pause' })
    }
    document.addEventListener('visibilitychange', pause)
    frame = requestAnimationFrame(tick)
    return () => {
      cancelAnimationFrame(frame)
      document.removeEventListener('visibilitychange', pause)
    }
  }, [running, dispatch])

  function openPanel(value: 'sound' | 'region' | 'detail') {
    if (running) dispatch({ type: 'pause' })
    setPanel(value)
  }
  function changeGuide(value: Guide) {
    if (value !== 'silent') enableAudio()
    setFailed(false)
    setSound(value)
    try {
      localStorage.setItem('pmr-guide', value)
    } catch {
      /* Preference is still kept for this session. */
    }
  }
  function reset() {
    setSession(null)
    setBefore(undefined)
    setAfter(undefined)
    setSaved(false)
  }
  async function save(s: PmrSession) {
    const entry: BaselineSession = {
      id: crypto.randomUUID(),
      type: 'pmr',
      createdAt: s.startedAt,
      durationSec: Math.round(s.total),
      preTension: before,
      postTension: after,
      pmr: {
        mode,
        region: single ? r.id : undefined,
        completed: s.completed,
        status: !s.completed.length ? 'attempt' : s.completed.length === scheduled ? 'complete' : 'partial',
      },
    }
    if (await action.run(() => db.baselineSessions.add(entry))) setSaved(true)
  }
  const soundControl = <Sound guide={guide} failed={failed} change={changeGuide} failedPreview={fallback} />
  const modal = panel && (
    <ModalSheet
      title={
        panel === 'detail'
          ? r.region + ' · 动作分解'
          : panel === 'region'
            ? '选择部位'
            : panel === 'rating'
              ? '记录紧绷度'
              : '声音引导'
      }
      onClose={() => setPanel(null)}
    >
      {panel === 'detail' ? (
        <AnatomyDetail region={r} paused={!!session} />
      ) : panel === 'region' ? (
        <Regions
          items={items}
          current={current}
          completed={session?.completed}
          choose={(i) => {
            if (session) dispatch({ type: 'select', index: i })
            else {
              setIndex(i)
              ref.current?.querySelector('.pmr-config')?.scrollTo(0, 0)
            }
            setPanel(null)
          }}
        />
      ) : panel === 'rating' ? (
        <div className="pmr-card pmr-review">
          <Rating before value={before} set={setBefore} />
          <Button onClick={() => setPanel(null)}>完成</Button>
        </div>
      ) : (
        soundControl
      )}
    </ModalSheet>
  )

  if (!session) {
    const duration = single
      ? (active ? r.tenseSec + r.releaseSec : PASSIVE_STEP_SEC) + PREP_SEC + ' 秒'
      : '约 ' + Math.round((totalPmrDurationSec(mode) + PREP_SEC) / 60) + ' 分钟'
    return (
      <div ref={ref} className="pmr pmr-card pmr-ready">
        <div className="pmr-config">
          <div className="pmr-toggle" role="group" aria-label="练习范围">
            <button aria-pressed={!single} onClick={() => setSingle(false)}>
              全身练习
            </button>
            <button aria-pressed={single} onClick={() => setSingle(true)}>
              指定部位
            </button>
          </div>
          {single ? (
            <div>
              <button className="pmr-picker" onClick={() => setPanel('region')}>
                {r.region}
                <ChevronDown size={18} />
              </button>
              {active ? (
                <Demo key={r.id} onOpen={() => openPanel('detail')} region={r} progress={0} preview={!panel} />
              ) : (
                <PmrFigure className="mx-auto h-36" region={r.id} back={backView(r)} />
              )}
              <p className="pmr-note">{active ? instruction(r) : r.passiveCue}</p>
              {active && r.caution && <p className="pmr-caution">{r.caution}</p>}
            </div>
          ) : (
            <div className="pmr-overview">
              <div className="pmr-pair">
                <PmrFigure className="h-full" />
                <PmrFigure back className="h-full" />
              </div>
              <div>
                <h2>{active ? '收紧，再松开' : '从脚尖到头顶'}</h2>
                <p>
                  {active
                    ? '依次感受 16 组肌肉从用力到放松的变化。'
                    : '依次感受 12 个部位的重量和触感，全程不用力。'}
                </p>
              </div>
            </div>
          )}
          <div className="pmr-options" role="group" aria-label="肌肉放松模式">
            {(['active', 'passive'] as const).map((m) => (
              <button
                key={m}
                aria-pressed={mode === m}
                onClick={() => {
                  if (m !== mode) {
                    setIndex(
                      Math.max(
                        0,
                        getPmrSequence(m).findIndex((item) => item.id === r.id),
                      ),
                    )
                    setMode(m)
                  }
                }}
              >
                {m === 'active' ? '主动收放' : '被动放松'}
                <small>
                  {m === 'active'
                    ? single
                      ? title(r) + ' 12 秒 · 松开 18 秒'
                      : '轻轻用力，再松开'
                    : '只需感受，不用力'}
                </small>
              </button>
            ))}
          </div>
          {settings.soundEnabled && <div className="pmr-wide-sound">{soundControl}</div>}
          <p className="pmr-note">坐稳或躺好，自然呼吸。跳过疼痛或受伤的部位。</p>
          <div className="pmr-preferences">
            {settings.soundEnabled && (
              <button className="pmr-compact-sound" onClick={() => setPanel('sound')}>
                <Volume2 size={16} />
                {guides[guide]}
              </button>
            )}
            <button onClick={() => setPanel('rating')}>
              练习前紧绷度{before === undefined ? '（选填）' : ' · ' + before}
              <ChevronDown size={14} />
            </button>
          </div>
        </div>
        <Button
          className="w-full"
          onClick={() => {
            if (guide !== 'silent') enableAudio()
            setSession(startPmr(mode, single, index))
          }}
        >
          <Play size={16} fill="currentColor" />
          开始{single ? '单练' : '全身练习'} · {duration}
        </Button>
        {modal}
      </div>
    )
  }

  const s = session
  if (s.stage === 'reflect') {
    const count = s.completed.length
    return (
      <div ref={ref} tabIndex={-1} className="pmr pmr-card pmr-review">
        {saved && <Check className="mx-auto text-sage" />}
        <h2>
          {saved ? (count ? '已保存练习记录' : '已保存本次尝试') : count ? '练习回顾' : '本次还没有练完一组'}
        </h2>
        <p>
          {active ? '主动收放' : '被动放松'} · {single ? '单练' + r.region : '全身练习'}
        </p>
        <p className="pmr-result">
          {clock(Math.round(s.total))}　完成 {count} / {scheduled} 组
        </p>
        {count > 0 && !single && (
          <p className="pmr-note">
            {items
              .filter((item) => s.completed.includes(item.id))
              .map((item) => item.region)
              .join('、')}
          </p>
        )}
        {!count && <p className="pmr-note">尝试记录不会计入练习次数。</p>}
        {!saved && count > 0 && <Rating value={after} set={setAfter} />}
        {before !== undefined && after !== undefined && (
          <p>
            紧绷度　练习前 {before} → 练习后 {after}
          </p>
        )}
        {saved ? (
          <Button onClick={reset}>返回肌肉放松</Button>
        ) : (
          <>
            {s.previous && (
              <button
                className="pmr-text"
                disabled={action.busy}
                onClick={() => {
                  setAfter(undefined)
                  dispatch({ type: 'return' })
                }}
              >
                返回练习
              </button>
            )}
            <Button disabled={action.busy} onClick={() => void save(s)}>
              {count ? '保存记录' : '仅保存为尝试'}
            </Button>
            <button className="pmr-text" disabled={action.busy} onClick={reset}>
              不保存并退出
            </button>
            <Feedback message={action.error} />
          </>
        )}
      </div>
    )
  }
  const step = evaluatePmrStep(s.elapsed, r, mode)
  const intro = s.stage === 'intro'
  const wave = s.stage === 'wave'
  const prepare = s.stage === 'prepare'
  const scan = s.stage === 'scan'
  const resting = s.paused || s.countdown > 0 || !!panel
  const tense = s.stage === 'active' && step.phase === 'tense' && !resting
  const breath = s.elapsed % INTRO_BREATH_SEC
  const inhale = breath < 3
  const progress = intro
    ? inhale
      ? breath / 3
      : 1 - (breath - 3) / 5
    : wave
      ? s.elapsed / CLOSING_WAVE_SEC
      : prepare
        ? s.elapsed / PREP_SEC
        : step.phaseProgress
  const remaining = intro
    ? (inhale ? 3 : INTRO_BREATH_SEC) - breath
    : wave
      ? CLOSING_WAVE_SEC - s.elapsed
      : prepare
        ? PREP_SEC - s.elapsed
        : step.remainingSec
  const heading =
    s.paused || panel
      ? '已暂停'
      : s.countdown
        ? '准备继续'
        : intro
          ? inhale
            ? '慢慢吸气'
            : '缓缓呼气'
          : wave
            ? '全身放松波'
            : prepare
              ? '准备'
              : !active
                ? '感受放松'
                : tense
                  ? title(r)
                  : '松开'
  const cue = resting
    ? '松开肌肉，保持自然呼吸'
    : intro
      ? '让腹部随呼吸自然起伏'
      : wave
        ? '想象一股放松的暖流从头顶缓缓流向脚尖'
        : !active
          ? r.passiveCue
          : prepare || tense
            ? instruction(r)
            : r.releaseCue
  const next =
    !single && !s.extra && s.stage === 'active' && step.phase === 'release' && remaining <= PREP_SEC
      ? items[current + 1]
      : undefined
  const label = intro
    ? '开场呼吸 · ' + (1 + Math.floor(s.elapsed / INTRO_BREATH_SEC)) + ' / 3'
    : wave
      ? '收尾'
      : scan
        ? '全身扫描'
        : s.extra
          ? '补练'
          : single
            ? '单练'
            : current + 1 + ' / ' + items.length + ' 组'
  let motion = 0
  if (!resting && s.stage === 'active' && r.id === 'chest') {
    motion = 0.5 - 0.5 * Math.cos((s.elapsed * Math.PI) / 3)
  } else if (tense) {
    motion = Math.min(1, progress / 0.18)
  } else if (!resting && s.stage === 'active') {
    motion = Math.max(0, 1 - progress / 0.04)
  }
  return (
    <div className="pmr pmr-session" ref={ref} tabIndex={-1}>
      <div className="pmr-header">
        <button onClick={() => dispatch({ type: 'finish' })}>结束练习</button>
        <span>{label}</span>
        {settings.soundEnabled ? (
          <button onClick={() => openPanel('sound')} aria-label="声音引导">
            <Volume2 size={15} />
            {guides[guide]}
          </button>
        ) : (
          <span />
        )}
      </div>
      {failed && (
        <p className="pmr-note" role="status">
          语音不可用，已切换到提示音
        </p>
      )}
      {scan ? (
        <div className="pmr-card pmr-review">
          <h2>哪里还感到紧绷？</h2>
          <p>选择部位补练一组，或直接进入收尾。</p>
          <Regions items={items} completed={s.completed} choose={(i) => dispatch({ type: 'select', index: i })} />
          <Button onClick={() => dispatch({ type: 'wave' })}>进入全身放松波 · 15 秒</Button>
        </div>
      ) : (
        <>
          <div className="pmr-card pmr-practice">
            {!intro && !wave && <h2>{r.region}</h2>}
            {intro || wave || !active ? (
              <div className="pmr-body">
                <PmrFigure
                  className="h-full"
                  region={intro ? 'stomach' : wave ? undefined : r.id}
                  back={!intro && !wave && backView(r)}
                  wave={wave && !reduceMotion() ? progress : undefined}
                />
              </div>
            ) : (
              <Demo
                key={r.id}
                onOpen={() => openPanel('detail')}
                region={r}
                progress={motion}
                preview={prepare && !resting}
                tense={tense}
              />
            )}
            <div className="pmr-phase" data-tense={tense}>
              {heading}
              <span className="tabular">{seconds(s.countdown || remaining)} 秒</span>
            </div>
            <div className="pmr-track" aria-hidden="true">
              <div
                style={{
                  width: (s.countdown ? 1 - s.countdown / 3 : progress) * 100 + '%',
                  background: tense ? '#b56d33' : undefined,
                }}
              />
            </div>
            <div aria-live="polite" aria-atomic="true" className="pmr-cue">
              <span className="sr-only">
                {!intro && !wave ? r.region : ''} {heading}
              </span>
              {cue}
              {!resting && active && (prepare || tense) && r.caution && <p className="pmr-caution">{r.caution}</p>}
              {next && !resting && (
                <p className="pmr-note">
                  下一组 · {next.region}
                  {active && next.caution ? '　' + next.caution : ''}
                </p>
              )}
            </div>
          </div>
          <div className="pmr-controls">
            <Button onClick={() => dispatch({ type: s.paused ? 'resume' : 'pause' })}>
              {s.paused ? <Play size={17} /> : <Pause size={17} />}
              {s.paused ? '继续' : '暂停'}
            </Button>
            {s.stage === 'active' && (
              <button onClick={() => dispatch({ type: 'repeat' })}>
                <RotateCcw size={15} />
                重练本组
              </button>
            )}
            <button onClick={() => dispatch({ type: 'skip' })}>
              <SkipForward size={15} />
              {intro ? '跳过呼吸' : wave ? '进入回顾' : prepare ? '立即开始' : s.extra ? '回扫描' : '跳过'}
            </button>
            {!single && !s.extra && !intro && !wave && (
              <button className="pmr-jump" onClick={() => openPanel('region')}>
                选择部位
                <ChevronDown size={15} />
              </button>
            )}
          </div>
        </>
      )}
      {modal}
    </div>
  )
}
