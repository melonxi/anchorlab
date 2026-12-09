import { useState } from 'react'
import { CloudFog, MoonStar, Snowflake, Sun, Waves } from 'lucide-react'
import { AMBIENCE_THEMES } from '../domain/ambience'
import type { AmbienceTheme, AppSettings } from '../domain/types'
import { db } from '../storage/db'
import { decryptString, encryptString, exportAllData, importAllData } from '../storage/backup'
import { Button, Feedback, ModalSheet, downloadText, inputClass } from './primitives'

const AMBIENCE_ICONS: Record<AmbienceTheme, typeof CloudFog> = {
  mist: CloudFog,
  snow: Snowflake,
  ocean: Waves,
  spotlight: Sun,
  night: MoonStar,
}

export function SettingsModal({ settings, onClose }: { settings: AppSettings; onClose: () => void }) {
  const [draft, setDraft] = useState<AppSettings>({ ...settings, ambience: settings.ambience ?? 'mist' })
  const [password, setPassword] = useState('')
  const [selected, setSelected] = useState<{ filename: string; text: string; encrypted: boolean } | null>(null)
  const [confirmed, setConfirmed] = useState(false)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)

  async function perform(action: () => Promise<void>) {
    setBusy(true)
    setMessage('')
    try {
      await action()
    } catch (e) {
      setMessage(e instanceof Error ? e.message : '未能完成，请重试。')
    } finally {
      setBusy(false)
    }
  }

  async function selectAmbience(id: AmbienceTheme) {
    const next = { ...draft, ambience: id }
    setDraft(next)
    try {
      await db.settings.put(next)
    } catch {
      setMessage('无法保存心境设置。')
    }
  }

  async function toggleNotify(checked: boolean) {
    if (checked && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        const perm = await Notification.requestPermission()
        if (perm !== 'granted') {
          setMessage('浏览器未开启通知权限，可在浏览器设置中允许通知。')
          return
        }
      } catch {
        setMessage('当前浏览器不支持通知。')
        return
      }
    }
    const next = { ...draft, worryNotifyEnabled: checked }
    setDraft(next)
    await perform(async () => {
      await db.settings.put(next)
      setMessage(checked ? '已开启担忧时间提醒（应用打开时生效）。' : '已关闭担忧时间提醒。')
    })
  }
  async function backup(encrypted: boolean) {
    if (encrypted && password.length < 10) throw new Error('请设置至少 10 个字符的备份密码。')
    const raw = await exportAllData()
    downloadText(
      encrypted ? '澄锚-加密备份.anchorlab.json' : '澄锚-明文备份.anchorlab.json',
      encrypted ? await encryptString(raw, password) : raw,
      'application/json',
    )
    setMessage('已生成备份，请妥善保存文件和密码。')
  }

  return (
    <ModalSheet title="设置" onClose={onClose}>
      <div className="space-y-6">
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold">此刻页心境</h3>
            <span className="text-xs text-muted">点选即刻生效</span>
          </div>
          <div className="grid grid-cols-5 gap-2" role="radiogroup" aria-label="此刻页心境">
            {AMBIENCE_THEMES.map(t => {
              const Icon = AMBIENCE_ICONS[t.id]
              const active = (draft.ambience ?? 'mist') === t.id
              return (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => void selectAmbience(t.id)}
                  className={`flex flex-col items-center gap-1.5 rounded-2xl border p-2 transition-all ${
                    active
                      ? 'border-sage bg-sage-light/70 ring-1 ring-sage'
                      : 'border-line bg-canvas/70 hover:border-sage/50'
                  }`}
                >
                  <span
                    className={`grid size-10 place-items-center rounded-xl border border-black/8 ${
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

        <div className="space-y-3 border-t border-line pt-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1.5 text-sm">
              <span className="block font-medium">担忧时间</span>
              <input
                className={inputClass}
                type="time"
                value={draft.worryTime}
                onChange={e => setDraft({ ...draft, worryTime: e.target.value })}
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
                onChange={e => setDraft({ ...draft, worryDurationMin: e.target.valueAsNumber || 0 })}
              />
            </label>
          </div>
          <label className="flex items-center gap-2.5 text-sm">
            <input
              className="size-4 accent-sage"
              type="checkbox"
              checked={draft.soundEnabled}
              onChange={e => setDraft({ ...draft, soundEnabled: e.target.checked })}
            />
            允许练习提示音
          </label>
          <label className="flex items-center gap-2.5 text-sm">
            <input
              className="size-4 accent-sage"
              type="checkbox"
              checked={!!draft.worryNotifyEnabled}
              onChange={e => void toggleNotify(e.target.checked)}
            />
            担忧时间到点推送提醒
          </label>
          <Button
            variant="secondary"
            disabled={busy || !draft.worryTime || draft.worryDurationMin < 1 || draft.worryDurationMin > 60}
            onClick={() =>
              void perform(async () => {
                await db.settings.put(draft)
                setMessage('已保存。')
              })
            }
          >
            保存偏好
          </Button>
        </div>

        <details className="space-y-3 border-t border-line pt-4">
          <summary className="text-sm font-semibold">本地备份与恢复</summary>
          <div className="mt-3 space-y-3">
            <p className="text-xs leading-5 text-muted">
              记录仅保存在当前浏览器，清除数据可能丢失；建议定期加密备份。
            </p>
            <label className="block space-y-1.5 text-sm">
              <span className="font-medium">备份密码（至少 10 位）</span>
              <input
                type="password"
                autoComplete="off"
                className={inputClass}
                value={password}
                onChange={e => setPassword(e.target.value)}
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
                onChange={e => {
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
                    onChange={e => setConfirmed(e.target.checked)}
                  />
                  确认替换当前设备的全部记录与设置
                </label>
                <Button
                  variant="secondary"
                  disabled={!confirmed || busy}
                  onClick={() =>
                    void perform(async () => {
                      await importAllData(selected.encrypted ? await decryptString(selected.text, password) : selected.text)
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

        <details className="space-y-2 border-t border-line pt-4">
          <summary className="text-sm font-semibold">关于与支持资源</summary>
          <div className="mt-2 space-y-2 text-xs leading-5 text-muted">
            <p>本应用为个人 CBT 自助练习工具，不替代医疗诊断或专业治疗。如出现新发、剧烈或与以往不同的躯体不适，建议先就医排除身体原因。</p>
            <p>
              如需专业心理援助（中国大陆）：可拨打全国统一心理援助热线{' '}
              <a className="font-semibold text-sage underline" href="tel:12356">
                12356
              </a>
              ；紧急医疗救助请拨打{' '}
              <a className="font-semibold text-sage underline" href="tel:120">
                120
              </a>
              。
            </p>
          </div>
        </details>

        <Feedback message={message} />
      </div>
    </ModalSheet>
  )
}
