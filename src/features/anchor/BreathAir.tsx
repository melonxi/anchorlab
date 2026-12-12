import { useId } from 'react'
import type { BreathPhase } from '../../domain/breathing'

export function airVolume(phase: BreathPhase, progress: number, sigh: boolean) {
  const eased = 0.5 - 0.5 * Math.cos(Math.PI * Math.min(1, Math.max(0, progress)))
  switch (phase) {
    case 'inhale':
      return eased * (sigh ? 0.75 : 1)
    case 'inhale2':
      return 0.75 + eased * 0.25
    case 'hold':
      return 1
    case 'exhale':
      return 1 - eased
    case 'rest':
      return 0
  }
}

// All motion is a function of the session clock, so pause freezes even the drifting motes.
export function BreathAir({ volume, flow, color }: { volume: number; flow: number; color: string }) {
  const id = useId()
  const paint = (name: string) => 'url(#' + id + name + ')'
  const front = 186 - volume * 171
  return (
    <svg
      color={color}
      aria-hidden="true"
      viewBox="0 0 176 176"
      className="pointer-events-none absolute inset-0 size-full overflow-visible"
    >
      <defs>
        <clipPath id={id + 'shell'}>
          <circle cx="88" cy="88" r="87.5" />
        </clipPath>
        <radialGradient id={id + 'mist'}>
          <stop stopColor="#ecfffe" stopOpacity=".9" />
          <stop offset=".46" stopColor="#cefffa" stopOpacity=".5" />
          <stop offset="1" stopColor="#dfffff" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={id + 'shade'}>
          <stop stopColor="#071f2b" stopOpacity=".48" />
          <stop offset=".63" stopColor="#071f2b" stopOpacity=".28" />
          <stop offset="1" stopColor="#071f2b" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={id + 'current'} gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="224" y2="90">
          <stop stopColor="currentColor" stopOpacity="0" />
          <stop offset=".28" stopColor="currentColor" stopOpacity=".6" />
          <stop offset=".38" stopColor="white" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </linearGradient>
      </defs>
      <g clipPath={paint('shell')}>
        <rect width="176" height="176" fill="#08212b" opacity={0.24 * (1 - volume)} />
        <g fill={paint('mist')} opacity={0.9}>
          <ellipse cx="88" cy="174" rx={40 + volume * 130} ry={18 + volume * 200} />
          {[0, 1, 2, 3, 4].map((i) => {
            const angle = i * 2.4 + volume * 3
            return (
              <ellipse
                key={i}
                cx={88 + Math.sin(angle) * (18 + volume * 36)}
                cy={front + 19 + Math.cos(angle) * 16}
                rx={34 + volume * 27}
                ry={44 + volume * 30}
                opacity={0.28 + volume * 0.19}
              />
            )
          })}
        </g>
        <g className="motion-reduce:hidden" fill="white">
          {Array.from({ length: 36 }, (_, i) => {
            const t = (i * 0.618 + volume * 1.25) % 1
            const x = 88 + Math.sin(i * 17 + t * 4) * (11 + 60 * Math.sin(t * Math.PI))
            return (
              <circle
                key={i}
                cx={x}
                cy={176 - t * 169}
                r={0.6 + (i % 4) * 0.25}
                opacity={Math.sin(t * Math.PI) * Math.min(1, Math.max(0, (volume - t + 0.15) * 5)) * 0.78}
              />
            )
          })}
        </g>
        <circle cx="88" cy="88" r="82" fill={paint('shade')} />
      </g>
      <g
        opacity={flow}
        className="motion-reduce:hidden"
        fill="none"
        stroke={paint('current')}
        strokeLinecap="round"
      >
        <ellipse cx="88" cy="174" rx="30" ry="35" fill={paint('mist')} stroke="none" opacity=".66" />
        {[-2, -1, 0, 1, 2].map((i) => {
          const shift = 6 * Math.sin(i + volume * 9)
          const d =
            'M' +
            (88 + i * 26) +
            ' 224 C' +
            (88 + i * 15 + shift) +
            ' 199 ' +
            (88 + i * 4) +
            ' 192 ' +
            (88 + i * 5) +
            ' 174 S' +
            (88 + i * 29 + shift) +
            ' 131 ' +
            (88 + i * 31) +
            ' 90'
          return (
            <g key={i}>
              <path d={d} strokeWidth="5" opacity=".13" />
              <path
                d={d}
                strokeWidth="1.25"
                opacity=".8"
                pathLength="1"
                strokeDasharray=".16 .28"
                strokeDashoffset={i * 0.15 - volume * 1.32}
              />
            </g>
          )
        })}
      </g>
    </svg>
  )
}
