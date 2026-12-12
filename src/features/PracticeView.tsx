import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft } from 'lucide-react'
import { GlassTabs } from '@/components/liquid-glass/glass-tabs'
import type { AppSettings, EvidenceData, WorryItem, ExposureStep, ExposureLadder } from '../domain/types'
import { choose, type DailyStep } from '../domain/forward'
import { todayKey } from '../domain/evidence'
import { db } from '../storage/db'
import { useAppStore, type PracticeSection } from '../store/useAppStore'
import { WorryBox } from './worry-lab/WorryBox'
import { CopingCards } from './anchor/CopingCards'
import { ExposureSection } from './exposure/ExposureSection'
import { SafetyBehaviorSection } from './exposure/SafetyBehaviorSection'
import { ForwardHome } from './forward/ForwardHome'
import { Explore } from './forward/Explore'
import './forward/forward.css'

const titles = {
  overview: '向前',
  worry: '担忧时间',
  thought: '内心对话',
  exposure: '勇气阶梯',
  accept: '接纳练习',
  cycle: '认识自己',
  cards: '我的支持卡',
}

export function PracticeView({ data, settings }: { data: EvidenceData; settings: AppSettings }) {
  const { practiceSection: page, go, immersive, cycleId } = useAppStore()
  const [exposureTab, setExposureTab] = useState<'ladders' | 'safety'>('ladders')
  const seed = data.reflections.find(r => r.id === cycleId)?.cycle?.[1]
  const [worry, setWorry] = useState<WorryItem>()
  const [step, select] = useState<DailyStep>()
  const cards = useLiveQuery(() => db.copingCards.orderBy('createdAt').reverse().toArray(), []) ?? []
  function open(next: PracticeSection, item?: WorryItem, daily?: DailyStep) {
    setWorry(item)
    select(daily)
    setExposureTab('ladders')
    go('practice', next)
  }
  function home() {
    open('overview')
  }
  async function pin(ladder: ExposureLadder, s: ExposureStep) {
    const dir = data.directions.find(d => d.id === ladder.directionId && !d.hidden)
    await db.dailySteps.put(
      choose(todayKey(), {
        text: s.text,
        source: 'ladder',
        stepId: s.id,
        ladderId: ladder.id,
        direction: dir?.title,
        directionId: dir?.id,
      }),
    )
    home()
  }
  if (page === 'overview')
    return (
      <ForwardHome
        data={data}
        worryTime={settings.worryTime}
        open={open}
        start={daily => open('exposure', undefined, daily)}
      />
    )
  return (
    <>
      {!immersive && (
        <header className="f-head">
          <button type="button" onClick={home}>
            <ChevronLeft size={18} />
            向前
          </button>
          <h1>{titles[page]}</h1>
        </header>
      )}
      {page === 'worry' && (
        <WorryBox
          pin={async item => {
            if (!item.nextStep) return
            await db.dailySteps.put(choose(todayKey(), { source: 'worry', text: item.nextStep, worryId: item.id }))
            home()
          }}
          items={data.worries}
          settings={settings}
          explore={(mode, item) => open(mode, item)}
        />
      )}
      {(page === 'thought' || page === 'cycle' || page === 'accept') && (
        <Explore
          key={cycleId ?? page}
          mode={page}
          seed={seed}
          cycleId={cycleId}
          discuss={id => go('practice', 'thought', id)}
          data={data}
          worry={worry}
          close={home}
        />
      )}
      {page === 'cards' && <CopingCards cards={cards} />}
      {page === 'exposure' && (
        <>
          {!immersive && !step && (
            <GlassTabs
              aria-label="勇气阶梯工具"
              size="md"
              value={exposureTab}
              onValueChange={setExposureTab}
              options={[
                { value: 'ladders', label: '我的阶梯' },
                { value: 'safety', label: '减少反复确认' },
              ]}
              className="border border-white/75 bg-white/55 shadow-[0_6px_20px_rgba(24,52,46,0.06)] backdrop-blur-md"
              highlightClassName="bg-white/95"
            />
          )}
          {exposureTab === 'ladders' ? (
            <ExposureSection
              ladders={data.exposureLadders}
              behaviors={data.safetyBehaviors}
              trials={data.exposureTrials}
              daily={step}
              onPin={pin}
              onHome={home}
              direction={data.directions.find(d => !d.hidden)}
            />
          ) : (
            <SafetyBehaviorSection items={data.safetyBehaviors} />
          )}
        </>
      )}
    </>
  )
}
