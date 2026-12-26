import { useEffect, useState, type FormEvent } from 'react'
import { IS_TEST } from '../env'
import { ServerError } from '../server'
import { AdminBlocks } from './AdminBlocks'
import { AdminNotices } from './AdminNotices'
import { AdminPosts } from './AdminPosts'
import { adminMessage, checkAdmin, signIn, signOut } from './api'

type State = 'checking' | 'out' | 'in'

export function AdminApp() {
  const [state, setState] = useState<State>('checking')
  const [tab, setTab] = useState<'posts' | 'blocks' | 'notices'>('posts')
  // 차단 목록에서 누른 문의. 문의 탭을 직접 누르면 목록부터 연다
  const [openPost, setOpenPost] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)

  useEffect(() => {
    let live = true
    checkAdmin().then(
      (ok) => live && setState(ok ? 'in' : 'out'),
      (e: unknown) => {
        if (!live) return
        setMessage(adminMessage(e))
        setState('out')
      },
    )
    return () => {
      live = false
    }
  }, [])

  const leave = async (why: string | null) => {
    // 화면의 글을 먼저 치우고 로그인을 끝낸다
    setMessage(why)
    setState('out')
    await signOut().catch(() => undefined)
  }
  /** 오류 문구. 권한이 없다는 답이면 로그인 화면으로 돌아간다 */
  const fail = (e: unknown) => {
    if (e instanceof ServerError && e.kind === 'auth') void leave(adminMessage(e))
    return adminMessage(e)
  }

  if (state === 'checking') return <p className="ad-wait">확인하는 중이에요…</p>
  if (state === 'out')
    return (
      <Login
        message={message}
        onIn={() => {
          setMessage(null)
          setState('in')
        }}
      />
    )
  return (
    <div className="ad">
      <header className="g-head ad-head">
        <b>
          {IS_TEST && <em className="test-badge">테스트</em>}
          운영자 페이지
        </b>
        <button type="button" onClick={() => void leave(null)}>
          로그아웃
        </button>
      </header>
      <nav className="g-tabs ad-tabs" aria-label="운영자 메뉴">
        <button type="button" className={tab === 'posts' ? 'on' : ''} aria-current={tab === 'posts' ? 'page' : undefined} onClick={() => {
            setOpenPost(null)
            setTab('posts')
          }}>
          문의
        </button>
        <button type="button" className={tab === 'blocks' ? 'on' : ''} aria-current={tab === 'blocks' ? 'page' : undefined} onClick={() => setTab('blocks')}>
          차단 목록
        </button>
        <button type="button" className={tab === 'notices' ? 'on' : ''} aria-current={tab === 'notices' ? 'page' : undefined} onClick={() => setTab('notices')}>
          공지
        </button>
      </nav>
      <main className="ad-main">
        {tab === 'posts' ? (
          <AdminPosts fail={fail} start={openPost} />
        ) : tab === 'blocks' ? (
          <AdminBlocks
            fail={fail}
            onOpen={(id) => {
              setOpenPost(id)
              setTab('posts')
              window.scrollTo(0, 0)
            }}
          />
        ) : (
          <AdminNotices fail={fail} />
        )}
      </main>
    </div>
  )
}

function Login({ message, onIn }: { message: string | null; onIn: () => void }) {
  const [id, setId] = useState('')
  const [pw, setPw] = useState('')
  const [error, setError] = useState(message)
  const [busy, setBusy] = useState(false)
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await signIn(id, pw)
      onIn()
    } catch (x) {
      setError(adminMessage(x))
      setPw('')
      setBusy(false)
    }
  }
  return (
    <form className="ad-login card" onSubmit={submit}>
      <h1>운영자 페이지</h1>
      <label>
        아이디
        <input className="g-input" value={id} onChange={(e) => setId(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} required />
      </label>
      <label>
        비밀번호
        <input className="g-input" type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoComplete="current-password" required />
      </label>
      {error && (
        <p className="ad-err" role="alert">
          {error}
        </p>
      )}
      <button className="primary" disabled={busy}>
        {busy ? '확인하는 중…' : '로그인'}
      </button>
    </form>
  )
}
