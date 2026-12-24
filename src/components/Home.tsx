import { IS_TEST } from '../env'
import { useMemo, useRef, useState } from 'react'
import { DataCard } from './DataCard'
import { NoteSheet } from './Study'
import { noteForProject } from '../data/notes'
import { LEVELS, PROJECTS } from '../data/projects'
import { CHARS } from '../data/characters'
import { charsOf, SEAT_IDS } from '../data/mates'
import { Sprite } from './Sprite'
import { ItemArt, PixelArt } from './Art'
import { Check, Cheer, CoinChip, Face, Flame, Icon, Price, Stars, Strip, TopBar } from './Kit'
import { TitleCard } from './Titles'
import meetingImg from '../assets/meeting.webp'
import loungeImg from '../assets/lounge.webp'
import xmasDecor from '../assets/xmas/decor.png'
import xmasLightsA from '../assets/xmas/lights-a.png'
import xmasLightsB from '../assets/xmas/lights-b.png'
import { SEASON } from '../data/season'
import { memento, MEMENTOS } from '../data/office'
import { markTitlesSeen } from '../titlesSeen'

const PAGE_SIZE = 5
/** 홈 라운지 장면의 동료 위치(장면 너비 %, 바닥에서 높이 %) */
const LOBBY_SEATS: { x: number; y: number; flip?: boolean }[] = [
  { x: 50, y: 14 },
  { x: 30, y: 21 },
  { x: 70, y: 19, flip: true },
]
import {
  bestStars,
  earnedMementos,
  completionGold,
  isCleared,
  practiceGold,
  type PracticeKind,
  goldBalance,
  doneProjects,
  emptyProgress,
  streak,
  studyDays,
  today,
  todayCount,
  unlockedLevel,
  type Progress,
  type Session,
  matesOf,
  talkedToday,
  totalStars,
} from '../store'

/** 최근 완료: 접으면 3건, 더 보기로 8건까지 */
const RECENT = { short: 3, more: 8 }

function Calendar({ p }: { p: Progress }) {
  const days = studyDays(p)
  const counts = new Map<string, number>()
  p.completions.forEach((c) => c.counted && counts.set(c.date, (counts.get(c.date) ?? 0) + 1))
  const cells: { d: string; n: number; isToday: boolean }[] = []
  const end = new Date()
  const start = new Date()
  start.setDate(end.getDate() - 28 - end.getDay()) // 4주 전 일요일부터 시작해 이번 주 오늘까지(요일 열과 맞춤)
  for (const d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    const k = today(d)
    cells.push({ d: k, n: days.has(k) ? (counts.get(k) ?? 1) : 0, isToday: k === today() })
  }
  return (
    <div className="cal">
      {['일', '월', '화', '수', '목', '금', '토'].map((w) => (
        <span key={w} className="cal-w">
          {w}
        </span>
      ))}
      {cells.map((c) => (
        <span key={c.d} className={`cal-d l${Math.min(3, c.n)} ${c.isToday ? 'today' : ''}`} title={`${c.d} · ${c.n}건`}>
          {c.d.slice(8) === '01' ? `${Number(c.d.slice(5, 7))}/1` : Number(c.d.slice(8))}
        </span>
      ))}
    </div>
  )
}

/** 최근 7일 학습 여부 */
function MiniWeek({ p }: { p: Progress }) {
  const counts = new Map<string, number>()
  p.completions.forEach((c) => c.counted && counts.set(c.date, (counts.get(c.date) ?? 0) + 1))
  const days: { k: string; w: string; n: number }[] = []
  for (let i = 6; i >= 0; i--) {
    const d = new Date()
    d.setDate(d.getDate() - i)
    const k = today(d)
    days.push({ k, w: i === 0 ? '오늘' : '일월화수목금토'[d.getDay()], n: counts.get(k) ?? 0 })
  }
  return (
    <div className="mini-week">
      {days.map((d) => (
        <div key={d.k} className={`mw ${d.n ? 'on' : ''}`}>
          <i className={`l${Math.min(3, d.n)}`}>{d.n || ''}</i>
          <small>{d.w}</small>
        </div>
      ))}
    </div>
  )
}

/** 승급 보상: 승급·올 클리어 때 받는 기념품과 남은 조건 */
function RankRewards({ progress, onOpen }: { progress: Progress; onOpen: () => void }) {
  const earned = earnedMementos(progress)
  const totalDone = doneProjects(progress).length
  const rows = [
    { m: 'm_junior', title: LEVELS[1].name + ' 승급', cur: doneProjects(progress, 1).length, need: LEVELS[1].need, unit: `${LEVELS[0].diff} 프로젝트` },
    { m: 'm_senior', title: LEVELS[2].name + ' 승급', cur: doneProjects(progress, 2).length, need: LEVELS[2].need, unit: `${LEVELS[1].diff} 프로젝트` },
    { m: 'm_all', title: '모든 프로젝트 완료', cur: totalDone, need: PROJECTS.length, unit: '전체 프로젝트' },
  ]
  const nextIdx = rows.findIndex((r) => !earned.has(r.m))
  return (
    <section className="card rank-rewards">
      <div className="card-head">
        <h2>승급 보상</h2>
        <button className="ghost small" onClick={onOpen}>
          사무실에 전시
        </button>
      </div>
      <ul className="g-rows">
        {rows.map((r, i) => {
          const m = memento(r.m)!
          const got = earned.has(r.m)
          const left = Math.max(0, r.need - r.cur)
          return (
            <li key={r.m} className={`g-row ${got ? 'got' : ''}`}>
              <span className="rr-art">
                <ItemArt name={m.art} />
              </span>
              <span className="g-row-text">
                <small>{r.title}</small>
                <b>{m.name}</b>
                {got ? (
                  <small className="rr-ok">
                    <Icon name="check" size={14} width={3} />
                    받았어요
                  </small>
                ) : (
                  <>
                    <div className="bar">
                      <i style={{ width: `${Math.min(100, (r.cur / r.need) * 100)}%` }} />
                    </div>
                    <small>
                      {r.unit} {Math.min(r.cur, r.need)}/{r.need}건 · {left}건 남음
                    </small>
                  </>
                )}
              </span>
              {i === nextIdx && <span className="g-tag rr-next">다음 보상</span>}
            </li>
          )
        })}
      </ul>
    </section>
  )
}

/** 홈 게시판 버튼 그림: 로고처럼 겹친 카드 */
function BoardArt() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true">
      <rect x="8" y="3" width="16" height="9" rx="3" fill="#c0d0f8" />
      <rect x="6" y="6" width="20" height="11" rx="3.5" fill="#8caaf3" />
      <rect x="3.5" y="9.5" width="25" height="19" rx="4.5" fill="#4070e0" />
      <path d="M9 16h14M9 21.5h9" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  )
}

/** 기록 머리글 그림: 로고의 겹친 카드에 별 */
function GrowthArt() {
  return (
    <svg viewBox="0 0 66 60" aria-hidden="true">
      <rect x="16" y="3" width="34" height="20" rx="6" fill="#c0d0f8" />
      <rect x="12" y="8" width="42" height="24" rx="7" fill="#8caaf3" />
      <rect x="7" y="14" width="52" height="42" rx="9" fill="#4070e0" />
      <path d="M33 21l4.3 8.7 9.6 1.4-7 6.8 1.7 9.5-8.6-4.5-8.6 4.5 1.7-9.5-7-6.8 9.6-1.4z" fill="#fff" />
    </svg>
  )
}

export function Home({
  progress,
  setProgress,
  session,
  onStart,
  onPractice,
  onResume,
  onReset,
  onGift,
  newNotices,
  onBoard,
  section,
  onTab,
}: {
  progress: Progress
  setProgress: (p: Progress) => void
  session: Session | null
  onStart: (id: string) => void
  onPractice: (id: string, kind: PracticeKind) => void
  onResume: () => void
  onReset: () => void
  onGift: () => void
  newNotices: number
  onBoard: () => void
  section: 'home' | 'projects' | 'records'
  onTab: (t: 'projects' | 'records' | 'study') => void
}) {
  // 홈에서는 페이지를 끌어내릴 때 드러나는 바탕을 상단 바 색으로
  const [tab, setTab] = useState<1 | 2 | 3>(unlockedLevel(progress))
  // 난이도별 프로젝트 목록 페이지(한 페이지 5개). 난이도 탭마다 보던 페이지를 기억한다.
  const [pages, setPages] = useState<Record<number, number>>({ 1: 0, 2: 0, 3: 0 })
  const listTop = useRef<HTMLUListElement>(null)
  const [noteOf, setNoteOf] = useState<string | null>(null)
  const sheetNote = noteOf ? noteForProject(noteOf) : undefined
  const [moreRecent, setMoreRecent] = useState(false)
  // 기록을 통째로 바꾸면(불러오기·초기화) 칭호 카드를 새로 띄워, 불러온 칭호가 새로 받은 것처럼 보이지 않게 한다
  const [run, setRun] = useState(0)
  const replaced = (p: Progress) => {
    markTitlesSeen(p)
    setRun((n) => n + 1)
  }
  const unlocked = unlockedLevel(progress)
  const tCount = todayCount(progress)
  const goal = progress.dailyGoal
  const lvl = LEVELS[unlocked - 1]
  const nextL = LEVELS[unlocked]
  const nextNeed = nextL ? nextL.need - doneProjects(progress, unlocked).length : 0
  const sessionProject = session ? PROJECTS.find((p) => p.id === session.projectId) : null
  const recent = [
    ...progress.completions.map((c) => ({ ts: c.ts, c, x: null })),
    ...(progress.practices ?? []).map((x) => ({ ts: x.ts, c: null, x })),
  ]
    .sort((a, b) => b.ts - a.ts)
    .slice(0, RECENT.more)
  const doneIds = new Set(progress.completions.map((c) => c.projectId))
  const nextRec = [...PROJECTS].sort((a, b) => a.level - b.level).find((p) => p.level <= unlocked && !doneIds.has(p.id))

  /** 홈 상단과 기록 머리글에 같이 쓴다 */
  const nextStep = nextL ? `${nextL.name.split(' ')[0]}까지 ${lvl.diff} ${Math.max(0, nextNeed)}건` : '최고 직급'
  const streakDays = streak(progress)
  const xpPct = nextL ? Math.min(100, (doneProjects(progress, unlocked).length / nextL.need) * 100) : 100
  const mates = useMemo(() => matesOf(progress), [progress])
  const mateChars = useMemo(() => charsOf(mates), [mates])
  const lobby = SEAT_IDS.map((id, i) => ({ id, ...LOBBY_SEATS[i] }))
  const talkedFriends = SEAT_IDS.filter((id) => talkedToday(progress, id)).length
  const quests: { label: string; count: string; done: boolean; go?: () => void }[] = [
    { label: '출석하기', count: progress.attendance?.includes(today()) ? '1/1' : '0/1', done: !!progress.attendance?.includes(today()) },
    { label: `프로젝트 ${goal}건 완료`, count: `${Math.min(tCount, goal)}/${goal}`, done: tCount >= goal, go: () => (nextRec ? onStart(nextRec.id) : onTab('projects')) },
    { label: '동료와 이야기하기', count: `${talkedFriends}/${SEAT_IDS.length}`, done: talkedFriends >= SEAT_IDS.length, go: onGift },
  ]
  const questsDone = quests.filter((q) => q.done).length
  const mission = sessionProject ?? nextRec
  const gotMementos = earnedMementos(progress)
  /** 기록 띠의 세 자리: 얻은 기념품 중 목록 뒤쪽 3개, 남은 자리는 아직 못 얻은 것의 그림자 */
  const shelf = MEMENTOS.filter((m) => gotMementos.has(m.id)).slice(-3)
  const shadows = MEMENTOS.filter((m) => !gotMementos.has(m.id)).slice(0, 3 - shelf.length)

  return (
    <div className={`home g-page ${section}`}>
      {sheetNote && <NoteSheet note={sheetNote} onClose={() => setNoteOf(null)} />}
      {section === 'home' && (
        <>
      <header className="g-head hud">
        <button className="hud-me" onClick={() => onTab('records')} aria-label={`${lvl.name}, 학습 기록 보기`}>
          <span className="hud-avatar">
            <PixelArt name="i_laptop" />
          </span>
          <span className="hud-who">
            <b>
              {IS_TEST && <em className="test-badge">테스트</em>}
              {lvl.name}
            </b>
            <small>{nextStep}</small>
            <span className="hud-xp">
              <i style={{ width: `${xpPct}%` }} />
            </span>
          </span>
        </button>
        <button className="g-chip" onClick={() => onTab('records')} aria-label={`연속 학습 ${streakDays}일`}>
          <Flame className="hud-flame" />
          {streakDays}일
        </button>
        <CoinChip n={goldBalance(progress)} onClick={onGift} label={`보유 ${goldBalance(progress).toLocaleString('ko-KR')}골드, 사무실로 이동`} />
      </header>

      <section className="lobby">
        <div className="lobby-scene">
          <img src={loungeImg} alt="" className="lobby-bg" />
          {SEASON === 'christmas' && (
            <div className="lobby-xmas" aria-hidden="true">
              <img src={xmasDecor} alt="" className="lobby-bg" />
              <img src={xmasLightsA} alt="" className="lobby-bg lobby-led" />
              <img src={xmasLightsB} alt="" className="lobby-bg lobby-led b" />
              <div className="lobby-snow" />
            </div>
          )}
          <div className="lobby-shortcuts">
            <div className="lobby-goal" role="img" aria-label={`오늘의 목표 프로젝트 ${Math.min(tCount, goal)}/${goal}건`}>
              <span>오늘의 목표</span>
              <b>
                {Math.min(tCount, goal)}/{goal}
              </b>
              <i>
                <em style={{ width: `${Math.min(100, (tCount / goal) * 100)}%` }} />
              </i>
            </div>
          </div>
          <button type="button" className="ghost lobby-board" onClick={onBoard} aria-label={newNotices > 0 ? `게시판, 새 공지 ${newNotices}개` : '게시판'}>
            <BoardArt />
            <b>게시판</b>
            {newNotices > 0 && <em className="g-num" aria-hidden="true">{newNotices > 9 ? '9+' : newNotices}</em>}
          </button>
          {lobby.map((m) => (
            <button key={m.id} className="lobby-mate" style={{ left: `${m.x}%`, bottom: `${m.y}%`, zIndex: 30 - Math.round(m.y) }} onClick={onGift} aria-label={`${mateChars[m.id].name} — 사무실로 가기`}>
              <Sprite cfg={mateChars[m.id]} flip={m.flip} className="lobby-sprite" />
            </button>
          ))}
        </div>

        <div className="card mission">
          {mission ? (
            <>
              <div className="mission-head">
                <Face cfg={CHARS[mission.client]} />
                <div className="mission-text">
                  <small className="mission-kicker">
                    {sessionProject ? '진행 중인 의뢰' : '다음 의뢰'} · {LEVELS[mission.level - 1].name.split(' ')[0]}
                  </small>
                  <h2>{mission.title}</h2>
                  <p>의뢰처 {mission.org}</p>
                </div>
              </div>
              <ul className="tags" aria-label="핵심 개념">
                {mission.topics.slice(0, 3).map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
              <div className="mission-actions">
                {noteForProject(mission.id) && (
                  <button className="ghost mission-note" onClick={() => setNoteOf(mission.id)}>
                    개념 보기
                  </button>
                )}
                <button className="go" onClick={sessionProject ? onResume : () => onStart(mission.id)}>
                  {sessionProject ? '이어하기' : '프로젝트 시작'}
                </button>
              </div>
            </>
          ) : (
            <div className="mission-done">
              <h2>모든 의뢰를 마쳤어요</h2>
              <p>복습으로 별 3개에 도전해 보세요.</p>
              <button className="go" onClick={() => onTab('projects')}>
                프로젝트 목록
              </button>
            </div>
          )}
        </div>
      </section>

      <section className="card quests">
        <div className="card-head">
          <h2>오늘의 할 일</h2>
          <small className="muted">{questsDone}/{quests.length}</small>
        </div>
        <ul className="g-rows">
          {quests.map((q) => (
            <li key={q.label} className={`g-row ${q.done ? 'done' : ''}`}>
              <Check on={q.done} />
              <b className="g-row-text">{q.label}</b>
              <small className="q-count">{q.count}</small>
              {!q.done && q.go && (
                <button className="ghost small" onClick={q.go} aria-label={`${q.label} 하러 가기`}>
                  가기
                </button>
              )}
            </li>
          ))}
        </ul>
      </section>

      <div id="rank-rewards">
        <RankRewards progress={progress} onOpen={onGift} />
      </div>

      <section className="card">
        <div className="card-head">
          <h2>최근 7일</h2>
          <button className="ghost small" onClick={() => onTab('records')}>
            기록 보기
          </button>
        </div>
        <MiniWeek p={progress} />
      </section>
        </>
      )}

      {section === 'projects' && (
        <>
        <TopBar title="프로젝트">
          <CoinChip n={goldBalance(progress)} />
        </TopBar>
        <Strip className="pj-strip" style={{ backgroundImage: `url(${meetingImg})` }} mate={mateChars.lead} mateStyle={{ left: 28 }} say={<Cheer persona={mates.lead.persona} />} />
        <div className="g-tabs g-lift pj-tabs">
          {LEVELS.map((L) => {
            const total = PROJECTS.filter((p) => p.level === L.level).length
            const done = doneProjects(progress, L.level).length
            const locked = L.level > unlocked
            return (
              <button key={L.level} className={tab === L.level ? 'on' : ''} aria-pressed={tab === L.level} aria-label={`${L.diff}, ${total}개 중 ${done}개 완료${locked ? ', 잠김' : ''}`} onClick={() => setTab(L.level)}>
                <span>
                  {locked && <PixelArt name="i_lock" className="pj-lock" />}
                  {L.diff}
                  <small>
                    {done}/{total}
                  </small>
                </span>
                <span className="bar">
                  <i style={{ width: `${(done / total) * 100}%` }} />
                </span>
              </button>
            )
          })}
        </div>
        {tab > unlocked && (
          <p className="card locked-note">
            <PixelArt name="i_lock" className="pj-lock" />
            <span>
              {LEVELS[tab - 2].diff} 프로젝트를 {LEVELS[tab - 1].need}건 완료하면 "{LEVELS[tab - 1].name}"로 승급해 열려요.
            </span>
          </p>
        )}
        {(() => {
          const all = PROJECTS.filter((p) => p.level === tab)
          const pageCount = Math.max(1, Math.ceil(all.length / PAGE_SIZE))
          const page = Math.min(pages[tab] ?? 0, pageCount - 1)
          const go = (n: number) => {
            setPages((x) => ({ ...x, [tab]: n }))
            listTop.current?.scrollIntoView({ block: 'start', behavior: 'smooth' })
          }
          return (
            <>
        <ul className="plist" ref={listTop}>
          {all.slice(page * PAGE_SIZE, page * PAGE_SIZE + PAGE_SIZE).map((p) => {
            const stars = bestStars(progress, p.id)
            const locked = p.level > unlocked
            const doneToday = progress.completions.some((c) => c.projectId === p.id && c.date === today())
            const cleared = !locked && isCleared(progress, p.id)
            return (
              <li key={p.id} className={`card pcard ${cleared ? 'cleared' : ''} ${locked ? 'locked' : ''}`}>
                <button className="pitem" disabled={locked} onClick={() => onStart(p.id)}>
                  <span className="p-top">
                    <Face cfg={CHARS[p.client]} />
                    <span className="p-name">
                      <b>{p.title}</b>
                      <small>
                        {p.org} · {p.env}
                      </small>
                      {stars > 0 && <Stars n={stars} />}
                    </span>
                  </span>
                  <span className="p-sum">{p.summary}</span>
                  <span className="tags">
                    {p.topics.map((t) => (
                      <span key={t}>{t}</span>
                    ))}
                    {doneToday && <span className="tag-today">오늘 완료</span>}
                  </span>
                </button>
                {noteForProject(p.id) && (
                  <button className="ghost small note-chip" onClick={() => setNoteOf(p.id)} aria-label={`개념보기: ${noteForProject(p.id)!.title}`}>
                    개념
                  </button>
                )}
                {cleared && (
                  <div className="practice-row">
                    <span>다시 하기</span>
                    <button className="ghost small" onClick={() => onPractice(p.id, 'quiz')}>
                      퀴즈
                    </button>
                    <button className="ghost small" onClick={() => onPractice(p.id, 'design')}>
                      구성도
                    </button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
        {pageCount > 1 && (
          <div className="pager">
            <button className="pg-arrow" disabled={page === 0} onClick={() => go(page - 1)} aria-label="이전 페이지">
              <Icon name="back" />
            </button>
            {Array.from({ length: pageCount }, (_, i) => (
              <button key={i} className={`pg-num ${i === page ? 'on' : ''}`} aria-current={i === page ? 'page' : undefined} onClick={() => go(i)}>
                {i + 1}
              </button>
            ))}
            <button className="pg-arrow" disabled={page === pageCount - 1} onClick={() => go(page + 1)} aria-label="다음 페이지">
              <Icon name="right" />
            </button>
          </div>
        )}
            </>
          )
        })()}
        </>
      )}

      {section === 'records' && (
        <>
      <TopBar title="나의 성장 기록" sub={`${lvl.name} · ${nextL ? nextStep : '최고 직급이에요'}`}>
        <CoinChip n={goldBalance(progress)} />
      </TopBar>
      <Strip className="rc-strip" mate={mateChars.peer} flip mateStyle={{ right: 18 }} say={!!shelf.length && <Cheer persona={mates.peer.persona} />}>
        <i className="rc-shelf" />
        <span className="rc-growth">
          <GrowthArt />
        </span>
        {!shelf.length && <span className="rc-empty">첫 완료 기념품이 놓일 자리</span>}
        {[...shelf, ...shadows].map((m, i) => (
          <span key={m.id} className={`rc-item ${i < shelf.length ? '' : 'shadow'}`}>
            <ItemArt name={m.art} />
          </span>
        ))}
      </Strip>

      <TitleCard key={run} p={progress} />

      <section className="card g-sum" aria-label="학습 요약">
        <div>
          <b>{doneProjects(progress).length}</b>
          <small>완료 프로젝트</small>
        </div>
        <div>
          <b>{totalStars(progress)}</b>
          <small>모은 별</small>
        </div>
        <div>
          <b>{streakDays}일</b>
          <small>연속 학습</small>
        </div>
      </section>

      <section className="card cal-card">
        <div className="card-head">
          <h2>학습 달력</h2>
          <label className="goal">
            <span>하루 목표 {goal}건</span>
            <Icon name="down" size={16} />
            <select value={goal} onChange={(e) => setProgress({ ...progress, dailyGoal: Number(e.target.value) })}>
              {[1, 2, 3, 4, 5].map((n) => (
                <option key={n} value={n}>
                  {n}건
                </option>
              ))}
            </select>
          </label>
        </div>
        <Calendar p={progress} />
      </section>

      <section className="card log-card">
        <div className="card-head">
          <h2>최근 완료</h2>
          {recent.length > RECENT.short && (
            <button className="ghost small" aria-expanded={moreRecent} onClick={() => setMoreRecent((v) => !v)}>
              {moreRecent ? '접기' : '더 보기'}
            </button>
          )}
        </div>
        {recent.length === 0 && <p className="muted">아직 완료한 프로젝트가 없어요. 신입 프로젝트부터 시작해 보세요.</p>}
        <ul className="g-rows history">
          {recent.slice(0, moreRecent ? RECENT.more : RECENT.short).map(({ ts, c, x }) => {
            const p = PROJECTS.find((y) => y.id === (c ?? x)!.projectId)
            if (x)
              return (
                <li key={ts}>
                  <span className="h-date">{x.date.slice(5).replace('-', '.')}</span>
                  <span className="h-title">{p?.title}</span>
                  <span className="g-tag">{x.kind === 'quiz' ? '퀴즈만' : '구성도만'}</span>
                  {x.peeked && <span className="g-tag">해설 참고</span>}
                  {practiceGold(x) > 0 && <Price n={practiceGold(x)} sign="+" />}
                </li>
              )
            const cc = c!
            return (
              <li key={ts}>
                <span className="h-date">{cc.date.slice(5).replace('-', '.')}</span>
                <span className="h-title">{p?.title}</span>
                <Stars n={cc.stars} />
                {cc.peeked && <span className="g-tag">해설 참고</span>}
                {!cc.counted && <span className="g-tag">같은 날 반복</span>}
                {cc.counted && cc.review && <span className="g-tag">복습</span>}
                {completionGold(cc) > 0 && <Price n={completionGold(cc)} sign="+" />}
              </li>
            )
          })}
        </ul>
      </section>

      <DataCard
        progress={progress}
        setProgress={setProgress}
        onRestore={(p) => {
          replaced(p)
          setProgress(p)
        }}
        onReset={() => {
          replaced(emptyProgress())
          onReset()
          setTab(1)
        }}
      />
      <footer className="foot">학습용 시나리오이며 실제 서비스 가격·할당량은 AWS 문서를 확인하세요.</footer>
        </>
      )}
    </div>
  )
}
