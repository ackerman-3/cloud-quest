import type { ReactNode } from 'react'
import type { Title } from '../data/titles'

// 칭호 배지(직접 그린 SVG). 가운데 그림은 계열, 테두리와 장식은 단계를 나타낸다.
// 브론즈: 홑테 / 실버: 겹테 + 양옆 구슬 / 골드: 물결 테 + 리본 / 다이아: 빛살 + 보석 / 특별: 육각형
const SYMBOLS: Record<string, ReactNode> = {
  design: (
    <>
      <path d="M32 26v6M24.5 36v-4h15v4" fill="none" />
      <rect x="26" y="18" width="12" height="8.5" rx="2" />
      <rect x="18.5" y="35.5" width="11.5" height="8" rx="2" />
      <rect x="34" y="35.5" width="11.5" height="8" rx="2" />
    </>
  ),
  skill: (
    <>
      <path d="M32 17.5a9.5 9.5 0 0 0-5.8 17c1.1.9 1.6 1.9 1.6 3.2h8.4c0-1.3.5-2.3 1.6-3.200a9.5 9.5 0 0 0-5.8-17z" />
      <path d="M28.8 42h6.400M32 37v-6l-2.8-2.800M32 31l2.8-2.8" fill="none" />
    </>
  ),
  hard: (
    <>
      <path d="M33.5 16.500c.8 5.5 8.5 8.5 8.5 16.500a10 10 0 0 1-20 0c0-4.2 2.2-6.5 4.2-8.8.4 2.2 1.3 3.4 2.9 4-.6-4.7.9-8.7 4.4-11.700z" />
      <path d="M32 42.500a4.3 4.3 0 0 1-4.3-4.300c0-2.3 2.3-3.4 4.3-6.2 2 2.8 4.3 3.9 4.3 6.200a4.3 4.3 0 0 1-4.3 4.300z" fill="none" />
    </>
  ),
  steady: (
    <>
      <rect x="20.5" y="20.5" width="23" height="21.5" rx="3.5" />
      <path d="M20.5 27h23M27 17.500v5.500M37 17.500v5.500M27 34l3.8 3.8 6.7-6.8" fill="none" />
    </>
  ),
  review: <path d="M42 30.500a10 10 0 0 0-18-5M22 32.500a10 10 0 0 0 18 5M24 18v7.500h7.500M40 45v-7.500h-7.5" fill="none" strokeWidth="3" />,
  team: (
    <>
      <path d="M14.5 41c0-5 2.8-7.5 7-7.500s7 2.5 7 7.500zM35.5 41c0-5 2.8-7.5 7-7.500s7 2.5 7 7.500z" />
      <circle cx="21.5" cy="28" r="4" />
      <circle cx="42.5" cy="28" r="4" />
      <path d="M23 44c0-7 3.5-10.5 9-10.500S41 37 41 44z" />
      <circle cx="32" cy="25" r="5.3" />
    </>
  ),
  'special-leave': (
    <>
      <circle cx="32" cy="31" r="12" />
      <path d="M32 23.500V31l5 3.5" fill="none" />
    </>
  ),
  'special-comeback': (
    <>
      <path d="M17.5 34.500l5.5-2M18.5 41l7-3M26 45l4-2.5" fill="none" />
      <circle cx="35.5" cy="28" r="9.5" />
      <path d="M30.5 20.800c3 4 3 10.4 0 14.400M40.5 20.800c-3 4-3 10.4 0 14.4" fill="none" />
    </>
  ),
  'special-interior': (
    <>
      <path d="M24 40v3.500M40 40v3.5" fill="none" />
      <path d="M23.5 32v-8a5 5 0 0 1 5-5h7a5 5 0 0 1 5 5v8z" />
      <path d="M18.5 31a3.3 3.3 0 0 1 6.6 0v2.500h13.800V31a3.3 3.3 0 0 1 6.6 0v9.500h-27z" />
    </>
  ),
  'special-attendance': (
    <>
      <path d="M32 22.500c-3.2-2.2-7.2-3.2-12-3.200v20.200c4.8 0 8.8 1 12 3.2 3.2-2.2 7.2-3.2 12-3.200V19.300c-4.8 0-8.8 1-12 3.200z" />
      <path d="M32 22.500v20.200M35.5 30.500l2.3 2.3 3.9-4M24 26.500h4M24 31.500h4" fill="none" />
    </>
  ),
}

/** 가장자리가 물결치는 원(골드) */
const WAVE = (() => {
  const pts = Array.from({ length: 73 }, (_, i) => {
    const a = (i / 72) * Math.PI * 2
    const r = 25.5 + 1.7 * Math.cos(a * 12)
    return `${(32 + r * Math.sin(a)).toFixed(1)} ${(31 - r * Math.cos(a)).toFixed(1)}`
  })
  return `M${pts.join('L')}z`
})()
/** 열두 갈래 빛살(다이아) */
const RAYS = `M${Array.from({ length: 24 }, (_, i) => {
  const a = (i / 24) * Math.PI * 2
  const r = i % 2 ? 25 : 30.5
  return `${(32 + r * Math.sin(a)).toFixed(1)} ${(31 - r * Math.cos(a)).toFixed(1)}`
}).join('L')}z`

const FRAMES: Record<Title['tier'], ReactNode> = {
  1: <circle className="tb-face" cx="32" cy="31" r="24" />,
  2: (
    <>
      <circle className="tb-deco" cx="7" cy="31" r="3.5" />
      <circle className="tb-deco" cx="57" cy="31" r="3.5" />
      <circle className="tb-face" cx="32" cy="31" r="24" />
      <circle className="tb-line" cx="32" cy="31" r="20" />
    </>
  ),
  3: (
    <>
      <path className="tb-deco" d="M19 47l-5 15 8-2.5 5 4 3-12zM45 47l5 15-8-2.5-5 4-3-12z" />
      <path className="tb-face" d={WAVE} />
      <circle className="tb-line" cx="32" cy="31" r="21" />
    </>
  ),
  4: (
    <>
      <path className="tb-deco" d={RAYS} />
      <circle className="tb-face" cx="32" cy="31" r="22.5" />
      <path className="tb-gem" d="M25.5 3.500h13l4 4.800L32 17 21.5 8.300zM21.5 8.300h21M28.5 8.300L32 17l3.5-8.7" />
    </>
  ),
  0: (
    <>
      <path className="tb-face" d="M32 4.500l22 12.800a3 3 0 0 1 1.5 2.600v22.200a3 3 0 0 1-1.5 2.600L32 57.5 10 44.700a3 3 0 0 1-1.5-2.600V19.900a3 3 0 0 1 1.5-2.600z" />
      <path className="tb-line" d="M32 9.500l18.5 10.700v21.600L32 52.5 13.5 41.800V20.200z" />
    </>
  ),
}

/** 배지 그림. 못 받은 것은 색을 빼고 점선 테두리와 "?"를 붙인다. 이름은 옆 글자가 맡으므로 그림은 읽지 않는다 */
export function TitleBadge({ t, got, className = '' }: { t: Title; got: boolean; className?: string }) {
  return (
    <svg className={`tb tb-t${t.tier} ${got ? '' : 'tb-off'} ${className}`} viewBox="0 0 64 64" aria-hidden="true" focusable="false">
      {FRAMES[t.tier]}
      <g className="tb-symbol">{SYMBOLS[t.series === 'special' ? t.id : t.series]}</g>
      {!got && (
        <g className="tb-q">
          <circle cx="52" cy="51" r="9.5" />
          <path d="M49 48.800a3.1 3.1 0 1 1 4.5 2.700c-1 .5-1.5 1-1.5 2M52 56v.2" />
        </g>
      )}
    </svg>
  )
}
