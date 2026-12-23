import { IS_TEST } from '../env'
import { AccountCard } from './Account'
import { fetchRanking, useCloud } from '../cloud'
import { CATEGORIES } from '../data/ranking'
import { useEffect, useMemo, useRef, useState } from 'react'
import { NoteSheet } from './Study'
import { noteForProject } from '../data/notes'
import { LEVELS, PROJECTS } from '../data/projects'
import { CHARS } from '../data/characters'
import { charsOf, SEAT_IDS } from '../data/mates'
import { Sprite } from './Sprite'
import { GOLD } from '../data/rewards'
import noticeArt from '../assets/nav/notice.png'
import rankArt from '../assets/nav/rank.png'
import { ItemArt, PixelArt } from './Office'
import { ProfileAvatar } from './AnimalAvatar'
import { ConfirmDialog } from './ConfirmDialog'
import { ProfileEditor } from './ProfileEditor'
import loungeImg from '../assets/lounge.webp'
import xmasDecor from '../assets/xmas/decor.png'
import xmasLightsA from '../assets/xmas/lights-a.png'
import xmasLightsB from '../assets/xmas/lights-b.png'
import { SEASON } from '../data/season'
import { inExpoApp, IS_APP, shareBackupInApp } from '../env'
import { memento } from '../data/office'
import { hasICloud, icloudAuto, icloudError, icloudInfo, icloudLoad, icloudSave, setICloudAuto } from '../icloud'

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
  exportJson,
  importJson,
  streak,
  studyDays,
  today,
  todayCount,
  unlockedLevel,
  ownedTitles,
  type Progress,
  type Session,
  matesOf,
  talkedToday,
} from '../store'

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

function LevelBars({ progress }: { progress: Progress }) {
  return (
    <div className="level-bars">
      {LEVELS.map((L) => {
        const n = PROJECTS.filter((p) => p.level === L.level).length
        const d = doneProjects(progress, L.level).length
        return (
          <div key={L.level} className="lb">
            <small>{L.name}</small>
            <div className="bar thin">
              <i style={{ width: `${(d / n) * 100}%` }} />
            </div>
            <small>
              {d}/{n}
            </small>
          </div>
        )
      })}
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
      <ul>
        {rows.map((r, i) => {
          const m = memento(r.m)!
          const got = earned.has(r.m)
          const left = Math.max(0, r.need - r.cur)
          return (
            <li key={r.m} className={`${got ? 'got' : ''} ${i === nextIdx ? 'next' : ''}`}>
              <span className="rr-art">
                <ItemArt name={m.art} />
              </span>
              <span className="rr-text">
                <small>{r.title}</small>
                <b>{m.name}</b>
                {got ? (
                  <small className="rr-ok">✓ 받았어요</small>
                ) : (
                  <>
                    <div className="bar thin">
                      <i style={{ width: `${Math.min(100, (r.cur / r.need) * 100)}%` }} />
                    </div>
                    <small>
                      {r.unit} {Math.min(r.cur, r.need)}/{r.need}건 · {left}건 남음
                    </small>
                  </>
                )}
              </span>
              {i === nextIdx && <span className="rr-next">다음 보상</span>}
            </li>
          )
        })}
      </ul>
    </section>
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
  onNotices,
  onRanking,
  onBoard,
  section,
  onTab,
}: {
  progress: Progress
  setProgress: (p: Progress, opts?: { replace?: boolean }) => void
  session: Session | null
  onStart: (id: string) => void
  onPractice: (id: string, kind: PracticeKind) => void
  onResume: () => void
  onReset: () => void
  onGift: () => void
  newNotices: number
  onNotices?: () => void
  onRanking: () => void
  onBoard: () => void
  section: 'home' | 'projects' | 'records'
  onTab: (t: 'projects' | 'records' | 'study') => void
}) {
  const cloud = useCloud()
  // 라운지 랭킹 블록에 보여 줄 내 순위(로그인했을 때만, 홈을 열 때 한 번)
  const [myRank, setMyRank] = useState<string | null>(null)
  useEffect(() => {
    if (section !== 'home' || !cloud.signedIn) return setMyRank(null)
    let live = true
    fetchRanking()
      .then((rows) => {
        const me = rows.find((r) => r.is_me)
        if (!live || !me) return
        const c = CATEGORIES[0]
        const better = rows.filter((r) => r[c.id] > me[c.id]).length
        setMyRank(me[c.id] > 0 ? `${c.name} ${better + 1}위` : `${rows.length}명 참여 중`)
      })
      .catch(() => {})
    return () => {
      live = false
    }
  }, [section, cloud.signedIn])
  // 홈에서는 페이지를 끌어내릴 때 드러나는 바탕을 상단 바 색으로
  useEffect(() => {
    document.documentElement.classList.toggle('home-dark', section === 'home')
    return () => document.documentElement.classList.remove('home-dark')
  }, [section])
  const [tab, setTab] = useState<1 | 2 | 3>(unlockedLevel(progress))
  // 난이도별 프로젝트 목록 페이지(한 페이지 5개). 난이도 탭마다 보던 페이지를 기억한다.
  const [pages, setPages] = useState<Record<number, number>>({ 1: 0, 2: 0, 3: 0 })
  const listTop = useRef<HTMLUListElement>(null)
  const [noteOf, setNoteOf] = useState<string | null>(null)
  const sheetNote = noteOf ? noteForProject(noteOf) : undefined
  const [showBackup, setShowBackup] = useState(false)
  const [msg, setMsg] = useState<string | null>(null)
  const [accountMsg, setAccountMsg] = useState<string | null>(null)
  const [editProfile, setEditProfile] = useState(false)
  const [askReset, setAskReset] = useState(false)
  // 백업 확인 창: 물어본 때의 계정(uid)과 불러올 기록을 담아 두고, 그사이 계정이 바뀌면 취소한다
  const [askBackup, setAskBackup] = useState<({ kind: 'restore'; p: Progress } | { kind: 'save' | 'auto' }) & { uid?: string } | null>(null)
  if (askBackup && askBackup.uid !== cloud.userId) setAskBackup(null)
  const fileRef = useRef<HTMLInputElement>(null)
  // iCloud 백업(아이폰 앱에서만): 'off' = iCloud를 쓸 수 없음, at = iCloud에 있는 백업 시각(null이면 없음)
  const icloudOn = hasICloud()
  const [ic, setIc] = useState<{ at: number | null } | 'loading' | 'off'>('loading')
  const [icBusy, setIcBusy] = useState(false)
  const [icAuto, setIcAuto] = useState(icloudAuto)
  useEffect(() => {
    if (!showBackup || !icloudOn) return
    let live = true
    void icloudInfo().then((r) => live && setIc(r.ok ? { at: r.at ?? null } : 'off'))
    return () => {
      live = false
    }
  }, [showBackup, icloudOn])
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
    .slice(0, 8)
  const doneIds = new Set(progress.completions.map((c) => c.projectId))
  const nextRec = [...PROJECTS].sort((a, b) => a.level - b.level).find((p) => p.level <= unlocked && !doneIds.has(p.id))

  const download = async () => {
    if (inExpoApp()) {
      if (await shareBackupInApp(`stacktory-backup-${today()}.json`, exportJson(progress))) {
        setProgress({ ...progress, lastBackup: Date.now() })
        setMsg('백업 공유 창을 열었어요. "파일에 저장"을 고르면 보관돼요.')
      } else setMsg('파일로 내보내지 못했어요. "백업 내용 복사"를 이용해 주세요.')
      return
    }
    const blob = new Blob([exportJson(progress)], { type: 'application/json' })
    if (IS_APP) {
      // 아이폰 앱 안에서는 내려받기가 없어 공유 창으로 저장한다
      try {
        await navigator.share({ files: [new File([blob], `stacktory-backup-${today()}.json`, { type: 'application/json' })] })
        setProgress({ ...progress, lastBackup: Date.now() })
        setMsg('백업 파일을 내보냈어요.')
      } catch (e) {
        if ((e as Error).name !== 'AbortError') setMsg('파일로 내보내지 못했어요. "백업 내용 복사"를 이용해 주세요.')
      }
      return
    }
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = `stacktory-backup-${today()}.json`
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 2000)
    setProgress({ ...progress, lastBackup: Date.now() })
    setMsg('백업 파일을 내려받았어요. 아이폰은 "파일" 앱의 다운로드 폴더에 저장돼요.')
  }
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(exportJson(progress))
      setProgress({ ...progress, lastBackup: Date.now() })
      setMsg('백업 내용을 복사했어요. 메모 앱 등에 붙여 넣어 보관하세요.')
    } catch {
      setMsg('복사하지 못했어요. 파일 내려받기를 이용해 주세요.')
    }
  }
  const restore = (text: string) => {
    const p = importJson(text)
    if (!p) return setMsg('백업 형식이 올바르지 않아요.')
    setAskBackup({ kind: 'restore', p, uid: cloud.userId })
  }

  const fmtAt = (t: number) => new Date(t).toLocaleString('ko-KR', { month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  const icAt = typeof ic === 'object' ? ic.at : null
  const icSave = async () => {
    setIcBusy(true)
    const r = await icloudSave(exportJson(progress))
    setIcBusy(false)
    if (!r.ok) {
      setMsg(icloudError(r))
      return false
    }
    setIc({ at: r.at ?? Date.now() })
    setProgress({ ...progress, lastBackup: Date.now() })
    setMsg('iCloud에 백업했어요. 같은 Apple ID로 로그인한 아이폰에서 불러올 수 있어요.')
    return true
  }
  const icLoad = async () => {
    setIcBusy(true)
    const r = await icloudLoad()
    setIcBusy(false)
    if (!r.ok) return setMsg(icloudError(r))
    if (!r.text) return setMsg('아직 iCloud에 백업이 없어요.')
    restore(r.text)
  }
  const toggleAuto = async (on: boolean) => {
    if (on && !(await icSave())) return
    setICloudAuto(on)
    setIcAuto(on)
    if (on) setMsg('자동 백업을 켰어요. 기록이 바뀌면 잠시 뒤 iCloud에 저장돼요.')
  }

  const streakDays = streak(progress)
  const xpPct = nextL ? Math.min(100, (doneProjects(progress, unlocked).length / nextL.need) * 100) : 100
  const mateChars = useMemo(() => charsOf(matesOf(progress)), [progress])
  const lobby = SEAT_IDS.map((id, i) => ({ id, ...LOBBY_SEATS[i] }))
  const talkedFriends = SEAT_IDS.filter((id) => talkedToday(progress, id)).length
  const quests: { label: string; count: string; done: boolean; go?: () => void }[] = [
    { label: '출석하기', count: progress.attendance?.includes(today()) ? '1/1' : '0/1', done: !!progress.attendance?.includes(today()) },
    { label: `프로젝트 ${goal}건 완료`, count: `${Math.min(tCount, goal)}/${goal}`, done: tCount >= goal, go: () => (nextRec ? onStart(nextRec.id) : onTab('projects')) },
    { label: '동료와 이야기하기', count: `${talkedFriends}/${SEAT_IDS.length}`, done: talkedFriends >= SEAT_IDS.length, go: onGift },
  ]
  const questsDone = quests.filter((q) => q.done).length
  const mission = sessionProject ?? nextRec

  const daysSinceBackup = progress.lastBackup ? Math.floor((Date.now() - progress.lastBackup) / 86400000) : null

  return (
    <div className="home">
      {sheetNote && <NoteSheet note={sheetNote} onClose={() => setNoteOf(null)} />}
      {editProfile && cloud.signedIn && (
        <ProfileEditor
          initial={{ nickname: cloud.nickname ?? '', avatar: cloud.avatar, title: cloud.title, status: cloud.status }}
          seed={cloud.userId}
          owned={ownedTitles(progress)}
          onClose={() => setEditProfile(false)}
          onSaved={() => setEditProfile(false)}
        />
      )}
      {section === 'home' && (
        <>
      <header className="hud">
        <button className="hud-me" onClick={() => (cloud.signedIn ? setEditProfile(true) : onTab('records'))} aria-label={cloud.signedIn ? '프로필 설정' : '로그인하러 가기'}>
          <span className={`hud-avatar ${cloud.signedIn ? 'pet' : ''}`}>{cloud.signedIn ? <ProfileAvatar name={cloud.avatar} seed={cloud.userId} /> : <PixelArt name="i_laptop" />}</span>
          <span className="hud-who">
            <b>
              {IS_TEST && <em className="test-badge">테스트</em>}
              {cloud.signedIn ? cloud.nickname ?? cloud.username : lvl.name}
            </b>
            <span className="hud-xp">
              <i style={{ width: `${xpPct}%` }} />
              <small>{nextL ? `${nextL.name.split(' ')[0]}까지 ${lvl.diff} ${Math.max(0, nextNeed)}건` : '최고 직급'}</small>
            </span>
          </span>
        </button>
        <button className="hud-chip" onClick={() => onTab('records')} aria-label={`연속 학습 ${streakDays}일`}>
          <span aria-hidden>🔥</span>
          {streakDays}일
        </button>
        <button className="hud-chip gold" onClick={onGift} aria-label="보유 골드, 사무실로 이동">
          <PixelArt name="i_coin" className="hud-coin" />
          {goldBalance(progress).toLocaleString('ko-KR')}
        </button>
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
            <div className="lobby-goal" aria-label={`오늘의 목표 프로젝트 ${Math.min(tCount, goal)}/${goal}건`}>
              <span>오늘의 목표</span>
              <b>
                {Math.min(tCount, goal)}/{goal}
              </b>
              <i>
                <em style={{ width: `${Math.min(100, (tCount / goal) * 100)}%` }} />
              </i>
            </div>
            {onNotices && (
              <button type="button" className="lobby-news" onClick={onNotices} aria-label={newNotices > 0 ? `공지사항, 새 공지 ${newNotices}개` : '공지사항'}>
                <img src={noticeArt} alt="" draggable={false} />
                <b>공지사항</b>
                {newNotices > 0 && <em aria-hidden="true">{newNotices > 9 ? '9+' : newNotices}</em>}
              </button>
            )}
          </div>
          <button className="lobby-rank" onClick={onRanking}>
            <img src={rankArt} alt="" className="lobby-rank-art" draggable={false} />
            <span>
              <b>랭킹</b>
              <small>{cloud.signedIn ? myRank ?? '내 순위 보기' : '참여자 순위'}</small>
            </span>
          </button>
          <button className="lobby-inquiry" onClick={onBoard}>
            <span className="ib-mini-note" aria-hidden>✎</span>
            <span><b>문의 게시판</b></span>
          </button>
          {lobby.map((m) => (
            <button key={m.id} className="lobby-mate" style={{ left: `${m.x}%`, bottom: `${m.y}%`, zIndex: 30 - Math.round(m.y) }} onClick={onGift} aria-label={`${mateChars[m.id].name} — 사무실로 가기`}>
              <Sprite cfg={mateChars[m.id]} flip={m.flip} className="lobby-sprite" />
            </button>
          ))}
        </div>

        <div className="mission">
          {mission ? (
            <>
              <div className="mission-head">
                <span className="mission-client">
                  <Sprite cfg={CHARS[mission.client]} talking={false} className="mission-client-sprite" />
                </span>
                <div className="mission-text">
                  <small className="mission-kicker">
                    {sessionProject ? '진행 중인 의뢰' : '다음 의뢰'} · {LEVELS[mission.level - 1].name.split(' ')[0]}
                  </small>
                  <h2>{mission.title}</h2>
                  <p>의뢰처 {mission.org}</p>
                </div>
              </div>
              <ul className="mission-tags" aria-label="핵심 개념">
                {mission.topics.slice(0, 3).map((t) => (
                  <li key={t}>{t}</li>
                ))}
              </ul>
              <div className="mission-actions">
                {noteForProject(mission.id) && (
                  <button className="mission-note" onClick={() => setNoteOf(mission.id)}>
                    개념 보기
                  </button>
                )}
                <button className="play-btn" onClick={sessionProject ? onResume : () => onStart(mission.id)}>
                  {sessionProject ? '이어하기' : '프로젝트 시작'}
                </button>
              </div>
            </>
          ) : (
            <div className="mission-done">
              <h2>모든 의뢰를 마쳤어요</h2>
              <p>복습으로 별 3개에 도전해 보세요.</p>
              <button className="play-btn" onClick={() => onTab('projects')}>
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
        <ul>
          {quests.map((q) => (
            <li key={q.label} className={q.done ? 'done' : ''}>
              <span className="q-check" aria-hidden>
                {q.done ? '✓' : ''}
              </span>
              <span className="q-label">{q.label}</span>
              <small className="q-count">{q.count}</small>
              {!q.done && q.go && (
                <button className="ghost small" onClick={q.go}>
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
      <section className="card">
        <div className="card-head">
          <h2>프로젝트</h2>
          <div className="tabs">
            {LEVELS.map((L) => (
              <button key={L.level} className={tab === L.level ? 'on' : ''} onClick={() => setTab(L.level)}>
                {L.level > unlocked ? '🔒 ' : ''}
                {L.diff}
              </button>
            ))}
          </div>
        </div>
        <LevelBars progress={progress} />
        {tab > unlocked && (
          <p className="locked-note">
            🔒 {LEVELS[tab - 2].diff} 프로젝트를 {LEVELS[tab - 1].need}건 완료하면 "{LEVELS[tab - 1].name}"로 승급해 열려요.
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
              <li key={p.id} className={cleared ? 'cleared' : ''}>
                <button className="pitem" disabled={locked} onClick={() => onStart(p.id)}>
                  <div className="p-top">
                    <span className="p-ava">
                      <Sprite cfg={CHARS[p.client]} className="p-ava-spr" />
                    </span>
                    <b>{p.title}</b>
                    <span className="stars">{stars ? '★'.repeat(stars) + '☆'.repeat(3 - stars) : ''}</span>
                  </div>
                  <small className="muted">
                    {p.org} · {p.env}
                  </small>
                  <p>{p.summary}</p>
                  <div className="tags">
                    {p.topics.map((t) => (
                      <span key={t}>{t}</span>
                    ))}
                    {doneToday && <span className="tag-today">오늘 완료</span>}
                  </div>
                </button>
                {noteForProject(p.id) && (
                  <button className="note-chip" onClick={() => setNoteOf(p.id)} aria-label={`개념보기: ${noteForProject(p.id)!.title}`}>
                    <span>📘</span>
                    <small>개념보기</small>
                  </button>
                )}
                {cleared && (
                  <div className="practice-row">
                    <span>다시 하기</span>
                    <button onClick={() => onPractice(p.id, 'quiz')}>🧠 퀴즈</button>
                    <button onClick={() => onPractice(p.id, 'design')}>🧩 구성도</button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
        {pageCount > 1 && (
          <div className="pager">
            <button className="pg-arrow" disabled={page === 0} onClick={() => go(page - 1)} aria-label="이전 페이지">
              ‹
            </button>
            {Array.from({ length: pageCount }, (_, i) => (
              <button key={i} className={`pg-num ${i === page ? 'on' : ''}`} onClick={() => go(i)}>
                {i + 1}
              </button>
            ))}
            <button className="pg-arrow" disabled={page === pageCount - 1} onClick={() => go(page + 1)} aria-label="다음 페이지">
              ›
            </button>
          </div>
        )}
            </>
          )
        })()}
      </section>

      )}

      {section === 'records' && (
        <>
      <AccountCard onMessage={setAccountMsg} progress={progress} />
      {accountMsg && <p className="ok-note account-msg">{accountMsg}</p>}
      <section className="card cal-card">
        <h2>학습 달력</h2>
        <Calendar p={progress} />
      </section>

      <section className="card log-card">
        <h2>최근 완료 내역</h2>
        {recent.length === 0 && <p className="muted">아직 완료한 프로젝트가 없어요. 신입 프로젝트부터 시작해 보세요.</p>}
        <ul className="history">
          {recent.map(({ ts, c, x }) => {
            const p = PROJECTS.find((y) => y.id === (c ?? x)!.projectId)
            if (x)
              return (
                <li key={ts}>
                  <span className="h-date">{x.date.slice(5).replace('-', '.')}</span>
                  <span className="h-title">{p?.title}</span>
                  <span className="pill tiny">{x.kind === 'quiz' ? '퀴즈만' : '구성도만'}</span>
                  {x.peeked && <span className="pill warn tiny">해설 참고</span>}
                  {practiceGold(x) > 0 && <span className="h-gold">+{practiceGold(x)}{GOLD}</span>}
                </li>
              )
            const cc = c!
            return (
              <li key={ts}>
                <span className="h-date">{cc.date.slice(5).replace('-', '.')}</span>
                <span className="h-title">{p?.title}</span>
                <span className="stars">{'★'.repeat(cc.stars)}</span>
                {cc.peeked && <span className="pill warn tiny">해설 참고</span>}
                {!cc.counted && <span className="pill tiny">같은 날 반복</span>}
                {cc.counted && cc.review && <span className="pill tiny">복습</span>}
                {completionGold(cc) > 0 && <span className="h-gold">+{completionGold(cc)}{GOLD}</span>}
              </li>
            )
          })}
        </ul>
      </section>

      <section className="card">
        <div className="card-head">
          <h2>설정 · 백업</h2>
          <button className="ghost small" onClick={() => setShowBackup((v) => !v)}>
            {showBackup ? '닫기' : '열기'}
          </button>
        </div>
        {!cloud.signedIn && !(icloudOn && icAuto) && (daysSinceBackup === null || daysSinceBackup >= 7) ? (
          <p className="warn-note">
            {daysSinceBackup === null ? '아직 백업한 적이 없어요.' : `마지막 백업이 ${daysSinceBackup}일 전이에요.`} 기록은 이 기기의 브라우저에만 저장돼요.
          </p>
        ) : null}
        {showBackup && (
          <div className="backup">
            <label className="goal">
              하루 목표
              <select value={goal} onChange={(e) => setProgress({ ...progress, dailyGoal: Number(e.target.value) })}>
                {[1, 2, 3, 4, 5].map((n) => (
                  <option key={n} value={n}>
                    {n}건
                  </option>
                ))}
              </select>
            </label>
            {icloudOn && (
              <div className="bk-group">
                <h3>☁️ iCloud 백업</h3>
                <p className="bk-sub">
                  {ic === 'loading'
                    ? 'iCloud를 확인하고 있어요…'
                    : ic === 'off'
                      ? 'iCloud를 쓸 수 없어요. 아이폰 설정 → 내 이름 → iCloud에서 iCloud Drive를 켜 주세요.'
                      : ic.at
                        ? `마지막 iCloud 백업: ${fmtAt(ic.at)}`
                        : '아직 iCloud에 백업하지 않았어요. 새 아이폰에서도 같은 Apple ID면 불러올 수 있어요.'}
                </p>
                <div className="row-wrap">
                  <button disabled={icBusy || ic === 'off' || ic === 'loading'} onClick={() => (icAt ? setAskBackup({ kind: 'save', uid: cloud.userId }) : void icSave())}>
                    ☁️ iCloud에 백업
                  </button>
                  <button disabled={icBusy || ic === 'off' || ic === 'loading' || !icAt} onClick={() => void icLoad()}>
                    📥 iCloud에서 불러오기
                  </button>
                </div>
                <label className="bk-auto">
                  <input type="checkbox" checked={icAuto} disabled={icBusy || ic === 'off' || ic === 'loading'} onChange={(e) => (e.target.checked && icAt ? setAskBackup({ kind: 'auto', uid: cloud.userId }) : void toggleAuto(e.target.checked))} />
                  기록이 바뀌면 iCloud에 자동으로 백업
                </label>
              </div>
            )}
            <div className="bk-group">
              <h3>📄 파일 백업</h3>
              <p className="bk-sub">파일로 보관해 두면 어떤 기기·브라우저에서도 복원할 수 있어요.</p>
              <div className="row-wrap">
                <button onClick={download}>⬇ 백업 파일 내려받기</button>
                <button onClick={() => fileRef.current?.click()}>⬆ 파일에서 복원</button>
              </div>
              <div className="row-wrap">
                <button onClick={copy}>📋 백업 내용 복사</button>
                <button
                  onClick={() => {
                    const t = prompt('복사해 둔 백업 내용을 붙여 넣으세요.')
                    if (t) restore(t)
                  }}
                >
                  📥 붙여 넣어 복원
                </button>
              </div>
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={async (e) => {
                const f = e.target.files?.[0]
                if (f) restore(await f.text())
                e.target.value = ''
              }}
            />
            <div className="reset-box">
              {!askReset ? (
                <button className="danger" onClick={() => setAskReset(true)}>
                  🗑 학습 기록 초기화
                </button>
              ) : (
                <div className="reset-confirm">
                  <b>모든 학습 기록을 지울까요?</b>
                  <p>
                    완료 내역 {progress.completions.length}건, 별점, 학습 달력, 승급 상태, 진행 중인 프로젝트가 모두 지워지고 되돌릴 수 없어요. 하루 목표 설정은 유지돼요. 필요하면 먼저 백업하세요.
                  </p>
                  <div className="row-wrap">
                    <button onClick={() => setAskReset(false)}>취소</button>
                    <button
                      className="danger"
                      onClick={() => {
                        onReset()
                        setAskReset(false)
                        setTab(1)
                        setMsg('학습 기록을 초기화했어요.')
                      }}
                    >
                      초기화
                    </button>
                  </div>
                </div>
              )}
            </div>
            <ul className="notes">
              {cloud.signedIn ? (
                <>
                  <li>기록은 이 기기와 로그인한 계정에 함께 저장돼요. 바뀐 기록은 몇 초 뒤 계정에 자동으로 올라가요.</li>
                  <li>홈 화면 아이콘을 삭제해도 다시 로그인하면 기록을 불러올 수 있어요. 인터넷이 끊긴 채 바꾼 기록은 연결된 뒤에 올라가니, 그 전에 삭제하면 그 부분은 사라질 수 있어요.</li>
                  <li>Safari와 홈 화면 앱은 저장소가 따로지만, 같은 계정으로 로그인하면 기록이 이어져요.</li>
                  <li>로그아웃하면 이 기기의 기록은 처음 상태로 비워져요. 기록은 계정에 남아 있어서 다시 로그인하면 불러와요.</li>
                  {icloudOn && <li>iCloud 백업은 이 앱 전용 iCloud 공간에 저장돼요. 계정과 별개로 한 번 더 보관해 두는 용도예요.</li>}
                </>
              ) : (
                <>
                  <li>기록은 이 기기·이 브라우저의 저장소(localStorage)에만 저장돼요.</li>
                  <li>홈 화면 아이콘을 삭제하면 기록도 함께 지워져요. 삭제 전에 꼭 백업하거나 로그인해 두세요. 로그인하면 아이콘을 지워도 기록이 계정에 남아요.</li>
                  <li>로그인하지 않고 쌓은 기록도 가입하거나 로그인하면 그 계정에 저장돼요.</li>
                  <li>Safari에서 바로 쓰는 것과 홈 화면 앱은 저장소가 따로예요. 홈 화면 앱으로 쓰는 것을 권장해요.</li>
                  {icloudOn && <li>iCloud 백업은 이 앱 전용 iCloud 공간에 저장돼요. 앱을 지웠다 다시 깔거나 새 아이폰으로 바꿔도 같은 Apple ID면 불러올 수 있어요.</li>}
                </>
              )}
            </ul>
          </div>
        )}
        {msg && <p className="ok-note">{msg}</p>}
      </section>
      <footer className="foot">학습용 시나리오이며 실제 서비스 가격·할당량은 AWS 문서를 확인하세요.</footer>
        </>
      )}
      {askBackup?.kind === 'restore' && (
        <ConfirmDialog
          title={`완료 기록 ${askBackup.p.completions.length}건으로 덮어쓸까요?`}
          stay="취소"
          leave="덮어쓰기"
          onStay={() => setAskBackup(null)}
          onLeave={() => {
            setAskBackup(null)
            setProgress(askBackup.p, { replace: true })
            setMsg('복원했어요.')
          }}
        >
          지금 기록은 사라져요.
        </ConfirmDialog>
      )}
      {askBackup?.kind === 'save' && (
        <ConfirmDialog
          title="iCloud 백업을 지금 기록으로 바꿀까요?"
          stay="취소"
          leave="바꾸기"
          onStay={() => setAskBackup(null)}
          onLeave={() => {
            setAskBackup(null)
            void icSave()
          }}
        >
          {icAt && `${fmtAt(icAt)} 백업 → 지금 완료 ${progress.completions.length}건`}
        </ConfirmDialog>
      )}
      {askBackup?.kind === 'auto' && (
        <ConfirmDialog
          title="자동 백업을 켤까요?"
          stay="취소"
          leave="켜기"
          onStay={() => setAskBackup(null)}
          onLeave={() => {
            setAskBackup(null)
            void toggleAuto(true)
          }}
        >
          다른 기기의 기록이 있다면 먼저 불러오세요.
        </ConfirmDialog>
      )}
    </div>
  )
}
