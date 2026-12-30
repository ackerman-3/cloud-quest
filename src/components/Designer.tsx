import { useEffect, useId, useRef, useState } from 'react'
import { playEffect } from '../audio'
import type { Design, PNode, Project } from '../types'
import { Canvas, SvcIcon } from './Canvas'
import { ConfirmDialog } from './ConfirmDialog'
import { Icon } from './Kit'
import { BackButton } from './Talk'
import { SCOPE_HINT, svc } from '../data/services'
import { costIndex, deadSet, diffWithAnswer, findBox, gradeDesign, isLoose, runScenarios } from '../engine'

interface Props {
  project: Project
  design: Design
  setDesign: (d: Design) => void
  peeked: boolean
  /** 정답을 처음 볼 때 줄어드는 것(줄어드는 것이 없으면 비움) */
  peekCost?: string
  onPeek: () => void
  simRuns: number
  onSimRun: () => void
  /** 지금 배치로 이미 모든 시나리오를 통과했는지(배치를 바꾸면 false) */
  passed: boolean
  onPass: () => void
  onBack?: () => void
  onComplete: () => void
}

type Drag = { kind: 'svc'; service: string } | { kind: 'node'; node: PNode }

let uid = 0
const newId = () => `n${Date.now().toString(36)}${(uid++).toString(36)}`

export function Designer({ project, design, setDesign, peeked, peekCost, onPeek, simRuns, onSimRun, passed, onPass, onBack, onComplete }: Props) {
  const spec = project.design
  const [armed, setArmed] = useState<string | null>(null)
  const [connect, setConnect] = useState(false)
  const [from, setFrom] = useState<string | null>(null)
  const [selNode, setSelNode] = useState<string | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const [showAnswer, setShowAnswer] = useState(false)
  const [sim, setSim] = useState<null | { idx: number; done: boolean }>(
    // 마무리에서 되돌아오면 통과 결과를 그대로 보여 준다
    passed ? { idx: project.scenarios.length - 1, done: true } : null,
  )
  const [ghost, setGhost] = useState<{ x: number; y: number; service: string } | null>(null)
  const [hoverZone, setHoverZone] = useState<string | null>(null)
  const [grading, setGrading] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [ask, setAsk] = useState<'clear' | 'answer' | 'peek' | null>(null)
  const [selEdge, setSelEdge] = useState<string | null>(null)
  const drag = useRef<{ d: Drag; x0: number; y0: number; moved: boolean; canMove: boolean } | null>(null)
  const toastTimer = useRef<number>(0)

  const say = (m: string) => {
    setToast(m)
    clearTimeout(toastTimer.current)
    toastTimer.current = window.setTimeout(() => setToast(null), 2600)
  }

  // 정답은 처음 볼 때만 묻는다
  const openAnswer = () => (peeked ? setShowAnswer(true) : setAsk('peek'))

  const applyAnswer = () => {
    setDesign(structuredClone(spec.answer))
    setShowAnswer(false)
    setSelNode(null)
    setFrom(null)
    setConnect(false)
    setArmed(null)
    say('정답 구성으로 배치했어요.')
  }

  const nodeName = (id: string) => {
    if (isLoose(id)) return '(삭제된 서비스)'
    const n = [...spec.fixed, ...design.nodes].find((x) => x.id === id)
    return n ? (n.label ?? svc(n.service).name) : id
  }

  const canPlace = (service: string, zoneId: string, moving?: PNode) => {
    const box = findBox(spec.layout, zoneId)
    if (!box?.zone) return '여기에는 배치할 수 없어요.'
    const s = svc(service)
    if (box.zone.scope !== s.scope) return `${s.name}: ${SCOPE_HINT[s.scope] ?? ''}`
    const count = design.nodes.filter((n) => n.zone === zoneId && n.id !== moving?.id).length
    if (count >= (box.zone.max ?? 3)) return '이 영역은 가득 찼어요. 불필요한 서비스를 빼 보세요.'
    return null
  }

  const place = (service: string, zoneId: string) => {
    const err = canPlace(service, zoneId)
    if (err) return say(err)
    // 같은 서비스를 여러 개 두면 번호를 붙여 연결 목록에서 구분
    const same = design.nodes.filter((n) => n.service === service).length
    const label = same > 0 ? `${svc(service).name} ${same + 1}` : undefined
    setDesign({ ...design, nodes: [...design.nodes, { id: newId(), service, zone: zoneId, label }] })
  }

  const move = (node: PNode, zoneId: string) => {
    if (node.zone === zoneId) return
    const err = canPlace(node.service, zoneId, node)
    if (err) return say(err)
    setDesign({ ...design, nodes: design.nodes.map((n) => (n.id === node.id ? { ...n, zone: zoneId } : n)) })
  }

  // 서비스 삭제: 그 서비스에 붙은 선도 함께 지운다(예전 버전에서 남은 끊긴 선도 정리)
  const remove = (id: string) => {
    setDesign({
      nodes: design.nodes.filter((n) => n.id !== id),
      edges: design.edges.filter(([a, b]) => a !== id && b !== id && !isLoose(a) && !isLoose(b)),
    })
    setSelNode(null)
    setSelEdge(null)
    if (from === id) setFrom(null)
  }

  const removeEdge = (a: string, b: string) => {
    setDesign({ ...design, edges: design.edges.filter(([x, y]) => !(x === a && y === b)) })
    setSelEdge(null)
    say('연결을 끊었어요.')
  }

  const toggleEdge = (a: string, b: string) => {
    const fixedHas = (spec.fixedEdges ?? []).some(([x, y]) => (x === a && y === b) || (x === b && y === a))
    if (fixedHas) return say('기본으로 연결된 선이라 끊을 수 없어요.')
    // 이미 연결된 두 요소를 다시 이으면 연결을 끊는다(선을 골라 "연결 끊기"나 × 로도 끊을 수 있음)
    const same = ([x, y]: [string, string]) => (x === a && y === b) || (x === b && y === a)
    const has = design.edges.some(same)
    setDesign({ ...design, edges: has ? design.edges.filter((e) => !same(e)) : [...design.edges, [a, b]] })
    setSelEdge(null)
    say(has ? '연결을 끊었어요.' : `${nodeName(a)} → ${nodeName(b)} 연결`)
  }

  const zoneAt = (x: number, y: number) =>
    (document.elementFromPoint(x, y)?.closest('[data-zone]') as HTMLElement | null)?.dataset.zone ?? null

  // ── 포인터(드래그·탭) 처리 ──
  useEffect(() => {
    const onMove = (e: PointerEvent) => {
      const d = drag.current
      if (!d) return
      if (d.canMove && !d.moved && Math.hypot(e.clientX - d.x0, e.clientY - d.y0) > 8) d.moved = true
      if (d.moved) {
        e.preventDefault()
        setGhost({ x: e.clientX, y: e.clientY, service: d.d.kind === 'svc' ? d.d.service : d.d.node.service })
        setHoverZone(zoneAt(e.clientX, e.clientY))
        // 화면 가장자리로 끌면 자동 스크롤
        const bottomBar = window.innerHeight - 200
        if (e.clientY > bottomBar && d.d.kind === 'node') window.scrollBy(0, 14)
        else if (e.clientY < 110) window.scrollBy(0, -14)
      }
    }
    const onUp = (e: PointerEvent) => {
      const d = drag.current
      drag.current = null
      setGhost(null)
      setHoverZone(null)
      if (!d) return
      if (d.moved) {
        const z = zoneAt(e.clientX, e.clientY)
        if (!z) return
        if (d.d.kind === 'svc') place(d.d.service, z)
        else move(d.d.node, z)
        setArmed(null)
        return
      }
      // 탭
      if (d.d.kind === 'svc') {
        const s = d.d.service
        setConnect(false)
        setFrom(null)
        setArmed((a) => (a === s ? null : s))
      } else {
        const n = d.d.node
        if (connect) {
          if (!from) setFrom(n.id)
          else if (from === n.id) setFrom(null)
          else {
            toggleEdge(from, n.id)
            setFrom(null)
          }
        } else {
          setSelEdge(null)
          if (!n.fixed) setSelNode((s) => (s === n.id ? null : n.id))
        }
      }
    }
    window.addEventListener('pointermove', onMove, { passive: false })
    window.addEventListener('pointerup', onUp)
    window.addEventListener('pointercancel', () => {
      drag.current = null
      setGhost(null)
      setHoverZone(null)
    })
    return () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
  })

  const onZoneTap = (z: string) => {
    if (armed) {
      place(armed, z)
      return
    }
    setSelNode(null)
    setSelEdge(null)
  }

  const onNodePointerDown = (e: React.PointerEvent, node: PNode) => {
    e.stopPropagation()
    if (sim) return
    // 고정 노드와 연결 모드에서는 이동하지 않고 탭만 처리
    drag.current = { d: { kind: 'node', node }, x0: e.clientX, y0: e.clientY, moved: false, canMove: !node.fixed && !connect }
  }

  // ── 시뮬레이션 ──
  const results = runScenarios(spec, project.scenarios, design)
  const allOk = results.every((r) => r.ok)
  const cur = sim ? project.scenarios[sim.idx] : null
  const curRes = sim ? results[sim.idx] : null
  const dead = cur ? deadSet(spec, design, cur.fail) : undefined
  const hasFlow = curRes?.ok && design.edges.some(([a, b]) => !dead?.has(a) && !dead?.has(b))
  const heardBlock = useRef(false)
  useEffect(() => {
    if (!sim || sim.done) return
    // 여러 선이 동시에 움직여도 이동음은 시나리오마다 한 번만 낸다.
    const hop = hasFlow ? window.setTimeout(() => playEffect('sim-hop'), 350) : undefined
    const verdict = window.setTimeout(() => {
      if (!curRes?.ok) heardBlock.current = true
      playEffect(curRes?.ok ? 'sim-pass' : 'sim-block')
    }, 1350)
    const next = window.setTimeout(() => {
      const done = sim.idx + 1 >= project.scenarios.length
      if (done && allOk) playEffect('sim-allpass')
      setSim({ idx: done ? sim.idx : sim.idx + 1, done })
    }, 1900)
    return () => {
      clearTimeout(hop)
      clearTimeout(verdict)
      clearTimeout(next)
    }
  }, [sim, project.scenarios.length, allOk, curRes?.ok, hasFlow])

  const skipSim = () => {
    if (allOk) playEffect('sim-allpass')
    else if (!heardBlock.current) playEffect('sim-block')
    setSim({ idx: project.scenarios.length - 1, done: true })
  }

  const cleared = !!sim?.done && allOk
  useEffect(() => {
    if (cleared && !passed) onPass()
  }, [cleared, passed, onPass])

  const startSim = () => {
    if (design.nodes.length === 0) return say('먼저 서비스를 배치해 보세요.')
    heardBlock.current = false
    playEffect('sim-start')
    setArmed(null)
    setConnect(false)
    setFrom(null)
    setSelNode(null)
    setSelEdge(null)
    setToast(null)
    onSimRun()
    setSim({ idx: 0, done: false })
  }

  const showAll = sim?.done

  const grade = grading && !sim ? gradeDesign(spec, design) : null

  // 고른 선(초기화 등으로 이미 없어진 선이면 비움)
  const pickedEdge = design.edges.find(([a, b]) => `${a}|${b}` === selEdge)

  const cost = costIndex(design)
  const refCost = costIndex(spec.answer)

  return (
    <div className={`designer ${sim ? 'simming' : ''}`}>
      <div className="d-head">
        <div className="d-names">
          <div className="d-kicker">아키텍처 설계실</div>
          <div className="d-title">{project.title}</div>
        </div>
        {/* 재생 중에는 자리만 남기고 숨겨서 제목 줄이 움직이지 않게 한다 */}
        {onBack && <BackButton label="이전 단계로" className={`ghost small d-back ${sim && !sim.done ? 'off' : ''}`} onClick={onBack} />}
      </div>
      <Brief items={spec.brief} />

      <div className="d-help">
        {connect
          ? from
            ? `"${nodeName(from)}"과 연결할 대상을 누르세요. 이미 연결된 대상을 누르면 끊어져요.`
            : '출발할 곳을 누르세요. 선을 누르면 연결을 끊을 수 있어요.'
          : armed
            ? `"${svc(armed).name}"을(를) 놓을 영역을 누르세요.`
            : selEdge
            ? '×를 누르면 연결이 끊어져요.'
            : selNode
            ? '×를 누르면 삭제돼요.'
            : '서비스를 끌어다 놓거나, 누른 뒤 영역을 누르세요.'}
      </div>

      {grade && (
        <div className={`card grade-panel ${grade.wrongCount + grade.missingCount === 0 ? 'ok' : ''}`}>
          <div className="grade-head">
            {grade.wrongCount + grade.missingCount === 0 ? (
              <b>정답 구성과 같아요!</b>
            ) : (
              <b>
                틀린 곳 {grade.wrongCount}개 · 빠진 것 {grade.missingCount}개
              </b>
            )}

            <button className="ghost small" onClick={() => setGrading(false)}>
              채점 끄기
            </button>
          </div>
          {grade.wrongCount + grade.missingCount > 0 && (
            <>
              <p className="grade-legend">
                <span className="lg wrong" /> 빨간색: 정답에 없는 배치·연결
                <br />
                <span className="lg miss" /> 빨간 점선: 빠진 서비스·연결
              </p>
              {grade.missingEdges.some((m) => !m.ids) && (
                <ul className="grade-list">
                  {grade.missingEdges
                    .filter((m) => !m.ids)
                    .map((m, i) => (
                      <li key={i}>빠진 연결: {m.name}</li>
                    ))}
                </ul>
              )}
            </>
          )}
        </div>
      )}

      <div className="canvas-scroll">
        <Canvas
          spec={spec}
          design={design}
          mode={sim ? 'sim' : 'edit'}
          armed={!!armed || !!ghost}
          hoverZone={hoverZone}
          connectFrom={from}
          selectedNode={selNode}
          highlightNode={selNode ?? from}
          dead={dead}
          failBoxes={cur?.fail}
          flow={curRes ? (curRes.ok ? 'ok' : 'bad') : null}
          load={cur?.load}
          onZoneTap={sim ? undefined : onZoneTap}
          onNodePointerDown={onNodePointerDown}
          onNodeDelete={sim ? undefined : remove}
          selectedEdge={sim ? null : selEdge}
          onEdgeTap={
            sim || armed
              ? undefined
              : (a, b) => {
                  setSelNode(null)
                  setSelEdge((k) => (k === `${a}|${b}` ? null : `${a}|${b}`))
                }
          }
          onEdgeDelete={sim ? undefined : removeEdge}
          grade={grade}
        />
      </div>

      {selNode && !sim && (
        <div className="card node-actions">
          <span>{nodeName(selNode)}</span>
          <button
            className="ghost small"
            onClick={() => {
              setConnect(true)
              setFrom(selNode)
              setSelNode(null)
            }}
          >
            여기서 연결
          </button>
        </div>
      )}

      {pickedEdge && !sim && (
        <div className="card node-actions">
          <span>
            {nodeName(pickedEdge[0])} → {nodeName(pickedEdge[1])}
          </span>
          <button className="ghost small" onClick={() => removeEdge(pickedEdge[0], pickedEdge[1])}>
            연결 끊기
          </button>
        </div>
      )}

      {design.edges.length > 0 && !sim && (
        <div className="edge-list">
          {design.edges.map(([a, b]) => (
            <button
              key={`${a}-${b}`}
              className={`edge-chip ${grade?.wrongEdges.has(`${a}|${b}`) ? 'wrong' : ''}`}
              onClick={() => removeEdge(a, b)} title="눌러서 연결 끊기">
              {nodeName(a)} → {nodeName(b)}
              <Icon name="close" size={14} width={3} />
            </button>
          ))}
        </div>
      )}

      {!sim && (
        <div className="d-bottom">
          <div className="palette">
            {spec.palette.map((s) => (
              <div
                key={s}
                className={`pal-card ${armed === s ? 'on' : ''}`}
                onPointerDown={(e) => {
                  drag.current = { d: { kind: 'svc', service: s }, x0: e.clientX, y0: e.clientY, moved: false, canMove: true }
                }}
              >
                <SvcIcon id={s} size={30} />
                <div className="pal-text">
                  <b>{svc(s).name}</b>
                  <small>{svc(s).desc}</small>
                </div>
              </div>
            ))}
          </div>
          <div className="toolbar">
            <button
              className={connect ? 'primary' : 'ghost'}
              aria-pressed={connect}
              onClick={() => {
                setConnect((c) => !c)
                setFrom(null)
                setArmed(null)
                setSelNode(null)
                setSelEdge(null)
              }}
            >
              {connect ? '연결 끝내기' : '연결하기'}
            </button>
            <button className="ghost" onClick={openAnswer}>
              정답 보기
            </button>
            <button className="ghost" onClick={() => setAsk('clear')}>
              초기화
            </button>
            <button className="go" onClick={startSim}>
              시뮬레이션
            </button>
          </div>
        </div>
      )}

      {sim && (
        <div className="sim-panel">
          <div className="sim-meters">
            <div>
              <small>시나리오</small>
              <b>
                {Math.min(sim.idx + 1, project.scenarios.length)} / {project.scenarios.length}
              </b>
            </div>
            <div>
              <small>통과</small>
              <b className={allOk && showAll ? 'good' : ''}>
                {results.slice(0, sim.idx + 1).filter((r) => r.ok).length}
              </b>
            </div>
            <div>
              <small>비용 지수</small>
              <b className={cost > refCost + 2 ? 'warn' : ''}>
                {cost} <small>/ 기준 {refCost}</small>
              </b>
            </div>
            <div>
              <small>시도</small>
              <b>{simRuns}회</b>
            </div>
          </div>
          {!showAll && cur && curRes && (
            <div className={`sim-now ${curRes.ok ? 'ok' : 'bad'}`}>
              <div className="sim-ico">{cur.icon}</div>
              <div>
                <b>{cur.title}</b>
                <p>{cur.desc}</p>
                <p className="res">
                  <Icon name={curRes.ok ? 'check' : 'close'} size={16} width={3} />
                  {curRes.msg}
                </p>
              </div>
            </div>
          )}
          {showAll && (
            <>
              <ul className="sim-results">
                {project.scenarios.map((s, i) => (
                  <li key={s.id} className={results[i].ok ? 'ok' : 'bad'}>
                    <span className="sim-ico">{s.icon}</span>
                    <div>
                      <b>
                        {results[i].ok ? '통과' : '실패'} · {s.title}
                      </b>
                      <p>{results[i].msg}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="sim-actions">
                {allOk ? (
                  <>
                    <p className="sim-verdict good">모든 시나리오를 통과했어요!</p>
                    <button className="ghost" onClick={() => setSim(null)}>
                      설계 더 보기
                    </button>
                    <button className="primary" onClick={onComplete}>
                      제안 완료
                      <Icon name="right" size={16} />
                    </button>
                  </>
                ) : (
                  <>
                    <p className="sim-verdict">실패한 시나리오를 보고 설계를 고쳐 보세요.</p>
                    <button className="ghost" onClick={openAnswer}>
                      정답 보기
                    </button>
                    <button className="primary" onClick={() => setSim(null)}>
                      설계 수정하기
                    </button>
                  </>
                )}
              </div>
            </>
          )}
          {!showAll && (
            <button className="ghost small skip-anim" onClick={skipSim}>
              결과 바로 보기
            </button>
          )}
        </div>
      )}

      {showAnswer && (
        <div className="modal answer" onClick={() => setShowAnswer(false)}>
          <div className="modal-body wide" onClick={(e) => e.stopPropagation()}>
            <header className="sheet-head">
              <h3>정답 구성</h3>
              <button className="ghost small" onClick={() => setShowAnswer(false)}>
                닫기
              </button>
            </header>
            <div className="answer-scroll">
              <div className="canvas-scroll">
                <Canvas spec={spec} design={spec.answer} mode="view" flow="ok" />
              </div>
              <ul className="notes">
                {spec.answerNote.map((n) => (
                  <li key={n}>{n}</li>
                ))}
              </ul>
              <AnswerDiff diff={diffWithAnswer(spec, design)} />
              <div className="row-end">
                <button className="ghost" onClick={() => (design.nodes.length > 0 ? setAsk('answer') : applyAnswer())}>
                  정답 전체로 배치하기
                </button>
                <button
                  className="ghost"
                  onClick={() => {
                    if (design.nodes.length === 0) return setNotice('아직 배치된 서비스가 없어요.')
                    setGrading(true)
                    setShowAnswer(false)
                    setConnect(false)
                    setFrom(null)
                    setArmed(null)
                  }}
                >
                  틀린 곳 보기
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {notice && (
        <div className="modal notice" onClick={() => setNotice(null)}>
          <div className="modal-body notice-body" onClick={(e) => e.stopPropagation()}>
            <p>{notice}</p>
            <button className="primary" onClick={() => setNotice(null)}>
              확인
            </button>
          </div>
        </div>
      )}

      {ghost && (
        <div className="ghost-drag" style={{ left: ghost.x, top: ghost.y }}>
          <SvcIcon id={ghost.service} size={34} />
        </div>
      )}
      {toast && <div className="toast">{toast}</div>}
      {ask === 'peek' && (
        <ConfirmDialog
          title="정답 구성을 볼까요?"
          leave="정답 보기"
          stay="조금 더 해 볼게요"
          onStay={() => setAsk(null)}
          onLeave={() => {
            setAsk(null)
            onPeek()
            setShowAnswer(true)
          }}
        >
          {peekCost}
        </ConfirmDialog>
      )}
      {(ask === 'clear' || ask === 'answer') && (
        <ConfirmDialog
          title={ask === 'clear' ? '배치한 내용을 모두 지울까요?' : '정답 구성으로 바꿀까요?'}
          stay="취소"
          leave={ask === 'clear' ? '모두 지우기' : '바꾸기'}
          onStay={() => setAsk(null)}
          onLeave={() => {
            setAsk(null)
            if (ask === 'clear') setDesign({ nodes: [], edges: [] })
            else applyAnswer()
          }}
        />
      )}
    </div>
  )
}

/** 요구사항 카드: 카드 어디를 눌러도 접히고 펼쳐진다 */
function Brief({ items }: { items: string[] }) {
  const [open, setOpen] = useState(true)
  const id = useId()
  const down = useRef<{ x: number; y: number } | null>(null)
  return (
    <div
      className="card brief"
      onPointerDown={(e) => {
        down.current = { x: e.clientX, y: e.clientY }
      }}
      onClick={(e) => {
        // 끌었다가 놓은 것은 누른 것으로 치지 않는다(키보드로 누르면 위치 기록이 없다)
        const d = down.current
        down.current = null
        if (d && Math.hypot(e.clientX - d.x, e.clientY - d.y) > 8) return
        setOpen((v) => !v)
      }}
    >
      <button type="button" className="brief-head" aria-expanded={open} aria-controls={id}>
        요구사항
        <Icon name="down" size={18} />
      </button>
      <ul id={id} hidden={!open}>
        {items.map((b) => (
          <li key={b}>{b}</li>
        ))}
      </ul>
    </div>
  )
}

function AnswerDiff({ diff }: { diff: ReturnType<typeof diffWithAnswer> }) {
  const groups: [string, string[]][] = [
    ['빠진 서비스', diff.missingNodes],
    ['내 설계에만 있는 서비스', diff.extraNodes],
    ['빠진 연결', diff.missingEdges],
    ['내 설계에만 있는 연결', diff.extraEdges],
  ]
  const any = groups.some(([, l]) => l.length > 0)
  return (
    <div className="diff">
      <h4>내 설계와 정답 비교</h4>
      {!any ? (
        <p className="same">배치 위치와 연결이 정답과 같아요.</p>
      ) : (
        groups
          .filter(([, l]) => l.length > 0)
          .map(([t, l]) => (
            <div key={t}>
              <b>{t}</b>
              <ul>
                {l.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ul>
            </div>
          ))
      )}
      <small>놓인 영역이 다르면 다른 배치로 봐요. 정답과 달라도 시나리오를 모두 통과하면 완료돼요.</small>
    </div>
  )
}
