import { useState } from 'react'
import type { Line, SceneName } from '../types'
import { ME } from '../data/characters'
import { useChars } from './chars'
import { Sprite, type Mood } from './Sprite'
import { lineMood, useDialogue } from './dialogue'
import office from '../assets/office.webp'
import meeting from '../assets/meeting.webp'
import lounge from '../assets/lounge.webp'

export const SCENES: Record<SceneName, { img: string; label: string }> = {
  office: { img: office, label: '클라우드사업팀 사무실' },
  meeting: { img: meeting, label: '회의실' },
  lounge: { img: lounge, label: '라운지' },
}

export function Stage({ scene, cast, speaking, talking, mood }: { scene: SceneName; cast: string[]; speaking?: string; talking?: boolean; mood?: Mood }) {
  const chars = useChars()
  return (
    <div className={`stage stage-${scene}`}>
      <img className="stage-bg" src={SCENES[scene].img} alt="" />
      <div className="stage-place">{SCENES[scene].label}</div>
      <div className={`cast n${cast.length}`}>
        {cast.map((id, i) => (
          <div key={id} className={`actor ${speaking && speaking !== id ? 'dim' : ''} ${speaking === id ? 'speak' : ''}`}>
            <Sprite cfg={chars[id]} mood={speaking === id ? mood : undefined} talking={!!talking && speaking === id} flip={cast.length > 1 && i === 0} className="actor-sprite" />
          </div>
        ))}
      </div>
    </div>
  )
}

export function Talk({ scene, lines, playerRole, onDone }: { scene: SceneName; lines: Line[]; playerRole: string; onDone: () => void }) {
  const chars = useChars()
  const [i, setI] = useState(0)
  const line = lines[i]
  const cast = [...new Set(lines.map((l) => l.who).filter((id) => chars[id]))].slice(-3)
  const { typing, visible, reveal } = useDialogue(line.text, i)

  const next = () => {
    if (typing) return reveal()
    if (i + 1 < lines.length) setI(i + 1)
    else onDone()
  }

  const who = line.who === 'me' ? { ...ME, role: playerRole } : chars[line.who]
  return (
    <div className="talk" onClick={next}>
      <Stage scene={scene} cast={cast} speaking={chars[line.who] ? line.who : undefined} talking={typing} mood={lineMood(line.text)} />
      <div className={`dialog ${line.who === 'me' ? 'mine' : ''}`}>
        {who && (
          <div className="speaker">
            <b>{who.name}</b>
            <span>{who.role}</span>
          </div>
        )}
        <p aria-hidden="true">{visible}<span className="untyped">{line.text.slice(visible.length)}</span></p>
        <span className="cq-reader" aria-live="polite" aria-atomic="true">{who?.name} {line.text}</span>
        <div className="dialog-foot">
          <span>
            {i + 1} / {lines.length}
          </span>
          <button type="button" className="dialog-next" onClick={(event) => { event.stopPropagation(); next() }}>
            {typing ? '문장 바로 보기' : i + 1 < lines.length ? '다음 대사' : '다음 단계'} <span aria-hidden>▶</span>
          </button>
        </div>
      </div>
      <button
        className="skip-talk"
        onClick={(e) => {
          e.stopPropagation()
          onDone()
        }}
      >
        대화 넘기기 ≫
      </button>
    </div>
  )
}
