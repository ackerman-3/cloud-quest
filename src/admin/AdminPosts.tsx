import { useEffect, useRef, useState, type FormEvent } from 'react'
import { requestIds } from '../board'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Icon } from '../components/Kit'
import { boardDate, boardLength, categoryName, REPLY_MAX, type BoardKind } from '../data/board'
import { BLOCK_UNREADY, blockDevice, blockOf, getPost, isUnready, listPosts, removeAny, replyPost, setHidden, setStatus, unblockDevice, type AdminDetail, type AdminFilter, type AdminList } from './api'

const FILTERS: { id: AdminFilter; label: string }[] = [
  { id: 'all', label: '전체' },
  { id: 'open', label: '접수' },
  { id: 'reported', label: '신고' },
  { id: 'private', label: '비공개' },
  { id: 'hidden', label: '숨김' },
]
const PAGE = 50

/** start: 처음부터 열 문의(차단 목록에서 왔을 때) */
export function AdminPosts({ fail, start }: { fail: (e: unknown) => string; start: string | null }) {
  const [openId, setOpenId] = useState(start)
  const [filter, setFilter] = useState<AdminFilter>('all')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [refresh, setRefresh] = useState(0)
  const [result, setResult] = useState<{ query: string; list?: AdminList; error?: string } | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const query = JSON.stringify([filter, search, page, refresh])
  useEffect(() => {
    if (openId) return
    let live = true
    const timer = window.setTimeout(() => {
      listPosts(page, filter, search).then(
        (list) => live && setResult({ query, list }),
        (e: unknown) => live && setResult({ query, error: fail(e) }),
      )
    }, search ? 250 : 0)
    return () => {
      live = false
      window.clearTimeout(timer)
    }
    // fail은 화면을 다시 그릴 때마다 새로 만들어지지만 하는 일은 같다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [openId, query, page, filter, search])
  const now = result?.query === query ? result : null

  if (openId)
    return (
      <PostDetail
        key={openId}
        id={openId}
        fail={fail}
        onBack={(msg) => {
          setOpenId(null)
          setNotice(msg ?? null)
          setRefresh((n) => n + 1)
          window.scrollTo(0, 0)
        }}
      />
    )
  return (
    <>
      <div className="g-filters" role="group" aria-label="글 거르기">
        {FILTERS.map((f) => (
          <button
            type="button"
            key={f.id}
            className={filter === f.id ? 'active' : ''}
            aria-pressed={filter === f.id}
            onClick={() => {
              setFilter(f.id)
              setPage(0)
            }}
          >
            <span>{f.label}</span>
          </button>
        ))}
        <button type="button" className="ghost small" onClick={() => setRefresh((n) => n + 1)} aria-label="새로고침">
          <Icon name="refresh" size={18} />
        </button>
      </div>
      <input
        className="g-input"
        aria-label="제목과 내용 검색"
        placeholder="제목과 내용 검색"
        maxLength={80}
        value={search}
        onChange={(e) => {
          setSearch(e.target.value)
          setPage(0)
        }}
      />
      {notice && (
        <p className="ok-note" role="status">
          {notice}
        </p>
      )}
      {!now && <p className="ib-empty">불러오는 중이에요…</p>}
      {now?.error && (
        <div className="bad-note" role="alert">
          {now.error}
          <button type="button" onClick={() => setRefresh((n) => n + 1)}>
            다시 시도
          </button>
        </div>
      )}
      {now?.list && !now.list.posts.length && <p className="ib-empty">해당하는 글이 없어요.</p>}
      <ul className="ad-list">
        {now?.list?.posts.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              className="card"
              onClick={() => {
                setNotice(null)
                setOpenId(p.id)
                window.scrollTo(0, 0)
              }}
            >
              <span className="ad-marks">
                {categoryName(p.category)}
                {p.is_private && <i>비공개</i>}
                {p.report_count > 0 && <i className="bad">신고 {p.report_count}</i>}
                {p.is_hidden ? <i className="bad">숨김</i> : p.has_hidden_reply && <i>숨긴 답글 있음</i>}
                <i className={p.status === 'answered' ? 'ok' : ''}>{p.status === 'answered' ? '답변 완료' : '접수'}</i>
              </span>
              <b className="t-2">{p.title}</b>
              <span className="t-2">{p.excerpt}</span>
              <small>
                {p.nickname} · {boardDate(p.created_at)} · 답글 {p.reply_count}
              </small>
            </button>
          </li>
        ))}
      </ul>
      {now?.list && (page > 0 || now.list.has_more) && (
        <nav className="ib-pages" aria-label="글 페이지">
          <button className="ghost small" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
            이전
          </button>
          <span>{page + 1} 페이지</span>
          <button className="ghost small" disabled={!now.list.has_more} onClick={() => setPage((p) => p + 1)}>
            다음
          </button>
        </nav>
      )}
    </>
  )
}

function PostDetail({ id, fail, onBack }: { id: string; fail: (e: unknown) => string; onBack: (message?: string) => void }) {
  const [detail, setDetail] = useState<AdminDetail | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [text, setText] = useState('')
  const [working, setWorking] = useState(false)
  const [asking, setAsking] = useState<{ kind: BoardKind; id: string } | null>(null)
  // 이 문의를 보낸 기기의 차단 번호. null = 차단 안 됨, 'unready' = 서버에 기능이 없음, undefined = 확인 중이거나 확인하지 못함
  const [block, setBlock] = useState<string | null | undefined>(undefined)
  const [askBlock, setAskBlock] = useState(false)
  const [requestId] = useState(requestIds)
  const busy = useRef(false)

  useEffect(() => {
    let live = true
    getPost(id).then(
      (d) => live && setDetail(d),
      (e: unknown) => live && setError(fail(e)),
    )
    // 차단 여부를 확인하지 못해도 문의와 답변은 그대로 쓸 수 있다
    blockOf(id).then(
      (b) => live && setBlock(b),
      (e: unknown) => live && setBlock(isUnready(e) ? 'unready' : undefined),
    )
    return () => {
      live = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id])

  const run = async (action: () => Promise<unknown>, done: string, offset = detail?.replies_offset ?? 0) => {
    if (busy.current) return
    busy.current = true
    setWorking(true)
    setError(null)
    setNotice(null)
    try {
      await action()
      setDetail(await getPost(id, offset))
      setNotice(done)
    } catch (e) {
      setError(fail(e))
    } finally {
      busy.current = false
      setWorking(false)
    }
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!detail) return
    void run(
      async () => {
        await replyPost(id, text, requestId(text))
        setText('')
      },
      '답글을 남겼어요.',
      Math.floor(detail.post.reply_count / PAGE) * PAGE,
    )
  }
  const remove = async (what: { kind: BoardKind; id: string }) => {
    setAsking(null)
    if (what.kind === 'reply') return run(() => removeAny('reply', what.id), '답글을 삭제했어요.')
    if (busy.current) return
    busy.current = true
    setWorking(true)
    try {
      await removeAny('post', what.id)
      onBack('글을 삭제했어요.')
    } catch (e) {
      setError(fail(e))
      busy.current = false
      setWorking(false)
    }
  }
  const toggleBlock = () => {
    setAskBlock(false)
    void run(async () => {
      if (block) {
        await unblockDevice(block)
        setBlock(null)
      } else setBlock(await blockDevice(id))
    }, block ? '차단을 풀었어요.' : '이 기기를 차단했어요.')
  }
  /** 글과 답글이 함께 쓰는 숨기기·신고 확인·삭제 버튼 */
  const tools = (kind: BoardKind, x: { id: string; is_hidden: boolean; report_count: number }) => (
    <>
      {x.report_count > 0 && !x.is_hidden && (
        <button disabled={working} onClick={() => void run(() => setHidden(kind, x.id, false), '신고를 확인했어요.')}>
          문제 없음
        </button>
      )}
      <button disabled={working} onClick={() => void run(() => setHidden(kind, x.id, !x.is_hidden), x.is_hidden ? '다시 보이게 했어요.' : '숨겼어요.')}>
        {x.is_hidden ? '되돌리기' : '숨기기'}
      </button>
      <button className="bad" disabled={working} onClick={() => setAsking({ kind, id: x.id })}>
        삭제
      </button>
    </>
  )

  const post = detail?.post
  return (
    <>
      <button type="button" className="ghost small" onClick={() => onBack()} disabled={working}>
        <Icon name="back" size={16} /> 목록
      </button>
      {notice && (
        <p className="ok-note" role="status">
          {notice}
        </p>
      )}
      {error && (
        <p className="bad-note" role="alert">
          {error}
        </p>
      )}
      {!post && !error && <p className="ib-empty">불러오는 중이에요…</p>}
      {detail && post && (
        <>
          <article className="card ad-post">
            <span className="ad-marks">
              {categoryName(post.category)}
              <i>{post.is_private ? '비공개' : '공개'}</i>
              {post.report_count > 0 && <i className="bad">신고 {post.report_count}</i>}
              {post.is_hidden && <i className="bad">숨김</i>}
              {block && block !== 'unready' && <i className="bad">차단한 기기</i>}
              <i className={post.status === 'answered' ? 'ok' : ''}>{post.status === 'answered' ? '답변 완료' : '접수'}</i>
            </span>
            <h1>{post.title}</h1>
            <small>
              {post.nickname} · {boardDate(post.created_at)}
            </small>
            {post.context && <p className="ib-context-line">{post.context}</p>}
            <p className="ib-body t-pre">{post.body}</p>
            <div className="ad-tools">
              <button disabled={working} onClick={() => void run(() => setStatus(id, post.status === 'open' ? 'answered' : 'open'), '상태를 바꿨어요.')}>
                {post.status === 'open' ? '답변 완료로' : '접수로'}
              </button>
              {tools('post', post)}
              <button className={block ? '' : 'bad'} disabled={working || block === undefined || block === 'unready'} aria-describedby={block === 'unready' ? 'ad-block-off' : undefined} onClick={() => setAskBlock(true)}>
                {block && block !== 'unready' ? '차단 풀기' : '이 기기 차단'}
              </button>
            </div>
            {block === 'unready' && (
              <p id="ad-block-off" className="ib-privacy ad-block-off">
                {BLOCK_UNREADY}
              </p>
            )}
          </article>
          <h2 className="ad-h2">답글 {post.reply_count}</h2>
          {detail.replies.map((r) => (
            <article key={r.id} className={`card ib-comment ad-reply ${r.is_operator ? 'from-admin' : ''}`}>
              <div>
                {r.is_operator ? <em className="g-tag op">운영자</em> : <b>{r.nickname}</b>}
                {r.report_count > 0 && <small className="bad">신고 {r.report_count}</small>}
                {r.is_hidden && <small className="bad">숨김</small>}
                <time dateTime={r.created_at}>{boardDate(r.created_at)}</time>
              </div>
              <p className="ib-body t-pre">{r.body}</p>
              <div className="ad-tools">{tools('reply', r)}</div>
            </article>
          ))}
          {(detail.replies_offset > 0 || detail.replies_more) && (
            <nav className="ib-pages" aria-label="답글 페이지">
              <button disabled={working || detail.replies_offset === 0} onClick={() => void run(async () => undefined, '', detail.replies_offset - PAGE)}>
                이전 답글
              </button>
              <button disabled={working || !detail.replies_more} onClick={() => void run(async () => undefined, '', detail.replies_offset + PAGE)}>
                다음 답글
              </button>
            </nav>
          )}
          <form className="card ib-comment-form" onSubmit={submit}>
            <label className="ib-field">
              운영자 답글
              <textarea className="g-input" rows={4} required maxLength={REPLY_MAX} value={text} disabled={working} onChange={(e) => setText(e.target.value)} />
              <small>{boardLength(text)}/1,500</small>
            </label>
            <div className="ib-actions">
              <button className="primary" disabled={working || !text.trim()}>
                {working ? '처리 중…' : '답글 달기'}
              </button>
            </div>
          </form>
        </>
      )}
      {askBlock && (
        <ConfirmDialog title={block ? '차단을 풀까요?' : '이 문의를 보낸 기기를 차단할까요?'} stay="취소" leave={block ? '차단 풀기' : '차단'} onStay={() => setAskBlock(false)} onLeave={toggleBlock}>
          {block ? '이 기기에서 다시 문의를 보낼 수 있어요.' : '새로 보내거나 이어 쓸 수 없어요. 받은 답변과 공지는 계속 봐요.'}
        </ConfirmDialog>
      )}
      {asking && <ConfirmDialog title={asking.kind === 'post' ? '글과 답글을 모두 삭제할까요?' : '답글을 삭제할까요?'} stay="취소" leave="삭제" onStay={() => setAsking(null)} onLeave={() => void remove(asking)} />}
    </>
  )
}
