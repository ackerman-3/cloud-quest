import { useMemo, useRef, useState } from 'react'
import type { SeatId } from '../data/cast'
import { friend } from '../data/rewards'
import {
  cleanName,
  defaultMate,
  EYE_COLORS,
  FACE_PROPS,
  NAME_MAX,
  PANTS_COLORS,
  PERSONAS,
  PROPS,
  randomLook,
  SEAT_IDS,
  seatLabel,
  withGender,
  type Mate,
} from '../data/mates'
import { pickable } from '../data/extras'
import type { Look } from '../pixel'
import { matesOf, setMates, type Progress } from '../store'
import { ConfirmDialog } from './ConfirmDialog'
import { FacePanel, HairPanel, Swatches, TopPanel } from './LookPanels'
import { Sprite } from './Sprite'
import { useSheet } from './useSheet'

type Tab = 'persona' | 'hair' | 'face' | 'cloth' | 'prop'
const TABS: { id: Tab; label: string }[] = [
  { id: 'persona', label: '성격' },
  { id: 'hair', label: '머리' },
  { id: 'face', label: '얼굴' },
  { id: 'cloth', label: '옷' },
  { id: 'prop', label: '소품' },
]

/** 동료 꾸미기: 팀장·선배·동기의 성격, 이름, 성별, 외모. 저장을 눌러야 반영된다. 한 명씩 저장하면 창은 그대로 열려 있다 */
export function MateEditor({ progress, initialSeat, onClose, onSave }: { progress: Progress; initialSeat: SeatId; onClose: () => void; onSave: (p: Progress, seats: SeatId[]) => void }) {
  const saved = useMemo(() => matesOf(progress), [progress])
  const [seat, setSeat] = useState<SeatId>(initialSeat)
  const [draft, setDraft] = useState<Partial<Record<SeatId, Mate>>>({})
  const sheet = useRef<HTMLDivElement>(null)
  const [tab, setTab] = useState<Tab>('persona')
  const m = draft[seat] ?? saved[seat]
  const l = m.look
  const set = (next: Mate) => setDraft((d) => ({ ...d, [seat]: next }))
  const setLook = (look: Look) => set({ ...m, look })
  const can = pickable(progress)
  const worn = [l, saved[seat].look] // 이미 입고 있는 것은 목록에도 남겨 벗었다가 다시 고를 수 있게 한다
  const changed = SEAT_IDS.some((s) => draft[s])

  const [asking, setAsking] = useState(false)
  const leaving = useRef(false) // 저장 안 하고 닫기를 고른 뒤 창이 내려가는 동안에는 다시 묻지 않는다

  const sh = useSheet(onClose)
  const close = () => {
    if (leaving.current) return
    if (changed) setAsking(true)
    else sh.close()
  }
  const discard = () => {
    leaving.current = true
    setAsking(false)
    sh.close()
  }
  const save = (seats: SeatId[]) => {
    const clean = Object.fromEntries(seats.map((s) => [s, { ...draft[s]!, name: cleanName(draft[s]!.name) }]))
    onSave(setMates(progress, clean), seats)
    setDraft((d) => Object.fromEntries(Object.entries(d).filter(([s]) => !seats.includes(s as SeatId))))
  }
  const eyeColors = [...new Set([...EYE_COLORS, saved[seat].look.eye, defaultMate(seat).look.eye])]
  const persona = PERSONAS.find((x) => x.id === m.persona)!

  return (
    <>
      <div className="o-dim" ref={sh.back} onClick={close} />
      <div
        ref={(el) => {
          sheet.current = el
          sh.sheet(el)
        }}
        className="o-sheet me-sheet"
        role="dialog"
        aria-label="동료 꾸미기"
      >
        <div className="me-top">
          {/* 손잡이만 끌어서 닫기. 저장하지 않은 변경이 있으면 확인 창이 있는 닫기만 쓴다 */}
          <button className="o-grip" onClick={close} aria-label="닫기" {...(changed ? {} : sh.grab)} />
          <div className="g-tabs in me-seats">
            {SEAT_IDS.map((s) => (
              <button key={s} className={seat === s ? 'on' : ''} onClick={() => setSeat(s)}>
                {seatLabel(s)}
                {draft[s] && ' •'}
              </button>
            ))}
          </div>
          <div className="me-head">
            <div className={tab === 'face' ? 'me-stage me-closeup' : 'me-stage'}>
              <Sprite cfg={l} talking={false} className="me-sprite" />
            </div>
            <div className="me-basic">
              <label>
                <small>이름 ({NAME_MAX}자까지)</small>
                <input className="g-input" value={m.name} maxLength={NAME_MAX} onChange={(e) => set({ ...m, name: e.target.value })} />
              </label>
              <div className="g-tabs in me-seg" role="group" aria-label="성별">
                <button className={m.gender === 'f' ? 'on' : ''} onClick={() => set(withGender(m, 'f'))}>
                  여자
                </button>
                <button className={m.gender === 'm' ? 'on' : ''} onClick={() => set(withGender(m, 'm'))}>
                  남자
                </button>
              </div>
              <div className="me-quick">
                <button className="ghost small" onClick={() => setLook(randomLook(m.gender, can))}>
                  랜덤 모습
                </button>
                <button className="ghost small" onClick={() => set(defaultMate(seat))}>
                  기본으로
                </button>
              </div>
            </div>
          </div>
          <div className="g-tabs in me-tabs">
            {TABS.map((t) => (
              <button key={t.id} className={tab === t.id ? 'on' : ''} aria-pressed={tab === t.id} onClick={() => {
                setTab(t.id)
                sheet.current?.scrollTo(0, 0)
              }}>
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {tab === 'persona' && (
          <>
            <ul className="me-personas">
              {PERSONAS.filter((x) => x.seat === seat).map((x) => (
                <li key={x.id}>
                  <button className={m.persona === x.id ? 'on' : ''} onClick={() => set({ ...m, persona: x.id })} aria-pressed={m.persona === x.id}>
                    <i>{x.emoji}</i>
                    <span>
                      <b>{x.label}</b>
                      <small>{x.desc}</small>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
            <p className="me-say">
              <small>{persona.label} 말투</small>“{friend(m.persona).greet[1]}”
            </p>
            <p className="o-hint2">성격을 바꾸면 말투와 좋아하는 선물이 바뀌어요. 팀워크는 그대로예요.</p>
          </>
        )}

        {tab === 'hair' && <HairPanel look={l} gender={m.gender} can={(id) => can('hair', id) || worn.some((x) => x.hairStyle === id)} onChange={setLook} />}

        {tab === 'face' && <FacePanel look={l} eyeColors={eyeColors} onChange={setLook} />}

        {tab === 'cloth' && (
          <>
            <TopPanel look={l} onChange={setLook} />
            <div className="me-row">
              <h4>하의</h4>
              <div className="me-chips">
                <button className={!l.skirt ? 'on' : ''} onClick={() => setLook({ ...l, skirt: undefined, legs: undefined })}>
                  바지
                </button>
                <button className={l.skirt ? 'on' : ''} onClick={() => setLook({ ...l, skirt: true })}>
                  치마
                </button>
              </div>
            </div>
            <Swatches label="하의 색" colors={PANTS_COLORS} value={l.bottom} onPick={(bottom) => setLook({ ...l, bottom })} />
          </>
        )}

        {tab === 'prop' && (
          <div className="me-row">
            <h4>소품 (여러 개 가능)</h4>
            <div className="me-chips">
              {PROPS.filter((x) => !FACE_PROPS.includes(x.id) && (can('prop', x.id) || worn.some(x.on))).map((x) => (
                <button key={x.id} className={x.on(l) ? 'on' : ''} aria-pressed={x.on(l)} onClick={() => setLook({ ...l, ...(x.on(l) ? x.off : x.set) })}>
                  {x.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="g-btns me-save">
          <button className="ghost" onClick={close}>
            닫기
          </button>
          <button className="primary" disabled={!draft[seat] || !cleanName(m.name)} onClick={() => save([seat])}>
            {draft[seat] && !cleanName(m.name) ? '이름을 적어 주세요' : '저장'}
          </button>
        </div>
      </div>
      {asking && (
        <ConfirmDialog title="저장하지 않은 변경이 있어요" stay="계속 꾸미기" leave="저장 안 하고 닫기" onStay={() => setAsking(false)} onLeave={discard} />
      )}
    </>
  )
}
