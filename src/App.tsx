import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Home } from './components/Home'
import { listenForTaps, playEffect, selectTrack } from './audio'
import { Play } from './components/Play'
import { Sprite } from './components/Sprite'
import { Office } from './components/Office'
import { Coin, Stars, won } from './components/Kit'
import officeImg from './assets/office.webp'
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
import { castProject } from './data/cast'
import { ATTEND_GOLD, GOLD } from './data/rewards'
import { PROJECTS, LEVELS } from './data/projects'
import { TitleAward } from './components/TitleAward'
import { addAwards, canShowAwards } from './titleAward'
import { startTitlesSeen } from './titlesSeen'
import { CHARS } from './data/characters'
import { charsOf } from './data/mates'
import { noteReset } from './env'
import { problemProjects } from './problems'
import { applyUpdate, checkUpdate, retireMessageWorker } from './update'
import { askAfterFirst, hasReminder, neverAsk, takeAsk, useAskReady, useReminderSync } from './reminder'
import { ReminderAsk } from './components/ReminderAsk'
import { allowLessBackup, hasICloud, icloudAuto, icloudAutoSave } from './icloud'
import {
  checkIn,
  dropSession,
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
  keepFirstDay,
} from './store'

type Tab = 'home' | 'projects' | 'study' | 'office' | 'records'

type View =
  | { v: 'home' }
  | { v: 'play'; id: string; resume?: Session | null; only?: PracticeKind }
  | { v: 'practiceResult'; id: string; x: Practice; newTitles: string[] }
  | { v: 'result'; id: string; c: Completion; levelUp: number | null; newTitles: string[] }
  | { v: 'board' }

/** 결과 화면의 골드 칸: 이번에 받은 합계와 보유 골드 */
function GoldCell({ gold, have }: { gold: number; have: number }) {
  return (
    <div>
      <b className="gold">
        <Coin />
        {gold > 0 ? '+' : ''}
        {won(gold)}
        {GOLD} <span>획득</span>
      </b>
      <small>
        보유 {won(have)}
        {GOLD}
      </small>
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
  const [view, setView] = useState<View>({ v: 'home' })
  // 목록·결과는 홈 곡, 프로젝트를 실제로 수행하는 동안만 프로젝트 곡.
  const playing = view.v === 'play'
  useEffect(() => selectTrack(playing), [playing])
  useEffect(listenForTaps, [])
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
  useEffect(() => {
    void retireMessageWorker()
  }, [])
  const [notice, setNotice] = useState<string | null>(null)
  const [tab, setTab] = useState<Tab>('home')
  const goTab = (t: Tab) => {
    from.current = null
    setTab(t)
    setView({ v: 'home' })
    window.scrollTo(0, 0)
  }

  // 앱 정보에서 연 화면. 뒤로 가면 누른 자리로 돌아간다
  const from = useRef<{ y: number; id: string } | null>(null)
  const openFrom = (id: string, next: View) => {
    from.current = { y: window.scrollY, id }
    setView(next)
    window.scrollTo(0, 0)
  }
  useLayoutEffect(() => {
    const f = from.current
    if (view.v !== 'home' || !f) return
    from.current = null
    window.scrollTo(0, f.y)
    document.getElementById(f.id)?.focus({ preventScroll: true })
  }, [view])
  const goBack = () => setView({ v: 'home' })

  /** 기록 저장(이 기기에만) */
  const setProgress = (p: Progress) => {
    setP(p)
    saveProgress(p)
  }

  // 새로 받아 "칭호 획득!" 창에 보여 줄 칭호. 백업 불러오기와 초기화는 setProgress만 부르므로 여기에 들어오지 않는다
  const [awards, setAwards] = useState<string[]>([])
  /** 기록을 저장하고, 그 일로 새로 받은 칭호를 알린다 */
  const earn = (before: Progress, after: Progress, completed = false) => {
    setProgress(after)
    // 완료와 그에 따른 골드·칭호를 한 번에 처리한다. 불러오기나 소비에는 울리지 않는다.
    if (completed || goldBalance(after) > goldBalance(before)) playEffect('complete')
    setAwards((w) => addAwards(w, before, after))
  }

  // iCloud 자동 백업(아이폰 앱에서 켠 경우): 기록이 바뀌고 10초 동안 조용하면 iCloud에 올린다
  useEffect(() => {
    if (!hasICloud() || !icloudAuto()) return
    const t = setTimeout(() => void icloudAutoSave(exportJson(progress)), 10000)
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
      earn(cur, next)
      setNotice(`오늘 출석 보상 +${ATTEND_GOLD}${GOLD}`)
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
  const [writing, setWriting] = useState(false) // 문의를 쓰는 중
  const [asking, setAsking] = useState(false) // 학습 알림을 켤지 묻는 창이 떠 있음
  const awardOn = !asking && canShowAwards(awards, { playing: view.v === 'play', writing: view.v === 'board' && writing })
  const award = awardOn && <TitleAward ids={awards} onClose={() => setAwards([])} />
  // 알림은 메뉴가 있는 화면에만 뜬다. 문제를 풀던 중이면 나온 뒤에, 칭호 창이 떠 있으면 닫은 뒤에 보여 준다
  const noticeOn = view.v !== 'play' && view.v !== 'result' && view.v !== 'practiceResult' && !awardOn && !asking
  const mates = useMemo(() => matesOf(progress), [progress])
  const mateChars = useMemo(() => charsOf(mates), [mates])
  const busy = view.v === 'play' || view.v === 'board' || awardOn || asking // 풀던 문제, 쓰던 글, 떠 있는 창을 새로고침으로 잃지 않게
  // 학습 알림(아이폰 앱): 알림을 누르면 홈으로 간다. 문제를 풀거나 글을 쓰는 중이면 그 화면을 그대로 둔다
  useReminderSync(progress)
  const working = view.v === 'play' || (view.v === 'board' && writing)
  useEffect(() => {
    if (!hasReminder()) return
    const goHome = () => {
      if (!working) goTab('home')
    }
    window.addEventListener('cq-reminder-open', goHome)
    return () => window.removeEventListener('cq-reminder-open', goHome)
  }, [working])
  // 첫 프로젝트를 끝낸 뒤 홈에 오면 학습 알림을 켤지 한 번 묻는다. 칭호 창, 확인 창, 알림 글, 홈에서 연 창이 모두 닫힌 뒤에 띄운다
  const askReady = useAskReady() && view.v === 'home' && tab === 'home' && !awardOn && !askStart && !notice
  useEffect(() => {
    if (!askReady) return
    const t = setInterval(() => {
      if (document.visibilityState !== 'visible' || document.querySelector('.sheet-back, .modal, dialog[open]')) return
      if (takeAsk()) setAsking(true)
    }, 600)
    return () => clearInterval(t)
  }, [askReady])
  useEffect(() => {
    if (newVersion && !busy) applyUpdate(newVersion)
  }, [newVersion, busy])

  useEffect(() => {
    if (!notice || !noticeOn) return
    const t = window.setTimeout(() => setNotice(null), 3200)
    return () => clearTimeout(t)
  }, [notice, noticeOn])

  // 기록과 피드백은 위쪽에 제목이 있어 아래 메뉴 위에 띄운다
  const toast = notice && noticeOn && <div className={`toast top-toast ${tab === 'records' || view.v !== 'home' ? 'low' : ''}`}>{notice}</div>

  /** drop: 버려도 된다고 답한 진행 중 프로젝트. 그사이 다른 프로젝트로 바뀌었으면 다시 묻는다 */
  const start = (id: string, drop?: string) => {
    const s = loadSession()
    if (s && s.projectId !== id) {
      if (s.projectId !== drop) return setAskStart({ id, from: s.projectId })
      saveSession(null)
    }
    if (s?.projectId !== id) playEffect('start')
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
    playEffect('start')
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
        <div className="result-scene" style={{ backgroundImage: `url(${officeImg})` }} aria-hidden="true">
          <Sprite cfg={CHARS[project.client]} className="result-sprite" talking={false} />
        </div>
        <div className="card result-card">
          <small className="kick">{kindName} 다시 하기 완료</small>
          <h1>{project.title}</h1>
          {view.x.peeked && <p className="muted">해설을 참고해 보상은 절반이에요.</p>}
          <div className="g-sum">
            <GoldCell gold={g + t} have={goldBalance(progress)} />
          </div>
          {g > 0 && t > 0 && (
            <p className="muted">
              다시 하기 {g}{GOLD} · 칭호 {t}{GOLD}
            </p>
          )}
          {g === 0 && <p className="muted">오늘은 이미 골드를 받았어요.</p>}
          <p className="muted">완료 수·별점·승급에는 반영되지 않아요.</p>
          <button className="primary" onClick={() => practice(project.id, view.x.kind)}>
            한 번 더 하기
          </button>
          <button className="ghost" onClick={() => goTab('projects')}>
            프로젝트 목록
          </button>
        </div>
        {award}
      </div>
    )
  }

  if (view.v === 'play') {
    const project = PROJECTS.find((p) => p.id === view.id)!
    const leave = () => {
      setSession(loadSession())
      goTab(view.only ? 'projects' : 'home')
    }
    return (
      <CharsContext value={mateChars}>
        {report !== null && <InquiryBoard problems={problemProjects(progress, mates, view.id)} report={report} onBack={() => setReport(null)} />}
        <div hidden={report !== null}>
        <Play
          onReport={(context) => {
            playY.current = window.scrollY
            setReport(context)
            window.scrollTo(0, 0)
          }}
          project={castProject(project, mates)}
          resume={view.resume}
          only={view.only}
          pays={!!view.only && practicePays(progress, project.id, view.only)}
          onExit={leave}
          onDiscard={() => {
            dropSession(project.id)
            leave()
          }}
          onFinish={({ stars, peeked }) => {
            if (view.only) {
              const { next, practice: x } = recordPractice(progress, project.id, view.only, peeked)
              earn(progress, next, true)
              setView({ v: 'practiceResult', id: project.id, x, newTitles: newTitles(progress, next) })
              window.scrollTo(0, 0)
              return
            }
            const before = unlockedLevel(progress)
            const { next, completion } = recordCompletion(progress, project.id, stars, peeked)
            const got = newTitles(progress, next)
            earn(progress, next, true)
            askAfterFirst(progress)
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
        <div className="result-scene" style={{ backgroundImage: `url(${officeImg})` }} aria-hidden="true">
          <Sprite cfg={CHARS[project.client]} className="result-sprite" talking={false} />
        </div>
        <div className="card result-card">
          <small className="kick">프로젝트 완료</small>
          <h1>{project.title}</h1>
          <Stars n={view.c.stars} className="big" />
          {view.c.peeked && <p className="muted">해설을 참고했어요. 다음엔 별 3개에 도전해 보세요.</p>}
          {(() => {
            const g = completionGold(view.c)
            const t = titleGold(view.newTitles)
            return (
              <>
                <div className="g-sum">
                  <div>
                    <b>{n}건</b>
                    <small>오늘 완료</small>
                  </div>
                  <GoldCell gold={g + t} have={goldBalance(progress)} />
                </div>
                {g > 0 && t > 0 && (
                  <p className="muted">
                    {view.c.review ? '복습' : '프로젝트'} {won(g)}{GOLD} · 칭호 {t}{GOLD}
                  </p>
                )}
                {view.c.counted && view.c.review && <p className="muted">복습으로 기록했어요.</p>}
                {!view.c.counted && <p className="muted">오늘 이미 완료해서 완료 수와 골드는 그대로예요.</p>}
              </>
            )
          })()}
          {view.levelUp && (
            <div className="ok-note levelup">
              승급! <b>{LEVELS[view.levelUp - 1].name}</b>가 되었어요. {LEVELS[view.levelUp - 1].diff} 프로젝트가 열렸어요.
            </div>
          )}
          {nextP && (
            <button className="go two" onClick={() => start(nextP.id)}>
              <small>다음 {LEVELS[nextP.level - 1].name.split(' ')[0]} 프로젝트</small>
              {nextP.title}
            </button>
          )}
          <button className="ghost" onClick={() => goTab('home')}>
            메인으로
          </button>
        </div>
        {startDialog}
        {award}
      </div>
    )
  }

  return (
    <CharsContext value={mateChars}>
    <div className="with-nav">
      {toast}
      {view.v === 'board' ? (
        <InquiryBoard problems={problemProjects(progress, mates, session?.projectId ?? null)} onBack={goBack} onWriting={setWriting} />
      ) : tab === 'office' ? (
        <Office
          progress={progress}
          setProgress={(next) => earn(progress, next)}
        />
      ) : tab === 'study' ? (
        <Study onStart={(id) => start(id)} unlocked={unlockedLevel(progress)} gold={goldBalance(progress)} persona={progress.completions.length ? mates.senior.persona : null} />
      ) : (
        <Home
          section={tab}
          onTab={goTab}
          onGift={() => goTab('office')}
          onBoard={() => openFrom('ai-ask', { v: 'board' })}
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
            noteReset()
            if (progress.completions.length) neverAsk() // 초기화한 뒤의 첫 완료는 처음이 아니다
            allowLessBackup()
            saveSession(null)
            setSession(null)
            setProgress(keepFirstDay({ ...emptyProgress(), dailyGoal: progress.dailyGoal }, progress))
          }}
        />
      )}
      <nav className="bottom-nav">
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
      {award}
      {asking && (
        <ReminderAsk
          onClose={(later) => {
            setAsking(false)
            if (later) setNotice('기록 탭의 앱 정보에서 켤 수 있어요.')
          }}
        />
      )}
    </div>
    </CharsContext>
  )
}
