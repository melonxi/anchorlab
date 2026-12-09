import { useState } from 'react'
import { Check } from 'lucide-react'
import { motion, MotionConfig } from 'motion/react'

const STEPS = [
  { limit: 5, title: '看 5 样东西' },
  { limit: 4, title: '摸 4 种触感' },
  { limit: 3, title: '听 3 种声音' },
  { limit: 2, title: '闻 2 种气味' },
  { limit: 1, title: '感受 1 种味道' },
] as const

export function GroundingGuide({
  dark = false,
  embedded = false,
  onSwitchBreath,
  onDone,
}: {
  dark?: boolean
  embedded?: boolean
  onSwitchBreath: () => void
  onDone: () => void
}) {
  const [index, setIndex] = useState(0)
  const [count, setCount] = useState(0)
  const step = STEPS[index]

  function next() {
    setIndex(i => i + 1)
    setCount(0)
  }

  return (
    <MotionConfig reducedMotion="user">
      <div
        className={`flex w-full flex-col items-center justify-between py-6 ${
          embedded ? 'min-h-[calc(100dvh-11.5rem)]' : 'min-h-[calc(100dvh-6rem)]'
        }`}
      >
        <span className={`text-xs ${dark ? 'text-white/60' : 'text-muted'}`}>{step ? `${index + 1} / 5` : '完成'}</span>

        {step ? (
          <motion.div
            key={index}
            initial={{ opacity: 0.5, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-col items-center space-y-6 text-center"
          >
            <div
              className={`grid size-24 place-items-center rounded-full text-4xl font-semibold ${
                dark ? 'bg-white/12 text-white ring-1 ring-white/20' : 'bg-mist-light text-mist'
              }`}
            >
              {step.limit}
            </div>
            <h2 className={`text-2xl font-semibold ${dark ? 'text-white' : 'text-ink'}`}>{step.title}</h2>
            <div aria-label="已数到" className="flex items-center gap-2.5">
              {Array.from({ length: step.limit }, (_, i) => (
                <span
                  key={i}
                  className={`grid size-8 place-items-center rounded-full text-xs font-semibold transition-colors ${
                    i < count
                      ? dark
                        ? 'bg-white/25 text-white'
                        : 'bg-sage text-white'
                      : dark
                        ? 'bg-white/10 text-white/60'
                        : 'bg-line/70 text-muted'
                  }`}
                >
                  {i < count ? <Check size={14} /> : i + 1}
                </span>
              ))}
            </div>
            <button
              type="button"
              className={`mt-2 min-h-11 min-w-44 rounded-xl px-5 py-2.5 text-sm font-semibold transition-colors ${
                dark
                  ? 'border border-white/18 bg-white/14 text-white backdrop-blur-md hover:bg-white/22'
                  : 'bg-sage text-white hover:bg-[#3d5e52]'
              }`}
              onClick={() => {
                if (count + 1 >= step.limit) next()
                else setCount(c => c + 1)
              }}
            >
              找到了（{count}/{step.limit}）
            </button>
          </motion.div>
        ) : (
          <div className="space-y-3 text-center">
            <h2 className={`text-2xl font-semibold ${dark ? 'text-white' : 'text-ink'}`}>这一轮好了</h2>
            <p className={`text-sm ${dark ? 'text-white/70' : 'text-muted'}`}>你回到了此刻的周围。</p>
          </div>
        )}

        <div className="flex w-full max-w-xs flex-col gap-2">
          {step ? (
            <button
              type="button"
              className={`min-h-11 w-full rounded-xl px-4 py-2.5 text-sm font-medium transition-colors ${
                dark ? 'text-white/65 hover:bg-white/8 hover:text-white' : 'text-muted hover:bg-sage-light'
              }`}
              onClick={next}
            >
              跳过这一步
            </button>
          ) : (
            <button
              type="button"
              className={`min-h-11 w-full rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors ${
                dark
                  ? 'border border-white/18 bg-white/14 text-white backdrop-blur-md hover:bg-white/22'
                  : 'bg-sage text-white hover:bg-[#3d5e52]'
              }`}
              onClick={onDone}
            >
              回首页
            </button>
          )}
          <button
            type="button"
            className={`min-h-11 w-full rounded-xl px-4 py-2.5 text-sm font-medium transition-colors ${
              dark ? 'text-white/65 hover:bg-white/8 hover:text-white' : 'text-muted hover:bg-sage-light'
            }`}
            onClick={onSwitchBreath}
          >
            切回呼吸引导
          </button>
        </div>
      </div>
    </MotionConfig>
  )
}
