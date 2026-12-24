import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Home } from './components/Home'
import { Play } from './components/Play'
import { Sprite } from './components/Sprite'
import { Office } from './components/Office'
// 하단 메뉴 아이콘: scripts/nav-icons.ts가 만든 그림
import navHome from './assets/nav/home.png'
import navOffice from './assets/nav/office.png'
import navProjects from './assets/nav/projects.png'
import navRecords from './assets/nav/records.png'
import navStudy from './assets/nav/study.png'
import { CharsContext } from './components/chars'
import { ConfirmDialog } from './components/ConfirmDialog'
import { Study } from './components/Study'
import { InquiryBoard } from './components/InquiryBoard'
import { Notices } from './components/Notices'
import { refreshNotices, useNotices } from './notices'
import { castProject } from './data/cast'
import { ATTEND_GOLD, GOLD, PRACTICE_RATE } from './data/rewards'
import { PROJECTS, LEVELS } from './data/projects'
import { titleNews as newsText, titleOf } from './data/titles'
import { TitleBadge } from './components/TitleBadge'
import { startTitlesSeen } from './titlesSeen'
import { CHARS } from './data/characters'
import { charsOf } from './data/mates'
import { KEY_PREFIX } from './env'
import { applyUpdate, checkUpdate, retireMessageWorker } from './update'
import { hasICloud, icloudAuto, icloudSave } from './icloud'
import {
  checkIn,
  exportJson,
  completionGold,
  goldBalance,
  loadProgress,
  loadSession,
  newTitles,
  titleGold,
  recordCompletion,
  recordPractice,
  practiceGold,
  practicePays,
  saveProgress,
  saveSession,
  todayCount,
  unlockedLevel,
  type Completion,
  type Practice,
  type PracticeKind,
  type Progress,
  type Session,
  matesOf,
  emptyProgress,
} from './store'

type Tab = 'home' | 'projects' | 'study' | 'office' | 'records'

type View =
  | { v: 'home' }
  | { v: 'play'; id: string; resume?: Session | null; only?: PracticeKind }
  | { v: 'practiceResult'; id: string; x: Practice; newTitles: string[] }
  | { v: 'result'; id: string; c: Completion; levelUp: number | null; newTitles: string[] }
  | { v: 'notices' }
  | { v: 'board' }

/** 결과 화면의 새 칭호: 배지, 이름, 칭호마다 받은 금액 */
function NewTitles({ ids }: { ids: string[] }) {
  const list = ids.flatMap((id) => titleOf(id) ?? [])
  if (!list.length) return null
  return (
    <div className="levelup tl-got">
      <small>새 칭호 획득</small>
      {list.map((t) => (
        <span key={t.id}>
          <TitleBadge t={t} got />
          <b>{t.name}</b>
          <em>
            +{t.gold}
            {GOLD}
          </em>
        </span>
      ))}
    </div>
  )
}

export default function App() {
  const [progress, setP] = useState<Progress>(() => {
    const p = loadProgress()
    startTitlesSeen(p) // 오늘 출석을 더하기 전에
    return p
  })
  const [session, setSession] = useState<Session | null>(loadSession)
  // 그만두기 → 처음부터 다시 할 때 Play를 새로 띄우기 위한 번호
  const [playRun, setPlayRun] = useState(0)
  const [view, setView] = useState<View>({ v: 'home' })
  // 다른 프로젝트가 진행 중일 때 새로 시작할지 묻는 창: id = 시작할 프로젝트, from = 버릴 프로젝트
  const [askStart, setAskStart] = useState<{ id: string; from: string } | null>(null)
  // 문제 해설에서 연 문제 문의. 풀던 화면은 그대로 둔 채 가리기만 하고, 닫으면 보던 자리로 돌아간다
  const [report, setReport] = useState<string | null>(null)
  const playY = useRef<number | null>(null)
  useLayoutEffect(() => {
    if (report !== null || playY.current === null) return
    window.scrollTo(0, playY.current)
    playY.current = null
  }, [report])
  const notices = useNotices()
  // 공지사항: 앱을 열 때, 다시 화면에 돌아올 때 새로 불러온다
  useEffect(() => {
    const refresh = () => {
      if (document.visibilityState === 'visible') void refreshNotices()
    }
    refresh()
    document.addEventListener('visibilitychange', refresh)
    return () => document.removeEventListener('visibilitychange', refresh)
  }, [])
  useEffect(() => {
    void retireMessageWorker()
  }, [])
  const [notice, setNotice] = useState<string | null>(null)
  // 새 기능 공지(사무실 꾸미기 개편): 아래 메뉴 '사무실' 위에 말풍선으로 띄운다. 닫거나 누르면 이 기기에서는 다시 안 보임
  // 공지 내용을 바꿀 때는 키도 바꿔서, 예전 공지를 닫은 사람에게도 보이게 한다
  const NOTICE_KEY = KEY_PREFIX + 'cloud-quest-notice-mates-2026-12'
  const [newsOpen, setNewsOpen] = useState(() => {
    try {
      return localStorage.getItem(NOTICE_KEY) !== '1'
    } catch {
      return true
    }
  })
  const closeNotice = () => {
    setNewsOpen(false)
    try {
      localStorage.setItem(NOTICE_KEY, '1')
    } catch {
      /* noop */
    }
  }
  const [tab, setTab] = useState<Tab>('home')
  const goTab = (t: Tab) => {
    setTab(t)
    setView({ v: 'home' })
    window.scrollTo(0, 0)
  }

  /** 기록 저장(이 기기에만) */
  const setProgress = (p: Progress) => {
    setP(p)
    saveProgress(p)
  }

  /** 결과 화면을 거치지 않고 새로 받은 칭호를 알리는 글(없으면 빈 글) */
  const titleNews = (before: Progress, after: Progress) => {
    const got = newTitles(before, after)
    return got.length ? `새 칭호 ${newsText(got)}` : ''
  }

  // iCloud 자동 백업(아이폰 앱에서 켠 경우): 기록이 바뀌고 10초 동안 조용하면 iCloud에 올린다
  useEffect(() => {
    if (!hasICloud() || !icloudAuto()) return
    const t = setTimeout(() => void icloudSave(exportJson(progress)), 10000)
    return () => clearTimeout(t)
  }, [progress])

  useEffect(() => {
    // 브라우저가 저장소를 임의로 비우지 않도록 요청(지원하는 브라우저만)
    navigator.storage?.persist?.().catch(() => {})
  }, [])

  // 출석 보상: 앱을 열거나 다시 화면에 돌아왔을 때 오늘 첫 접속이면 골드 지급
  useEffect(() => {
    const attend = () => {
      const cur = loadProgress()
      const next = checkIn(cur)
      if (!next) return
      setProgress(next)
      setNotice([`📅 오늘 출석 보상 +${ATTEND_GOLD}${GOLD}`, titleNews(cur, next)].filter(Boolean).join('\n'))
    }
    attend()
    const onVis = () => {
      if (document.visibilityState === 'visible') attend()
    }
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])

  // 새 버전 확인: 앱을 열거나 다시 화면에 돌아올 때. 프로젝트 진행 중에는 기다렸다가 메인으로 나오면 새로고침
  const [newVersion, setNewVersion] = useState<string | null>(null)
  useEffect(() => {
    const check = () => {
      checkUpdate().then((v) => v && setNewVersion(v))
    }
    check()
    const onVis = () => document.visibilityState === 'visible' && check()
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])
  // 알림은 메뉴가 있는 화면에만 뜬다. 문제를 풀던 중이면 나온 뒤에 보여 준다
  const noticeOn = view.v !== 'play' && view.v !== 'result' && view.v !== 'practiceResult'
  const mates = useMemo(() => matesOf(progress), [progress])
  const mateChars = useMemo(() => charsOf(mates), [mates])
  const busy = view.v === 'play' || view.v === 'board' // 풀던 문제와 쓰던 글을 새로고침으로 잃지 않게
  useEffect(() => {
    if (newVersion && !busy) applyUpdate(newVersion)
  }, [newVersion, busy])

  useEffect(() => {
    if (!notice || !noticeOn) return
    const t = window.setTimeout(() => setNotice(null), 3200)
    return () => clearTimeout(t)
  }, [notice, noticeOn])

  const toast = notice && <div className="toast top-toast">{notice}</div>

  /** drop: 버려도 된다고 답한 진행 중 프로젝트. 그사이 다른 프로젝트로 바뀌었으면 다시 묻는다 */
  const start = (id: string, drop?: string) => {
    const s = loadSession()
    if (s && s.projectId !== id) {
      if (s.projectId !== drop) return setAskStart({ id, from: s.projectId })
      saveSession(null)
    }
    setView({ v: 'play', id, resume: s && s.projectId === id ? s : null })
    window.scrollTo(0, 0)
  }

  const startDialog = askStart && (
    <ConfirmDialog
      key={askStart.from}
      title="진행 중인 프로젝트가 있어요"
      stay="그대로 두기"
      leave="새로 시작"
      onStay={() => setAskStart(null)}
      onLeave={() => {
        setAskStart(null)
        start(askStart.id, askStart.from)
      }}
    />
  )

  const practice = (id: string, kind: PracticeKind) => {
    setView({ v: 'play', id, only: kind })
    window.scrollTo(0, 0)
  }

  if (view.v === 'practiceResult') {
    const project = PROJECTS.find((p) => p.id === view.id)!
    const g = practiceGold(view.x)
    const t = titleGold(view.newTitles)
    const kindName = view.x.kind === 'quiz' ? '퀴즈' : '구성도'
    return (
      <div className="result">
        <div className="result-card">
          <Sprite cfg={CHARS[project.client]} className="result-sprite" talking={false} />
          <div className="kicker">{kindName} 다시 하기 완료</div>
          <h1>{project.title}</h1>
          {view.x.peeked && <p className="muted">해설을 참고했어요. 보상은 절반만 받아요.</p>}
          <div className="result-gold">
            {g + t > 0 && (
              <div>
                💰 <b>+{(g + t).toLocaleString('ko-KR')}{GOLD}</b> 획득{!t && ' (다시 하기 보상)'}
              </div>
            )}
            {g > 0 && t > 0 && (
              <small>
                다시 하기 {g}{GOLD} · 칭호 {t}{GOLD}
              </small>
            )}
            {g === 0 && (
              <div>오늘 이미 이 프로젝트의 {kindName}를 다시 해서 골드는 지급되지 않았어요.</div>
            )}
            <small>보유 {goldBalance(progress).toLocaleString('ko-KR')}{GOLD}</small>
          </div>
          <NewTitles ids={view.newTitles} />
          <p className="muted small-note">
            다시 하기는 오늘 완료 수·별점·승급에는 반영되지 않아요. 보상은 프로젝트 기본 골드의 {Math.round(PRACTICE_RATE[view.x.kind] * 100)}%예요.
          </p>
          <div className="row-center">
            <button className="ghost" onClick={() => goTab('projects')}>
              프로젝트 목록
            </button>
            <button className="primary" onClick={() => practice(project.id, view.x.kind)}>
              한 번 더 하기
            </button>
          </div>
        </div>
      </div>
    )
  }

  if (view.v === 'play') {
    const project = PROJECTS.find((p) => p.id === view.id)!
    return (
      <CharsContext value={mateChars}>
        {report !== null && <InquiryBoard report={report} onBack={() => setReport(null)} />}
        <div hidden={report !== null}>
        <Play
          key={playRun}
          onReport={(context) => {
            playY.current = window.scrollY
            setReport(context)
            window.scrollTo(0, 0)
          }}
          project={castProject(project, mates)}
          resume={view.resume}
          only={view.only}
          pays={!!view.only && practicePays(progress, project.id, view.only)}
          onExit={() => {
            setSession(loadSession())
            goTab(view.only ? 'projects' : 'home')
          }}
          onRestart={() => {
            saveSession(null)
            setSession(null)
            setPlayRun((n) => n + 1)
            setView({ v: 'play', id: project.id, resume: null })
            window.scrollTo(0, 0)
          }}
          onFinish={({ stars, peeked }) => {
            if (view.only) {
              const { next, practice: x } = recordPractice(progress, project.id, view.only, peeked)
              setProgress(next)
              setView({ v: 'practiceResult', id: project.id, x, newTitles: newTitles(progress, next) })
              window.scrollTo(0, 0)
              return
            }
            const before = unlockedLevel(progress)
            const { next, completion } = recordCompletion(progress, project.id, stars, peeked)
            const got = newTitles(progress, next)
            setProgress(next)
            setSession(null)
            const after = unlockedLevel(next)
            setView({ v: 'result', id: project.id, c: completion, levelUp: after > before ? after : null, newTitles: got })
            window.scrollTo(0, 0)
          }}
        />
        </div>
      </CharsContext>
    )
  }

  if (view.v === 'result') {
    const project = PROJECTS.find((p) => p.id === view.id)!
    const n = todayCount(progress)
    // 다음 문제: 방금 푼 직급(난이도)의 안 푼 프로젝트를 먼저 이어서 낸다. 승급해도 같은 직급을 다 풀 때까지는 넘어가지 않는다.
    const notDone = (p: (typeof PROJECTS)[number]) => !progress.completions.some((c) => c.projectId === p.id)
    const idx = PROJECTS.findIndex((p) => p.id === project.id)
    const ordered = [...PROJECTS.slice(idx + 1), ...PROJECTS.slice(0, idx)]
    const nextP =
      ordered.find((p) => p.level === project.level && notDone(p)) ??
      PROJECTS.find((p) => p.level > project.level && p.level <= unlockedLevel(progress) && notDone(p)) ??
      PROJECTS.find((p) => p.level <= unlockedLevel(progress) && notDone(p))
    return (
      <div className="result">
        <div className="result-card">
          <Sprite cfg={CHARS[project.client]} className="result-sprite" talking={false} />
          <div className="kicker">프로젝트 완료</div>
          <h1>{project.title}</h1>
          <div className="stars big-stars">{'★'.repeat(view.c.stars) + '☆'.repeat(3 - view.c.stars)}</div>
          {view.c.peeked && <p className="muted">해설을 참고해 완료했어요. 다음에는 스스로 풀어 별 3개에 도전해 보세요.</p>}
          <div className="result-count">
            {view.c.counted ? (
              <>
                오늘 완료 <b>{n}건</b> {view.c.review && <span className="pill tiny">복습</span>}
              </>
            ) : (
              <>오늘 이미 완료한 프로젝트라 완료 수에는 더하지 않았어요. (오늘 {n}건)</>
            )}
          </div>
          {(() => {
            const g = completionGold(view.c)
            const t = titleGold(view.newTitles)
            return (
              <div className="result-gold">
                {g + t > 0 && (
                  <div>
                    💰 <b>+{(g + t).toLocaleString('ko-KR')}{GOLD}</b> 획득{view.c.review && !t && ' (복습 보상)'}
                  </div>
                )}
                {g > 0 && t > 0 && (
                  <small>
                    {view.c.review ? '복습' : '프로젝트'} {g.toLocaleString('ko-KR')}{GOLD} · 칭호 {t}{GOLD}
                  </small>
                )}
                {g === 0 && <div>오늘 이미 받은 프로젝트라 완료 골드는 지급되지 않았어요.</div>}
                <small>보유 {goldBalance(progress).toLocaleString('ko-KR')}{GOLD}</small>
              </div>
            )
          })()}
          {view.levelUp && (
            <div className="levelup">
              🎉 승급! <b>{LEVELS[view.levelUp - 1].name}</b>가 되었어요. {LEVELS[view.levelUp - 1].diff} 프로젝트가 열렸어요.
            </div>
          )}
          <NewTitles ids={view.newTitles} />
          <div className="row-center">
            <button className="ghost" onClick={() => goTab('home')}>
              메인으로
            </button>
            {nextP && (
              <button className="primary" onClick={() => start(nextP.id)}>
                다음 {LEVELS[nextP.level - 1].name.split(" ")[0]} 프로젝트: {nextP.title}
              </button>
            )}
          </div>
        </div>
        {startDialog}
      </div>
    )
  }

  return (
    <CharsContext value={mateChars}>
    <div className="with-nav">
      {toast}
      {view.v === 'board' ? (
        <InquiryBoard onBack={() => goTab('home')} />
      ) : view.v === 'notices' ? (
        <Notices onBack={() => goTab('home')} />
      ) : tab === 'office' ? (
        <Office
          progress={progress}
          setProgress={(next) => {
            const news = titleNews(progress, next)
            setProgress(next)
            if (news) setNotice(news)
          }}
        />
      ) : tab === 'study' ? (
        <Study onStart={(id) => start(id)} unlocked={unlockedLevel(progress)} />
      ) : (
        <Home
          section={tab}
          onTab={goTab}
          onGift={() => goTab('office')}
          newNotices={notices.unseen}
          onNotices={
            notices.enabled
              ? () => {
                  setView({ v: 'notices' })
                  window.scrollTo(0, 0)
                }
              : undefined
          }
          onBoard={() => {
            setView({ v: 'board' })
            window.scrollTo(0, 0)
          }}
          progress={progress}
          setProgress={setProgress}
          session={session}
          onStart={(id) => start(id)}
          onPractice={practice}
          onResume={() => {
            if (!session) return
            setView({ v: 'play', id: session.projectId, resume: session })
            window.scrollTo(0, 0)
          }}
          onReset={() => {
            saveSession(null)
            setSession(null)
            setProgress({ ...emptyProgress(), dailyGoal: progress.dailyGoal })
          }}
        />
      )}
      <nav className="bottom-nav">
        {newsOpen && tab !== 'office' && (
          <div className="bn-notice" role="status">
            <button
              type="button"
              className="lobby-notice-body"
              onClick={() => {
                closeNotice()
                goTab('office')
              }}
            >
              <em>NEW</em>
              <b>이제 동료를 직접 꾸밀 수 있어요!</b>
              <small>성격·머리·옷을 골라 보세요</small>
            </button>
            <button type="button" className="lobby-notice-close" onClick={closeNotice} aria-label="공지 닫기">
              ✕
            </button>
          </div>
        )}
        {(
          [
            ['projects', navProjects, '프로젝트'],
            ['study', navStudy, '학습'],
            ['home', navHome, '홈'],
            ['office', navOffice, '사무실'],
            ['records', navRecords, '기록'],
          ] as const
        ).map(([id, icon, label]) => (
          <button key={id} className={`${tab === id ? 'on' : ''} ${id === 'home' ? 'bn-center' : ''}`} onClick={() => goTab(id)} aria-current={tab === id ? 'page' : undefined}>
            <span className="bn-icon">
              <img src={icon} alt="" draggable={false} />
            </span>
            <span>{label}</span>
          </button>
        ))}
      </nav>
      {startDialog}
    </div>
    </CharsContext>
  )
}
