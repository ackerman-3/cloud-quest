import { useEffect, useMemo, useState } from 'react'
import { Home } from './components/Home'
import { Play } from './components/Play'
import { Sprite } from './components/Sprite'
import { Office, PixelArt } from './components/Office'
import { CharsContext } from './components/chars'
import { Study } from './components/Study'
import { Ranking } from './components/Ranking'
import { InquiryBoard } from './components/InquiryBoard'
import { castProject, type SeatId } from './data/cast'
import { ATTEND_GOLD, GOLD, PRACTICE_RATE } from './data/rewards'
import { PROJECTS, LEVELS } from './data/projects'
import { titleName } from './data/ranking'
import { CHARS } from './data/characters'
import { charsOf } from './data/mates'
import { STUDY_URL } from './data/links'
import { KEY_PREFIX } from './env'
import { applyUpdate, checkUpdate, retireMessageWorker } from './update'
import { clearPushParam, openedFromPush } from './messagePush'
import { callMessageRpc, demoMode, initCloud, MESSAGE_READ_EVENT, noteLocalChange, syncNow, useCloud, watchDirectMessages } from './cloud'
import {
  checkIn,
  completionGold,
  goldBalance,
  loadProgress,
  loadSession,
  ownedTitles,
  recordCompletion,
  recordPractice,
  practiceGold,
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
  | { v: 'practiceResult'; id: string; x: Practice }
  | { v: 'result'; id: string; c: Completion; levelUp: number | null; newTitles: string[] }
  | { v: 'ranking'; openMessages?: boolean; key?: number }
  | { v: 'board' }

export default function App() {
  const [progress, setP] = useState<Progress>(loadProgress)
  const [session, setSession] = useState<Session | null>(loadSession)
  // 그만두기 → 처음부터 다시 할 때 Play를 새로 띄우기 위한 번호
  const [playRun, setPlayRun] = useState(0)
  const [view, setView] = useState<View>({ v: 'home' })
  const { signedIn, userId } = useCloud()
  const [unreadState, setUnreadState] = useState<{ account: string; counts: Record<string, number> }>()
  const unreadByPeer = signedIn && unreadState?.account === userId ? unreadState?.counts : undefined
  const unreadTotal = Object.values(unreadByPeer ?? {}).reduce((sum, count) => sum + count, 0)
  useEffect(() => {
    if (!signedIn || !userId || demoMode) return
    let active = true
    let request = 0
    const refresh = () => {
      const revision = ++request
      callMessageRpc<{ peer_id: string; unread_count: number }[]>('dm_unread').then((rows) => {
        if (!active || revision !== request) return
        setUnreadState({ account: userId, counts: Object.fromEntries(rows.map((row) => [row.peer_id, Number(row.unread_count)])) })
      }).catch(() => { /* 채팅 서버 설정 전이나 일시적인 연결 실패 시 다음 갱신에서 다시 조회한다. */ })
    }
    refresh()
    const stop = watchDirectMessages(userId, undefined, refresh, true)
    window.addEventListener('focus', refresh)
    window.addEventListener(MESSAGE_READ_EVENT, refresh)
    return () => {
      active = false
      stop?.()
      window.removeEventListener('focus', refresh)
      window.removeEventListener(MESSAGE_READ_EVENT, refresh)
    }
  }, [signedIn, userId])
  useEffect(() => {
    void retireMessageWorker()
  }, [])
  // 메시지 알림을 눌러 열었으면 대화 목록을 연다(앱이 닫혀 있을 땐 주소의 ?dm, 열려 있을 땐 서비스 워커 메시지)
  const [pushOpen, setPushOpen] = useState(openedFromPush)
  useEffect(() => {
    if (!pushOpen || !signedIn || demoMode) return
    clearPushParam()
    setPushOpen(false)
    setView({ v: 'ranking', openMessages: true, key: Date.now() })
  }, [pushOpen, signedIn])
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const onMsg = (e: MessageEvent) => {
      if ((e.data as { type?: string } | null)?.type === 'open-dm') setPushOpen(true)
    }
    navigator.serviceWorker.addEventListener('message', onMsg)
    return () => navigator.serviceWorker.removeEventListener('message', onMsg)
  }, [])
  const [notice, setNotice] = useState<string | null>(null)
  // 새 기능 공지는 홈 할 일 아래에 표시한다.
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
  const [officeEntry, setOfficeEntry] = useState<SeatId | 'editor' | undefined>()
  const goTab = (t: Tab, entry?: SeatId | 'editor') => {
    setOfficeEntry(entry)
    setTab(t)
    setView({ v: 'home' })
    window.scrollTo(0, 0)
  }

  /** 기록 저장. replace는 초기화·복원처럼 서버 기록까지 통째로 바꿀 때 */
  const setProgress = (p: Progress, opts?: { replace?: boolean }) => {
    setP(p)
    saveProgress(p)
    noteLocalChange(opts?.replace)
  }

  // 계정·서버 동기화: 서버에서 받아 온 기록을 화면에 반영하고, 앱이 다시 보일 때 서버와 맞춘다
  useEffect(() => {
    initCloud({
      apply: (p) => setP(p),
      switched: () => {
        saveSession(null)
        setSession(null)
      },
    })
    const onVis = () => document.visibilityState === 'visible' && void syncNow()
    document.addEventListener('visibilitychange', onVis)
    window.addEventListener('online', onVis)
    return () => {
      document.removeEventListener('visibilitychange', onVis)
      window.removeEventListener('online', onVis)
    }
  }, [])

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
      setNotice(`📅 오늘 출석 보상 +${ATTEND_GOLD}${GOLD}`)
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
  const mates = useMemo(() => matesOf(progress), [progress])
  const mateChars = useMemo(() => charsOf(mates), [mates])
  const busy = view.v === 'play'
  useEffect(() => {
    if (newVersion && !busy) applyUpdate(newVersion)
  }, [newVersion, busy])

  useEffect(() => {
    if (!notice) return
    const t = window.setTimeout(() => setNotice(null), 3200)
    return () => clearTimeout(t)
  }, [notice])

  const toast = notice && <div className="toast top-toast" role="status">{notice}</div>

  const start = (id: string) => {
    const s = loadSession()
    if (s && s.projectId !== id) {
      const p = PROJECTS.find((x) => x.id === s.projectId)
      if (!confirm(`진행 중인 "${p?.title}"이(가) 있어요. 새로 시작하면 진행 상황이 사라져요. 계속할까요?`)) return
      saveSession(null)
    }
    setView({ v: 'play', id, resume: s && s.projectId === id ? s : null })
    window.scrollTo(0, 0)
  }

  const practice = (id: string, kind: PracticeKind) => {
    setView({ v: 'play', id, only: kind })
    window.scrollTo(0, 0)
  }

  if (view.v === 'practiceResult') {
    const project = PROJECTS.find((p) => p.id === view.id)!
    const g = practiceGold(view.x)
    const kindName = view.x.kind === 'quiz' ? '퀴즈' : '구성도'
    return (
      <div className="result">
        <div className="result-card">
          <Sprite cfg={CHARS[project.client]} className="result-sprite" mood="happy" />
          <div className="kicker">{kindName} 다시 하기 완료</div>
          <h1>{project.title}</h1>
          {view.x.peeked && <p className="muted">해설을 참고했어요. 보상은 절반만 받아요.</p>}
          <div className="result-gold">
            {g > 0 ? (
              <div>
                <PixelArt name="i_coin" className="reward-coin" /> <b>+{g.toLocaleString('ko-KR')}{GOLD}</b> 획득 (다시 하기 보상)
              </div>
            ) : (
              <div>오늘 이미 이 프로젝트의 {kindName}를 다시 해서 골드는 지급되지 않았어요.</div>
            )}
            <small>보유 {goldBalance(progress).toLocaleString('ko-KR')}{GOLD}</small>
          </div>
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
        <Play
          key={playRun}
          project={castProject(project, mates)}
          playerRole={LEVELS[unlockedLevel(progress) - 1].name}
          resume={view.resume}
          only={view.only}
          onExit={() => {
            setSession(loadSession())
            goTab(view.only ? 'projects' : 'home')
          }}
          onQuit={(again) => {
            saveSession(null)
            setSession(null)
            if (again) {
              setPlayRun((n) => n + 1)
              setView({ v: 'play', id: project.id, resume: null })
              window.scrollTo(0, 0)
            } else goTab('home')
          }}
          onFinish={({ stars, peeked }) => {
            if (view.only) {
              const { next, practice: x } = recordPractice(progress, project.id, view.only, peeked)
              setProgress(next)
              setView({ v: 'practiceResult', id: project.id, x })
              window.scrollTo(0, 0)
              return
            }
            const before = unlockedLevel(progress)
            const { next, completion } = recordCompletion(progress, project.id, stars, peeked)
            const previousTitles = ownedTitles(progress)
            const newTitles = [...ownedTitles(next)].filter((id) => !previousTitles.has(id))
            setProgress(next)
            setSession(null)
            const after = unlockedLevel(next)
            setView({ v: 'result', id: project.id, c: completion, levelUp: after > before ? after : null, newTitles })
            window.scrollTo(0, 0)
          }}
        />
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
          <div className="result-cast">
            <Sprite cfg={CHARS[project.client]} className="result-sprite" mood="happy" />
          </div>
          <div className="kicker">프로젝트 완료</div>
          <h1>{project.title}</h1>
          <div className="stars big-stars" role="img" aria-label={`별 3개 중 ${view.c.stars}개`}>
            {[1, 2, 3].map((star) => <span key={star} className={star <= view.c.stars ? 'earned' : ''} aria-hidden>★</span>)}
          </div>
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
            return (
              <div className="result-gold">
                {g > 0 ? (
                  <div>
                    <PixelArt name="i_coin" className="reward-coin" /> <b>+{g.toLocaleString('ko-KR')}{GOLD}</b> 획득{view.c.review && ' (복습 보상)'}
                  </div>
                ) : (
                  <div>오늘 이미 받은 프로젝트라 골드는 지급되지 않았어요.</div>
                )}
                <small>보유 {goldBalance(progress).toLocaleString('ko-KR')}{GOLD}</small>
              </div>
            )
          })()}
          {view.levelUp && (
            <div className="levelup promotion" role="status">
              <PixelArt name={view.levelUp === 2 ? 'm_silver' : 'm_gold'} className="reward-trophy" />
              <div><b>{LEVELS[view.levelUp - 1].name} 승급!</b>
                {LEVELS[view.levelUp - 1].diff} 프로젝트가 열렸어요.
              </div>
              <Sprite cfg={mateChars.lead} className="reward-lead" mood="proud" />
            </div>
          )}
          {view.newTitles.length > 0 && (
            <div className="levelup">
              <PixelArt name="m_medal" className="reward-medal" /> 새 칭호 획득 <b>{view.newTitles.map(titleName).join(' · ')}</b>
            </div>
          )}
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
          {STUDY_URL && (
            <a className="study-link" href={STUDY_URL} target="_blank" rel="noopener noreferrer">
              📚 공부하러 가기
            </a>
          )}
        </div>
      </div>
    )
  }

  return (
    <div className="with-nav">
      {toast}
      {view.v === 'board' ? (
        <InquiryBoard onBack={() => goTab('home')} onLogin={() => goTab('records')} />
      ) : view.v === 'ranking' ? (
        <Ranking
          key={view.key}
          progress={progress}
          onBack={() => goTab('home')}
          onLogin={() => goTab('records')}
          openMessages={view.openMessages}
          unreadByPeer={unreadByPeer}
        />
      ) : tab === 'office' ? (
        <Office progress={progress} setProgress={setProgress} entry={officeEntry} />
      ) : tab === 'study' ? (
        <Study onStart={start} unlocked={unlockedLevel(progress)} />
      ) : (
        <Home
          section={tab}
          onTab={goTab}
          onGift={() => goTab('office')}
          onMeet={(id) => goTab('office', id)}
          onCloseNews={newsOpen ? closeNotice : undefined}
          onEditMate={() => { closeNotice(); goTab('office', 'editor') }}
          unreadMessages={unreadTotal}
          onMessages={!demoMode ? () => setView({ v: 'ranking', openMessages: true, key: Date.now() }) : undefined}
          onRanking={() => {
            setView({ v: 'ranking' })
            window.scrollTo(0, 0)
          }}
          onBoard={() => {
            setView({ v: 'board' })
            window.scrollTo(0, 0)
          }}
          progress={progress}
          setProgress={setProgress}
          session={session}
          onStart={start}
          onPractice={practice}
          onResume={() => session && setView({ v: 'play', id: session.projectId, resume: session })}
          onReset={() => {
            saveSession(null)
            setSession(null)
            setProgress({ ...emptyProgress(), dailyGoal: progress.dailyGoal }, { replace: true })
          }}
        />
      )}
      <nav className="bottom-nav" aria-label="주요 메뉴">
        {(
          [
            ['projects', 'i_clip', '프로젝트'],
            ['study', 'i_book', '학습'],
            ['home', 'i_home', '홈'],
            ['office', 'icon_desk', '사무실'],
            ['records', 'i_cal', '기록'],
          ] as const
        ).map(([id, icon, label]) => (
          <button key={id} className={`${tab === id ? 'on' : ''} ${id === 'home' ? 'bn-center' : ''}`} onClick={() => goTab(id)} aria-current={tab === id ? 'page' : undefined}>
            <span className="bn-icon" aria-hidden><PixelArt name={icon} className="bn-pix" /></span>
            <span>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}
