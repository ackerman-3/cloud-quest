// 머리·얼굴·상의 고르기. 동료 꾸미기와 프로필 얼굴 만들기가 함께 쓴다
import {
  BROWS,
  CLOTH_COLORS,
  EYES,
  EYE_COLORS,
  eyeOf,
  FACE_PROPS,
  HAIR_COLORS,
  HAIRS,
  hasInner,
  mainColor,
  OUTFITS,
  outfitOf,
  PROPS,
  SKINS,
  withMainColor,
  withOutfit,
  type Gender,
} from '../data/mates'
import { browPixels } from '../art/avatar'
import type { BrowStyle, Look } from '../pixel'
import { Sprite } from './Sprite'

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

export function Swatches({ label, colors, value, onPick }: { label: string; colors: string[]; value: string; onPick: (c: string) => void }) {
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

interface PanelProps {
  look: Look
  onChange: (l: Look) => void
}

export function HairPanel({ look, gender, can, onChange }: PanelProps & { gender: Gender; can: (hair: string) => boolean }) {
  // 고른 성별의 머리를 먼저 보여 주고, 나머지도 이어서 고를 수 있다
  const hairs = HAIRS.filter((h) => can(h.id)).sort((a, b) => Number(b.gender === gender) - Number(a.gender === gender))
  return (
  <>
    <div className="me-row">
      <h4>머리 모양</h4>
      <ul className="me-hairs">
        {hairs.map((h) => (
          <li key={h.id}>
            <button className={look.hairStyle === h.id ? 'on' : ''} onClick={() => onChange({ ...look, hairStyle: h.id })} aria-pressed={look.hairStyle === h.id}>
              <span className="me-face">
                <Sprite cfg={{ ...look, hairStyle: h.id }} still className="me-face-spr" />
              </span>
              <small>{h.label}</small>
            </button>
          </li>
        ))}
      </ul>
    </div>
    <Swatches label="머리색" colors={HAIR_COLORS} value={look.hair} onPick={(hair) => onChange({ ...look, hair })} />
  </>
  )
}

export function FacePanel({ look, eyeColors = EYE_COLORS, onChange }: PanelProps & { eyeColors?: string[] }) {
  const brow = look.browStyle ?? (look.brow ? 'raised' : 'soft')
  return (
  <>
    <div className="me-row">
      <h4>눈매</h4>
      <div className="me-chips">
        {EYES.map((e) => (
          <button key={e.id} className={eyeOf(look) === e.id ? 'on' : ''} aria-pressed={eyeOf(look) === e.id} onClick={() => onChange({ ...look, ...e.set })}>
            {e.label}
          </button>
        ))}
      </div>
    </div>
    <div className="me-row">
      <h4>눈썹</h4>
      <div className="me-chips me-brows" role="group" aria-label="눈썹">
        {BROWS.map((b) => (
          <button key={b.id} className={brow === b.id ? 'on' : ''} aria-pressed={brow === b.id} onClick={() => onChange({ ...look, brow: undefined, browStyle: b.id })}>
            <BrowIcon kind={b.id} />{b.label}
          </button>
        ))}
      </div>
    </div>
    <Swatches label="눈동자 색" colors={eyeColors} value={look.eye} onPick={(eye) => onChange({ ...look, eye })} />
    <div className="me-row">
      <h4>눈동자 장식</h4>
      <div className="g-tabs in me-seg" role="group" aria-label="눈동자 장식">
        <button className={!look.starEyes ? 'on' : ''} aria-pressed={!look.starEyes} onClick={() => onChange({ ...look, starEyes: undefined })}>기본</button>
        <button className={look.starEyes ? 'on' : ''} aria-pressed={!!look.starEyes} onClick={() => onChange({ ...look, starEyes: true })}>금색 별</button>
      </div>
    </div>
    <div className="me-row">
      <h4>입·수염</h4>
      <div className="me-chips">
        {PROPS.filter((x) => x.id !== 'blush' && FACE_PROPS.includes(x.id)).map((x) => (
          <button key={x.id} className={x.on(look) ? 'on' : ''} aria-pressed={x.on(look)} onClick={() => onChange({ ...look, ...(x.on(look) ? x.off : x.set) })}>
            {x.label}
          </button>
        ))}
      </div>
    </div>
    <div className="me-row">
      <h4>볼터치</h4>
      <div className="g-tabs in me-seg" role="group" aria-label="볼터치">
        <button className={!look.blush ? 'on' : ''} aria-pressed={!look.blush} onClick={() => onChange({ ...look, blush: undefined })}>
          없음
        </button>
        <button className={look.blush ? 'on' : ''} aria-pressed={!!look.blush} onClick={() => onChange({ ...look, blush: true })}>
          있음
        </button>
      </div>
    </div>
    <Swatches label="피부색" colors={SKINS} value={look.skin} onPick={(skin) => onChange({ ...look, skin })} />
  </>
  )
}

export function TopPanel({ look, onChange }: PanelProps) {
  return (
  <>
    <div className="me-row">
      <h4>상의</h4>
      <div className="me-chips">
        {OUTFITS.map((o) => (
          <button key={o.id} className={outfitOf(look) === o.id ? 'on' : ''} onClick={() => onChange(withOutfit(look, o.id))}>
            {o.label}
          </button>
        ))}
      </div>
    </div>
    <Swatches label={hasInner(look) ? '겉옷 색' : '상의 색'} colors={CLOTH_COLORS} value={mainColor(look)} onPick={(c) => onChange(withMainColor(look, c))} />
    {hasInner(look) && <Swatches label="안쪽 옷 색" colors={CLOTH_COLORS} value={look.top} onPick={(top) => onChange({ ...look, top })} />}
  </>
  )
}
