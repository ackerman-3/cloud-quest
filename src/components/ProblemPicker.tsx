// 문제 문의에 붙일 문제 고르기: 프로젝트를 고른 뒤 그 안의 문제를 고른다. 목록과 숨기는 규칙은 problems.ts
import { useEffect, useRef, useState } from 'react'
import { LEVELS } from '../data/projects'
import { findProjects, type ProblemProject } from '../problems'
import { Icon } from './Kit'
import { Sheet } from './Sheet'

export function ProblemPicker({ projects, value, onPick, onClose }: { projects: ProblemProject[]; value: string | null; onPick: (context: string) => void; onClose: () => void }) {
  // 이미 고른 문제가 있으면 그 프로젝트부터 연다
  const [at, setAt] = useState<string | null>(() => projects.find((p) => p.items.some((i) => i.context === value))?.id ?? null)
  const [text, setText] = useState('')
  const [level, setLevel] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const from = useRef<string | null>(null)
  const project = projects.find((p) => p.id === at)
  const found = findProjects(projects, text, level)
  const levels = LEVELS.filter((l) => projects.some((p) => p.level === l.level))

  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    // 단계를 옮기면 누르던 버튼이 사라지므로 초점을 이어 준다. 돌아오면 보던 프로젝트로
    const row = at ? null : box.current?.querySelector<HTMLElement>(`[data-id="${from.current}"]`)
    if (!row) box.current?.parentElement?.scrollTo(0, 0)
    row?.scrollIntoView({ block: 'center' })
    ;(row ?? box.current)?.focus({ preventScroll: true })
  }, [at])

  return (
    <Sheet title="문제 고르기" onClose={onClose}>
      {(close) => (
        <div className="pp" ref={box} tabIndex={-1}>
          {project ? (
            <>
              <button
                type="button"
                className="ghost small pp-back"
                onClick={() => {
                  from.current = project.id
                  setAt(null)
                }}
              >
                <Icon name="back" size={16} width={2.4} />
                다른 프로젝트
              </button>
              <h3>{project.title}</h3>
              <div className="pp-items">
                {project.items.map((i) => (
                  <button
                    type="button"
                    key={i.context}
                    className={value === i.context ? 'on' : ''}
                    aria-pressed={value === i.context}
                    onClick={() => {
                      onPick(i.context)
                      close()
                    }}
                  >
                    <b>{i.label}</b>
                    {i.prompt && <small className="t-3">{i.prompt}</small>}
                  </button>
                ))}
              </div>
              {!project.cleared && <p className="ib-privacy">문제 내용은 프로젝트를 완료하면 보여요.</p>}
            </>
          ) : (
            <>
              <label className="g-field">
                <Icon name="search" />
                <input aria-label="프로젝트 검색" placeholder="프로젝트 검색" maxLength={40} value={text} onChange={(e) => setText(e.target.value)} />
              </label>
              {levels.length > 1 && (
                <div className="g-filters" role="group" aria-label="난이도">
                  {[{ level: 0, diff: '전체' }, ...levels].map((l) => (
                    <button type="button" key={l.level} className={level === l.level ? 'active' : ''} aria-pressed={level === l.level} onClick={() => setLevel(l.level)}>
                      <span>{l.diff}</span>
                    </button>
                  ))}
                </div>
              )}
              {found.length ? (
                <ul className="g-rows">
                  {found.map((p) => (
                    <li key={p.id}>
                      <button type="button" className="g-row" data-id={p.id} onClick={() => setAt(p.id)}>
                        <span className="g-row-text">
                          <b>{p.title}</b>
                          <small>
                            {p.org} · {p.diff}
                          </small>
                        </span>
                        <Icon name="right" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="ib-empty" role="status">
                  찾는 프로젝트가 없어요
                </p>
              )}
            </>
          )}
        </div>
      )}
    </Sheet>
  )
}
