import { useEffect, useRef, useState } from 'react'
import type { Line, SceneName } from '../types'
import { ME } from '../data/characters'
import { useChars } from './chars'
import { Icon } from './Kit'
import { Sprite } from './Sprite'
import office from '../assets/office.webp'
import meeting from '../assets/meeting.webp'
import lounge from '../assets/lounge.webp'

export const SCENES: Record<SceneName, { img: string; label: string }> = {
  office: { img: office, label: '클라우드사업팀 사무실' },
  meeting: { img: meeting, label: '회의실' },
  lounge: { img: lounge, label: '라운지' },
}

export function Stage({ scene, cast, speaking, talking }: { scene: SceneName; cast: string[]; speaking?: string; talking?: boolean }) {
  const chars = useChars()
  return (
    <div className="stage">
      <img className="stage-bg" src={SCENES[scene].img} alt="" />
      <div className="stage-place">{SCENES[scene].label}</div>
      <div className={`cast n${cast.length}`}>
        {cast.map((id, i) => (
          <div key={id} className={`actor ${speaking && speaking !== id ? 'dim' : ''} ${speaking === id ? 'speak' : ''}`}>
            <Sprite cfg={chars[id]} talking={!!talking && speaking === id} flip={cast.length > 1 && i === 0} className="actor-sprite" />
          </div>
        ))}
      </div>
    </div>
  )
}

/** "‹ 이전" 버튼. 대화·퀴즈는 내용 카드 왼쪽 위, 설계는 제목 줄 오른쪽 */
export function BackButton({ label, className = 'ghost small step-back', onClick }: { label: string; className?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      className={className}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation() // 대화창 전체가 "다음"이라 함께 눌리지 않게 한다
        onClick()
      }}
    >
      <Icon name="back" size={16} />
      이전
    </button>
  )
}

export function Talk({
  scene,
  lines,
  fromEnd = false,
  onBack,
  onDone,
}: {
  scene: SceneName
  lines: Line[]
  /** 다음 단계에서 되돌아온 경우: 마지막 대사부터 보여 준다 */
  fromEnd?: boolean
  /** 이전 단계로. 없으면 맨 처음 단계 */
  onBack?: () => void
  onDone: () => void
}) {
  const chars = useChars()
  const [i, setI] = useState(fromEnd ? lines.length - 1 : 0)
  const [shown, setShown] = useState(fromEnd ? lines[lines.length - 1].text.length : 0)
  // 이전을 빠르게 여러 번 누르다 버튼이 사라진 자리를 눌러도 다음으로 넘어가지 않게 잠깐 막는다
  const backAt = useRef(0)
  const line = lines[i]
  const cast = [...new Set(lines.map((l) => l.who).filter((id) => chars[id]))].slice(-3)
  const typing = shown < line.text.length

  useEffect(() => {
    if (fromEnd) backAt.current = Date.now()
  }, [fromEnd])
  useEffect(() => {
    if (!typing) return
    const t = window.setTimeout(() => setShown((s) => Math.min(line.text.length, s + 2)), 28)
    return () => clearTimeout(t)
  }, [shown, typing, line.text.length])

  const next = () => {
    if (Date.now() - backAt.current < 350) return
    if (typing) return setShown(line.text.length)
    if (i + 1 < lines.length) {
      setI(i + 1)
      setShown(0)
    } else onDone()
  }
  // 이미 읽은 대사라 글자가 찍히는 효과 없이 바로 전체를 보여 준다
  const prev = () => {
    backAt.current = Date.now()
    setI(i - 1)
    setShown(lines[i - 1].text.length)
  }

  const who = line.who === 'me' ? ME : chars[line.who]
  return (
    <div className="talk" onClick={next}>
      <Stage scene={scene} cast={cast} speaking={chars[line.who] ? line.who : undefined} talking={typing} />
      <div className={`card dialog ${line.who === 'me' ? 'mine' : ''}`}>
        {who && (
          <div className="speaker">
            <b>{who.name}</b>
            <span>{who.role}</span>
          </div>
        )}
        <p>{line.text.slice(0, shown)}</p>
        <div className="dialog-foot">
          <span>
            {i + 1} / {lines.length}
          </span>
          {!typing && <span className="next-arrow">
              <Icon name={i + 1 < lines.length ? 'down' : 'right'} size={16} />
              {i + 1 < lines.length ? '탭해서 계속' : '다음 단계'}
            </span>}
        </div>
        {i > 0 ? <BackButton label="이전 대사로" onClick={prev} /> : onBack && <BackButton label="이전 단계로" onClick={onBack} />}
        <button
          className="ghost small skip-talk"
          onClick={(e) => {
            e.stopPropagation()
            onDone()
          }}
        >
          대화 넘기기
          <Icon name="right" size={16} />
        </button>
      </div>
    </div>
  )
}
