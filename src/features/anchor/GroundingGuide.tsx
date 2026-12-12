import { useCallback, useEffect, useRef, useState } from 'react'
import { ArrowLeft, Check, RotateCcw, Volume2, VolumeX, Wind } from 'lucide-react'
import { guideCue } from '../../audio/pmrGuide'
import { db } from '../../storage/db'
import { Feedback, useAction } from '../../ui/primitives'
import './grounding.css'

const STEPS = [
  { sense: '视觉', title: '看看身边的 5 样东西', hint: '从一种颜色、一处光影开始，慢慢看。', verb: '看到了' },
  { sense: '触觉', title: '留意 4 种触感', hint: '感受脚底的支撑，或衣袖轻触手臂的感觉。', verb: '感觉到了' },
  { sense: '听觉', title: '听听周围的 3 种声音', hint: '先听近处，再留意远处。', verb: '听到了' },
  { sense: '嗅觉', title: '留意周围的 2 种气味', hint: '没有明显的气味，也可以继续。', verb: '闻到了' },
  { sense: '味觉', title: '留意一下口中的味道', hint: '味道很淡，或没有特别的味道，都可以。', verb: '尝到了' },
]

type StepResult = { counting: boolean; count: number; noticed: boolean }
type Props = {
  active: boolean
  hasBreath: boolean
  soundEnabled: boolean
  onSwitchBreath: () => void
  onDone: () => void
}

export function GroundingGuide({ active, hasBreath, soundEnabled, onSwitchBreath, onDone }: Props) {
  const [history, setHistory] = useState<StepResult[]>([])
  const [counting, setCounting] = useState(false)
  const [count, setCount] = useState(0)
  const [voice, setVoice] = useState(false)
  const [unavailable, setUnavailable] = useState(false)
  const [saved, setSaved] = useState(false)
  const [started, setStarted] = useState(Date.now)
  const elapsed = useRef(0)
  const action = useAction()
  const nextAllowed = useRef(0)
  const primary = useRef<HTMLButtonElement>(null)
  const index = history.length
  const step = STEPS[index]
  const limit = STEPS.length - index
  const noticed = history.filter((item) => item.noticed).length
  const failed = useCallback(() => {
    setVoice(false)
    setUnavailable(true)
  }, [])

  useEffect(() => {
    if (!active || !step) return
    let from = document.hidden ? null : performance.now()
    const stop = () => {
      if (from !== null) elapsed.current += performance.now() - from
      from = null
    }
    const visibility = () => {
      if (document.hidden) stop()
      else from = performance.now()
    }
    document.addEventListener('visibilitychange', visibility)
    return () => {
      stop()
      document.removeEventListener('visibilitychange', visibility)
    }
  }, [active, step])

  useEffect(() => {
    if (active) primary.current?.focus({ preventScroll: true })
  }, [active, index])

  useEffect(() => {
    if (!active || !voice || !soundEnabled) return
    const words = step ? step.title + '。' + step.hint : '这轮练习结束了。留意一下此刻的自己。'
    const stop = guideCue('voice', words, undefined, failed)
    const silence = () => {
      if (document.hidden) stop?.()
    }
    document.addEventListener('visibilitychange', silence)
    return () => {
      document.removeEventListener('visibilitychange', silence)
      stop?.()
    }
  }, [voice, soundEnabled, active, step, failed])

  // Guard the boundary only. Consecutive taps within one sense still count.
  function advance(skip = false) {
    if (performance.now() < nextAllowed.current) return
    if (counting && !skip && count + 1 < limit) {
      setCount(count + 1)
      return
    }
    nextAllowed.current = performance.now() + 400
    setHistory([...history, { counting, count, noticed: !skip || count > 0 }])
    setCount(0)
    setCounting(false)
  }

  function undo() {
    if (count) {
      setCount(count - 1)
      return
    }
    const last = history[index - 1]
    if (!last) return
    nextAllowed.current = 0
    setHistory(history.slice(0, -1))
    setCounting(last.counting)
    setCount(last.count)
  }

  function restart() {
    if (performance.now() < nextAllowed.current) return
    nextAllowed.current = 0
    elapsed.current = 0
    setStarted(Date.now())
    setSaved(false)
    setHistory([])
  }

  async function save() {
    if (!noticed || saved || action.busy || performance.now() < nextAllowed.current) return
    const ok = await action.run(() =>
      db.baselineSessions.add({
        id: crypto.randomUUID(),
        createdAt: started,
        type: 'grounding',
        durationSec: Math.round(elapsed.current / 1000),
        sensesNoticed: noticed,
      }),
    )
    if (ok) setSaved(true)
  }

  const status = step
    ? step.sense + '，第 ' + (index + 1) + ' 步，共 5 步。' + step.title + '。' + step.hint
    : '这轮练习结束了'
  return (
    <main className="ground" aria-label="感官着陆">
      <header className="ground-head">
        <button disabled={action.busy} onClick={onDone}>
          <ArrowLeft size={18} />
          退出
        </button>
        <span>感官着陆</span>
        {soundEnabled && (
          <button
            aria-pressed={voice}
            aria-label="语音引导"
            onClick={() => {
              setUnavailable(false)
              setVoice(!voice)
            }}
          >
            {voice ? <Volume2 size={18} /> : <VolumeX size={18} />}语音
          </button>
        )}
      </header>
      <div className="ground-body">
        <div
          aria-hidden="true"
          key={index}
          className="ground-art"
          style={{
            backgroundImage: 'url(' + import.meta.env.BASE_URL + 'grounding.webp)',
            backgroundPosition: (index % 3) * 50 + '% ' + Math.floor(index / 3) * 100 + '%',
          }}
        />
        <div
          className="ground-content"
          onClickCapture={(event) => {
            if (event.detail > 1 && performance.now() < nextAllowed.current) event.stopPropagation()
          }}
        >
          <div className="ground-description">
            {step && (
              <div className="ground-sense">
                {step.sense}
                <span className="ground-progress" aria-hidden="true">
                  {STEPS.map((item, i) => (
                    <i key={item.sense} data-current={i === index} data-past={i < index} />
                  ))}
                </span>
              </div>
            )}
            <h1>{step ? step.title : '回到此刻'}</h1>
            <p>{step ? step.hint : '留意一下现在的身体和周围的环境，不用刻意追求任何变化。'}</p>
            {index === 0 && !counting && <small>按自己的节奏，找不到也可以跳过。</small>}
            {unavailable && <small role="status">此设备暂时无法播放中文语音，可跟随文字练习。</small>}
          </div>
          <div role="status" aria-atomic="true" className="sr-only">
            {counting ? ' 已留意 ' + count + ' 项，还剩 ' + (limit - count) + ' 项。' : status}
          </div>
          {step ? (
            <div className="ground-actions">
              <button
                ref={primary}
                className="ground-main"
                onClick={() => advance()}
                onKeyDown={(event) => {
                  if (event.repeat) event.preventDefault()
                }}
              >
                {counting ? step.verb + ' · ' + count + ' / ' + limit : '我留意过了'}
              </button>
              <div className="ground-links">
                {limit > 1 && (
                  <button aria-pressed={counting} onClick={() => setCounting(!counting)}>
                    {counting ? '自主观察' : '帮我计数'}
                  </button>
                )}
                {(index > 0 || count > 0) && (
                  <button onClick={undo}>
                    <RotateCcw size={14} />
                    撤销
                  </button>
                )}
                <button
                  onClick={() => advance(true)}
                  onKeyDown={(event) => {
                    if (event.repeat) event.preventDefault()
                  }}
                >
                  跳过
                </button>
              </div>
            </div>
          ) : (
            <div className="ground-actions">
              {noticed > 0 && (
                <button className="ground-save" disabled={saved || action.busy} onClick={() => void save()}>
                  {saved && <Check size={16} />}
                  {saved ? '已保存' : '保存本轮'} · 留意了 {noticed} 种感官
                </button>
              )}
              <Feedback message={action.error} />
              <button
                ref={primary}
                className="ground-main"
                disabled={action.busy}
                onClick={() => {
                  if (performance.now() >= nextAllowed.current) onDone()
                }}
              >
                回首页
              </button>
              <div className="ground-links">
                <button disabled={action.busy} onClick={restart}>
                  再来一轮
                </button>
                {!saved && (
                  <button disabled={action.busy} onClick={undo}>
                    <RotateCcw size={14} />
                    撤销上一步
                  </button>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
      <footer>
        <button disabled={action.busy} onClick={onSwitchBreath}>
          <Wind size={17} />
          {hasBreath ? '返回呼吸练习' : '开始呼吸练习'}
        </button>
      </footer>
    </main>
  )
}
