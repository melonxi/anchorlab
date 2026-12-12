import { useEffect, useId, useState } from 'react'
import type { PmrRegionId } from '../../domain/catalogs'

type Motion = { region: PmrRegionId; t: number }
const outline = '#756458'
const detail = '#ad846c'

// Draw the relaxed and engaged poses in the same coordinate system. t is contraction, not elapsed time.
function Face({ region, t }: Motion) {
  const brow = region === 'forehead' ? 10 * t : 0
  const opening = region === 'eyes' ? 1 - t : 1
  const jaw = region === 'jaw' ? 9 * t : 0
  return (
    <>
      <path
        d={`M115 73Q101 59 105 84Q108 104 119 103M205 73Q219 59 215 84Q212 104 201 103M113 59C113 -3 207 -3 207 59L201 107Q197 ${132 + jaw} 171 ${145 + jaw}Q160 ${149 + jaw} 149 ${145 + jaw}Q123 ${132 + jaw} 119 107Z`}
      />
      <path
        fill="#514940"
        d="M115 79C100 40 117 8 152 9C208 1 221 43 205 78L200 50Q195 35 185 30Q161 47 127 43Q117 50 115 79"
      />
      {region === 'forehead' && (
        <path
          fill="currentColor"
          stroke="none"
          opacity=".32"
          d="M125 61Q141 53 160 61Q180 53 195 61L189 37Q163 51 130 47Z"
        />
      )}
      {[-1, 1].map((sign) => (
        <g key={sign} transform={`translate(160 0) scale(${sign} 1)`}>
          {region === 'eyes' && (
            <ellipse cx="21" cy="81" rx="20" ry="14" fill="currentColor" opacity=".34" stroke="none" />
          )}
          {region === 'jaw' && (
            <path
              fill="currentColor"
              opacity=".4"
              stroke="none"
              d={`M21 96L42 89Q37 ${123 + jaw} 20 ${134 + jaw}Z`}
            />
          )}
          <path
            d={`M8 ${69 - brow} Q20 ${60 - brow} 35 ${68 - brow}`}
            fill="none"
            stroke="#604d42"
            strokeWidth="3.8"
          />
          <path fill="white" d={`M9 81Q21 ${88 - 19 * opening} 33 80Q20 88 9 81`} />
          <ellipse cx="21" cy="81" rx="4" ry={4 * opening} fill="#55463d" stroke="none" />
          <path d="M10 90Q22 94 30 88" fill="none" stroke={detail} opacity=".55" />
        </g>
      ))}
      <path d="M158 80L154 100Q161 104 166 100" stroke={detail} fill="none" />
      <path d={`M145 115Q160 110 175 115Q160 ${122 + jaw * 1.7} 145 115Z`} fill="#ad7165" />
      <path d={`M148 116Q160 115 172 116Q160 ${116 + jaw * 1.5} 148 116`} fill="#705049" stroke="none" />
      <path d="M138 51Q160 47 182 51M144 56Q160 53 176 56" stroke={detail} opacity={brow / 10} fill="none" />
    </>
  )
}

function Hand({ t }: { t: number }) {
  return (
    <g transform="translate(4 -3)">
      <path d="M128 163L130 139Q112 122 112 90L113 73Q146 55 192 73L190 112Q190 126 179 140L181 163" />
      <path d="M122 93Q159 96 178 80M139 96Q160 113 177 106M133 138Q157 143 175 138" stroke={detail} fill="none" />
      {[25, 11, 15, 25].map((y, i) => {
        const x = 122 + 20 * i
        const tip = y + (69 - y) * t
        return (
          <g key={i} transform={`rotate(${(i - 1.5) * 5 * (1 - t)} ${x} 82)`}>
            <path d={`M${x - 10} 79L${x - 9} ${tip + 9}q0 -10 9 -10q9 0 9 10L${x + 10} 79`} />
            <path
              d={`M${x - 6} ${tip + 20}q6 -2 12 0M${x - 6} ${tip + 24}q6 -1 12 0`}
              stroke={detail}
              fill="none"
            />
            <g opacity={t}>
              <path d={`M${x - 10} 72q0 -10 10 -10q10 0 10 10v${t * 27}q-9 13 -20 0Z`} />
              <rect x={x - 6} y={62 + t * 25} rx="4" width="12" height="11" fill="#f6d6bf" stroke={detail} />
            </g>
          </g>
        )
      })}
      <path d="M121 109Q142 129 166 129Q138 136 121 109" fill="currentColor" stroke="none" opacity=".4" />
      <g transform={`rotate(${-80 * t} 182 116)`}>
        <path d="M160 114Q168 96 191 87L210 67Q225 58 221 78L207 103Q199 124 181 134" />
        <path d="M196 83Q203 84 208 93M172 113Q182 112 190 117" fill="none" stroke={detail} />
      </g>
    </g>
  )
}

// Upper arm and forearm pivot around separate shoulder and elbow joints.
function Arm({ region, t }: Motion) {
  const flex = region === 'biceps'
  const angle = flex ? 8 + 6 * t : 18 + 69 * t
  return (
    <g transform={flex ? 'translate(96 24) scale(.85)' : 'translate(75 22) scale(.76)'}>
      <path
        d="M-39 141Q-29 101 -39 73Q-54 30 -30 4L-25 -23L-6 -22Q-6 0 18 4Q48 7 41 48L29 92L31 141"
        fill="#b1c4bb"
      />
      <path d="M-30 4Q-7 28 18 4M-34 81Q-12 93 16 82" stroke="#65857a" fill="none" />
      <g transform={`translate(26 23) rotate(${-angle})`}>
        <path
          d={`M-18 10C-22 -30 23 -33 20 7Q${28 + (flex ? t * 12 : 0)} 45 14 73Q5 93 -12 81Q${-27 - (!flex ? t * 7 : 0)} 33 -18 10Z`}
        />
        <path
          d={flex ? `M8 10Q${39 + t * 12} 31 11 68Q-1 44 8 10` : 'M-16 8Q-33 42 -11 72Q4 37 -16 8'}
          fill="currentColor"
          stroke="none"
          opacity=".57"
        />
        <path d="M-16 16Q-1 28 18 15" stroke={detail} fill="none" />
        <g transform={`translate(0 75) rotate(${flex ? -56 - 84 * t : -30 + 41 * t})`}>
          <path d="M-13 2C-16 35 -7 49 -7 73L-11 93Q-10 106 -4 113Q3 119 7 110L11 92Q17 93 14 84L8 71C10 40 27 9 14 -4" />
          <path d="M-4 71Q0 74 8 71M4 110L6 91M-4 109L-3 92M-5 3Q4 7 11 2" fill="none" stroke={detail} />
        </g>
      </g>
    </g>
  )
}

function Torso({ region, t }: Motion) {
  const back = region === 'shoulder_blades'
  const lift = region === 'shoulders' ? 22 * t : 0
  const squeeze = back ? 12 * t : 0
  const expand = region === 'chest' ? 7 * t : 0
  return (
    <>
      <path d="M135 53L139 12L181 12L185 53" />
      <path d="M132 3Q132 39 160 42Q188 39 188 3" fill={back ? '#5a4b40' : undefined} />
      {[-1, 1].map((sign) => (
        <g key={sign} transform={`translate(160 0) scale(${sign} 1)`}>
          <path
            d={`M0 59Q22 59 24 44Q46 ${65 - lift} ${74 - squeeze} ${67 - lift}Q${104 - squeeze} ${70 - lift} 103 158H78L${63 + expand} ${95 - lift}L60 158H0`}
            fill="#d6dfd5"
            stroke="none"
          />
          <path
            d={`M24 44Q46 ${65 - lift} ${74 - squeeze} ${67 - lift}Q${104 - squeeze} ${70 - lift} 103 158M78 158L${63 + expand} ${95 - lift}L60 158M0 59Q22 59 24 44`}
            fill="none"
          />
          {back ? (
            <g transform={`translate(${-squeeze} 0) rotate(${t * 8} 37 80)`}>
              <path d="M22 75Q39 67 63 79L34 128Q24 118 22 75Z" fill="currentColor" opacity=".5" />
              <path d="M22 90L63 79M34 128L51 144" fill="none" stroke="#708880" />
            </g>
          ) : (
            <>
              <path
                d={`M3 84Q36 ${72 - lift} 60 ${77 - lift}M3 126Q33 139 ${62 + expand} ${105 - lift}`}
                fill="none"
                stroke="#81968b"
              />
              {region === 'chest' ? (
                <path
                  d={`M4 86Q42 72 ${60 + expand} 85L${59 + expand} 109Q29 136 4 121Z`}
                  fill="currentColor"
                  opacity=".53"
                  stroke="none"
                />
              ) : (
                <path
                  d={`M25 49Q59 ${68 - lift} 78 ${70 - lift}Q90 ${74 - lift} 94 ${98 - lift}Q60 ${75 - lift} 40 ${74 - lift}Z`}
                  fill="currentColor"
                  opacity=".6"
                  stroke="none"
                />
              )}
            </>
          )}
        </g>
      ))}
      {back && <path d="M160 59V154" stroke="#799287" fill="none" />}
    </>
  )
}

function Profile({ region, t }: Motion) {
  if (region === 'neck')
    return (
      <>
        <path
          d={`M57 159Q61 130 ${119 - 10 * t} 119L${126 - 9 * t} 71L${169 - 12 * t} 83L176 123Q214 130 223 159`}
        />
        <path
          d={`M${125 - 10 * t} 77L${119 - 10 * t} 119L92 130Q130 137 148 118L${138 - 10 * t} 83Z`}
          fill="currentColor"
          opacity=".6"
          stroke="none"
        />
        <g transform={`translate(${-13 * t} 0) rotate(${9 * t} 151 73)`}>
          <path d="M124 91Q88 36 139 14Q193 -1 194 57L205 74L194 78Q196 102 186 105L154 98" />
          <path d="M125 92Q86 39 123 18Q159 -7 194 28L175 35Q154 33 149 66L134 65Z" fill="#564a40" />
          <path
            d="M143 74Q129 55 137 55Q144 53 145 63M174 59L190 60M174 52Q179 49 190 51M184 88L194 87"
            fill="none"
          />
        </g>
        <path d="M57 159Q61 130 103 124Q149 157 176 123Q214 130 223 159" fill="#b1c4bb" />
      </>
    )
  if (region === 'lower_back')
    return (
      <g>
        <path d="M15 138H305" stroke="#88a498" />
        <path
          d={`M19 129Q13 100 51 98Q77 102 85 110Q112 64 149 86Q193 103 225 75L278 36L304 63L265 111Q249 143 217 134Q175 ${140 - 42 * t} 144 132Q91 146 78 125Q37 147 19 129`}
          fill="#d6dfd5"
        />
        <path d="M217 134Q241 143 265 111L304 63L278 36L225 75Z" fill="#829f91" />
        <path
          d={`M141 130Q176 ${140 - 42 * t} 216 132L218 112Q171 ${129 - 46 * t} 147 114Z`}
          fill="currentColor"
          stroke="none"
          opacity=".73"
        />
        <path d="M20 129Q12 99 48 98L57 131Q33 141 20 129" fill="#564a40" />
      </g>
    )
  return (
    <>
      <path d={`M123 5Q96 29 119 79L110 153H196L189 128Q${221 - 35 * t} 102 201 60Q216 36 173 5`} fill="#d6dfd5" />
      <path
        d={`M197 62Q${219 - 35 * t} 103 186 128L165 123Q${189 - 35 * t} 93 170 69Z`}
        fill="currentColor"
        opacity=".52"
        stroke="none"
      />
      <path d="M112 117Q161 134 194 124L199 154H107Z" fill="#849e91" />
      <path d="M131 18Q108 31 120 76L123 150Q132 161 143 151L148 85L160 38Q157 8 131 18" />
      <path d="M121 76L148 71M143 128L141 153" stroke={detail} />
    </>
  )
}

function Legs({ region, t }: Motion) {
  if (region === 'calves' || region === 'feet')
    return (
      <g transform="translate(122 103)">
        <path d={`M-23 -97Q${-52 - (region === 'calves' ? 12 * t : 0)} -78 -17 -12L-13 13L16 6L20 -97`} />
        {region === 'calves' && (
          <path
            d={`M-23 -89Q${-45 - 12 * t} -72 -15 -28Q2 -67 -23 -89`}
            fill="currentColor"
            opacity=".66"
            stroke="none"
          />
        )}
        <g transform={`rotate(${region === 'calves' ? -33 * t : 0})`}>
          <path d="M-17 -12Q-25 24 -18 28Q-12 36 15 30Q42 23 69 34L88 32L87 13Q54 12 19 -15" />
          <path d="M-8 1Q-2 -5 5 3M27 7Q51 20 71 20" fill="none" stroke={detail} />
          <g transform={`translate(81 22) rotate(${region === 'feet' ? 48 * t : 0})`}>
            <path d="M-5 -10Q10 -12 21 -7Q43 -5 37 7Q34 14 -7 12" />
            <path d="M21 -6L20 2L37 2" stroke={detail} fill="#f5d6bd" />
            {region === 'feet' && (
              <path d="M-7 -8Q14 -11 31 -3Q35 5 30 8L-7 10Z" fill="currentColor" opacity=".47" stroke="none" />
            )}
          </g>
        </g>
      </g>
    )
  const glutes = region === 'buttocks'
  return (
    <>
      {[-1, 1].map((sign) => (
        <g key={sign} transform={`translate(160 0) scale(${sign} 1)`}>
          <path d={`M0 12H55Q${glutes ? 79 - 8 * t : 72 + 6 * t} 55 60 95L48 156H17L3 76H0`} />
          <path d={`M0 12H55Q${glutes ? 79 - 8 * t : 72 + 6 * t} 55 60 95Q36 102 8 93L3 76H0`} fill="#a3b9ac" />
          <path d="M0 21H56M8 88Q37 97 60 89M10 117Q22 130 23 150" fill="none" stroke="#788d82" />
          <path
            d={
              glutes
                ? `M4 68Q2 24 ${49 - 7 * t} 27Q${79 - 12 * t} 53 53 72Q23 88 4 68`
                : `M18 41Q${76 + 9 * t} 46 47 122Q19 147 18 41`
            }
            fill="currentColor"
            stroke="none"
            opacity={0.38 + t * 0.28}
          />
          {!glutes && <path d="M28 55Q48 81 39 121M25 135Q36 124 46 136" stroke={detail} fill="none" />}
        </g>
      ))}
    </>
  )
}

export function MuscleActionDemo({
  region,
  progress,
  preview = false,
  tense = false,
}: {
  region: PmrRegionId
  progress: number
  preview?: boolean
  tense?: boolean
}) {
  const id = useId()
  const [loop, setLoop] = useState(0.75)
  const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
  useEffect(() => {
    if (!preview || reduced) return
    let frame = 0
    const start = performance.now()
    const tick = (now: number) => {
      setLoop(0.5 - 0.5 * Math.cos(((now - start) * Math.PI) / 2000))
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [preview, region, reduced])
  const t = preview ? loop : reduced ? Number(tense) : progress
  const props = { region, t }
  return (
    <svg
      viewBox="0 0 320 164"
      aria-hidden="true"
      className="size-full"
      stroke={outline}
      strokeWidth="1.45"
      strokeLinejoin="round"
      strokeLinecap="round"
      fill={`url(#${id})`}
      color={tense ? '#d87c34' : '#268875'}
    >
      <defs>
        <linearGradient id={id} x2=".85" y2=".35">
          <stop stopColor="#d5ac8c" />
          <stop offset=".46" stopColor="#fae3ce" />
          <stop offset="1" stopColor="#e5ba9b" />
        </linearGradient>
      </defs>
      {region === 'fists' ? (
        <Hand t={t} />
      ) : region === 'biceps' || region === 'triceps' ? (
        <Arm {...props} />
      ) : region === 'forehead' || region === 'eyes' || region === 'jaw' ? (
        <Face {...props} />
      ) : region === 'shoulders' || region === 'shoulder_blades' || region === 'chest' ? (
        <Torso {...props} />
      ) : region === 'stomach' || region === 'neck' || region === 'lower_back' ? (
        <Profile {...props} />
      ) : (
        <Legs {...props} />
      )}
    </svg>
  )
}
