import { useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { Info, X } from 'lucide-react'
import { ANXIETY_SCALE } from '../domain/catalogs'
import { OUTCOME_LABEL, type OutcomeResult } from '../domain/types'

export function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-3xl border border-line bg-card p-5 ${className}`}>{children}</section>
}

const variants = {
  primary: 'bg-sage text-white hover:bg-[#3d5e52]',
  secondary: 'border border-line bg-card text-ink hover:bg-sage-light',
  ghost: 'text-sage hover:bg-sage-light',
}

export function Button({
  className = '',
  variant = 'primary',
  type = 'button',
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: keyof typeof variants }) {
  return (
    <button
      type={type}
      className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition-colors disabled:opacity-50 ${variants[variant]} ${className}`}
      {...props}
    />
  )
}

export function InfoTip({ label = '说明', text }: { label?: string; text: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="relative inline-flex flex-col items-end">
      <button
        type="button"
        aria-expanded={open}
        aria-label={label}
        onClick={() => setOpen(v => !v)}
        className="inline-flex size-8 items-center justify-center rounded-full text-quiet transition-colors hover:bg-sage-light hover:text-sage"
      >
        <Info size={16} />
      </button>
      {open && (
        <div
          role="note"
          className="mt-1.5 w-72 max-w-[82vw] rounded-2xl border border-line bg-card p-3.5 text-xs leading-5 text-muted shadow-md"
        >
          {text}
        </div>
      )}
    </div>
  )
}

export function SectionHeader({ title, info }: { title: string; info?: string }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {info && (
          <button
            type="button"
            aria-expanded={open}
            aria-label={`${title}说明`}
            onClick={() => setOpen(v => !v)}
            className={`inline-flex size-9 items-center justify-center rounded-full transition-colors ${
              open ? 'bg-sage-light text-sage' : 'text-quiet hover:bg-sage-light hover:text-sage'
            }`}
          >
            <Info size={17} />
          </button>
        )}
      </div>
      {info && open && (
        <p className="rounded-2xl bg-sage-light/70 px-3.5 py-2.5 text-xs leading-5 text-muted">{info}</p>
      )}
    </div>
  )
}

export function Subnav({
  items,
  selected,
  onChange,
  label = '分类',
}: {
  items: readonly (readonly [string, string])[]
  selected: string
  onChange: (value: string) => void
  label?: string
}) {
  return (
    <nav aria-label={label} className="grid auto-cols-fr grid-flow-col gap-1 rounded-2xl border border-line bg-[#eeece4]/70 p-1">
      {items.map(([key, name]) => (
        <button
          key={key}
          type="button"
          aria-pressed={selected === key}
          onClick={() => onChange(key)}
          className={`min-h-10 rounded-xl px-2 py-1.5 text-xs font-semibold transition-colors sm:text-sm ${
            selected === key ? 'bg-card text-sage shadow-sm' : 'text-muted hover:text-ink'
          }`}
        >
          {name}
        </button>
      ))}
    </nav>
  )
}

export function AnxietySlider({
  label = '焦虑刻度（0–10）',
  value,
  onChange,
  showScaleHint = true,
}: {
  label?: string
  value: number
  onChange: (n: number) => void
  showScaleHint?: boolean
}) {
  const id = useId()
  const clamped = Math.min(10, Math.max(0, Math.round(value)))
  const info = ANXIETY_SCALE[clamped]
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <output
          htmlFor={id}
          className={`tabular rounded-lg px-2 py-0.5 text-xs font-semibold ${
            clamped === 4
              ? 'bg-earth-light text-[#8b572a]'
              : 'bg-sage-light text-sage'
          }`}
        >
          {clamped} · {info.label}
        </output>
      </div>
      <input
        className="block h-7 w-full cursor-pointer accent-sage"
        type="range"
        id={id}
        min={0}
        max={10}
        value={clamped}
        onChange={e => onChange(+e.target.value)}
      />
      {showScaleHint && <p className="text-[11px] text-muted">{info.hint}</p>}
    </div>
  )
}

export function ProbabilitySlider({
  label = '发生概率',
  value,
  onChange,
}: {
  label?: string
  value: number
  onChange: (n: number) => void
}) {
  const id = useId()
  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-3">
        <label htmlFor={id} className="text-sm font-medium">
          {label}
        </label>
        <output htmlFor={id} className="tabular min-w-10 rounded-lg bg-mist-light px-2 py-0.5 text-center text-xs font-bold text-mist">
          {value}%
        </output>
      </div>
      <input
        className="block h-7 w-full cursor-pointer accent-mist"
        type="range"
        id={id}
        min={0}
        max={100}
        value={value}
        onChange={e => onChange(+e.target.value)}
      />
    </div>
  )
}

export function SudsSlider({
  label = '焦虑刻度',
  value,
  onChange,
  max = 10,
}: {
  label?: string
  value: number
  onChange: (n: number) => void
  max?: number
}) {
  if (max === 100) return <ProbabilitySlider label={label} value={value} onChange={onChange} />
  return <AnxietySlider label={label} value={value} onChange={onChange} showScaleHint={false} />
}

export function TapScale({ label, value, onChange }: { label: string; value?: number; onChange: (n: number) => void }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm font-medium">{label}</legend>
      <div className="grid grid-cols-6 gap-1.5 min-[420px]:grid-cols-11">
        {Array.from({ length: 11 }, (_, i) => (
          <button
            key={i}
            type="button"
            aria-pressed={value === i}
            className={`min-h-10 rounded-lg border border-line text-sm font-semibold ${
              value === i ? 'bg-sage text-white' : 'bg-card text-muted hover:bg-sage-light'
            }`}
            onClick={() => onChange(i)}
          >
            {i}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

export const inputClass =
  'w-full min-w-0 rounded-xl border border-line bg-card px-3.5 py-3 text-sm text-ink placeholder:text-muted/70'

export function Field({
  label,
  value,
  onChange,
  placeholder,
  multiline = false,
  maxLength = 2000,
}: {
  label: string
  value: string
  onChange: (s: string) => void
  placeholder?: string
  multiline?: boolean
  maxLength?: number
}) {
  return (
    <label className="block space-y-1.5">
      <span className="block text-sm font-medium">{label}</span>
      {multiline ? (
        <textarea
          className={`${inputClass} resize-y`}
          rows={3}
          value={value}
          onChange={e => onChange(e.target.value)}
          maxLength={maxLength}
          placeholder={placeholder}
        />
      ) : (
        <input
          className={inputClass}
          value={value}
          onChange={e => onChange(e.target.value)}
          maxLength={maxLength}
          placeholder={placeholder}
        />
      )}
    </label>
  )
}

export function OutcomePicker({
  value,
  onChange,
}: {
  value?: OutcomeResult
  onChange: (v: OutcomeResult | undefined) => void
}) {
  return (
    <fieldset className="space-y-2">
      <legend className="text-sm font-medium">结果如何？</legend>
      <div className="grid grid-cols-2 gap-2">
        {(Object.keys(OUTCOME_LABEL) as OutcomeResult[]).map(key => (
          <Button
            key={key}
            variant={value === key ? 'primary' : 'secondary'}
            aria-pressed={value === key}
            onClick={() => onChange(value === key ? undefined : key)}
          >
            {OUTCOME_LABEL[key]}
          </Button>
        ))}
      </div>
    </fieldset>
  )
}

export function ModalSheet({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const id = useId()
  useEffect(() => {
    const dialog = ref.current
    if (!dialog) return
    dialog.showModal()
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      dialog.close()
      document.body.style.overflow = overflow
    }
  }, [])
  return (
    <dialog
      ref={ref}
      aria-labelledby={id}
      className="fixed inset-x-0 bottom-0 top-auto m-0 mx-auto max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-t-3xl border border-line bg-card p-5 text-ink shadow-xl backdrop:bg-ink/35 sm:inset-0 sm:m-auto sm:w-[calc(100%-2rem)] sm:rounded-3xl sm:p-6"
      onCancel={e => {
        e.preventDefault()
        onClose()
      }}
      onClick={e => {
        if (e.target === e.currentTarget) {
          const r = e.currentTarget.getBoundingClientRect()
          if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) onClose()
        }
      }}
    >
      <div className="no-print mb-4 flex items-center justify-between gap-4">
        <h2 id={id} className="text-lg font-semibold">
          {title}
        </h2>
        <Button variant="ghost" className="w-11 px-0" aria-label="关闭" onClick={onClose}>
          <X size={19} />
        </Button>
      </div>
      {children}
    </dialog>
  )
}

export function useElapsed(start: number | null) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (start === null) return
    const tick = () => setNow(Date.now())
    const id = window.setInterval(tick, 100)
    document.addEventListener('visibilitychange', tick)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [start])
  return start === null ? 0 : Math.max(0, (now - start) / 1000)
}

export function clock(seconds: number) {
  const s = Math.max(0, Math.floor(seconds))
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
}

export function downloadText(filename: string, content: string, type = 'text/plain;charset=utf-8') {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function useAction() {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  async function run(action: () => Promise<unknown>) {
    if (busy) return false
    setBusy(true)
    setError('')
    try {
      await action()
      return true
    } catch {
      setError('保存失败，请确认浏览器允许本地存储后重试。')
      return false
    } finally {
      setBusy(false)
    }
  }
  return { busy, error, run }
}

export function Feedback({ message }: { message: string }) {
  return message ? (
    <p className="rounded-xl bg-earth-light px-3 py-2.5 text-sm leading-6 text-ink" role="status">
      {message}
    </p>
  ) : null
}
