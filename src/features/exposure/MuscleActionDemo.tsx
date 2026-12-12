import { useEffect, useRef, useState } from 'react'
import { Pause, Play, ZoomIn, ZoomOut } from 'lucide-react'
import type { PmrRegion, PmrRegionId } from '../../domain/catalogs'

export const anatomy: Record<PmrRegionId, [string, string]> = {
  fists: ['指浅屈肌、指深屈肌', '掌侧 · 屈指'],
  biceps: ['肱二头肌', '上臂前侧 · 屈肘'],
  triceps: ['肱三头肌', '上臂后侧 · 伸肘'],
  forehead: ['额肌', '前额 · 抬眉'],
  eyes: ['眼轮匝肌', '眼周 · 轻闭双眼'],
  jaw: ['二腹肌前腹、颏舌骨肌', '下颌下方 · 微张口'],
  neck: ['头长肌、颈长肌', '颈椎前方深层 · 微点头'],
  shoulders: ['斜方肌上束、肩胛提肌', '颈肩交界 · 提肩'],
  shoulder_blades: ['斜方肌中束、菱形肌', '两肩胛骨之间 · 向后收拢'],
  chest: ['膈肌、肋间外肌', '胸腔底部和肋骨之间 · 自然呼吸'],
  stomach: ['腹横肌', '腹壁深层 · 轻收腹'],
  lower_back: ['竖脊肌群', '腰椎两侧 · 微伸腰背'],
  buttocks: ['臀大肌', '髋部后侧 · 轻收臀'],
  thighs: ['股四头肌', '大腿前侧 · 伸膝'],
  calves: ['胫骨前肌', '小腿前外侧 · 脚尖回勾'],
  feet: ['趾短屈肌、拇短屈肌', '足底 · 屈趾'],
}

const reduced = () => !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
const last = 35

function usePreview(playing: boolean, start = 0) {
  const [frame, setFrame] = useState(start)
  useEffect(() => {
    if (!playing) return
    let id = 0
    let elapsed = (Math.acos(1 - (2 * start) / last) * 5000) / (2 * Math.PI)
    let previous = performance.now()
    function tick(now: number) {
      elapsed += Math.min(100, now - previous)
      previous = now
      setFrame(Math.round((last * (1 - Math.cos((elapsed * 2 * Math.PI) / 5000))) / 2))
      id = requestAnimationFrame(tick)
    }
    id = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(id)
  }, [playing, start])
  return frame
}

function Pose({ region, frame }: { region: PmrRegionId; frame: number }) {
  const [failed, setFailed] = useState(false)
  return (
    <span className="pmr-pose" role="img" aria-label={anatomy[region].join('，')}>
      {failed ? (
        '动作图暂不可用'
      ) : (
        <img
          alt=""
          draggable={false}
          onError={() => setFailed(true)}
          src={import.meta.env.BASE_URL + 'pmr/' + region + '.webp'}
          style={{ left: -(frame % 6) * 100 + '%', top: -Math.floor(frame / 6) * 100 + '%' }}
        />
      )}
    </span>
  )
}

export function MuscleActionDemo({
  region,
  progress,
  preview,
  tense,
}: {
  region: PmrRegionId
  progress: number
  preview?: boolean
  tense?: boolean
}) {
  const still = reduced()
  const animated = usePreview(!!preview && !still)
  const t = Math.min(1, Math.max(0, progress))
  const frame = still ? (preview || tense ? last : 0) : preview ? animated : Math.round(t * t * (3 - 2 * t) * last)
  return <Pose key={region} region={region} frame={frame} />
}

export function AnatomyDetail({ region, paused }: { region: PmrRegion; paused: boolean }) {
  const [playing, play] = useState(() => !reduced())
  const [manual, seek] = useState(() => (reduced() ? last : 0))
  const [zoom, enlarge] = useState(false)
  const scroll = useRef<HTMLDivElement>(null)
  const animated = usePreview(playing, manual)
  const frame = playing ? animated : manual
  const [muscle, location] = anatomy[region.id]
  function stop(value: number) {
    play(false)
    seek(value)
  }
  useEffect(() => {
    const el = scroll.current
    if (el) el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2
  }, [zoom])
  return (
    <div className="pmr-detail">
      <div>
        <strong>{muscle}</strong>
        <p>{location}</p>
      </div>
      <div className="pmr-scroll" ref={scroll}>
        <div style={{ width: zoom ? '165%' : '100%' }}>
          <Pose region={region.id} frame={frame} />
        </div>
      </div>
      <div className="pmr-scrub">
        <button
          aria-label={playing ? '暂停演示' : '播放演示'}
          onClick={() => (playing ? stop(frame) : play(true))}
        >
          {playing ? <Pause size={18} /> : <Play size={18} />}
        </button>
        <input
          type="range"
          min={0}
          max={last}
          step={1}
          value={frame}
          aria-label="动作分解"
          onChange={(e) => stop(Number(e.target.value))}
        />
        <button aria-label={zoom ? '还原大小' : '放大肌肉'} onClick={() => enlarge(!zoom)}>
          {zoom ? <ZoomOut size={20} /> : <ZoomIn size={20} />}
        </button>
      </div>
      <p>{region.cue}</p>
      {region.caution && <p className="pmr-caution">{region.caution}</p>}
      <small>
        {paused ? '练习已暂停。' : ''}拖动滑块分解动作{zoom ? '，左右滑动查看细节' : ''}
        。红色标出参与动作的部分肌肉和相连肌腱，颜色深浅不代表用力大小。演示速度仅供观察。
      </small>
      <a href={import.meta.env.BASE_URL + 'pmr/credits.html'} target="_blank" rel="noreferrer">
        Z-Anatomy · 模型来源与说明 ↗
      </a>
    </div>
  )
}
