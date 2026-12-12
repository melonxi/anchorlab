import { useState } from 'react'
import { CloudFog, MoonStar, Snowflake, Sun, Waves } from 'lucide-react'
import { GlassButton } from '@/components/liquid-glass/glass-button'
import { AMBIENCE_THEMES } from '../domain/ambience'
import type { AmbienceTheme, AppSettings } from '../domain/types'
import { db, resetLocalData } from '../storage/db'
import { clearAllThoughtDrafts } from '../storage/drafts'
import { decryptString, encryptString, exportAllData, importAllData } from '../storage/backup'
import { Button, Feedback, ModalSheet, downloadText, inputClass } from './primitives'

const AMBIENCE_ICONS: Record<AmbienceTheme, typeof CloudFog> = {
  mist: CloudFog,
  snow: Snowflake,
  ocean: Waves,
  spotlight: Sun,
  night: MoonStar,
}

export function SettingsModal({
  settings,
  onClose,
  onReplace,
}: {
  settings: AppSettings
  onClose: () => void
  onReplace: () => void
}) {
  const [draft, setDraft] = useState<AppSettings>({ ...settings, ambience: settings.ambience ?? 'mist' })
  const [password, setPassword] = useState('')
  const [selected, setSelected] = useState<{ filename: string; text: string; encrypted: boolean } | null>(null)
  const [confirmed, setConfirmed] = useState(false)
  const [erase, setErase] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function perform(action: () => Promise<void>) {
    if (busy) return
    setBusy(true)
    setMessage('')
    try {
      await action()
    } catch (e) {
      setMessage(
        e instanceof SyntaxError
          ? '文件格式错误，请选择澄锚备份。'
          : e instanceof Error
            ? e.message
            : '未能完成，请重试。',
      )
    } finally {
      setBusy(false)
    }
  }

  async function backup(encrypted: boolean) {
    if (encrypted && password.length < 10) throw new Error('请设置至少 10 个字符的备份密码。')
    const raw = await exportAllData()
    downloadText(
      encrypted ? '澄锚-加密备份.anchorlab.json' : '澄锚-明文备份.anchorlab.json',
      encrypted ? await encryptString(raw, password) : raw,
      'application/json',
    )
    setMessage('备份已生成。')
  }

  return (
    <ModalSheet title="设置" onClose={onClose}>
      <div className="space-y-6">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">练习背景</h3>
          </div>
          <div className="grid grid-cols-5 gap-1" role="radiogroup" aria-label="练习背景">
            {AMBIENCE_THEMES.map((t) => {
              const Icon = AMBIENCE_ICONS[t.id]
              const active = (draft.ambience ?? 'mist') === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => setDraft({ ...draft, ambience: t.id })}
                  className={`flex flex-col items-center gap-1.5 rounded-2xl border p-2 transition-all ${
                    active
                      ? 'border-sage bg-sage-light/70 ring-1 ring-sage dark:border-white/40 dark:bg-white/18 dark:ring-white/35'
                      : 'border-black/8 bg-white/55 hover:border-sage/50 dark:border-white/12 dark:bg-white/6 dark:hover:border-white/30'
                  }`}
                >
                  <span
                    className={`grid size-8 place-items-center rounded-xl border border-black/8 ${
                      t.dark ? 'text-white/90' : 'text-ink/75'
                    }`}
                    style={{ background: t.swatch }}
                  >
                    <Icon size={17} strokeWidth={1.7} />
                  </span>
                  <span className="text-xs font-medium">{t.name}</span>
                </button>
              )
            })}
          </div>
        </div>

        <div className="space-y-3 border-t border-black/10 pt-4 dark:border-white/15">
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1.5 text-sm">
              <span className="block font-medium">担忧时间</span>
              <input
                className={inputClass}
                type="time"
                value={draft.worryTime}
                onChange={(e) => setDraft({ ...draft, worryTime: e.target.value })}
              />
            </label>
            <label className="space-y-1.5 text-sm">
              <span className="block font-medium">时长（分钟）</span>
              <input
                className={inputClass}
                type="number"
                min={1}
                max={60}
                value={draft.worryDurationMin}
                onChange={(e) => setDraft({ ...draft, worryDurationMin: e.target.valueAsNumber || 0 })}
              />
            </label>
          </div>
          <label className="flex items-center gap-2.5 text-sm">
            <input
              className="size-4 accent-sage"
              type="checkbox"
              checked={draft.soundEnabled}
              onChange={(e) => setDraft({ ...draft, soundEnabled: e.target.checked })}
            />
            允许练习声音与语音引导
          </label>
          <label className="flex items-center gap-2.5 text-sm">
            <input
              className="size-4 accent-sage"
              type="checkbox"
              checked={!!draft.worryNotifyEnabled}
              onChange={(e) => setDraft({ ...draft, worryNotifyEnabled: e.target.checked })}
            />
            担忧时间提醒（页面打开时）
          </label>
          <GlassButton
            size="md"
            material="tinted"
            className="bg-sage text-white"
            disabled={
              busy ||
              !draft.worryTime ||
              !Number.isInteger(draft.worryDurationMin) ||
              draft.worryDurationMin < 1 ||
              draft.worryDurationMin > 60
            }
            onClick={() =>
              void perform(async () => {
                if (draft.worryNotifyEnabled) {
                  if (typeof Notification === 'undefined') throw new Error('当前浏览器不支持通知。')
                  const permission =
                    Notification.permission === 'default'
                      ? await Notification.requestPermission()
                      : Notification.permission
                  if (permission !== 'granted') throw new Error('请在浏览器设置中允许通知，或关闭提醒。')
                }
                await db.settings.put(draft)
                onClose()
              })
            }
          >
            保存偏好
          </GlassButton>
        </div>

        <details className="space-y-3 border-t border-black/10 pt-4 dark:border-white/15">
          <summary className="text-sm font-semibold">本地备份与恢复</summary>
          <div className="mt-3 space-y-3">
            <p className="text-xs leading-5 text-muted dark:text-white/65">记录保存在当前浏览器。备份包含已保存的记录和设置，草稿除外。</p>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium">备份密码（至少 10 位）</span>
              <input
                type="password"
                autoComplete="off"
                className={inputClass}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </label>
            <div className="flex flex-wrap gap-2">
              <Button disabled={busy} onClick={() => void perform(() => backup(true))}>
                导出加密备份
              </Button>
              <Button variant="secondary" disabled={busy} onClick={() => void perform(() => backup(false))}>
                导出明文
              </Button>
            </div>
            <label className="block space-y-1.5 text-sm">
              <span className="block font-medium">从备份恢复</span>
              <input
                type="file"
                className={`${inputClass} text-xs`}
                accept=".json,application/json"
                disabled={busy}
                onChange={(e) => {
                  const file = e.target.files?.[0]
                  setSelected(null)
                  setConfirmed(false)
                  if (file)
                    void perform(async () => {
                      if (file.size > 20 * 1024 * 1024) throw new Error('文件超过 20 MB。')
                      const text = await file.text()
                      const value = JSON.parse(text)
                      setSelected({ filename: file.name, text, encrypted: value?.encrypted === true })
                    })
                }}
              />
            </label>
            {selected && (
              <>
                <p className="break-all text-xs text-muted">已选：{selected.filename}</p>
                <label className="flex items-start gap-2 text-xs">
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4 accent-sage"
                    checked={confirmed}
                    onChange={(e) => setConfirmed(e.target.checked)}
                  />
                  替换此浏览器的全部记录和设置，并清除草稿
                </label>
                <Button
                  variant="secondary"
                  disabled={!confirmed || busy}
                  onClick={() =>
                    void perform(async () => {
                      await importAllData(
                        selected.encrypted ? await decryptString(selected.text, password) : selected.text,
                      )
                      clearAllThoughtDrafts()
                      onReplace()
                      const restored = await db.settings.get('app')
                      if (restored) setDraft({ ...restored, ambience: restored.ambience ?? 'mist' })
                      setSelected(null)
                      setConfirmed(false)
                      setPassword('')
                      setMessage('已恢复备份。')
                    })
                  }
                >
                  确认恢复
                </Button>
              </>
            )}
          </div>
        </details>

        <details className="space-y-2 border-t border-black/10 pt-4 dark:border-white/15">
          <summary className="text-sm font-semibold">关于与求助方式</summary>
          <div className="mt-2 space-y-2 text-xs leading-5 text-muted dark:text-white/65">
            <p>澄锚提供认知行为自助练习。新发、剧烈或异常的身体不适，请及时就医。</p>
            <p>
              中国大陆心理援助热线{' '}
              <a className="font-semibold text-sage underline" href="tel:12356">
                12356
              </a>
              ，医疗急救{' '}
              <a className="font-semibold text-sage underline" href="tel:120">
                120
              </a>
              。
            </p>
          </div>
        </details>

        <details className="border-t border-black/10 pt-4 dark:border-white/15">
          <summary className="text-sm font-semibold text-[#924631] dark:text-[#ff9b90]">清除本地数据</summary>
          <label className="my-4 flex items-center gap-2 text-sm">
            <input type="checkbox" checked={erase} onChange={(e) => setErase(e.target.checked)} />
            删除全部练习、草稿和自定义卡片，并重置设置
          </label>
          <Button
            disabled={busy || !erase}
            className="bg-[#924631]"
            onClick={() =>
              void perform(async () => {
                await resetLocalData()
                clearAllThoughtDrafts()
                onReplace()
                onClose()
              })
            }
          >
            永久清除
          </Button>
        </details>
        <div className="sticky bottom-0">
          <Feedback message={message} />
        </div>
      </div>
    </ModalSheet>
  )
}
