import { useId, type ReactNode } from 'react'
import type { Title } from '../data/titles'

// 칭호 배지(직접 그린 SVG): 방패 가운데 그림은 계열, 색과 장식은 단계를 나타낸다. 색은 records.css의 .tb-t0~4.
// 브론즈: 방패만 / 실버: 날개 / 골드: 날개 + 왕관 / 다이아: 날개 + 보석 + 반짝임 / 특별: 물결 메달 + 리본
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
      <path d="M32 17.5a9.5 9.5 0 0 0-5.8 17c1.1.9 1.6 1.9 1.6 3.2h8.4c0-1.3.5-2.3 1.6-3.2a9.5 9.5 0 0 0-5.8-17z" />
      <path d="M28.8 42h6.4M32 37v-6l-2.8-2.8M32 31l2.8-2.8" fill="none" />
    </>
  ),
  hard: (
    <>
      <path d="M33.5 16.5c.8 5.5 8.5 8.5 8.5 16.5a10 10 0 0 1-20 0c0-4.2 2.2-6.5 4.2-8.8.4 2.2 1.3 3.4 2.9 4-.6-4.7.9-8.7 4.4-11.7z" />
      <path d="M32 42.5a4.3 4.3 0 0 1-4.3-4.3c0-2.3 2.3-3.4 4.3-6.2 2 2.8 4.3 3.9 4.3 6.2a4.3 4.3 0 0 1-4.3 4.3z" fill="none" />
    </>
  ),
  steady: (
    <>
      <rect x="20.5" y="20.5" width="23" height="21.5" rx="3.5" />
      <path d="M20.5 27h23M27 17.5v5.5M37 17.5v5.5M27 34l3.8 3.8 6.7-6.8" fill="none" />
    </>
  ),
  review: <path d="M42 30.5a10 10 0 0 0-18-5M22 32.5a10 10 0 0 0 18 5M24 18v7.5h7.5M40 45v-7.5h-7.5" fill="none" strokeWidth="3" />,
  team: (
    <>
      <path d="M14.5 41c0-5 2.8-7.5 7-7.5s7 2.5 7 7.5zM35.5 41c0-5 2.8-7.5 7-7.5s7 2.5 7 7.5z" />
      <circle cx="21.5" cy="28" r="4" />
      <circle cx="42.5" cy="28" r="4" />
      <path d="M23 44c0-7 3.5-10.5 9-10.5S41 37 41 44z" />
      <circle cx="32" cy="25" r="5.3" />
    </>
  ),
  'special-leave': (
    <>
      <circle cx="32" cy="31" r="12" />
      <path d="M32 23.5V31l5 3.5" fill="none" />
    </>
  ),
  'special-comeback': (
    <>
      <path d="M17.5 34.5l5.5-2M18.5 41l7-3M26 45l4-2.5" fill="none" />
      <circle cx="35.5" cy="28" r="9.5" />
      <path d="M30.5 20.8c3 4 3 10.4 0 14.4M40.5 20.8c-3 4-3 10.4 0 14.4" fill="none" />
    </>
  ),
  'special-interior': (
    <>
      <path d="M24 40v3.5M40 40v3.5" fill="none" />
      <path d="M23.5 32v-8a5 5 0 0 1 5-5h7a5 5 0 0 1 5 5v8z" />
      <path d="M18.5 31a3.3 3.3 0 0 1 6.6 0v2.5h13.8V31a3.3 3.3 0 0 1 6.6 0v9.5h-27z" />
    </>
  ),
  'special-attendance': (
    <>
      <path d="M32 22.5c-3.2-2.2-7.2-3.2-12-3.2v20.2c4.8 0 8.8 1 12 3.2 3.2-2.2 7.2-3.2 12-3.2V19.3c-4.8 0-8.8 1-12 3.2z" />
      <path d="M32 22.5v20.2M35.5 30.5l2.3 2.3 3.9-4M24 26.5h4M24 31.5h4" fill="none" />
    </>
  ),
}

/** 가장자리가 물결치는 메달(특별) */
const MEDAL = `M${Array.from({ length: 73 }, (_, i) => {
  const a = (i / 72) * Math.PI * 2
  const r = 23 + 1.6 * Math.cos(a * 12)
  return `${(30 + r * Math.sin(a)).toFixed(1)} ${(28 - r * Math.cos(a)).toFixed(1)}`
}).join('L')}z`
const SHIELD = 'M30 7l22 7v17c0 11-9 18-22 23C17 49 8 42 8 31V14z'
const SHIELD_IN = 'M30 12l17 5.4V31c0 8.5-7 14-17 18-10-4-17-9.5-17-18V17.4z'

const wing = <path d="M12 17C5 18-2 14-5 8c-1.5 6.5 0 11 4 14-2.5.4-4.5-.2-6-1.5.6 6 4 9.5 9 10-1.8 1.2-3.6 1.5-5.5 1C-1 37 5 40 12 38z" />
const wings = (
  <g className="tb-deco">
    {wing}
    <g transform="matrix(-1 0 0 1 60 0)">{wing}</g>
  </g>
)
const EXTRA: Record<Title['tier'], ReactNode> = {
  0: null,
  1: null,
  2: null,
  3: <path className="tb-crown" d="M20.5 9.5L18-3l7 4.5L30-6l5 7.5L42-3l-2.5 12.5c-6-2-13-2-19 0z" />,
  4: (
    <>
      <path className="tb-gem" d="M23.5-6h13l5 5.5L30 11 18.5-.5zM18.5-.5h23M26-.5L30 11l4-11.5" />
      <path className="tb-spark" d="M4-5l1.4 3.6L9 0 5.4 1.4 4 5 2.6 1.4-1 0l3.6-1.4zM56-6l1.2 2.8L60-2l-2.8 1.2L56 2l-1.2-2.8L52-2l2.8-1.2zM60 44l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z" />
    </>
  ),
}

/** 배지 그림. 못 받은 것은 장식을 빼고 점선 실루엣과 "?"만 보인다. 이름은 옆 글자가 맡으므로 그림은 읽지 않는다 */
export function TitleBadge({ t, got, className = '' }: { t: Title; got: boolean; className?: string }) {
  const id = `tb${useId().replace(/\W/g, '')}`
  const special = t.tier === 0
  return (
    <svg className={`tb tb-t${t.tier} ${got ? '' : 'tb-off'} ${className}`} viewBox="-9 -8 78 65" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop className="tb-from" />
          <stop className="tb-to" offset="1" />
        </linearGradient>
      </defs>
      {got && special && <path className="tb-deco" d="M18 44l-6 12 8-1.5 5 3 4-11zM42 44l6 12-8-1.5-5 3-4-11z" />}
      {got && t.tier > 1 && wings}
      <path className="tb-face" d={special ? MEDAL : SHIELD} fill={`url(#${id})`} />
      {got && (special ? <circle className="tb-in" cx="30" cy="28" r="18.5" /> : <path className="tb-in" d={SHIELD_IN} />)}
      {got && EXTRA[t.tier]}
      <g className="tb-symbol" transform={special ? 'translate(4.4 3.2) scale(.8)' : 'translate(4.4 5) scale(.8)'}>
        {SYMBOLS[special ? t.id : t.series]}
      </g>
      {!got && (
        <g className="tb-q" transform="translate(-3 -5)">
          <circle cx="52" cy="51" r="8.5" />
          <path d="M49.2 49a2.8 2.8 0 1 1 4 2.5c-.9.4-1.3.9-1.3 1.8M51.9 55.7v.2" />
        </g>
      )}
    </svg>
  )
}
