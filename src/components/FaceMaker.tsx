// 프로필 캐릭터 얼굴 만들기. 동료 꾸미기와 같은 머리·얼굴·옷 고르기를 쓰고, 프로필 설정 창 안에서 열린다
import { useState } from 'react'
import { encodeFace } from '../data/face'
import { HAIRS, PROPS, randomLook, SEAT_IDS, type Gender } from '../data/mates'
import type { Look } from '../pixel'
import { useChars } from './chars'
import { FacePanel, HairPanel, TopPanel } from './LookPanels'
import { FACE_VIEW, Sprite } from './Sprite'

type Tab = 'hair' | 'face' | 'cloth' | 'prop'
const TABS: { id: Tab; label: string }[] = [
  { id: 'hair', label: '머리' },
  { id: 'face', label: '얼굴' },
  { id: 'cloth', label: '옷' },
  { id: 'prop', label: '소품' },
]
const FACE_ITEMS = ['soft', 'horn', 'earring', 'headset', 'chain']

const genderOf = (l: Look | null) => HAIRS.find((h) => h.id === l?.hairStyle)?.gender ?? 'f'

export function FaceMaker({ initial, onBack, onPick }: { initial: Look | null; onBack: () => void; onPick: (code: string) => void }) {
  const chars = useChars()
  const [gender, setGender] = useState<Gender>(() => genderOf(initial))
  const [look, setLook] = useState<Look>(() => initial ?? randomLook('f'))
  const [tab, setTab] = useState<Tab>('hair')

  return (
    <div className="sheet rk-edit pf-maker" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="캐릭터 얼굴 만들기">
      <header className="sheet-head">
        <b>캐릭터 얼굴 만들기</b>
        <button className="ghost small" onClick={onBack}>
          뒤로
        </button>
      </header>
      <div className="pf-top">
        <Sprite cfg={look} still view={FACE_VIEW} className="pf-big" />
        <div className="pf-side">
          <div className="me-seg" role="group" aria-label="먼저 보여 줄 머리">
            <button className={gender === 'f' ? 'on' : ''} aria-pressed={gender === 'f'} onClick={() => setGender('f')}>
              여자
            </button>
            <button className={gender === 'm' ? 'on' : ''} aria-pressed={gender === 'm'} onClick={() => setGender('m')}>
              남자
            </button>
          </div>
          <button className="pf-dice" onClick={() => setLook(randomLook(gender))}>
            🎲 랜덤 얼굴
          </button>
          <div className="pf-mates">
            <small>동료 얼굴로</small>
            {SEAT_IDS.map((s) => (
              <button key={s} onClick={() => {
                setLook(chars[s])
                setGender(genderOf(chars[s]))
              }} aria-label={`${chars[s].name} 얼굴로 시작`}>
                <Sprite cfg={chars[s]} still view={FACE_VIEW} />
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="o-tabs pf-tabs">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} aria-pressed={tab === t.id} onClick={() => setTab(t.id)}>
            {t.label}
          </button>
        ))}
      </div>
      <div className="sheet-body pf-body" key={tab}>
        {tab === 'hair' && <HairPanel look={look} gender={gender} onChange={setLook} />}
        {tab === 'face' && <FacePanel look={look} onChange={setLook} />}
        {tab === 'cloth' && <TopPanel look={look} onChange={setLook} />}
        {tab === 'prop' && (
          <div className="me-row">
            <h4>소품 (여러 개 고를 수 있어요)</h4>
            <div className="me-chips">
              {PROPS.filter((x) => FACE_ITEMS.includes(x.id)).map((x) => (
                <button key={x.id} className={x.on(look) ? 'on' : ''} aria-pressed={x.on(look)} onClick={() => setLook({ ...look, ...(x.on(look) ? x.off : x.set) })}>
                  {x.label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
      <div className="pf-done">
        <button className="primary" onClick={() => onPick(encodeFace(look))}>
          이 얼굴로 고르기
        </button>
      </div>
    </div>
  )
}
