import type { AmbienceTheme } from './types'

export interface AmbienceConfig {
  id: AmbienceTheme
  name: string
  mood: string
  dark: boolean
  /** Full-viewport background gradient */
  bg: string
  /** Mini swatch gradient for settings preview */
  swatch: string
  /** Orb background gradient */
  orbBg: string
  /** Outer breathing halo color */
  haloOuter: string
  /** Inner breathing halo color */
  haloInner: string
  /** Ambient shadow around orb */
  orbShadow: string
  /** Accent color for active pills in dark/light mode */
  accentText: string
}

export const AMBIENCE_THEMES: readonly AmbienceConfig[] = [
  {
    id: 'mist',
    name: '晨雾',
    mood: '温润清晨',
    dark: false,
    bg: 'radial-gradient(ellipse at 76% 26%, #fffaf0cc, transparent 58%), linear-gradient(165deg, #c5dcd3, #e8efea 48%, #f5f2ea)',
    swatch: 'linear-gradient(145deg, #cde0d5 0%, #f5f3ec 100%)',
    orbBg: 'radial-gradient(circle at 38% 30%, #78b9aa 0%, #36857e 52%, #20625f 100%)',
    haloOuter: 'rgba(130, 168, 151, 0.28)',
    haloInner: 'rgba(255, 253, 248, 0.52)',
    orbShadow: '0 16px 46px rgba(79, 114, 101, 0.28)',
    accentText: '#4f7265',
  },
  {
    id: 'snow',
    name: '落雪',
    mood: '冬日静雪',
    dark: false,
    bg: 'linear-gradient(180deg, #dde6ee 0%, #eaf0f4 48%, #f3f6f8 100%)',
    swatch: 'linear-gradient(155deg, #cad8e5 0%, #eef3f7 100%)',
    orbBg: 'radial-gradient(circle at 38% 30%, #638294 0%, #4d6b7c 58%, #3c5666 100%)',
    haloOuter: 'rgba(130, 160, 182, 0.24)',
    haloInner: 'rgba(182, 204, 220, 0.40)',
    orbShadow: '0 16px 48px rgba(69, 98, 116, 0.26)',
    accentText: '#4a687a',
  },
  {
    id: 'ocean',
    name: '海浪',
    mood: '潮汐起落',
    dark: false,
    bg: 'linear-gradient(180deg, #e5f0f2 0%, #d8e8ec 54%, #c7dde2 100%)',
    swatch: 'linear-gradient(160deg, #e3f0f2 0%, #a5c6ce 100%)',
    orbBg: 'radial-gradient(circle at 38% 30%, #58848c 0%, #436c74 58%, #34575e 100%)',
    haloOuter: 'rgba(116, 165, 173, 0.24)',
    haloInner: 'rgba(160, 198, 205, 0.36)',
    orbShadow: '0 16px 48px rgba(60, 102, 110, 0.28)',
    accentText: '#3f676f',
  },
  {
    id: 'spotlight',
    name: '聚光',
    mood: '温暖微光',
    dark: true,
    bg: 'radial-gradient(ellipse at 50% 18%, #2e2922 0%, #191816 54%, #111110 100%)',
    swatch: 'radial-gradient(circle at 50% 25%, #75634b 0%, #1d1b18 82%)',
    orbBg: 'radial-gradient(circle at 42% 28%, #8f7c62 0%, #6c5d49 58%, #4d4234 100%)',
    haloOuter: 'rgba(222, 196, 152, 0.16)',
    haloInner: 'rgba(232, 210, 174, 0.22)',
    orbShadow: '0 14px 54px rgba(214, 184, 134, 0.22)',
    accentText: '#e6d3b3',
  },
  {
    id: 'night',
    name: '静夜',
    mood: '深蓝星夜',
    dark: true,
    bg: 'linear-gradient(180deg, #0b1220 0%, #131e31 52%, #1b2b42 100%)',
    swatch: 'linear-gradient(155deg, #0c1424 0%, #243b59 100%)',
    orbBg: 'radial-gradient(circle at 38% 30%, #527394 0%, #3a5775 58%, #283f58 100%)',
    haloOuter: 'rgba(128, 166, 210, 0.18)',
    haloInner: 'rgba(162, 194, 232, 0.22)',
    orbShadow: '0 14px 56px rgba(96, 142, 196, 0.26)',
    accentText: '#b8d1ee',
  },
] as const

export function getAmbience(id?: AmbienceTheme): AmbienceConfig {
  return AMBIENCE_THEMES.find(t => t.id === id) ?? AMBIENCE_THEMES[0]
}
