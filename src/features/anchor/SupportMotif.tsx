import { useId } from 'react'

// A single ink line follows the movement described by each sentence.
// Match the words, so editing a starter card also changes its artwork.
const motifs = [
  {
    name: 'return',
    words: /退一步|退回来|再回来|再回去/,
    line: 'M-8 82 C92 82 122 24 201 24 C301 24 265 112 166 112 C82 112 118 53 212 88 S323 157 408 86',
    point: [166, 112],
  },
  {
    name: 'steps',
    words: /一步一步|一步步|小步|一小步/,
    line: 'M-8 137H91Q99 137 99 129V115Q99 107 107 107H191Q199 107 199 99V85Q199 77 207 77H291Q299 77 299 69V55Q299 47 307 47H408',
    point: [248, 77],
  },
  {
    name: 'wave',
    words: /海浪|浪潮|潮汐|波浪|起伏/,
    line: 'M-8 84C74 172 128 140 195 67S317 6 408 96',
    point: [195, 67],
  },
  {
    name: 'pause',
    words: /停下来|暂停|停一停|停一下/,
    line: 'M-8 32C42 32 89 100 156 100H182M218 100H244C311 100 351 54 408 54',
    point: [200, 100],
  },
  {
    name: 'breath',
    words: /呼气|呼吸|吸气|吐气/,
    line: 'M-8 122C48 122 63 35 124 35C203 35 220 139 408 139',
    point: [124, 35],
  },
  { name: 'together', words: /同时照样|并肩|一起走|同行/, line: 'M-8 86C115 152 214 28 408 63', point: [205, 80] },
  {
    name: 'pass',
    words: /慢慢过去|慢慢消散|慢慢散去/,
    line: 'M-8 127C61 127 94 43 158 43S240 127 408 87',
    point: [158, 43],
  },
] as const

export function motifFor(text: string) {
  return motifs.find(m => m.words.test(text))
}

export function SupportMotif({ motif }: { motif: (typeof motifs)[number] }) {
  const id = useId()
  const {
    name,
    line,
    point: [x, y],
  } = motif
  const echo = name === 'breath' || name === 'wave'
  return (
    <svg className="note-art" aria-hidden="true" viewBox="0 0 400 180" fill="none">
      <defs>
        <linearGradient id={id + 'wash'} x2="0" y2="1">
          <stop stopColor="currentColor" stopOpacity=".23" />
          <stop offset="1" stopColor="currentColor" stopOpacity=".03" />
        </linearGradient>
        <linearGradient id={id + 'ink'}>
          <stop stopColor="currentColor" stopOpacity=".22" />
          <stop offset=".38" stopColor="currentColor" />
          <stop offset="1" stopColor="currentColor" stopOpacity={name === 'pass' ? 0 : 0.32} />
        </linearGradient>
      </defs>
      {name === 'return' ? (
        <path d={line} stroke={`url(#${id}wash)`} strokeWidth="34" transform="translate(0 17)" />
      ) : (
        name !== 'pause' && name !== 'pass' && <path fill={`url(#${id}wash)`} d={line + 'V185H-8Z'} />
      )}
      {echo &&
        [1, 2, 3, 4, 5].map(i => (
          <path
            key={i}
            d={line}
            transform={`translate(0 ${i * 16}) scale(1 ${1 - i * 0.045})`}
            stroke="currentColor"
            strokeOpacity={0.28 - i * 0.046}
          />
        ))}
      {name === 'together' && (
        <path d="M-8 114C115 180 214 56 408 91" stroke="currentColor" strokeWidth="1.5" strokeOpacity=".62" />
      )}
      {name === 'pause' && <circle cx={x} cy={y} r="61" fill="currentColor" opacity=".07" />}
      {name === 'pass' &&
        [1, 2, 3].map(i => (
          <path
            key={i}
            d={line}
            transform={`translate(${i * 30} ${i * 12})`}
            stroke={`url(#${id}ink)`}
            opacity={0.5 - i * 0.13}
          />
        ))}
      <path d={line} stroke={`url(#${id}ink)`} strokeWidth="1.6" strokeLinecap="round" />
      <circle cx={x} cy={y} r="8" fill="currentColor" stroke="var(--paper)" strokeWidth="3" />
    </svg>
  )
}
