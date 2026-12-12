import { Select, SelectContent, SelectItem, SelectList, SelectTrigger, SelectValue } from '@ui-sdk/react/select'
import { ChevronDown } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'
import { GlassPopupAnchor, GlassPopupSurface, useGlassPopup } from '@/components/liquid-glass/glass-popup'

export interface GlassPillSelectOption {
  value: string
  label: string
  detail?: string
}

/**
 * Compact pill selector powered by UI SDK Select + official Liquid Glass popup neck stretch.
 * Opens a frosted glass listbox that stretches out of the trigger pill and snaps back on close.
 */
export function GlassPillSelect({
  ariaLabel,
  value,
  options,
  onValueChange,
  icon,
  size = 'md',
  align = 'center',
  matchWidth = false,
  className = '',
  renderValue,
}: {
  ariaLabel: string
  value: string
  options: readonly GlassPillSelectOption[]
  onValueChange: (value: string) => void
  icon?: ReactNode
  size?: 'md' | 'lg'
  align?: 'start' | 'center' | 'end'
  matchWidth?: boolean
  className?: string
  renderValue?: (selected: GlassPillSelectOption | undefined) => ReactNode
}) {
  const popup = useGlassPopup({ matchWidth, tempo: 'quick' })
  const selected = options.find((o) => o.value === value)
  const height = size === 'lg' ? 'h-12 px-5 text-[15px]' : 'h-10 px-4 text-sm'

  return (
    <Select
      value={value}
      onValueChange={(next: unknown) => {
        if (typeof next === 'string') onValueChange(next)
      }}
    >
      <SelectTrigger
        aria-label={ariaLabel}
        data-glass-host=""
        className={`inline-flex ${height} shrink-0 cursor-pointer items-center justify-center gap-2 rounded-full border border-black/10 bg-white/65 font-medium whitespace-nowrap text-ink outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 dark:border-white/15 dark:bg-white/12 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-ink ${className}`}
      >
        <GlassPopupAnchor popup={popup} />
        {icon && <span className="flex shrink-0 opacity-85">{icon}</span>}
        <span className="truncate">
          {renderValue ? renderValue(selected) : <SelectValue />}
        </span>
        <ChevronDown size={14} className="shrink-0 opacity-60" />
      </SelectTrigger>

      <SelectContent
        data-glass-popup=""
        data-glass-skip=""
        sideOffset={12}
        align={align}
        className={`${options.some(o => o.detail) ? 'min-w-40' : 'min-w-24'} z-50 rounded-3xl p-1.5 text-sm text-ink outline-none dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-ink`}
      >
        <GlassPopupSurface popup={popup} />
        <SelectList className="max-h-72 overflow-y-auto rounded-[18px] outline-none">
          {options.map((o, i) => (
            <SelectItem
              key={o.value}
              value={o.value}
              style={{ '--glass-i': i } as CSSProperties}
              className="relative flex min-h-10 cursor-pointer items-center justify-between gap-3 rounded-2xl px-3.5 py-1.5 font-medium outline-none select-none data-[highlighted]:bg-black/8 data-[selected]:font-semibold dark:data-[highlighted]:bg-white/14"
            >
              <span>{o.label}</span>
              {o.detail && <span className="text-xs opacity-60">{o.detail}</span>}
            </SelectItem>
          ))}
        </SelectList>
      </SelectContent>
    </Select>
  )
}
