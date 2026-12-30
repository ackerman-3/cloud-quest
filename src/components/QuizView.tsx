import { useRef, useState } from 'react'
import { playEffect } from '../audio'
import type { Quiz, SceneName } from '../types'
import { useChars } from './chars'
import { Icon } from './Kit'
import { BackButton, Stage } from './Talk'

type Phase = 'ask' | 'wrong' | 'right' | 'peek'

/** 정답이 아닌 선택지와 그 이유. 선택지는 굵게, 이유는 다음 줄에 */
function OtherOptions({ quiz }: { quiz: Quiz }) {
  return (
    <ul className="opt-whys">
      {quiz.options
        .filter((o) => o.id !== quiz.answer)
        .map((o) => (
          <li key={o.id}>
            <b>{o.text}</b>
            <span>{o.why}</span>
          </li>
        ))}
    </ul>
  )
}

export function QuizView({
  scene,
  quiz,
  solved,
  onSolved,
  onPeek,
  onReport,
  onBack,
  onDone,
}: {
  scene: SceneName
  quiz: Quiz
  /** 이미 맞힌 문제로 되돌아온 경우: 정답과 해설을 바로 보여 준다(감점 없음) */
  solved: boolean
  onSolved: () => void
  onPeek: () => void
  onReport: () => void
  onBack?: () => void
  onDone: () => void
}) {
  const [pick, setPick] = useState<string | null>(solved ? quiz.answer : null)
  const [phase, setPhase] = useState<Phase>(solved ? 'right' : 'ask')
  const [tries, setTries] = useState(0)
  const asker = useChars()[quiz.who]
  const correct = quiz.options.find((o) => o.id === quiz.answer)!

  // 아이패드에서는 제출이 있던 자리에 다음·다시 풀기가 온다. 두 번 눌러도 해설이 바로 넘어가지 않게 잠깐 막는다
  const sentAt = useRef(0)
  const settled = (go: () => void) => () => {
    if (Date.now() - sentAt.current >= 400) go()
  }

  const submit = () => {
    if (!pick || phase !== 'ask') return
    playEffect(pick === quiz.answer ? 'correct' : 'wrong')
    sentAt.current = Date.now()
    setTries((t) => t + 1)
    setPhase(pick === quiz.answer ? 'right' : 'wrong')
    if (pick === quiz.answer) onSolved()
  }

  const retry = () => {
    setPick(null)
    setPhase('ask')
  }

  const reportButton = (
    <button type="button" className="quiz-report" onClick={onReport}>
      문제 문의
    </button>
  )

  return (
    <div className="quiz-wrap">
      <Stage scene={scene} cast={[quiz.who]} speaking={quiz.who} />
      <div className="card g-lift quiz-card">
        {onBack && <BackButton label="이전 단계로" onClick={onBack} />}
        <div className="speaker">
          <b>{asker.name}</b>
          <span>{asker.role} · 솔루션 검토</span>
        </div>
        <p className="quiz-q">{quiz.prompt}</p>

        {phase !== 'peek' && (
          <div className="options">
            {quiz.options.map((o, i) => {
              const state =
                phase === 'right' ? (o.id === quiz.answer ? 'correct' : '') : phase === 'wrong' && o.id === pick ? 'wrong' : ''
              return (
                <button
                  key={o.id}
                  aria-pressed={pick === o.id}
                  className={`opt ${pick === o.id ? 'picked' : ''} ${state}`}
                  disabled={phase === 'right'}
                  onClick={() => {
                    if (phase === 'wrong') setPhase('ask')
                    setPick(o.id)
                  }}
                >
                  <span className="opt-key">{'ABCD'[i]}</span>
                  <span className="opt-text">{o.text}</span>
                  {(state || pick === o.id) && (
                    <em className="opt-mark">
                      {state && (state === 'correct' ? '정답' : '오답')}
                      <Icon name={state === 'wrong' ? 'close' : 'check'} size={18} width={3} />
                    </em>
                  )}
                </button>
              )
            })}
          </div>
        )}

        {phase === 'ask' && (
          <div className="quiz-btns">
            <button
              className="ghost"
              onClick={() => {
                onPeek()
                setPhase('peek')
              }}
            >
              정답·해설 보기
            </button>
            <button className="go" disabled={!pick} onClick={submit}>
              제출
            </button>
          </div>
        )}

        {phase === 'wrong' && (
          <div className="feedback bad">
            <b>다시 생각해 볼까요?</b>
            <p>{quiz.options.find((o) => o.id === pick)?.why}</p>
            <p className="hint">힌트: {quiz.hint}</p>
            <div className="row-end">
              {reportButton}
              <button
                className="ghost"
                onClick={() => {
                  onPeek()
                  setPhase('peek')
                }}
              >
                정답·해설 보기
              </button>
              <button className="primary" onClick={settled(retry)}>
                다시 풀기
              </button>
            </div>
          </div>
        )}

        {phase === 'right' && (
          <div className="feedback good">
            <b>{tries === 1 ? '정확해요!' : '맞았어요!'}</b>
            <p>{quiz.explain}</p>
            <details>
              <summary>다른 선택지는 왜 아닐까?</summary>
              <OtherOptions quiz={quiz} />
            </details>
            <div className="row-end">
              {reportButton}
              <button className="primary" onClick={settled(onDone)}>
                다음
                <Icon name="right" size={16} />
              </button>
            </div>
          </div>
        )}

        {phase === 'peek' && (
          <div className="feedback peek">
            <b>정답: {correct.text}</b>
            <p>{quiz.explain}</p>
            <OtherOptions quiz={quiz} />
            <div className="row-end">
              {reportButton}
              <button className="primary" onClick={retry}>
                다시 풀기
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
