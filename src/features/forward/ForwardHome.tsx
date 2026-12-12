import { useState } from 'react'
import { ArrowRight, Check, ChevronRight, SlidersHorizontal } from 'lucide-react'
import {
  buildRecoveryPlan,
  SELECTABLE_PROFILES,
  type AnxietyProfileId,
  type PlanAction,
} from '../../domain/anxietyProfile'
import type { Direction } from '../../domain/forward'
import type { AppSettings, EvidenceData } from '../../domain/types'
import { db } from '../../storage/db'
import { Button, Feedback, Field, ModalSheet, useAction } from '../../ui/primitives'
import type { PracticeSection } from '../../store/useAppStore'
import { PlanMotif } from './ForwardMotif'

const STEP_LABELS = ['第一步', '第二步', '第三步'] as const

function DirectionEditor({ current, close }: { current?: Direction; close: () => void }) {
  const [draft, set] = useState<Direction>(
    () =>
      current ?? {
        id: crypto.randomUUID(),
        createdAt: Date.now(),
        value: '',
        title: '',
        goal: '',
        firstStep: '',
        hidden: false,
      },
  )
  const [confirm, ask] = useState(false)
  const action = useAction()

  async function save(remove = false) {
    if (
      await action.run(() =>
        remove
          ? db.directions.delete(draft.id)
          : db.directions.put({
              ...draft,
              title: draft.title.trim(),
              value: draft.value.trim(),
              goal: draft.goal.trim(),
              firstStep: draft.firstStep.trim(),
            }),
      )
    )
      close()
  }

  return (
    <ModalSheet title="我的方向" onClose={close}>
      <div className="space-y-4">
        <p className="text-sm leading-6 text-muted">如果焦虑不再限制你，你最想慢慢找回什么？</p>
        <Field
          label="我希望"
          placeholder="更自在地与人相处"
          value={draft.title}
          maxLength={80}
          onChange={title => set({ ...draft, title })}
        />
        <Field
          label="我重视的（选填）"
          placeholder="和朋友保持联系"
          value={draft.value}
          onChange={value => set({ ...draft, value })}
        />
        <Field
          label="一个具体目标（选填）"
          placeholder="参加一次朋友聚会"
          value={draft.goal}
          onChange={goal => set({ ...draft, goal })}
        />
        <Button className="w-full" disabled={action.busy || !draft.title.trim()} onClick={() => void save()}>
          保存方向
        </Button>
        {current && (
          <Button variant="ghost" disabled={action.busy} onClick={() => (confirm ? void save(true) : ask(true))}>
            {confirm ? '确认删除方向，保留历史记录' : '删除方向'}
          </Button>
        )}
        <Feedback message={action.error} />
      </div>
    </ModalSheet>
  )
}

export function ForwardHome({
  data,
  settings,
  open,
  goRelax,
}: {
  data: EvidenceData
  settings: AppSettings
  open: (s: PracticeSection) => void
  goRelax: () => void
}) {
  const savedProfiles = settings.anxietyProfiles
  const configured = !!(savedProfiles && savedProfiles.length > 0)
  const [picking, setPicking] = useState(false)
  const [draft, setDraft] = useState<AnxietyProfileId[]>(() =>
    savedProfiles ? savedProfiles.filter(id => id !== 'general') : [],
  )
  const [editingDirection, setEditingDirection] = useState(false)
  const action = useAction()

  const showPicker = picking || !configured

  function toggleProfile(id: AnxietyProfileId) {
    setDraft(prev => {
      if (prev.includes(id)) return prev.filter(x => x !== id)
      if (prev.length >= 2) return [prev[1], id]
      return [...prev, id]
    })
  }

  async function saveProfiles(next: AnxietyProfileId[]) {
    if (!next.length) return
    const ok = await action.run(async () => {
      const updated = await db.settings.update('app', { anxietyProfiles: next })
      if (!updated) {
        await db.settings.put({ ...settings, id: 'app', anxietyProfiles: next })
      }
    })
    if (ok) setPicking(false)
  }

  function handleAction(kind: PlanAction) {
    if (kind === 'relax') {
      goRelax()
      return
    }
    open(kind)
  }

  if (showPicker) {
    return (
      <section className="forward" aria-label="确认困扰类型">
        <header className="f-pick-head">
          <h1>向前</h1>
          <p className="f-serif f-pick-lead">先确认你最近正在面对哪一种困扰，这里只为你留下真正对症的练习。</p>
          <small>可勾选 1–2 项，随时可换 · 仅作自助参考，非医学诊断</small>
        </header>

        <div className="f-type-list" role="group" aria-label="焦虑困扰类型">
          {SELECTABLE_PROFILES.map(profile => {
            const active = draft.includes(profile.id)
            return (
              <button
                key={profile.id}
                type="button"
                className="f-type-card"
                aria-pressed={active}
                onClick={() => toggleProfile(profile.id)}
              >
                <span className="f-type-check" aria-hidden="true">
                  {active && <Check size={13} strokeWidth={2.5} />}
                </span>
                <div>
                  <strong>{profile.headline}</strong>
                  <small>{profile.description}</small>
                </div>
              </button>
            )
          })}
        </div>

        <div className="f-pick-foot">
          <Button
            className="w-full"
            disabled={action.busy || draft.length === 0}
            onClick={() => void saveProfiles(draft)}
          >
            进入我的练习路线 <ArrowRight size={15} />
          </Button>
          <button
            type="button"
            className="f-quiet-btn"
            disabled={action.busy}
            onClick={() => void saveProfiles(['general'])}
          >
            说不清，只是日常比较紧绷 <ChevronRight size={14} />
          </button>
          {configured && (
            <button type="button" className="f-quiet-btn" onClick={() => setPicking(false)}>
              返回当前路线
            </button>
          )}
          <Feedback message={action.error} />
        </div>
      </section>
    )
  }

  const plan = buildRecoveryPlan(savedProfiles!)
  const dir = data.directions[0]
  const parkedCount = data.worries.filter(w => w.status === 'parked').length
  const ladderCount = data.exposureLadders.filter(l => !l.guided).length
  const hasWorryStep = plan.steps.some(s => s.action === 'worry')
  const hasRelaxStep = plan.steps.some(s => s.action === 'relax')

  return (
    <section className="forward" aria-label="我的练习路线">
      <header className="f-plan-head">
        <h1>向前</h1>
        <button
          type="button"
          className="f-profile-pill"
          onClick={() => {
            setDraft(savedProfiles!.filter(id => id !== 'general'))
            setPicking(true)
          }}
        >
          <SlidersHorizontal size={13} aria-hidden="true" />
          <span>{plan.label}</span>
          <small>更换</small>
        </button>
      </header>

      <p className="f-insight">{plan.insight}</p>

      <div className="f-plan-list">
        {plan.steps.map((step, idx) => {
          const badge =
            step.action === 'worry' && parkedCount > 0
              ? `有 ${parkedCount} 条寄存担忧`
              : step.action === 'exposure' && ladderCount > 0
                ? `已有 ${ladderCount} 座阶梯`
                : undefined

          return (
            <button
              key={step.action}
              type="button"
              className="f-plan-card"
              data-tone={step.tone}
              onClick={() => handleAction(step.action)}
            >
              <div className="f-plan-eyebrow">
                <span>{STEP_LABELS[idx]}</span>
                {badge && <small>{badge}</small>}
              </div>

              <div className="f-plan-body">
                <h2 className="f-serif">{step.title}</h2>
                <p>{step.summary}</p>
              </div>

              <div className="f-plan-bottom">
                <PlanMotif kind={step.art} />
                <span className="f-plan-cta">
                  {step.cta} <ArrowRight size={14} />
                </span>
              </div>
            </button>
          )
        })}
      </div>

      {plan.professionalNote && <p className="f-plan-note">{plan.professionalNote}</p>}

      <footer className="f-plan-foot">
        {!hasWorryStep && parkedCount > 0 && (
          <button type="button" className="f-quiet-btn" onClick={() => open('worry')}>
            有 {parkedCount} 条寄存的担忧 · 去看看 <ChevronRight size={14} />
          </button>
        )}
        {!hasRelaxStep && plan.relaxHint && (
          <button type="button" className="f-quiet-btn" onClick={goRelax}>
            {plan.relaxHint} <ChevronRight size={14} />
          </button>
        )}
        <button type="button" className="f-quiet-btn f-dir-link" onClick={() => setEditingDirection(true)}>
          {dir && !dir.hidden ? `我的方向 · ${dir.title}` : '写下我的方向（选填）'}
        </button>
      </footer>

      {editingDirection && <DirectionEditor current={dir} close={() => setEditingDirection(false)} />}
    </section>
  )
}
