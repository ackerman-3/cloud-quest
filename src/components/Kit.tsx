// 모든 화면이 함께 쓰는 부품(머리글, 그림 띠, 금액, 별, 선 아이콘). 모양은 kit.css
import { useState, type CSSProperties, type ReactNode } from 'react'
import { ART } from '../data/officeArt'
import { pickCheer } from '../data/cheers'
import type { Look } from '../pixel'
import { PixelArt } from './Art'
import { Sprite } from './Sprite'

/** 조작용 선 아이콘. 글자 기호(‹ › ✕ ↻)와 이모지 대신 쓴다 */
const LINES = {
  right: 'm9 5 7 7-7 7',
  back: 'm15 5-7 7 7 7',
  down: 'm6 9 6 6 6-6',
  up: 'm6 15 6-6 6 6',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  close: 'M6 6l12 12M18 6 6 18',
  search: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M15.5 15.5l5 5',
  refresh: 'M20 5v5h-5M19.5 10A8 8 0 1 0 20 14',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  dots: 'M6 12h.01M12 12h.01M18 12h.01',
  turn: 'M4 12h16M8 8l-4 4 4 4M16 8l4 4-4 4',
  fit: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  undo: 'M4 5v5h5M4.5 10A8 8 0 1 1 4 14',
  play: 'M8 5l11 7-11 7z',
} as const
export type LineName = keyof typeof LINES

export function Icon({ name, size = 20, width = 2.2, className = '' }: { name: LineName; size?: number; width?: number; className?: string }) {
  return (
    <svg className={`g-icon ${className}`} viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={LINES[name]} />
    </svg>
  )
}

/** 같은 색이 이어지는 칸을 한 사각형으로 그리는 작은 도트 그림 */
function Dots({ rows, pal, className }: { rows: string[]; pal: Record<string, string>; className?: string }) {
  return (
    <svg className={className} viewBox={`0 0 ${rows[0].length} ${rows.length}`} shapeRendering="crispEdges" aria-hidden="true">
      {rows.flatMap((row, y) => Array.from(row.matchAll(/([a-zA-Z])\1*/g), (m) => <rect key={`${m.index}-${y}`} x={m.index} y={y} width={m[0].length} height={1} fill={pal[m[1]]} />))}
    </svg>
  )
}

const STAR = ['.....k.....', '....kyk....', '....kyk....', 'kkkkyzykkkk', 'kyyyzyyyyyk', '.kyyyyyyyk.', '..kyyyyyk..', '..kyyyyyk..', '.kyyykyyyk.', '.kykk.kkyk.', '.kk.....kk.']
const STAR_ON = { k: '#a87414', y: '#ffc93a', z: '#fff0a6' }
const STAR_OFF = { k: '#9fb0d4', y: '#e9effc', z: '#e9effc' }

/** 별점(1~3). 빈 별도 함께 그린다 */
export function Stars({ n, className = '' }: { n: number; className?: string }) {
  return (
    <span className={`g-stars ${className}`} role="img" aria-label={`별 ${n}개`}>
      {[0, 1, 2].map((i) => (
        <Dots key={i} rows={STAR} pal={i < n ? STAR_ON : STAR_OFF} />
      ))}
    </span>
  )
}

const FLAME = ['....r.....', '...rr.....', '...rrr.r..', '..rrorrr..', '.rrooorrr.', '.rrooyoor.', 'rrooyyyorr', 'rroyyyyorr', 'rroyzzyorr', '.royzzyor.', '.rroyyorr.', '...rrrr...']
export const Flame = ({ className }: { className?: string }) => <Dots rows={FLAME} pal={{ r: '#d9502f', o: '#f59a3c', y: '#ffd54a', z: '#fff3b0' }} className={className} />

export const Coin = () => <PixelArt name="i_coin" className="g-coin" />
export const won = (n: number) => n.toLocaleString('ko-KR')

/** 금액: 동전 그림 + 숫자. 소리로는 "골드"까지 읽는다 */
export function Price({ n, sign = '', className = '' }: { n: number; sign?: string; className?: string }) {
  return (
    <span className={`g-price ${className}`} role="img" aria-label={`${sign}${won(n)}골드`}>
      <Coin />
      {sign}
      {won(n)}
    </span>
  )
}

/** 머리글 오른쪽의 보유 골드. onClick이 있으면 버튼이 된다 */
export function CoinChip({ n, onClick, label }: { n: number; onClick?: () => void; label?: string }) {
  const body = (
    <>
      <Coin />
      {won(n)}
    </>
  )
  return onClick ? (
    <button type="button" className="header-gold" onClick={onClick} aria-label={label}>
      {body}
    </button>
  ) : (
    <span className="header-gold" role="img" aria-label={`보유 ${won(n)}골드`}>
      {body}
    </span>
  )
}

/** 탭 머리글의 아이콘. 앱의 도트 그림을 흰색 두 단계로만 칠한다(뒤 글자들이 옅은 칸) */
const TAB_ART = { projects: ['i_laptop', 'jBwWiMm'], study: ['i_book', 'w'], office: ['icon_desk', 'jBwWiMm'], records: ['i_cal', 'bw'] } as const
const tint = (rows: string[], dim: string, on: string, off: string) => ({ rows, pal: Object.fromEntries(Array.from(new Set(rows.join('')), (c) => [c, dim.includes(c) ? off : on])) })
const TAB_ICON = Object.fromEntries(Object.entries(TAB_ART).map(([k, [name, dim]]) => [k, tint(ART[name].filter((r) => /[a-z]/i.test(r)), dim, '#fff', 'rgb(255 255 255 / .28)')]))
/** 머리글 바탕의 은은한 동전 무늬 */
const COIN_MARK = tint(ART.i_coin, 'zy', 'rgb(255 255 255 / .13)', 'rgb(255 255 255 / .08)')

/** 화면 머리글: 왼쪽 제목(필요하면 한 줄 설명), 오른쪽 칩이나 버튼 */
export function TopBar({ title, icon, sub, onBack, backLabel = '뒤로', backOff, children }: { title: ReactNode; icon?: keyof typeof TAB_ART; sub?: ReactNode; onBack?: () => void; backLabel?: string; backOff?: boolean; children?: ReactNode }) {
  return (
    <header className={onBack ? 'g-head with-back' : 'g-head tab-head'}>
      {icon && (
        <span className="g-head-coins" aria-hidden="true">
          {[0, 1, 2].map((i) => <Dots key={i} {...COIN_MARK} />)}
        </span>
      )}
      {onBack && (
        <button type="button" className="g-icon-btn back" onClick={onBack} disabled={backOff} aria-label={backLabel}>
          <Icon name="back" size={24} width={2.4} />
        </button>
      )}
      <div className="g-head-text">
        <h1>
          {icon && <Dots {...TAB_ICON[icon]} className="tab-icon" />}
          {title}
        </h1>
        {sub && <small>{sub}</small>}
      </div>
      {children}
    </header>
  )
}

/** 머리글 아래 방 그림 띠. 그림은 장식이라 소리로 읽지 않고, 말풍선(say)만 읽는다 */
export function Strip({ className, style, mate, flip, mateStyle, say, children }: { className?: string; style?: CSSProperties; mate: Look & { name?: string }; flip?: boolean; mateStyle: CSSProperties; say?: ReactNode; children?: ReactNode }) {
  return (
    <div className={`g-strip ${className ?? ''}`} style={style}>
      <div className="g-strip-art" aria-hidden="true">
        {children}
        <span className="g-mate" style={mateStyle}>
          <Sprite cfg={mate} flip={flip} />
        </span>
      </div>
      {say}
    </div>
  )
}

/** 말풍선 속 글. 문장마다 줄을 바꿔 낱말 중간에서 어색하게 끊기지 않게 한다(기록 탭만 한 줄) */
export const Sentences = ({ text }: { text: string }) => (text.match(/[^.!?]+[.!?]*\s*/g) ?? []).map((s) => <span key={s}>{s}</span>)

/** 띠 위 동료의 격려 한마디. 탭에 들어올 때 한 번 고르고 나갈 때까지 그대로 둔다 */
export function Cheer({ persona }: { persona: string }) {
  const [text] = useState(() => pickCheer(persona))
  return text ? <p className="g-say"><Sentences text={text} /></p> : null
}

/** 카드나 시트 속 메뉴 한 줄(제목, 설명, 오른쪽 화살표). tag는 화살표 앞의 이름표 */
export function Row({ id, title, sub, danger, onClick }: { id?: string; title: string; sub?: string; danger?: boolean; onClick: () => void }) {
  return (
    <button type="button" id={id} className={`g-row ${danger ? 'dt-danger' : ''}`} onClick={onClick}>
      <span className="g-row-text">
        <b>{title}</b>
        {sub && <small>{sub}</small>}
      </span>
      <Icon name="right" size={18} className="g-chev" />
    </button>
  )
}

/** 네모 칸 속 얼굴 */
export const Face = ({ cfg, className = '' }: { cfg: Look & { name?: string }; className?: string }) => (
  <span className={`g-face ${className}`} aria-hidden="true">
    <Sprite cfg={cfg} view="1 -2 58 58" still />
  </span>
)

export const Check = ({ on }: { on: boolean }) => (
  <span className={`g-check ${on ? 'on' : ''}`} aria-hidden="true">
    {on && <Icon name="check" size={15} width={3} />}
  </span>
)
