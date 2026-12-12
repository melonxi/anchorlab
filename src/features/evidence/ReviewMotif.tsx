import { useId } from 'react'

/**
 * Quiet horizon & gentle ripple single-line ink motif for 「回望」,
 * matching the stationery line craft of SupportMotif and ForwardMotif.
 */
export function ReviewMotif({ empty }: { empty?: boolean }) {
  const id = useId()
  const line = empty
    ? 'M-8 66C92 66 152 54 224 54C296 54 348 44 408 42'
    : 'M-8 74C78 72 136 46 212 46C282 46 334 26 408 18'
  const dotX = empty ? 204 : 258
  const dotY = empty ? 54 : 38

  return (
    <svg className="r-motif" aria-hidden="true" viewBox="0 0 400 88" fill="none">
      <defs>
        <linearGradient id={id + 'w'} x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".2" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".02" />
        </linearGradient>
        <linearGradient id={id + 'i'}>
          <stop stopColor="currentColor" stopOpacity=".18" />
          <stop offset=".45" stopColor="currentColor" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".24" />
        </linearGradient>
      </defs>
      <path d={line + 'V94H-8Z'} fill={`url(#${id}w)`} />
      <circle cx={dotX} cy={dotY} r="28" stroke="currentColor" strokeOpacity=".12" strokeWidth="1.2" />
      <circle cx={dotX} cy={dotY} r="15" stroke="currentColor" strokeOpacity=".2" strokeWidth="1.2" />
      {!empty && (
        <path
          d="M-8 56C96 50 162 28 258 26C326 24 368 12 408 6"
          stroke="currentColor"
          strokeOpacity=".14"
          strokeWidth="1.15"
          strokeLinecap="round"
        />
      )}
      <path d={line} stroke={`url(#${id}i)`} strokeWidth="1.55" strokeLinecap="round" />
      <circle cx={dotX} cy={dotY} r="6.5" fill="currentColor" stroke="var(--paper)" strokeWidth="2.8" />
    </svg>
  )
}
