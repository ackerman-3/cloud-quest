import { useEffect, useState } from 'react'
import type { Design, Project } from '../types'
import { Talk } from './Talk'
import { QuizView } from './QuizView'
import { Designer } from './Designer'
import { saveSession, type PracticeKind, type Session } from '../store'
import { NoteSheet } from './Study'
import { noteForProject } from '../data/notes'

const shortLabels = {
  '프로젝트 배정': '배정',
  '고객 미팅': '미팅',
  '솔루션 검토': '검토',
  '설계·시뮬레이션': '설계',
  마무리: '마무리',
}

function stepLabel(p: Project, i: number): keyof typeof shortLabels {
  const s = p.steps[i]
  if (s.t === 'quiz') return '솔루션 검토'
  if (s.t === 'design') return '설계·시뮬레이션'
  if (i === p.steps.length - 1) return '마무리'
  return s.scene === 'meeting' ? '고객 미팅' : '프로젝트 배정'
}

export function Play({
  project,
  playerRole,
  resume,
  only,
  onExit,
  onQuit,
  onFinish,
}: {
  project: Project
  playerRole: string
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
      <header className="play-head">
        <button className="ghost small" onClick={onExit}>
          ← {only ? '목록으로' : '메인으로'}
        </button>
        <div className="play-title">
          <small>
            {project.org}
            {only && <span className="pill">{only === 'quiz' ? '퀴즈만' : '구성도만'}</span>}
            {peeked && <span className="pill warn">해설 참고</span>}
          </small>
          <b>{project.title}</b>
        </div>
        {note && (
          <button className="ghost small note-btn" onClick={() => setNoteOpen(true)} title={note.title}>
            <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="currentColor">
              <path d="M2 1h12v14H2z" fill="#9cc8ff" />
              <path d="M3 2h2v10H3zM7 4h5v2H7zM4 12h9v2H4z" />
            </svg>
            개념
          </button>
        )}
        {!only && (
          <button className="ghost small quit-btn" onClick={() => setQuitOpen(true)}>
            그만두기
          </button>
        )}
      </header>
      <ol className="steps" aria-label="프로젝트 진행 단계">
        {labels.map((l, index) => (
          <li
            key={l}
            aria-current={l === curLabel ? 'step' : undefined}
            className={l === curLabel ? 'cur' : index < labels.indexOf(curLabel) ? 'done' : ''}
          >
            <span>{l}</span>
            <span className="step-short">{shortLabels[l]}</span>
          </li>
        ))}
      </ol>

      {s.t === 'talk' && <Talk key={step} scene={s.scene} lines={s.lines} playerRole={playerRole} onDone={next} />}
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
