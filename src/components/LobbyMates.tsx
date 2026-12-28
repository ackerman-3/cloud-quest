// 홈 라운지의 동료 세 명. 누르면 성격에 맞는 몸짓, 표정, 짧은 한마디로 반응한다.
// 기록과 골드는 바꾸지 않고, 사무실로 옮겨 가지도 않는다
import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { SeatId } from '../data/cast'
import { pickHomeCheer } from '../data/cheers'
import { HABITS, MOODS, moodLook, MOVES, PACES, pickMove, type Mood, type Move } from '../data/homeReact'
import { SEAT_IDS, type Mates } from '../data/mates'
import type { Look } from '../pixel'
import { Sprite } from './Sprite'

/**
 * 자리(장면 너비 %, 바닥에서 높이 %). gap은 머리와 말풍선 사이. 앞에 서서 옆 동료 머리에 걸리는 팀장은 더 띄운다.
 * side는 갸웃하는 쪽. 옆 동료와 멀어지는 쪽이다
 */
const SEATS: Record<SeatId, { x: number; y: number; flip?: boolean; gap: number; side: 1 | -1 }> = {
  lead: { x: 50, y: 14, gap: 26, side: 1 },
  senior: { x: 30, y: 21, gap: 10, side: -1 },
  peer: { x: 70, y: 19, flip: true, gap: 10, side: 1 },
}
const SAY_MS = 2400 // index.css lobby-say와 같게

export function LobbyMates({ chars, mates }: { chars: Record<SeatId, Look & { name: string }>; mates: Mates }) {
  // n은 누를 때마다 바뀌어, 같은 동료를 다시 눌러도 처음부터 움직인다. 표정은 말풍선이 떠 있는 동안 이어진다
  const [hit, setHit] = useState<{ id: SeatId; n: number; text: string; mood: Mood; move: Move; talking: boolean } | null>(null)
  const timers = useRef<number[]>([])
  const stop = () => timers.current.forEach((t) => window.clearTimeout(t))
  useEffect(() => stop, [])
  const tap = (id: SeatId) => {
    stop()
    const { persona } = mates[id]
    const { text, mood } = pickHomeCheer(persona)
    const move = pickMove(id, persona, mood)
    // 동작 줄이기에서는 입도 움직이지 않는다
    const talking = !!MOODS[mood].talk && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
    setHit((h) => ({ id, n: (h?.n ?? 0) + 1, text, mood, move, talking }))
    timers.current = [
      window.setTimeout(() => setHit((h) => h && { ...h, talking: false }), PACES[HABITS[persona].pace].ms),
      window.setTimeout(() => setHit((h) => h && { ...h, text: '' }), SAY_MS),
    ]
  }
  const on = hit?.text ? hit : null
  const onId = on?.id
  const mood = on?.mood
  const face = useMemo(() => onId && mood && moodLook(chars[onId], mood), [onId, mood, chars])
  const at = on && SEATS[on.id]
  return (
    <>
      <span className="lobby-live" role="status">
        {on && `${chars[on.id].name}: ${on.text}`}
      </span>
      {on && at && (
        <p key={on.n} className="lobby-say" aria-hidden="true" style={{ left: `clamp(108px, ${at.x}%, calc(100% - 108px))`, bottom: `calc(${at.y}% + var(--mate-h) + ${Math.max(at.gap, 10 + MOVES[on.move].lift)}px)` }}>
          {on.text}
        </p>
      )}
      {SEAT_IDS.map((id) => {
        const s = SEATS[id]
        const me = onId === id
        const pace = PACES[HABITS[mates[id].persona].pace]
        const style = { left: `${s.x}%`, bottom: `${s.y}%`, zIndex: 30 - s.y, '--k': pace.k, '--t': `${pace.ms}ms`, '--side': s.side } as CSSProperties
        return (
          <button key={id} className="lobby-mate" style={style} onClick={() => tap(id)} aria-label={`${chars[id].name}에게 인사하기`}>
            <Sprite key={hit?.id === id ? hit.n : 0} cfg={me && face ? face : chars[id]} flip={s.flip} awake={me} talking={me && on?.talking} gape={me && !!mood && MOODS[mood].open} className={`lobby-sprite${me ? ` lm-${on?.move}` : ''}`} />
          </button>
        )
      })}
    </>
  )
}
