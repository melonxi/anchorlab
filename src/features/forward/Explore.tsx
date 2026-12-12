import { useState } from 'react'
import { ArrowRight, Cloud, Feather } from 'lucide-react'
import { cycleLabels, type Reflection } from '../../domain/forward'
import type { EvidenceData, InnerVoiceId, WorryItem } from '../../domain/types'
import { INNER_VOICES } from '../../domain/catalogs'
import { db } from '../../storage/db'
import { Button, Card, Feedback, Field, useAction } from '../../ui/primitives'
import { ThoughtRecordFlow } from '../worry-lab/ThoughtRecordFlow'

export function Explore({
  mode,
  data,
  worry: sourceWorry,
  seed,
  cycleId: sourceCycleId,
  discuss,
  close,
}: {
  mode: 'cycle' | 'accept' | 'thought'
  data: EvidenceData
  worry?: WorryItem
  seed?: string
  cycleId?: string
  discuss?: (id: string) => void
  close: () => void
}) {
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
      <Card className="space-y-4">
        <h2 className="font-semibold">这次经历已收入「回望」</h2>
        {card && <p>留给自己的话也已存为支持卡。</p>}
        {worry && <p>这条担忧已暂时搁置。</p>}
        {mode === 'cycle' && parts[1].trim() && discuss && (
          <Button variant="secondary" onClick={() => discuss(savedId)}>
            带着这个想法去内心对话
          </Button>
        )}
        <Button onClick={close}>回到向前</Button>
      </Card>
    )
  if (page === 'deep')
    return (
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
    )
  const canSave = page === 'quick' ? !!response.trim() : page === 'body' ? !!area : !!note
  return (
    <Card className="space-y-4">
      {mode === 'cycle' ? (
        <>
          <p className="text-sm text-muted">选一次具体经历，看看发生了什么。除了第一项，其余都可以跳过。</p>
          <div className="f-cycle">
            {cycleLabels.map((label, i) => (
              <button type="button" key={label} aria-pressed={part === i} onClick={() => index(i)}>
                <small>
                  {i + 1}　{label}
                </small>
                {parts[i] && <span>{parts[i]}</span>}
              </button>
            ))}
          </div>
          <Field
            key={part}
            label={cycleLabels[part]}
            placeholder={
              [
                '比如，轮到我发言了',
                '我担心会说错',
                '肩膀发紧，有点慌',
                '我请同事替我说',
                '我暂时松了口气',
                '下次我还是不太敢发言',
              ][part]
            }
            value={parts[part]}
            onChange={v => change(parts.map((p, i) => (i === part ? v : p)))}
          />
          {part < 5 && <Button onClick={() => index(part + 1)}>下一项</Button>}
          <Button
            variant={part < 5 ? 'ghost' : 'primary'}
            disabled={action.busy || !parts[0].trim()}
            onClick={() => void save('cycle')}
          >
            保存循环
          </Button>
        </>
      ) : page === 'choose' ? (
        <>
          <Field
            label={mode === 'thought' ? '有什么想法正在困扰你？' : '你注意到了什么念头？'}
            multiline
            placeholder="写下一句话，就可以选择下方的练习"
            value={text}
            onChange={setText}
          />
          {mode === 'thought' && (
            <>
              <p className="text-sm">像哪一种内心声音？（选填）</p>
              <div className="f-voices">
                {INNER_VOICES.map(v => (
                  <button
                    type="button"
                    key={v.id}
                    aria-pressed={voice === v.id}
                    onClick={() => setVoice(voice === v.id ? undefined : v.id)}
                  >
                    {v.name}
                    <small>{v.signature}</small>
                  </button>
                ))}
              </div>
              <button type="button" className="f-path" disabled={!note} onClick={() => set('quick')}>
                换个角度看看 <ArrowRight size={16} />
              </button>
            </>
          )}
          <button type="button" className="f-path" disabled={!note} onClick={() => set('notice')}>
            我注意到…… · 和念头拉开距离 <Feather size={16} />
          </button>
          {mode === 'thought' ? (
            <button type="button" className="f-path" onClick={() => set('deep')}>
              深入梳理 · 完整思维记录 <ArrowRight size={16} />
            </button>
          ) : (
            <>
              <button type="button" className="f-path" disabled={!note} onClick={() => set('cloud')}>
                念头如云 <Cloud size={18} />
              </button>
              <button type="button" className="f-path" onClick={() => set('body')}>
                给感受留一点空间 <ArrowRight size={16} />
              </button>
            </>
          )}
        </>
      ) : (
        <>
          {page === 'quick' && (
            <>
              <blockquote className="f-quote">{note}</blockquote>
              <p className="text-sm text-muted">
                如果朋友这么想，你会怎样回应？也可以想一想，还有哪些事实没被注意到。
              </p>
            </>
          )}
          {page === 'notice' && (
            <>
              <blockquote className="f-quote">
                {[note, '我正在想，「' + note + '」', '我注意到，脑海中出现了「' + note + '」这个念头。'][stage]}
              </blockquote>
              {stage < 2 ? (
                <Button onClick={() => advance(stage + 1)}>再退一步</Button>
              ) : (
                <p>读一读这句话。你可以让这个念头留在这里，再把注意力带回眼前。</p>
              )}
            </>
          )}
          {page === 'cloud' && (
            <>
              <div className="f-cloud">
                <blockquote>{note}</blockquote>
              </div>
              <p className="text-sm text-muted">看着念头像云一样经过。它可以停留，也可以慢慢飘远。</p>
            </>
          )}
          {page === 'body' && (
            <>
              <p>此刻，哪里最有感觉？</p>
              <div className="f-voices">
                {['脸和下颌', '颈肩', '胸口', '腹部', '手臂和双手', '腿和双脚', '其他部位', '暂时说不清'].map(
                  a => (
                    <button type="button" key={a} aria-pressed={a === area} onClick={() => select(a)}>
                      {a}
                    </button>
                  ),
                )}
              </div>
              <p className="text-sm text-muted">
                留意这里的温度、重量或松紧。按平常的节奏呼吸，不必改变它。随时可以停下。
              </p>
            </>
          )}
          {(page !== 'notice' || stage === 2) && (
            <>
              <Field
                label={page === 'quick' ? '换一句更公平的话' : '想对自己说什么？（选填）'}
                value={response}
                onChange={s => {
                  write(s)
                  if (!s.trim()) keep(false)
                }}
                maxLength={350}
                multiline
              />
              {response.trim() && (
                <label className="flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={card} onChange={e => keep(e.target.checked)} />
                  同时存为支持卡
                </label>
              )}
              <Button disabled={action.busy || !canSave} onClick={() => void save(page)}>
                {worry ? '保存并暂时搁置担忧' : '保存到回望'}
              </Button>
            </>
          )}
          <Button
            variant="ghost"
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
    </Card>
  )
}
