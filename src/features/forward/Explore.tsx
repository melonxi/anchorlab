import { useState } from 'react'
import { ArrowRight, Cloud, Feather } from 'lucide-react'
import { getThoughtGuide, type AnxietyProfileId } from '../../domain/anxietyProfile'
import { cycleLabels, type Reflection } from '../../domain/forward'
import type { EvidenceData, InnerVoiceId, WorryItem } from '../../domain/types'
import { INNER_VOICES } from '../../domain/catalogs'
import { db } from '../../storage/db'
import { Button, Feedback, Field, useAction } from '../../ui/primitives'
import { ThoughtRecordFlow } from '../worry-lab/ThoughtRecordFlow'
import { NoticeMotif } from './ForwardMotif'

const BODY_AREAS = ['脸和下颌', '颈肩', '胸口', '腹部', '手臂和双手', '腿和双脚', '其他部位', '暂时说不清'] as const

const CYCLE_PLACEHOLDERS = [
  '比如，轮到我发言了',
  '我担心会说错',
  '肩膀发紧，有点慌',
  '我请同事替我说',
  '我暂时松了口气',
  '下次我还是不太敢发言',
] as const

export function Explore({
  mode,
  data,
  profiles,
  worry: sourceWorry,
  seed,
  cycleId: sourceCycleId,
  discuss,
  close,
}: {
  mode: 'cycle' | 'accept' | 'thought'
  data: EvidenceData
  profiles?: AnxietyProfileId[]
  worry?: WorryItem
  seed?: string
  cycleId?: string
  discuss?: (id: string) => void
  close: () => void
}) {
  const guide = getThoughtGuide(profiles)
  const [savedId, setSavedId] = useState('')
  const [fresh, startFresh] = useState(false)
  const worry = fresh ? undefined : sourceWorry
  const cycleId = fresh ? undefined : sourceCycleId
  const [text, setText] = useState(worry?.text ?? seed ?? '')
  const [voice, setVoice] = useState<InnerVoiceId>()
  const [page, set] = useState<'choose' | 'quick' | 'deep' | 'notice' | 'cloud' | 'body' | 'saved'>('choose')
  const [response, write] = useState('')
  const [card, keep] = useState(false)
  const [parts, change] = useState(cycleLabels.map(() => ''))
  const [part, index] = useState(0)
  const [stage, advance] = useState(0)
  const [area, select] = useState('')
  const action = useAction()
  const note = text.trim()
  const selectedVoice = INNER_VOICES.find(v => v.id === voice)

  async function save(kind: Reflection['kind']) {
    const row: Reflection = {
      id: crypto.randomUUID(),
      createdAt: Date.now(),
      kind,
      text: kind === 'cycle' ? parts[0].trim() : kind === 'body' ? area : note,
      response: response.trim(),
      cycle: kind === 'cycle' ? parts : undefined,
      innerVoice: voice,
      worryId: worry?.id,
    }
    if (
      await action.run(() =>
        db.transaction('rw', [db.reflections, db.copingCards, db.worries], async () => {
          await db.reflections.add(row)
          if (card && row.response)
            await db.copingCards.add({
              id: crypto.randomUUID(),
              createdAt: Date.now(),
              sourceId: row.id,
              text: row.response,
            })
          if (worry) await db.worries.update(worry.id, { status: 'defused', processedAt: Date.now() })
        }),
      )
    ) {
      setSavedId(row.id)
      set('saved')
    }
  }

  if (page === 'saved')
    return (
      <section className="f-explore">
        <div className="f-paper-panel space-y-4">
          <h2 className="f-serif text-xl font-medium text-ink">已经收进「回望」了</h2>
          {card && <p className="text-sm text-muted">留给自己的话也已存为支持卡。</p>}
          {worry && <p className="text-sm text-muted">这条担忧已暂时搁置。</p>}
          <div className="flex flex-col gap-2 pt-1">
            {mode === 'cycle' && parts[1].trim() && discuss && (
              <Button variant="secondary" onClick={() => discuss(savedId)}>
                带着这个想法去理一理
              </Button>
            )}
            <Button onClick={close}>回到向前</Button>
          </div>
        </div>
      </section>
    )

  if (page === 'deep')
    return (
      <section className="f-explore">
        <ThoughtRecordFlow
          records={data.thoughtRecords}
          initialThought={note}
          initialVoice={voice}
          worryId={worry?.id}
          cycleId={cycleId}
          onSwitch={(thought, innerVoice) => {
            setText(thought)
            setVoice(innerVoice)
            set('choose')
          }}
          onAnother={() => {
            startFresh(true)
            setText('')
            setVoice(undefined)
            write('')
            keep(false)
            set('choose')
          }}
        />
      </section>
    )

  const canSave = page === 'quick' ? !!response.trim() : page === 'body' ? !!area : !!note

  return (
    <section className="f-explore">
      <div className="f-paper-panel space-y-5">
        {mode === 'cycle' ? (
          <>
            <p className="text-sm leading-6 text-muted">选一次具体经历，看看焦虑是怎么串起来的。除第一项外都可以跳过。</p>
            <div className="f-cycle">
              {cycleLabels.map((label, i) => (
                <button type="button" key={label} aria-pressed={part === i} onClick={() => index(i)}>
                  <small>
                    {i + 1} · {label}
                  </small>
                  {parts[i] && <span>{parts[i]}</span>}
                </button>
              ))}
            </div>
            <Field
              key={part}
              label={cycleLabels[part]}
              placeholder={CYCLE_PLACEHOLDERS[part]}
              value={parts[part]}
              onChange={v => change(parts.map((p, i) => (i === part ? v : p)))}
            />
            <div className="flex flex-col gap-2">
              {part < 5 && <Button onClick={() => index(part + 1)}>下一项</Button>}
              <Button
                variant={part < 5 ? 'ghost' : 'primary'}
                disabled={action.busy || !parts[0].trim()}
                onClick={() => void save('cycle')}
              >
                保存循环
              </Button>
            </div>
          </>
        ) : page === 'choose' ? (
          <>
            <Field
              label={mode === 'accept' ? '你注意到了什么念头？' : '此刻，什么念头在脑海里打转？'}
              multiline
              placeholder={guide.placeholder}
              value={text}
              onChange={setText}
            />
            {mode === 'accept' && <p className="text-xs leading-5 text-muted">{guide.defusionNote}</p>}

            {mode === 'thought' && (
              <div className="space-y-2">
                <p className="text-xs text-muted">像哪一种内心声音？（选填）</p>
                <div className="f-voice-row">
                  {INNER_VOICES.map(v => (
                    <button
                      type="button"
                      key={v.id}
                      className="f-voice-pill"
                      aria-pressed={voice === v.id}
                      onClick={() => setVoice(voice === v.id ? undefined : v.id)}
                    >
                      {v.name}
                    </button>
                  ))}
                </div>
                {selectedVoice && <p className="text-xs text-sage">「{selectedVoice.signature}」</p>}
              </div>
            )}

            {mode === 'thought' ? (
              <>
                <div className="f-branch-grid">
                  <button type="button" className="f-branch" disabled={!note} onClick={() => set('quick')}>
                    <div>
                      <strong>换个角度看看</strong>
                      <small>松动想法，写一句更公平的话</small>
                    </div>
                    <span className="f-branch-foot">
                      <ArrowRight size={16} />
                    </span>
                  </button>

                  <button
                    type="button"
                    className="f-branch"
                    data-tone="mist"
                    disabled={!note}
                    onClick={() => {
                      advance(0)
                      set('notice')
                    }}
                  >
                    <div>
                      <strong>拉开距离</strong>
                      <small>先不辩论，让念头轻轻经过</small>
                    </div>
                    <span className="f-branch-foot">
                      <Feather size={16} />
                    </span>
                  </button>
                </div>

                <div className="f-quiet-links">
                  <button type="button" onClick={() => set('deep')}>
                    深入梳理 · 完整思维记录
                  </button>
                  <span aria-hidden="true">·</span>
                  <button type="button" onClick={() => set('body')}>
                    直接感受身体
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="f-branch-grid">
                  <button
                    type="button"
                    className="f-branch"
                    data-tone="mist"
                    disabled={!note}
                    onClick={() => {
                      advance(0)
                      set('notice')
                    }}
                  >
                    <div>
                      <strong>我注意到……</strong>
                      <small>退一步，和念头拉开距离</small>
                    </div>
                    <span className="f-branch-foot">
                      <Feather size={16} />
                    </span>
                  </button>

                  <button
                    type="button"
                    className="f-branch"
                    data-tone="mist"
                    disabled={!note}
                    onClick={() => set('cloud')}
                  >
                    <div>
                      <strong>念头如云</strong>
                      <small>静静看着它停留或飘远</small>
                    </div>
                    <span className="f-branch-foot">
                      <Cloud size={16} />
                    </span>
                  </button>
                </div>

                <div className="f-quiet-links">
                  <button type="button" onClick={() => set('body')}>
                    给感受留一点空间
                  </button>
                </div>
              </>
            )}
          </>
        ) : (
          <>
            {(page === 'notice' || page === 'cloud') && (
              <div className="flex justify-center">
                <div className="f-sub-switch" role="group" aria-label="接纳方式">
                  <button
                    type="button"
                    aria-pressed={page === 'notice'}
                    onClick={() => {
                      advance(0)
                      set('notice')
                    }}
                  >
                    我注意到……
                  </button>
                  <button type="button" aria-pressed={page === 'cloud'} onClick={() => set('cloud')}>
                    念头如云
                  </button>
                </div>
              </div>
            )}

            {page === 'quick' && (
              <>
                <div className="f-note-card" data-compact="true">
                  <blockquote>「{note}」</blockquote>
                </div>
                <div className="f-prompt-list">
                  <small>可以顺着这几个问题核对一下：</small>
                  <ul>
                    {guide.prompts.map(q => (
                      <li key={q}>{q}</li>
                    ))}
                  </ul>
                </div>
              </>
            )}

            {page === 'notice' && (
              <>
                <div className="f-note-card" data-tone="mist">
                  <blockquote>
                    {[note, '我正在想，「' + note + '」', '我注意到，脑海中出现了「' + note + '」这个念头。'][stage]}
                  </blockquote>
                  <NoticeMotif stage={stage} />
                  <div className="f-dots" aria-hidden="true">
                    {[0, 1, 2].map(i => (
                      <span key={i} data-active={i <= stage} />
                    ))}
                  </div>
                </div>
                {stage < 2 ? (
                  <Button className="w-full" onClick={() => advance(stage + 1)}>
                    再退一步
                  </Button>
                ) : (
                  <p className="text-sm leading-6 text-muted">{guide.defusionNote}</p>
                )}
              </>
            )}

            {page === 'cloud' && (
              <>
                <div className="f-cloud">
                  <blockquote>{note}</blockquote>
                </div>
                <p className="text-sm leading-6 text-muted">看着念头像云一样经过。它可以停留，也可以慢慢飘远。</p>
              </>
            )}

            {page === 'body' && (
              <>
                <p className="text-sm font-medium text-ink">此刻，身体哪里最有感觉？</p>
                <div className="f-body-grid">
                  {BODY_AREAS.map(a => (
                    <button type="button" key={a} aria-pressed={a === area} onClick={() => select(a)}>
                      {a}
                    </button>
                  ))}
                </div>
                {area && (
                  <div className="f-body-focus">
                    <span className="f-body-ring" aria-hidden="true" />
                    <p className="text-sm leading-6">
                      留意「{area}」的温度、重量或松紧。按平常的节奏呼吸，不必改变它，随时可以停下。
                    </p>
                  </div>
                )}
              </>
            )}

            {(page !== 'notice' || stage === 2) && (
              <div className="space-y-4">
                <Field
                  label={page === 'quick' ? '换一句更公平、且你自己相信的话' : '想对自己说什么？（选填）'}
                  placeholder={page === 'quick' ? '用第一人称、现在时写一句温和且真实的话' : undefined}
                  value={response}
                  onChange={s => {
                    write(s)
                    if (!s.trim()) keep(false)
                  }}
                  maxLength={350}
                  multiline
                />
                {response.trim() && (
                  <label className="flex items-center gap-2 text-sm text-muted">
                    <input type="checkbox" checked={card} onChange={e => keep(e.target.checked)} />
                    同时存为支持卡
                  </label>
                )}
                <Button className="w-full" disabled={action.busy || !canSave} onClick={() => void save(page)}>
                  {worry ? '保存并暂时搁置担忧' : '保存到回望'}
                </Button>
              </div>
            )}

            <Button
              variant="ghost"
              className="w-full"
              onClick={() => {
                set('choose')
                advance(0)
              }}
            >
              换个方式
            </Button>
          </>
        )}
        <Feedback message={action.error} />
      </div>
    </section>
  )
}
