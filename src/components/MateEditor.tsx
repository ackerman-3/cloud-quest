import { useMemo, useRef, useState } from 'react'
import type { SeatId } from '../data/cast'
import { friend } from '../data/rewards'
import {
  cleanName,
  CLOTH_COLORS,
  defaultMate,
  BROWS,
  EYES,
  EYE_COLORS,
  eyeOf,
  FACE_PROPS,
  HAIR_COLORS,
  HAIRS,
  hasInner,
  mainColor,
  NAME_MAX,
  OUTFITS,
  outfitOf,
  PANTS_COLORS,
  PERSONAS,
  PROPS,
  randomLook,
  SEAT_IDS,
  seatLabel,
  SKINS,
  withGender,
  withMainColor,
  withOutfit,
  type Mate,
} from '../data/mates'
import type { BrowStyle, Look } from '../pixel'
import { browPixels } from '../art/avatar'
import { matesOf, setMates, type Progress } from '../store'
import { Sprite } from './Sprite'

type Tab = 'persona' | 'hair' | 'face' | 'cloth' | 'prop'
const TABS: { id: Tab; label: string }[] = [
  { id: 'persona', label: '성격' },
  { id: 'hair', label: '머리' },
  { id: 'face', label: '얼굴' },
  { id: 'cloth', label: '옷' },
  { id: 'prop', label: '소품' },
]

function BrowIcon({ kind }: { kind: BrowStyle }) {
  const left = kind === 'raised' ? 'soft' : kind
  return (
    <svg width="28" height="10" viewBox="0 0 20 6" fill="currentColor" aria-hidden="true">
      {[left, kind].map((style, side) => browPixels[style].map((row, y) => (
        <g key={side + '-' + y}>
          {[...row].map((p, x) => p === '#' && <rect key={x} x={side ? 19 - x : x} y={y + 1} width="1" height="1" />)}
        </g>
      )))}
    </svg>
  )
}

function Swatches({ label, colors, value, onPick }: { label: string; colors: string[]; value: string; onPick: (c: string) => void }) {
  return (
    <div className="me-row">
      <h4>{label}</h4>
      <div className="me-swatches">
        {colors.map((c, i) => (
          <button key={c} className={value.toLowerCase() === c ? 'on' : ''} style={{ background: c }} onClick={() => onPick(c)} aria-label={`${label} ${i + 1}번`} aria-pressed={value.toLowerCase() === c} />
        ))}
      </div>
    </div>
  )
}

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
  const edited = SEAT_IDS.filter((s) => draft[s])
  const changed = edited.length > 0

  const close = () => {
    if (changed && !confirm(`저장하지 않은 변경이 있어요(${edited.map(seatLabel).join(', ')}). 닫을까요?`)) return
    onClose()
  }
  const save = (seats: SeatId[]) => {
    const clean = Object.fromEntries(seats.map((s) => [s, { ...draft[s]!, name: cleanName(draft[s]!.name) }]))
    onSave(setMates(progress, clean), seats)
    setDraft((d) => Object.fromEntries(Object.entries(d).filter(([s]) => !seats.includes(s as SeatId))))
  }
  // 고른 성별의 머리를 먼저 보여 주고, 나머지도 이어서 고를 수 있다
  const hairs = [...HAIRS].sort((a, b) => Number(b.gender === m.gender) - Number(a.gender === m.gender))
  const brow = l.browStyle ?? (l.brow ? 'raised' : 'soft')
  const eyeColors = [...new Set([...EYE_COLORS, saved[seat].look.eye, defaultMate(seat).look.eye])]
  const persona = PERSONAS.find((x) => x.id === m.persona)!

  return (
    <>
      <div className="o-dim" onClick={close} />
      <div ref={sheet} className="o-sheet me-sheet" role="dialog" aria-label="동료 꾸미기">
        <div className="me-top">
          <button className="o-grip" onClick={close} aria-label="닫기" />
          <div className="o-tabs three me-seats">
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
                <input value={m.name} maxLength={NAME_MAX} onChange={(e) => set({ ...m, name: e.target.value })} />
              </label>
              <div className="me-seg" role="group" aria-label="성별">
                <button className={m.gender === 'f' ? 'on' : ''} onClick={() => set(withGender(m, 'f'))}>
                  여자
                </button>
                <button className={m.gender === 'm' ? 'on' : ''} onClick={() => set(withGender(m, 'm'))}>
                  남자
                </button>
              </div>
              <div className="me-quick">
                <button onClick={() => setLook(randomLook(m.gender))}>🎲 랜덤 모습</button>
                <button onClick={() => set(defaultMate(seat))}>↺ 기본으로</button>
              </div>
            </div>
          </div>
          <div className="o-tabs me-tabs">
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
            <p className="o-hint2">성격을 바꾸면 사무실 대화와 프로젝트 대화의 말투, 좋아하는 선물이 바뀌어요. 팀워크는 그대로예요.</p>
          </>
        )}

        {tab === 'hair' && (
          <>
            <div className="me-row">
              <h4>머리 모양</h4>
              <ul className="me-hairs">
                {hairs.map((h) => (
                  <li key={h.id}>
                    <button className={l.hairStyle === h.id ? 'on' : ''} onClick={() => setLook({ ...l, hairStyle: h.id })} aria-pressed={l.hairStyle === h.id}>
                      <span className="me-face">
                        <Sprite cfg={{ ...l, hairStyle: h.id }} still className="me-face-spr" />
                      </span>
                      <small>{h.label}</small>
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <Swatches label="머리색" colors={HAIR_COLORS} value={l.hair} onPick={(hair) => setLook({ ...l, hair })} />
          </>
        )}

        {tab === 'face' && (
          <>
            <div className="me-row">
              <h4>눈매</h4>
              <div className="me-chips">
                {EYES.map((e) => (
                  <button key={e.id} className={eyeOf(l) === e.id ? 'on' : ''} aria-pressed={eyeOf(l) === e.id} onClick={() => setLook({ ...l, ...e.set })}>
                    {e.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="me-row">
              <h4>눈썹</h4>
              <div className="me-chips me-brows" role="group" aria-label="눈썹">
                {BROWS.map((b) => (
                  <button key={b.id} className={brow === b.id ? 'on' : ''} aria-pressed={brow === b.id} onClick={() => setLook({ ...l, brow: undefined, browStyle: b.id })}>
                    <BrowIcon kind={b.id} />{b.label}
                  </button>
                ))}
              </div>
            </div>
            <Swatches label="눈동자 색" colors={eyeColors} value={l.eye} onPick={(eye) => setLook({ ...l, eye })} />
            <div className="me-row">
              <h4>눈동자 장식</h4>
              <div className="me-seg" role="group" aria-label="눈동자 장식">
                <button className={!l.starEyes ? 'on' : ''} aria-pressed={!l.starEyes} onClick={() => setLook({ ...l, starEyes: undefined })}>기본</button>
                <button className={l.starEyes ? 'on' : ''} aria-pressed={!!l.starEyes} onClick={() => setLook({ ...l, starEyes: true })}>금색 별</button>
              </div>
            </div>
            <div className="me-row">
              <h4>입·수염</h4>
              <div className="me-chips">
                {PROPS.filter((x) => x.id !== 'blush' && FACE_PROPS.includes(x.id)).map((x) => (
                  <button key={x.id} className={x.on(l) ? 'on' : ''} aria-pressed={x.on(l)} onClick={() => setLook({ ...l, ...(x.on(l) ? x.off : x.set) })}>
                    {x.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="me-row">
              <h4>볼터치</h4>
              <div className="me-seg" role="group" aria-label="볼터치">
                <button className={!l.blush ? 'on' : ''} aria-pressed={!l.blush} onClick={() => setLook({ ...l, blush: undefined })}>
                  없음
                </button>
                <button className={l.blush ? 'on' : ''} aria-pressed={!!l.blush} onClick={() => setLook({ ...l, blush: true })}>
                  있음
                </button>
              </div>
            </div>
            <Swatches label="피부색" colors={SKINS} value={l.skin} onPick={(skin) => setLook({ ...l, skin })} />
          </>
        )}

        {tab === 'cloth' && (
          <>
            <div className="me-row">
              <h4>상의</h4>
              <div className="me-chips">
                {OUTFITS.map((o) => (
                  <button key={o.id} className={outfitOf(l) === o.id ? 'on' : ''} onClick={() => setLook(withOutfit(l, o.id))}>
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
            <Swatches label={hasInner(l) ? '겉옷 색' : '상의 색'} colors={CLOTH_COLORS} value={mainColor(l)} onPick={(c) => setLook(withMainColor(l, c))} />
            {hasInner(l) && <Swatches label="안쪽 옷 색" colors={CLOTH_COLORS} value={l.top} onPick={(top) => setLook({ ...l, top })} />}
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
            <h4>소품 (여러 개 고를 수 있어요)</h4>
            <div className="me-chips">
              {PROPS.filter((x) => !FACE_PROPS.includes(x.id)).map((x) => (
                <button key={x.id} className={x.on(l) ? 'on' : ''} aria-pressed={x.on(l)} onClick={() => setLook({ ...l, ...(x.on(l) ? x.off : x.set) })}>
                  {x.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="o-btns me-save">
          <button className="ghost" onClick={close}>
            닫기
          </button>
          <button className="primary" disabled={!draft[seat] || !cleanName(m.name)} onClick={() => save([seat])}>
            {draft[seat] && !cleanName(m.name) ? '이름을 적어 주세요' : '저장'}
          </button>
        </div>
      </div>
    </>
  )
}
