import { useEffect, useState } from 'react'
import type { PmrRegionId } from '../../domain/catalogs'
import type { PmrPhase } from '../../domain/pmr'

/** Smooth interpolation helper */
const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t))

/**
 * Self-contained 60fps preview loop for idle/prepare states;
 * during active tense/release, driven directly by phase & phaseProgress for crisp sync.
 */
export function MuscleActionDemo({
  regionId,
  phase,
  phaseProgress = 0,
}: {
  regionId: PmrRegionId
  phase: PmrPhase | 'idle'
  phaseProgress?: number
}) {
  const [loopVal, setLoopVal] = useState(0)

  useEffect(() => {
    if (phase !== 'idle') return
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false
    if (reduced) {
      setLoopVal(0.75)
      return
    }
    let raf = 0
    const start = performance.now()
    const tick = (now: number) => {
      const s = (now - start) / 1000
      // 2.8s calm demo wave: relax -> smoothly tense -> brief hold -> release
      const cycle = (s % 2.8) / 2.8
      let v = 0
      if (cycle < 0.42) v = 0.5 - 0.5 * Math.cos((cycle / 0.42) * Math.PI)
      else if (cycle < 0.68) v = 1
      else v = 0.5 + 0.5 * Math.cos(((cycle - 0.68) / 0.32) * Math.PI)
      setLoopVal(v)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [phase, regionId])

  // Compute physical contraction amount [0..1]
  let t = loopVal
  if (phase === 'tense') {
    // Smoothly ramp into contraction during the first ~2.2s as user locates & engages the muscle, then hold taut
    t = Math.min(1, phaseProgress / 0.18)
  } else if (phase === 'release') {
    // Abrupt drop to 0 in first ~3% of 18s release phase (Bourne's abrupt release!)
    t = Math.max(0, 1 - phaseProgress / 0.03)
  }

  const accent = phase === 'tense' ? '#c5834b' : phase === 'release' ? '#4f7265' : '#5a7684'
  const softFill =
    phase === 'tense'
      ? 'rgba(201, 136, 80, 0.24)'
      : phase === 'release'
        ? 'rgba(79, 114, 101, 0.18)'
        : 'rgba(90, 118, 132, 0.16)'
  const bodyStroke = '#49544e'
  const bodyFill = '#e9e4d9'
  const arrowOpacity = phase === 'release' ? 0 : Math.min(0.92, 0.25 + t * 0.7)

  return (
    <div
      className="mx-auto flex h-24 w-full max-w-[172px] items-center justify-center overflow-hidden rounded-2xl bg-canvas/90 px-2"
      aria-hidden="true"
    >
      <svg viewBox="0 0 140 84" className="size-full">
        <defs>
          <marker
            id={`arrow-${regionId}`}
            viewBox="0 0 10 10"
            refX="7"
            refY="5"
            markerWidth="5"
            markerHeight="5"
            orient="auto-start-reverse"
          >
            <path d="M 1 1.5 L 8.5 5 L 1 8.5" fill="none" stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </marker>
        </defs>

        {renderRegionDemo({ regionId, t, accent, softFill, bodyStroke, bodyFill, arrowOpacity })}
      </svg>
    </div>
  )
}

interface DrawProps {
  regionId: PmrRegionId
  t: number
  accent: string
  softFill: string
  bodyStroke: string
  bodyFill: string
  arrowOpacity: number
}

function renderRegionDemo({ regionId, t, accent, softFill, bodyStroke, bodyFill, arrowOpacity }: DrawProps) {
  const arrowMarker = `url(#arrow-${regionId})`

  switch (regionId) {
    // 1. 双拳: 4 fingers + thumb curl inward into clenched fist
    case 'fists': {
      const curl = lerp(0, 1, t)
      const fingerY = lerp(18, 41, curl)
      const palmH = lerp(30, 24, curl)
      return (
        <g>
          {/* Glow */}
          <circle cx="70" cy="46" r={lerp(18, 28, curl)} fill={softFill} />
          {/* Wrist */}
          <rect x="61" y="64" width="18" height="14" rx="4" fill={bodyFill} stroke={bodyStroke} strokeWidth="1.7" />
          {/* Palm */}
          <rect x="49" y={lerp(36, 40, curl)} width="42" height={palmH} rx="11" fill={bodyFill} stroke={bodyStroke} strokeWidth="1.8" />
          {/* 4 fingers curling down */}
          {[54, 63, 72, 81].map((x, idx) => (
            <rect
              key={x}
              x={x}
              y={fingerY + (idx === 0 || idx === 3 ? 2 : 0)}
              width="7.5"
              height={lerp(22, 13, curl)}
              rx="3.7"
              fill={curl > 0.45 ? accent : bodyFill}
              fillOpacity={curl > 0.45 ? 0.35 + curl * 0.45 : 1}
              stroke={curl > 0.45 ? accent : bodyStroke}
              strokeWidth="1.6"
            />
          ))}
          {/* Thumb folding across */}
          <path
            d={`M 49 ${lerp(52, 50, curl)} Q ${lerp(38, 56, curl)} ${lerp(44, 52, curl)} ${lerp(42, 69, curl)} ${lerp(36, 53, curl)}`}
            fill="none"
            stroke={curl > 0.45 ? accent : bodyStroke}
            strokeWidth="5.5"
            strokeLinecap="round"
          />
          {/* Inward squeeze arrows */}
          <g opacity={arrowOpacity}>
            <path d="M 32 45 L 43 45" stroke={accent} strokeWidth="2" markerEnd={arrowMarker} />
            <path d="M 108 45 L 97 45" stroke={accent} strokeWidth="2" markerEnd={arrowMarker} />
            <path d="M 70 10 L 70 22" stroke={accent} strokeWidth="2" markerEnd={arrowMarker} />
          </g>
        </g>
      )
    }

    // 2. 肱二头肌: forearm curls up toward shoulder + bicep bulge
    case 'biceps': {
      const angle = lerp(-15, -118, t)
      const rad = (angle * Math.PI) / 180
      const elbowX = 88
      const elbowY = 56
      const wristX = elbowX + Math.cos(rad) * 34
      const wristY = elbowY + Math.sin(rad) * 34
      return (
        <g>
          {/* Upper arm */}
          <path
            d={`M 36 52 Q 62 ${lerp(46, 32, t)} ${elbowX} 52 L ${elbowX} 63 Q 62 66 36 62 Z`}
            fill={bodyFill}
            stroke={bodyStroke}
            strokeWidth="1.8"
          />
          {/* Bicep tension glow */}
          <ellipse cx="64" cy={lerp(49, 41, t)} rx={lerp(11, 16, t)} ry={lerp(4, 9, t)} fill={accent} fillOpacity={0.2 + t * 0.55} />
          {/* Forearm curling */}
          <line x1={elbowX} y1={elbowY} x2={wristX} y2={wristY} stroke={bodyStroke} strokeWidth="11" strokeLinecap="round" />
          <line x1={elbowX} y1={elbowY} x2={wristX} y2={wristY} stroke={bodyFill} strokeWidth="7.5" strokeLinecap="round" />
          {/* Fist */}
          <circle cx={wristX} cy={wristY} r="6.5" fill={bodyFill} stroke={bodyStroke} strokeWidth="1.7" />
          {/* Curved curl arrow */}
          <path
            d="M 118 46 A 30 30 0 0 0 92 18"
            fill="none"
            stroke={accent}
            strokeWidth="2"
            opacity={arrowOpacity}
            markerEnd={arrowMarker}
          />
        </g>
      )
    }

    // 3. 肱三头肌: arm straightens out locking elbow + back-of-arm glow
    case 'triceps': {
      const bend = lerp(22, 0, t)
      const elbowX = 70
      const elbowY = 44 - bend * 0.45
      const wristX = lerp(104, 114, t)
      const wristY = 44 + bend * 0.35
      return (
        <g>
          <path
            d={`M 26 44 L ${elbowX} ${elbowY} L ${wristX} ${wristY}`}
            fill="none"
            stroke={bodyStroke}
            strokeWidth="12"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d={`M 26 44 L ${elbowX} ${elbowY} L ${wristX} ${wristY}`}
            fill="none"
            stroke={bodyFill}
            strokeWidth="8.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          {/* Tricep underside glow */}
          <ellipse cx="52" cy={52 - bend * 0.2} rx="18" ry={lerp(4, 7, t)} fill={accent} fillOpacity={0.22 + t * 0.55} />
          {/* Extension arrows */}
          <g opacity={arrowOpacity}>
            <path d="M 38 64 L 22 64" stroke={accent} strokeWidth="2" markerEnd={arrowMarker} />
            <path d="M 102 64 L 118 64" stroke={accent} strokeWidth="2" markerEnd={arrowMarker} />
          </g>
        </g>
      )
    }

    // 4. 额头: eyebrows lift high + gentle forehead tension lines
    case 'forehead': {
      const lift = lerp(0, 8, t)
      return (
        <g>
          <ellipse cx="70" cy="46" rx="28" ry="32" fill={bodyFill} stroke={bodyStroke} strokeWidth="1.8" />
          {/* Forehead glow */}
          <ellipse cx="70" cy="27" rx="20" ry="9" fill={accent} fillOpacity={0.12 + t * 0.45} />
          {/* Wrinkle lines */}
          <path d="M 55 24 Q 70 21 85 24" fill="none" stroke={accent} strokeWidth="1.5" strokeLinecap="round" opacity={t * 0.85} />
          <path d="M 58 29 Q 70 26 82 29" fill="none" stroke={accent} strokeWidth="1.5" strokeLinecap="round" opacity={t * 0.75} />
          {/* Brows lifting */}
          <path d={`M 50 ${41 - lift} Q 58 ${36 - lift} 65 ${40 - lift}`} fill="none" stroke={bodyStroke} strokeWidth="2.4" strokeLinecap="round" />
          <path d={`M 75 ${40 - lift} Q 82 ${36 - lift} 90 ${41 - lift}`} fill="none" stroke={bodyStroke} strokeWidth="2.4" strokeLinecap="round" />
          {/* Calm eyes */}
          <circle cx="58" cy="48" r="2.2" fill={bodyStroke} />
          <circle cx="82" cy="48" r="2.2" fill={bodyStroke} />
          {/* Upward arrows */}
          <g opacity={arrowOpacity}>
            <path d="M 34 38 L 34 22" stroke={accent} strokeWidth="2" markerEnd={arrowMarker} />
            <path d="M 106 38 L 106 22" stroke={accent} strokeWidth="2" markerEnd={arrowMarker} />
          </g>
        </g>
      )
    }

    // 5. 眼周: eyelids squeeze tightly shut
    case 'eyes': {
      const openH = lerp(6.5, 0.4, t)
      return (
        <g>
          <ellipse cx="70" cy="44" rx="34" ry="28" fill={bodyFill} stroke={bodyStroke} strokeWidth="1.8" />
          {/* Eye area glow */}
          <ellipse cx="55" cy="44" rx="12" ry="8" fill={accent} fillOpacity={0.12 + t * 0.48} />
          <ellipse cx="85" cy="44" rx="12" ry="8" fill={accent} fillOpacity={0.12 + t * 0.48} />
          {/* Left eye */}
          <path
            d={`M 45 44 Q 55 ${44 - openH} 65 44 Q 55 ${44 + openH} 45 44`}
            fill={openH > 1.5 ? '#fdfcfa' : 'none'}
            stroke={bodyStroke}
            strokeWidth={lerp(1.8, 2.6, t)}
            strokeLinecap="round"
          />
          {/* Right eye */}
          <path
            d={`M 75 44 Q 85 ${44 - openH} 95 44 Q 85 ${44 + openH} 75 44`}
            fill={openH > 1.5 ? '#fdfcfa' : 'none'}
            stroke={bodyStroke}
            strokeWidth={lerp(1.8, 2.6, t)}
            strokeLinecap="round"
          />
          {openH > 2 && (
            <>
              <circle cx="55" cy="44" r="2.3" fill={bodyStroke} />
              <circle cx="85" cy="44" r="2.3" fill={bodyStroke} />
            </>
          )}
          {/* Pinch arrows */}
          <g opacity={arrowOpacity}>
            <path d="M 55 24 L 55 34" stroke={accent} strokeWidth="1.8" markerEnd={arrowMarker} />
            <path d="M 55 64 L 55 54" stroke={accent} strokeWidth="1.8" markerEnd={arrowMarker} />
            <path d="M 85 24 L 85 34" stroke={accent} strokeWidth="1.8" markerEnd={arrowMarker} />
            <path d="M 85 64 L 85 54" stroke={accent} strokeWidth="1.8" markerEnd={arrowMarker} />
          </g>
        </g>
      )
    }

    // 6. 下颌: mouth opens wide stretching jaw hinges
    case 'jaw': {
      const open = lerp(1.5, 13, t)
      const jawDrop = lerp(0, 7, t)
      return (
        <g>
          {/* Face lower contour stretching down */}
          <path
            d={`M 44 20 C 44 48 52 ${66 + jawDrop} 70 ${68 + jawDrop} C 88 ${66 + jawDrop} 96 48 96 20`}
            fill={bodyFill}
            stroke={bodyStroke}
            strokeWidth="1.8"
            strokeLinecap="round"
          />
          {/* Jaw hinge glow */}
          <circle cx="48" cy="48" r={lerp(5, 9, t)} fill={accent} fillOpacity={0.18 + t * 0.5} />
          <circle cx="92" cy="48" r={lerp(5, 9, t)} fill={accent} fillOpacity={0.18 + t * 0.5} />
          {/* Mouth opening wide */}
          <ellipse
            cx="70"
            cy={46 + jawDrop * 0.45}
            rx={lerp(9, 12, t)}
            ry={open}
            fill={t > 0.2 ? softFill : 'none'}
            stroke={bodyStroke}
            strokeWidth="1.9"
          />
          {/* Downward stretch arrow */}
          <path
            d="M 110 38 L 110 62"
            stroke={accent}
            strokeWidth="2"
            opacity={arrowOpacity}
            markerEnd={arrowMarker}
          />
        </g>
      )
    }

    // 7. 后颈: side-profile head gently tilts backward
    case 'neck': {
      const tilt = lerp(0, -24, t)
      return (
        <g>
          {/* Shoulders base */}
          <path d="M 42 74 Q 70 64 98 74" fill={bodyFill} stroke={bodyStroke} strokeWidth="2" strokeLinecap="round" />
          {/* Neck column */}
          <rect x="63" y="48" width="14" height="22" rx="5" fill={bodyFill} stroke={bodyStroke} strokeWidth="1.7" />
          {/* Back of neck tension glow */}
          <ellipse cx="62" cy="58" rx={lerp(5, 9, t)} ry="11" fill={accent} fillOpacity={0.2 + t * 0.55} />
          {/* Head rotating gently back (leftward tilt) */}
          <g transform={`rotate(${tilt} 70 50)`}>
            <ellipse cx="72" cy="30" rx="16" ry="19" fill={bodyFill} stroke={bodyStroke} strokeWidth="1.8" />
            {/* Nose hint facing right */}
            <path d="M 88 29 L 92 33 L 87 35" fill="none" stroke={bodyStroke} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
          </g>
          {/* Curved backward tilt arrow */}
          <path
            d="M 58 14 A 24 24 0 0 0 38 34"
            fill="none"
            stroke={accent}
            strokeWidth="2"
            opacity={arrowOpacity}
            markerEnd={arrowMarker}
          />
        </g>
      )
    }

    // 8. 双肩: shoulders shrug straight up toward ears
    case 'shoulders': {
      const shrug = lerp(0, 15, t)
      return (
        <g>
          {/* Head */}
          <circle cx="70" cy="24" r="13" fill={bodyFill} stroke={bodyStroke} strokeWidth="1.8" />
          {/* Neck */}
          <rect x="64" y="36" width="12" height="14" fill={bodyFill} />
          {/* Shoulders rising */}
          <path
            d={`M 30 76 L 34 ${54 - shrug} Q 50 ${46 - shrug} 64 46 L 76 46 Q 90 ${46 - shrug} 106 ${54 - shrug} L 110 76`}
            fill={bodyFill}
            stroke={bodyStroke}
            strokeWidth="1.9"
            strokeLinejoin="round"
          />
          <ellipse cx="46" cy={50 - shrug} rx="12" ry="6" fill={accent} fillOpacity={0.18 + t * 0.52} />
          <ellipse cx="94" cy={50 - shrug} rx="12" ry="6" fill={accent} fillOpacity={0.18 + t * 0.52} />
          {/* Up arrows */}
          <g opacity={arrowOpacity}>
            <path d="M 24 58 L 24 34" stroke={accent} strokeWidth="2" markerEnd={arrowMarker} />
            <path d="M 116 58 L 116 34" stroke={accent} strokeWidth="2" markerEnd={arrowMarker} />
          </g>
        </g>
      )
    }

    // 9. 肩胛骨: twin shoulder blades squeeze inward toward spine
    case 'shoulder_blades': {
      const squeeze = lerp(0, 9, t)
      return (
        <g>
          {/* Upper back torso */}
          <path d="M 34 22 Q 70 14 106 22 L 100 72 L 40 72 Z" fill={bodyFill} stroke={bodyStroke} strokeWidth="1.8" strokeLinejoin="round" />
          {/* Spine line */}
          <line x1="70" y1="20" x2="70" y2="70" stroke={bodyStroke} strokeWidth="1.2" strokeDasharray="3 3" opacity="0.5" />
          {/* Left & right scapulae sliding inward */}
          <path
            d={`M ${44 + squeeze} 30 L ${60 + squeeze} 34 L ${56 + squeeze} 58 L ${42 + squeeze} 48 Z`}
            fill={accent}
            fillOpacity={0.22 + t * 0.55}
            stroke={accent}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d={`M ${96 - squeeze} 30 L ${80 - squeeze} 34 L ${84 - squeeze} 58 L ${98 - squeeze} 48 Z`}
            fill={accent}
            fillOpacity={0.22 + t * 0.55}
            stroke={accent}
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          {/* Inward squeeze arrows */}
          <g opacity={arrowOpacity}>
            <path d="M 20 44 L 36 44" stroke={accent} strokeWidth="2" markerEnd={arrowMarker} />
            <path d="M 120 44 L 104 44" stroke={accent} strokeWidth="2" markerEnd={arrowMarker} />
          </g>
        </g>
      )
    }

    // 10. 胸部: deep inhale expanding ribcage outward
    case 'chest': {
      const expand = lerp(0, 9, t)
      return (
        <g>
          <path
            d={`M ${44 - expand} 24 Q 70 16 ${96 + expand} 24 L ${94 + expand} 64 Q 70 70 ${46 - expand} 64 Z`}
            fill={bodyFill}
            stroke={bodyStroke}
            strokeWidth="1.8"
          />
          <ellipse cx="70" cy="43" rx={lerp(16, 26, t)} ry={lerp(12, 18, t)} fill={accent} fillOpacity={0.18 + t * 0.45} />
          {/* Outward expansion arrows */}
          <g opacity={arrowOpacity}>
            <path d="M 46 43 L 24 43" stroke={accent} strokeWidth="2" markerEnd={arrowMarker} />
            <path d="M 94 43 L 116 43" stroke={accent} strokeWidth="2" markerEnd={arrowMarker} />
          </g>
        </g>
      )
    }

    // 11. 腹部: side torso pulling stomach inward
    case 'stomach': {
      const pullIn = lerp(0, 12, t)
      return (
        <g>
          {/* Side profile torso (back on left, belly on right) */}
          <path
            d={`M 54 14 L 54 72 L 88 72 C ${96 - pullIn} 54 ${96 - pullIn} 34 86 14 Z`}
            fill={bodyFill}
            stroke={bodyStroke}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <ellipse cx={80 - pullIn * 0.5} cy="44" rx="7" ry="16" fill={accent} fillOpacity={0.2 + t * 0.52} />
          {/* Pull-in arrow */}
          <path
            d="M 114 44 L 94 44"
            stroke={accent}
            strokeWidth="2"
            opacity={arrowOpacity}
            markerEnd={arrowMarker}
          />
        </g>
      )
    }

    // 12. 下背部: lying supine, gentle lumbar arch upward
    case 'lower_back': {
      const arch = lerp(0, 11, t)
      return (
        <g>
          {/* Floor line */}
          <line x1="20" y1="64" x2="120" y2="64" stroke={bodyStroke} strokeWidth="1.4" opacity="0.4" />
          {/* Lying back curve arching gently up */}
          <path
            d={`M 26 56 L 46 56 Q 70 ${56 - arch} 94 56 L 114 56`}
            fill="none"
            stroke={bodyStroke}
            strokeWidth="10"
            strokeLinecap="round"
          />
          <path
            d={`M 26 56 L 46 56 Q 70 ${56 - arch} 94 56 L 114 56`}
            fill="none"
            stroke={bodyFill}
            strokeWidth="6.5"
            strokeLinecap="round"
          />
          {/* Lumbar glow */}
          <ellipse cx="70" cy={52 - arch * 0.6} rx="18" ry="6" fill={accent} fillOpacity={0.22 + t * 0.55} />
          {/* Gentle up arrow */}
          <path
            d="M 70 42 L 70 24"
            stroke={accent}
            strokeWidth="2"
            opacity={arrowOpacity}
            markerEnd={arrowMarker}
          />
        </g>
      )
    }

    // 13. 臀部: glutes squeezing inward together
    case 'buttocks': {
      const squeeze = lerp(0, 7, t)
      return (
        <g>
          <path
            d={`M ${42 + squeeze} 22 L ${98 - squeeze} 22 C ${104 - squeeze} 46 ${98 - squeeze} 66 ${74} 66 L 70 58 L 66 66 C ${42 + squeeze} 66 ${36 + squeeze} 46 ${42 + squeeze} 22 Z`}
            fill={bodyFill}
            stroke={bodyStroke}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <ellipse cx={56 + squeeze * 0.6} cy="45" rx="11" ry="13" fill={accent} fillOpacity={0.2 + t * 0.5} />
          <ellipse cx={84 - squeeze * 0.6} cy="45" rx="11" ry="13" fill={accent} fillOpacity={0.2 + t * 0.5} />
          <g opacity={arrowOpacity}>
            <path d="M 20 45 L 36 45" stroke={accent} strokeWidth="2" markerEnd={arrowMarker} />
            <path d="M 120 45 L 104 45" stroke={accent} strokeWidth="2" markerEnd={arrowMarker} />
          </g>
        </g>
      )
    }

    // 14. 大腿: straight leg tensing quadriceps from hip to knee
    case 'thighs': {
      const bulge = lerp(0, 7, t)
      return (
        <g>
          {/* Side leg: hip (left) -> knee (right) */}
          <path
            d={`M 24 36 Q 62 ${34 - bulge} 96 40 L 116 42 L 116 54 L 96 54 Q 60 60 24 58 Z`}
            fill={bodyFill}
            stroke={bodyStroke}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          <ellipse cx="62" cy={43 - bulge * 0.4} rx="26" ry={lerp(5, 9, t)} fill={accent} fillOpacity={0.2 + t * 0.55} />
          {/* Squeeze arrows along thigh */}
          <g opacity={arrowOpacity}>
            <path d="M 62 16 L 62 28" stroke={accent} strokeWidth="2" markerEnd={arrowMarker} />
            <path d="M 62 74 L 62 62" stroke={accent} strokeWidth="2" markerEnd={arrowMarker} />
          </g>
        </g>
      )
    }

    // 15. 小腿: toes pull UP toward shin (dorsiflexion)
    case 'calves': {
      const flexDeg = lerp(12, -26, t)
      return (
        <g>
          {/* Lower leg */}
          <path d="M 26 44 Q 54 34 86 44 L 86 55 Q 54 64 26 54 Z" fill={bodyFill} stroke={bodyStroke} strokeWidth="1.8" />
          {/* Calf muscle glow */}
          <ellipse cx="55" cy="54" rx="20" ry={lerp(4, 7.5, t)} fill={accent} fillOpacity={0.22 + t * 0.55} />
          {/* Foot rotating upward at ankle (86, 50) */}
          <g transform={`rotate(${flexDeg} 86 50)`}>
            <path
              d="M 84 44 L 112 36 C 118 35 120 42 115 46 L 88 57 Z"
              fill={bodyFill}
              stroke={bodyStroke}
              strokeWidth="1.8"
              strokeLinejoin="round"
            />
          </g>
          {/* Curved dorsiflexion arrow */}
          <path
            d="M 118 54 A 26 26 0 0 0 100 20"
            fill="none"
            stroke={accent}
            strokeWidth="2"
            opacity={arrowOpacity}
            markerEnd={arrowMarker}
          />
        </g>
      )
    }

    // 16. 双脚: toes curl downward gripping sole
    case 'feet': {
      const curl = lerp(0, 1, t)
      return (
        <g>
          {/* Ankle & foot profile */}
          <path
            d={`M 36 22 L 54 22 L 56 46 Q 74 ${lerp(46, 40, curl)} 94 ${lerp(50, 56, curl)} C 102 ${lerp(52, 62, curl)} 104 ${lerp(62, 68, curl)} ${lerp(96, 86, curl)} ${lerp(64, 68, curl)} Q 72 ${lerp(64, 57, curl)} 42 62 C 34 62 34 48 36 22 Z`}
            fill={bodyFill}
            stroke={bodyStroke}
            strokeWidth="1.8"
            strokeLinejoin="round"
          />
          {/* Arch / toes glow */}
          <ellipse cx="82" cy="59" rx="16" ry={lerp(4, 7.5, curl)} fill={accent} fillOpacity={0.22 + curl * 0.55} />
          {/* Downward curl arrow */}
          <path
            d="M 110 38 A 22 22 0 0 1 98 68"
            fill="none"
            stroke={accent}
            strokeWidth="2"
            opacity={arrowOpacity}
            markerEnd={arrowMarker}
          />
        </g>
      )
    }
  }
}
