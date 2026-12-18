import { useEffect, useState } from 'react'
import type { Design, Project } from '../types'
import { Talk } from './Talk'
import { QuizView } from './QuizView'
import { Designer } from './Designer'
import { saveSession, type PracticeKind, type Session } from '../store'
import { NoteSheet } from './Study'
import { noteForProject } from '../data/notes'

function stepLabel(p: Project, i: number) {
  const s = p.steps[i]
  if (s.t === 'quiz') return '솔루션 검토'
  if (s.t === 'design') return '설계·시뮬레이션'
  if (i === p.steps.length - 1) return '마무리'
  return s.scene === 'meeting' ? '고객 미팅' : '프로젝트 배정'
}

export function Play({
  project,
  resume,
  only,
  onExit,
  onQuit,
  onFinish,
}: {
  project: Project
  resume?: Session | null
  /** 클리어한 프로젝트의 퀴즈만/구성도만 다시 하기 */
  only?: PracticeKind
  onExit: () => void
  /** 진행 내용을 버리고 그만두기(again: 바로 처음부터 다시) */
  onQuit: (again: boolean) => void
  onFinish: (r: { stars: number; peeked: boolean }) => void
}) {
  const [step, setStep] = useState(resume?.step ?? 0)
  const [design, setDesign] = useState<Design>(resume?.design ?? { nodes: [], edges: [] })
  const [peeked, setPeeked] = useState(resume?.peeked ?? false)
  const [simRuns, setSimRuns] = useState(resume?.simRuns ?? 0)
  const [noteOpen, setNoteOpen] = useState(false)
  const [quitOpen, setQuitOpen] = useState(false)
  const note = noteForProject(project.id)

  // 다시 하기는 해당 단계만 보여 주고, 진행 중인 프로젝트(이어하기)는 건드리지 않는다
  const order = project.steps.map((_, i) => i).filter((i) => !only || project.steps[i].t === only)

  useEffect(() => {
    if (only) return
    saveSession({ projectId: project.id, step, design, peeked, simRuns, savedAt: Date.now() })
  }, [only, project.id, step, design, peeked, simRuns])

  const s = project.steps[order[step]]
  const next = () => {
    if (step + 1 < order.length) {
      setStep(step + 1)
      window.scrollTo(0, 0)
    } else {
      if (!only) saveSession(null)
      const stars = Math.max(1, 3 - (peeked ? 1 : 0) - (simRuns > 3 ? 1 : 0))
      onFinish({ stars, peeked })
    }
  }

  const labels = [...new Set(order.map((i) => stepLabel(project, i)))]
  const curLabel = stepLabel(project, order[step])
  const curIdx = labels.indexOf(curLabel)

  return (
    <div className="play">
      {noteOpen && note && <NoteSheet note={note} onClose={() => setNoteOpen(false)} />}
      {quitOpen && (
        <div className="modal" onClick={() => setQuitOpen(false)}>
          <div className="modal-body" onClick={(e) => e.stopPropagation()}>
            <h3>프로젝트를 그만둘까요?</h3>
            <p>지금까지 진행한 내용은 저장되지 않아요. 완료 기록과 별점에도 들어가지 않아요.</p>
            <div className="quit-actions">
              <button className="primary" onClick={() => onQuit(true)}>
                처음부터 다시 하기
              </button>
              <button className="ghost" onClick={() => onQuit(false)}>
                그만두고 나가기
              </button>
              <button className="ghost" onClick={() => setQuitOpen(false)}>
                계속 진행하기
              </button>
            </div>
          </div>
        </div>
      )}
      {/* 머리글(2026-12-19): 버튼 줄 + 큰 제목(최대 2줄) + 단계 막대 */}
      <header className="play-head pg">
        <div className="pg-bar">
          <button className="pg-back" onClick={onExit}>
            <svg viewBox="0 0 20 20" aria-hidden="true">
              <path d="M12.5 4 6.5 10l6 6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {only ? '목록으로' : '메인으로'}
          </button>
          <div className="pg-actions">
            {note && (
              <button className="pg-note" onClick={() => setNoteOpen(true)} aria-label={`개념 노트 보기: ${note.title}`}>
                <span aria-hidden="true">📘</span> 개념
              </button>
            )}
            {!only && (
              <button className="pg-quit" onClick={() => setQuitOpen(true)}>
                그만두기
              </button>
            )}
          </div>
        </div>
        <div className="pg-titlebox">
          <div className="pg-meta">
            <small className="t-1">{project.org}</small>
            {only && <span className="pg-badge">{only === 'quiz' ? '퀴즈만' : '구성도만'}</span>}
            {peeked && (
              <span className="pg-badge warn" title="해설·정답을 봐서 별이 1개 줄어요">
                해설 참고 ★−1
              </span>
            )}
          </div>
          <h1 className="pg-title t-2">{project.title}</h1>
        </div>
        <div className="pg-progress">
          <ol className="pg-steps" aria-label="진행 단계">
            {labels.map((l, i) => (
              <li key={l} className={i === curIdx ? 'cur' : i < curIdx ? 'done' : ''} aria-current={i === curIdx ? 'step' : undefined}>
                <i aria-hidden="true" />
                <span>{l}</span>
              </li>
            ))}
          </ol>
          <p className="pg-now" aria-hidden="true">
            <b>
              {curIdx + 1}/{labels.length}
            </b>{' '}
            {curLabel}
          </p>
        </div>
      </header>

      {s.t === 'talk' && <Talk key={step} scene={s.scene} lines={s.lines} onDone={next} />}
      {s.t === 'quiz' && <QuizView key={step} scene={s.scene} quiz={s.quiz} onPeek={() => setPeeked(true)} onDone={next} />}
      {s.t === 'design' && (
        <Designer
          project={project}
          design={design}
          setDesign={setDesign}
          peeked={peeked}
          onPeek={() => setPeeked(true)}
          simRuns={simRuns}
          onSimRun={() => setSimRuns((n) => n + 1)}
          onComplete={next}
        />
      )}
    </div>
  )
}
