import { useId } from 'react'
import type { PlanArt } from '../../domain/anxietyProfile'

/**
 * Single-line ink motifs sharing the visual craft of SupportMotif:
 * a soft mineral wash, delicate echo contours, a tapering ink stroke,
 * and one quiet paper-rimmed focal point.
 */
export function PlanMotif({ kind }: { kind: PlanArt }) {
  const id = useId()

  if (kind === 'pause') {
    return (
      <svg className="f-plan-art" aria-hidden="true" viewBox="0 0 400 86" fill="none">
        <defs>
          <linearGradient id={id + 'i'}>
            <stop stopColor="currentColor" stopOpacity=".14" />
            <stop offset=".45" stopColor="currentColor" stopOpacity=".85" />
            <stop offset="1" stopColor="currentColor" stopOpacity=".18" />
          </linearGradient>
        </defs>
        <circle cx="272" cy="48" r="32" fill="currentColor" opacity=".065" />
        <path
          d="M-8 62C72 62 126 48 206 48H248M296 48H326C358 48 380 40 408 38"
          stroke={`url(#${id}i)`}
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <circle cx="272" cy="48" r="6.5" fill="currentColor" stroke="var(--paper)" strokeWidth="2.8" />
      </svg>
    )
  }

  if (kind === 'wave') {
    const line = 'M-8 56C68 86 124 68 192 38S316 14 408 54'
    return (
      <svg className="f-plan-art" aria-hidden="true" viewBox="0 0 400 86" fill="none">
        <defs>
          <linearGradient id={id + 'w'} x2="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".2" />
            <stop offset="1" stopColor="currentColor" stopOpacity=".02" />
          </linearGradient>
          <linearGradient id={id + 'i'}>
            <stop stopColor="currentColor" stopOpacity=".2" />
            <stop offset=".42" stopColor="currentColor" />
            <stop offset="1" stopColor="currentColor" stopOpacity=".22" />
          </linearGradient>
        </defs>
        <path d={line + 'V92H-8Z'} fill={`url(#${id}w)`} />
        {[1, 2, 3].map(n => (
          <path
            key={n}
            d={line}
            transform={`translate(0 ${n * 11})`}
            stroke="currentColor"
            strokeOpacity={0.22 - n * 0.055}
            strokeWidth="1.15"
          />
        ))}
        <path d={line} stroke={`url(#${id}i)`} strokeWidth="1.55" strokeLinecap="round" />
        <circle cx="192" cy="38" r="6.5" fill="currentColor" stroke="var(--paper)" strokeWidth="2.8" />
      </svg>
    )
  }

  if (kind === 'steps') {
    const line =
      'M-8 74H96Q104 74 104 66V58Q104 50 112 50H194Q202 50 202 42V34Q202 26 210 26H294Q302 26 302 18V12Q302 6 310 6H408'
    return (
      <svg className="f-plan-art" aria-hidden="true" viewBox="0 0 400 86" fill="none">
        <defs>
          <linearGradient id={id + 'w'} x2="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".2" />
            <stop offset="1" stopColor="currentColor" stopOpacity=".02" />
          </linearGradient>
          <linearGradient id={id + 'i'}>
            <stop stopColor="currentColor" stopOpacity=".18" />
            <stop offset=".42" stopColor="currentColor" />
            <stop offset="1" stopColor="currentColor" stopOpacity=".24" />
          </linearGradient>
        </defs>
        <path d={line + 'V92H-8Z'} fill={`url(#${id}w)`} />
        <path d={line} stroke={`url(#${id}i)`} strokeWidth="1.55" strokeLinecap="round" />
        <circle cx="248" cy="26" r="6.5" fill="currentColor" stroke="var(--paper)" strokeWidth="2.8" />
      </svg>
    )
  }

  if (kind === 'thought') {
    const lower = 'M-8 66C76 66 134 42 222 44C294 46 340 30 408 24'
    const upper = 'M-8 44C68 24 148 14 236 22C302 28 350 16 408 8'
    return (
      <svg className="f-plan-art" aria-hidden="true" viewBox="0 0 400 86" fill="none">
        <defs>
          <linearGradient id={id + 'w'} x2="0" y2="1">
            <stop stopColor="currentColor" stopOpacity=".2" />
            <stop offset="1" stopColor="currentColor" stopOpacity=".02" />
          </linearGradient>
          <linearGradient id={id + 'i'}>
            <stop stopColor="currentColor" stopOpacity=".18" />
            <stop offset=".45" stopColor="currentColor" />
            <stop offset="1" stopColor="currentColor" stopOpacity=".16" />
          </linearGradient>
        </defs>
        <path d={lower + 'V92H-8Z'} fill={`url(#${id}w)`} />
        <path d={upper} stroke="currentColor" strokeOpacity=".26" strokeWidth="1.3" strokeLinecap="round" />
        <path d={lower} stroke={`url(#${id}i)`} strokeWidth="1.55" strokeLinecap="round" />
        <circle cx="222" cy="44" r="6.5" fill="currentColor" stroke="var(--paper)" strokeWidth="2.8" />
      </svg>
    )
  }

  // 'path'
  const line = 'M-8 74C82 72 138 48 220 46C292 44 344 26 408 14'
  return (
    <svg className="f-plan-art" aria-hidden="true" viewBox="0 0 400 86" fill="none">
      <defs>
        <linearGradient id={id + 'w'} x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".21" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".02" />
        </linearGradient>
        <linearGradient id={id + 'i'}>
          <stop stopColor="currentColor" stopOpacity=".18" />
          <stop offset=".4" stopColor="currentColor" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".26" />
        </linearGradient>
      </defs>
      <path d={line + 'V92H-8Z'} fill={`url(#${id}w)`} />
      <path
        d="M-8 54C96 48 166 26 264 24C326 22 368 12 408 6"
        stroke="currentColor"
        strokeOpacity=".15"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path d={line} stroke={`url(#${id}i)`} strokeWidth="1.55" strokeLinecap="round" />
      <circle cx="222" cy="46" r="6.5" fill="currentColor" stroke="var(--paper)" strokeWidth="2.8" />
    </svg>
  )
}

export function NoticeMotif({ stage }: { stage: number }) {
  const id = useId()
  const dotX = 200 + stage * 42
  return (
    <svg className="f-note-art" aria-hidden="true" viewBox="0 0 400 84" fill="none">
      <defs>
        <linearGradient id={id + 'ink'}>
          <stop stopColor="currentColor" stopOpacity=".14" />
          <stop offset=".5" stopColor="currentColor" stopOpacity=".8" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".14" />
        </linearGradient>
      </defs>
      {stage >= 1 && <circle cx={dotX} cy="48" r="22" stroke="currentColor" strokeOpacity=".16" strokeWidth="1.2" />}
      {stage >= 2 && <circle cx={dotX} cy="48" r="38" stroke="currentColor" strokeOpacity=".1" strokeWidth="1.2" />}
      <path
        d="M-8 60C82 60 132 48 200 48C276 48 332 36 408 34"
        stroke={`url(#${id}ink)`}
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx={dotX} cy="48" r="6.5" fill="currentColor" stroke="var(--paper)" strokeWidth="2.8" />
    </svg>
  )
}
