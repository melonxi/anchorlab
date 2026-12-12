import { useId } from 'react'
import type { PmrRegionId } from '../../domain/catalogs'

// Left-side contours in one 512 × 1536 half of the front/back illustration.
const contours: Record<PmrRegionId, string> = {
  fists: 'M31 740Q52 727 66 741Q85 768 82 827Q76 839 65 817L77 871Q77 902 34 827Q21 797 31 740',
  biceps: 'M72 393Q117 355 128 408Q135 469 96 511Q50 491 72 393',
  triceps: 'M66 380Q101 345 126 395Q138 432 94 516Q52 492 66 380',
  forehead: 'M212 98Q214 63 256 73V99Q232 93 212 98',
  eyes: 'M202 114Q223 94 252 110L250 128Q212 140 202 114',
  jaw: 'M201 143Q219 167 256 183V208Q205 200 201 143',
  neck: 'M209 173Q235 190 256 185V244L182 259Q218 232 209 173',
  shoulders: 'M67 378Q62 290 150 281Q101 322 119 376Q87 362 67 378',
  shoulder_blades: 'M123 316Q173 281 232 318L222 449Q155 427 123 316',
  chest: 'M113 339Q139 296 251 311V393Q156 445 113 339',
  stomach: 'M164 432Q199 452 256 433V614Q159 595 164 432',
  lower_back: 'M153 504Q193 525 256 511V628L137 615Q163 554 153 504',
  buttocks: 'M139 668Q193 647 253 689L251 774Q203 822 114 778Q116 722 139 668',
  thighs: 'M120 793Q171 831 245 792L207 976Q151 1015 120 882Z',
  calves: 'M146 1083Q191 1063 206 1132Q222 1190 157 1311Q89 1154 146 1083',
  feet: 'M142 1373L181 1369Q202 1484 154 1478Q71 1477 142 1417Z',
}

export function PmrFigure({
  region,
  back = false,
  tense,
  wave,
  className,
}: {
  region?: PmrRegionId
  back?: boolean
  tense?: boolean
  wave?: number
  className?: string
}) {
  const id = useId()
  return (
    <svg aria-hidden="true" className={className} viewBox="0 0 512 1536" overflow="hidden">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor="#409b89" stopOpacity="0" />
          <stop offset=".5" stopColor="#409b89" stopOpacity=".78" />
          <stop offset="1" stopColor="#409b89" stopOpacity="0" />
        </linearGradient>
        <mask id={id + 'body'} style={{ maskType: 'alpha' }}>
          <image
            href={import.meta.env.BASE_URL + 'pmr-body.webp'}
            x={back ? -512 : 0}
            width="1024"
            height="1536"
          />
        </mask>
      </defs>
      <image href={import.meta.env.BASE_URL + 'pmr-body.webp'} x={back ? -512 : 0} width="1024" height="1536" />
      <g mask={`url(#${id}body)`}>
        {region &&
          [false, true].map((mirror) => (
            <path
              key={String(mirror)}
              transform={mirror ? 'translate(510 0) scale(-1 1)' : undefined}
              d={
                region === 'calves' && !back
                  ? 'M138 1064Q142 1051 164 1068L163 1324Q113 1156 138 1064'
                  : region === 'neck' && !back
                    ? 'M239 185L256 190V255L240 244Z'
                    : region === 'jaw'
                      ? 'M219 165Q233 178 256 182V201Q225 194 219 165'
                      : contours[region]
              }
              fill={tense ? '#db782a' : '#148575'}
              fillOpacity=".8"
              stroke={tense ? '#b85b1d' : '#136b58'}
              strokeWidth="9"
            />
          ))}
        {wave !== undefined && <rect width="512" height="560" y={wave * 1800 - 420} fill={`url(#${id})`} />}
      </g>
    </svg>
  )
}
