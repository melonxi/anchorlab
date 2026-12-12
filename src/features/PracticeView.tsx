import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { ChevronLeft } from 'lucide-react'
import type { AppSettings, EvidenceData, WorryItem } from '../domain/types'
import type { DailyStep } from '../domain/forward'
import { db } from '../storage/db'
import { useAppStore, type PracticeSection } from '../store/useAppStore'
import { WorryBox } from './worry-lab/WorryBox'
import { CopingCards } from './anchor/CopingCards'
import { ExposureSection } from './exposure/ExposureSection'
import { SafetyBehaviorSection } from './exposure/SafetyBehaviorSection'
import { ForwardHome } from './forward/ForwardHome'
import { Explore } from './forward/Explore'
import { PanicReframe } from './forward/PanicReframe'
import './forward/forward.css'

const titles: Record<PracticeSection, string> = {
  overview: '向前',
  panic: '解除身体警报',
  safety: '延迟反复确认',
  worry: '担忧时间',
  thought: '理一理念头',
  exposure: '勇气阶梯',
  accept: '与念头拉开距离',
  cycle: '看见紧张循环',
  cards: '我的支持卡',
}

export function PracticeView({ data, settings }: { data: EvidenceData; settings: AppSettings }) {
  const { practiceSection: page, go, immersive, cycleId } = useAppStore()
  const seed = data.reflections.find(r => r.id === cycleId)?.cycle?.[1]
  const [worry, setWorry] = useState<WorryItem>()
  const [step, select] = useState<DailyStep>()
  const cards = useLiveQuery(() => db.copingCards.orderBy('createdAt').reverse().toArray(), []) ?? []

  function open(next: PracticeSection, item?: WorryItem, daily?: DailyStep) {
    setWorry(item)
    select(daily)
    go('practice', next)
  }

  function home() {
    open('overview')
  }

  if (page === 'overview')
    return (
      <ForwardHome
        data={data}
        settings={settings}
        open={open}
        goRelax={() => go('home')}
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
      {page === 'panic' && <PanicReframe />}
      {page === 'safety' && (
        <SafetyBehaviorSection items={data.safetyBehaviors} profiles={settings.anxietyProfiles} />
      )}
      {page === 'worry' && (
        <WorryBox
          items={data.worries}
          settings={settings}
          explore={(mode, item) => open(mode, item)}
        />
      )}
      {(page === 'thought' || page === 'cycle' || page === 'accept') && (
        <Explore
          key={cycleId ?? page}
          mode={page}
          profiles={settings.anxietyProfiles}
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
        <ExposureSection
          ladders={data.exposureLadders}
          behaviors={data.safetyBehaviors}
          trials={data.exposureTrials}
          daily={step}
          profiles={settings.anxietyProfiles}
          onHome={home}
          direction={data.directions.find(d => !d.hidden)}
        />
      )}
    </>
  )
}
