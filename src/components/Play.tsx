import { useEffect, useState } from 'react'
import type { Design, Project } from '../types'
import { Talk } from './Talk'
import { QuizView } from './QuizView'
import { Designer } from './Designer'
import { ConfirmDialog } from './ConfirmDialog'
import { saveSession, type PracticeKind, type Session } from '../store'
import { changeDesign, countSimRun, goBack, goNext, isPassed, passStep, savedStep, starsOf, startFlow, type Flow } from '../playFlow'
import { NoteSheet } from './Study'
import { noteForProject } from '../data/notes'
import { quizContext } from '../data/board'

function stepLabel(p: Project, i: number) {
  const s = p.steps[i]
  if (s.t === 'quiz') return '솔루션 검토'
  if (s.t === 'design') return '설계·시뮬레이션'
  if (i === p.steps.length - 1) return '마무리'
  return s.scene === 'meeting' ? '고객 미팅' : '프로젝트 배정'
}

const keepSession = (s: Omit<Session, 'savedAt'>) => saveSession({ ...s, savedAt: Date.now() })

export function Play({
  project,
  resume,
  only,
  pays = false,
  onExit,
  onRestart,
  onReport,
  onFinish,
}: {
  project: Project
  resume?: Session | null
  /** 클리어한 프로젝트의 퀴즈만/구성도만 다시 하기 */
  only?: PracticeKind
  /** 다시 하기에서 골드를 받는지(오늘 이미 받았으면 false) */
  pays?: boolean
  /** 진행 내용을 남기고 나가기(이어하기 가능) */
  onExit: () => void
  /** 진행 내용을 버리고 처음부터 다시 하기 */
  onRestart: () => void
  /** 문제 해설의 "문제 문의". 프로젝트 이름과 문제 번호를 넘긴다 */
  onReport: (context: string) => void
  onFinish: (r: { stars: number; peeked: boolean }) => void
}) {
  const [flow, setFlow] = useState<Flow>(() => startFlow(resume?.step))
  const { step } = flow
  const [design, setDesign] = useState<Design>(resume?.design ?? { nodes: [], edges: [] })
  const [peeked, setPeeked] = useState(resume?.peeked ?? false)
  const [simRuns, setSimRuns] = useState(resume?.simRuns ?? 0)
  const [noteOpen, setNoteOpen] = useState(false)
  const [quitOpen, setQuitOpen] = useState(false)
  const note = noteForProject(project.id)

  // 다시 하기는 해당 단계만 보여 주고, 진행 중인 프로젝트(이어하기)는 건드리지 않는다
  const order = project.steps.map((_, i) => i).filter((i) => !only || project.steps[i].t === only)

  // "‹ 이전"으로 되돌아가 보는 중에도 이어하기는 가장 멀리 간 단계로 저장한다
  const saveStep = savedStep(flow, order.length)
  useEffect(() => {
    if (only) return
    keepSession({ projectId: project.id, step: saveStep, design, peeked, simRuns })
  }, [only, project.id, saveStep, design, peeked, simRuns])

  const s = project.steps[order[step]]
  const next = () => {
    if (step + 1 < order.length) {
      setFlow(goNext)
      window.scrollTo(0, 0)
    } else {
      if (!only) saveSession(null)
      onFinish({ stars: starsOf(peeked, simRuns), peeked })
    }
  }
  // 맨 처음 단계에서는 이전 버튼이 없다
  const back =
    step > 0
      ? () => {
          setFlow(goBack)
          window.scrollTo(0, 0)
        }
      : undefined
  // 해설·정답을 보면 줄어드는 것: 보통 진행은 별, 다시 하기는 골드(오늘 이미 받았으면 줄어들 것이 없다)
  const cost = !only
    ? { more: '', badge: '해설 참고 ★−1', title: '해설·정답을 봐서 별이 1개 줄어요', ask: '별이 1개 줄어요.' }
    : pays
      ? { more: '해설 참고 · ', badge: '골드 절반', title: '해설·정답을 봐서 보상 골드가 절반이 돼요', ask: '보상 골드가 절반이 돼요.' }
      : { more: '', badge: '해설 참고', title: '해설·정답을 봤어요', ask: undefined }
  const pass = () => setFlow(passStep)

  const labels = [...new Set(order.map((i) => stepLabel(project, i)))]
  const curLabel = stepLabel(project, order[step])
  const curIdx = labels.indexOf(curLabel)
  const [curShort, curMore] = curLabel.split('·') // "설계·시뮬레이션"은 좁은 화면에서 "설계"만

  return (
    <div className="play">
      {noteOpen && note && <NoteSheet note={note} onClose={() => setNoteOpen(false)} />}
      {quitOpen && (
        <ConfirmDialog
          title="프로젝트를 그만둘까요?"
          leave="처음부터 다시 하기"
          also={{ label: '저장하고 나가기', onRun: onExit }}
          stay="계속 진행하기"
          onLeave={onRestart}
          onStay={() => setQuitOpen(false)}
        />
      )}
      {/* 머리글(2026-12-23): 고객 이름·배지와 버튼 한 줄 + 제목(최대 2줄)과 단계 표시 한 줄 + 맨 아래 단계 띠. .pg-more는 좁은 화면에서 숨기는 글자 */}
      <header className="play-head pg">
        <div className="pg-bar">
          <div className="pg-meta">
            <small className="t-1">{project.org}</small>
            {only && <span className="pg-badge">{only === 'quiz' ? '퀴즈만' : '구성도만'}</span>}
            {peeked && (
              <span className="pg-badge warn" title={cost.title}>
                {cost.more && <span className="pg-more">{cost.more}</span>}
                {cost.badge}
              </span>
            )}
          </div>
          <div className="pg-actions">
            {note && (
              <button className="pg-note" onClick={() => setNoteOpen(true)} aria-label={`개념 노트 보기: ${note.title}`}>
                <span aria-hidden="true">📘</span> 개념
              </button>
            )}
            {only ? (
              <button className="pg-list" onClick={onExit}>
                <svg viewBox="0 0 20 20" aria-hidden="true">
                  <path d="M12.5 4 6.5 10l6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                목록으로
              </button>
            ) : (
              <button className="pg-quit" onClick={() => setQuitOpen(true)}>
                그만두기
              </button>
            )}
          </div>
        </div>
        <div className="pg-titlebox">
          <h1 className="pg-title t-2">{project.title}</h1>
          <p className="pg-now" aria-hidden="true">
            <b>
              {curIdx + 1}/{labels.length}
            </b>
            {curShort}
            {curMore && <span className="pg-more">·{curMore}</span>}
          </p>
        </div>
        <ol className="pg-progress" aria-label="진행 단계">
          {labels.map((l, i) => (
            <li key={l} className={i === curIdx ? 'cur' : i < curIdx ? 'done' : ''} aria-current={i === curIdx ? 'step' : undefined}>
              <span>{l}</span>
            </li>
          ))}
        </ol>
      </header>

      {s.t === 'talk' && <Talk key={step} scene={s.scene} lines={s.lines} fromEnd={flow.fromBack} onBack={back} onDone={next} />}
      {s.t === 'quiz' && (
        <QuizView
          key={step}
          scene={s.scene}
          quiz={s.quiz}
          solved={isPassed(flow)}
          onSolved={pass}
          onPeek={() => setPeeked(true)}
          onReport={() => onReport(quizContext(project.title, project.steps.slice(0, order[step] + 1).filter((x) => x.t === 'quiz').length))}
          onBack={back}
          onDone={next}
        />
      )}
      {s.t === 'design' && (
        <Designer
          project={project}
          design={design}
          setDesign={(d) => {
            setDesign(d)
            setFlow(changeDesign)
          }}
          passed={isPassed(flow)}
          onPass={pass}
          onBack={back}
          peeked={peeked}
          peekCost={cost.ask}
          onPeek={() => setPeeked(true)}
          simRuns={simRuns}
          onSimRun={() => setSimRuns((n) => countSimRun(flow, n))}
          onComplete={next}
        />
      )}
    </div>
  )
}
