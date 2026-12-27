// 홈 라운지의 동료 세 명. 누르면 자리마다 다른 몸짓과 짧은 한마디로 반응한다.
// 기록과 골드는 바꾸지 않고, 사무실로 옮겨 가지도 않는다
import { useEffect, useMemo, useRef, useState } from 'react'
import type { SeatId } from '../data/cast'
import { pickHomeCheer } from '../data/cheers'
import { SEAT_IDS, type Mates } from '../data/mates'
import type { Look } from '../pixel'
import { Sprite } from './Sprite'

/**
 * 자리(장면 너비 %, 바닥에서 높이 %)와 몸짓. 팀장은 끄덕, 선배는 갸웃, 동기는 두 번 폴짝.
 * 표정은 있는 그림(눈 감기, 입, 미소)만 쓴다. gap은 머리와 말풍선 사이. 뛰는 동기와, 앞에 서서 옆 동료 머리에 걸리는 팀장은 더 띄운다
 */
const SEATS: Record<SeatId, { x: number; y: number; flip?: boolean; move: string; closed?: boolean; talking?: boolean; gap: number }> = {
  lead: { x: 50, y: 14, move: 'nod', closed: true, gap: 26 },
  senior: { x: 30, y: 21, move: 'sway', talking: true, gap: 10 },
  peer: { x: 70, y: 19, flip: true, move: 'hop', closed: true, talking: true, gap: 32 },
}
const MOVE_MS = 1100
const SAY_MS = 2400 // index.css lobby-say와 같게

export function LobbyMates({ chars, mates }: { chars: Record<SeatId, Look & { name: string }>; mates: Mates }) {
  // n은 누를 때마다 바뀌어, 같은 동료를 다시 눌러도 처음부터 움직인다
  const [hit, setHit] = useState<{ id: SeatId; n: number; text: string; moving: boolean } | null>(null)
  const timers = useRef<number[]>([])
  const stop = () => timers.current.forEach((t) => window.clearTimeout(t))
  useEffect(() => stop, [])
  const tap = (id: SeatId) => {
    stop()
    const text = pickHomeCheer(mates[id].persona)
    setHit((h) => ({ id, n: (h?.n ?? 0) + 1, text, moving: true }))
    timers.current = [
      window.setTimeout(() => setHit((h) => h && { ...h, moving: false }), MOVE_MS),
      window.setTimeout(() => setHit((h) => h && { ...h, text: '' }), SAY_MS),
    ]
  }
  const active = hit?.moving ? hit.id : null
  const smile = useMemo(() => active && { ...chars[active], smirk: true, sideSmile: false }, [active, chars])
  const at = hit?.text ? SEATS[hit.id] : null
  return (
    <>
      <span className="lobby-live" role="status">
        {hit?.text && `${chars[hit.id].name}: ${hit.text}`}
      </span>
      {hit && at && (
        <p key={hit.n} className="lobby-say" aria-hidden="true" style={{ left: `clamp(108px, ${at.x}%, calc(100% - 108px))`, bottom: `calc(${at.y}% + var(--mate-h) + ${at.gap}px)` }}>
          {hit.text}
        </p>
      )}
      {SEAT_IDS.map((id) => {
        const s = SEATS[id]
        const on = active === id
        return (
          <button key={id} className="lobby-mate" style={{ left: `${s.x}%`, bottom: `${s.y}%`, zIndex: 30 - s.y }} onClick={() => tap(id)} aria-label={`${chars[id].name}에게 인사하기`}>
            <Sprite key={on ? hit!.n : 0} cfg={on && smile ? smile : chars[id]} flip={s.flip} closed={on && s.closed} talking={on && s.talking} className={`lobby-sprite${on ? ` lm-${s.move}` : ''}`} />
          </button>
        )
      })}
    </>
  )
}
