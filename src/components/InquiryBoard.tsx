// 익명 게시판(2026-12-23): 누구나 읽고 쓴다. 공개 글은 누구나, 비공개 글은 쓴 기기와 운영자만 본다(판정은 서버).
// 사용자가 쓴 글은 모두 일반 글자로만 그린다.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { addBoardReply, boardMessage, createBoardPost, deleteMine, getBoardPost, keptDrafts, listBoard, reportBoard, requestIds, type BoardTab } from '../board'
import { boardNickname, saveNickname } from '../boardDevice'
import { BOARD_CATEGORIES, boardDate, boardLength, BODY_MAX, categoryName, newDraft, NOTE_COLORS, REPLY_MAX, TITLE_MAX, type BoardDetail, type BoardKind, type BoardList, type PostDraft } from '../data/board'
import { cleanNickname, nicknameError, randomNickname } from '../data/nicknames'
import { ConfirmDialog } from './ConfirmDialog'
import '../board.css'

/** 확인 창에 물어볼 일. 대상은 물어본 때의 번호를 담아 둔다 */
type Ask = { do: 'close' } | { do: 'delete' | 'report'; kind: BoardKind; id: string }
const TABS: { id: BoardTab; label: string }[] = [{ id: 'all', label: '전체' }, ...BOARD_CATEGORIES]
const PAGE = 50

/** report: 문제 해설에서 연 문제 문의. 자동으로 붙일 글이며, 쓰기 화면부터 열고 보낸 뒤 onBack으로 문제에 돌아간다 */
export function InquiryBoard({ onBack, report = null }: { onBack: () => void; report?: string | null }) {
  const [view, setView] = useState<'list' | 'compose' | 'detail' | 'sent'>(report ? 'compose' : 'list')
  const [tab, setTab] = useState<BoardTab>('all')
  const [mine, setMine] = useState(false)
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [refresh, setRefresh] = useState(0)
  const [result, setResult] = useState<{ query: string; list?: BoardList; error?: string } | null>(null)
  const [detail, setDetail] = useState<BoardDetail | null>(null)
  const [draft, setDraft] = useState<PostDraft>(() => keptDrafts.get(report ?? '') ?? newDraft(report))
  const [reply, setReply] = useState('')
  const [nickname, setNickname] = useState(boardNickname)
  const [badNick, setBadNick] = useState<string | null>(null)
  const nickInput = useRef<HTMLInputElement>(null)
  const errorBox = useRef<HTMLDivElement>(null)
  const [working, setWorking] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [ask, setAsk] = useState<Ask | null>(null)
  const [postId] = useState(requestIds)
  const [replyId] = useState(requestIds)
  const busy = useRef(false)
  const opened = useRef(0)

  // 목록: 조건이 바뀌면 다시 불러오고, 늦게 온 예전 응답은 버린다
  const query = JSON.stringify([tab, mine, search, page, refresh])
  useEffect(() => {
    if (view !== 'list') return
    let live = true
    const timer = window.setTimeout(() => {
      listBoard(page, tab, mine, search).then(
        (list) => live && setResult({ query, list }),
        (e: unknown) => live && setResult({ query, error: boardMessage(e) }),
      )
    }, search ? 250 : 0)
    return () => {
      live = false
      window.clearTimeout(timer)
    }
  }, [view, query, page, tab, mine, search])
  const now = result?.query === query ? result : null

  // 보내기 버튼은 아래쪽, 오류는 위쪽에 있으므로 오류가 생기면 보이는 곳으로 옮긴다
  useEffect(() => {
    if (error) errorBox.current?.scrollIntoView({ block: 'center' })
  }, [error])

  const editNick = (v: string) => {
    setNickname(v)
    setBadNick(null)
    if (!nicknameError(v)) saveNickname(cleanNickname(v))
  }
  /** 보내기 전에 닉네임부터 확인한다. 막히면 이유를 닉네임 칸에 보여 주고 쓴 글은 그대로 둔다 */
  const nickReady = () => {
    const why = nicknameError(nickname)
    setBadNick(why)
    if (why) nickInput.current?.focus()
    else setNickname(cleanNickname(nickname))
    return !why
  }

  // 쓰다 만 글은 화면을 옮기거나 전송이 실패해도 남긴다
  const edit = (next: PostDraft) => {
    setDraft(next)
    if (next.title.trim() || next.body.trim()) keptDrafts.set(report ?? '', next)
    else keptDrafts.delete(report ?? '')
  }
  const dropDraft = () => {
    keptDrafts.delete(report ?? '')
    setDraft(newDraft(report))
  }

  const load = async (id: string, offset = 0) => {
    const n = ++opened.current
    setDetail(null)
    try {
      const next = await getBoardPost(id, offset)
      if (n === opened.current) setDetail(next)
    } catch (e) {
      if (n === opened.current) setError(boardMessage(e))
    }
  }
  const go = (next: typeof view) => {
    opened.current++
    setView(next)
    setError(null)
    setNotice(null)
    window.scrollTo(0, 0)
  }
  const toList = () => {
    go('list')
    setDetail(null)
    setRefresh((n) => n + 1)
  }
  const openPost = (id: string) => {
    go('detail')
    setReply('')
    void load(id)
  }
  const leave = () => (report ? onBack() : toList())
  const back = () => {
    if (working) return
    if (view === 'compose' && (draft.title.trim() || draft.body.trim())) setAsk({ do: 'close' })
    else if (view === 'list' || view === 'sent') onBack()
    else leave()
  }

  const run = async (action: () => Promise<void>) => {
    if (busy.current) return
    busy.current = true
    setWorking(true)
    setError(null)
    setNotice(null)
    try {
      await action()
    } catch (e) {
      setError(boardMessage(e))
    } finally {
      busy.current = false
      setWorking(false)
    }
  }
  const submitPost = (e: FormEvent) => {
    e.preventDefault()
    if (!nickReady()) return
    void run(async () => {
      const id = await createBoardPost(draft, nickname, postId(JSON.stringify(draft)))
      dropDraft()
      if (report) return go('sent')
      openPost(id)
      setNotice('메모를 남겼어요.')
    })
  }
  const submitReply = (e: FormEvent) => {
    e.preventDefault()
    if (!detail || !nickReady()) return
    const { post } = detail
    void run(async () => {
      await addBoardReply(post.id, reply, nickname, replyId(post.id + reply))
      setReply('')
      // 방금 쓴 답글이 있는 마지막 쪽을 연다(서버가 마지막 쪽으로 맞춰 준다)
      await load(post.id, Math.floor(post.reply_count / PAGE) * PAGE)
      setNotice('답글을 남겼어요.')
    })
  }
  const answer = (a: Ask) => {
    setAsk(null)
    if (a.do === 'close') {
      dropDraft()
      return leave()
    }
    void run(async () => {
      await (a.do === 'delete' ? deleteMine : reportBoard)(a.kind, a.id)
      if (a.kind === 'post') toList()
      else if (detail) await load(detail.post.id, detail.replies_offset)
      setNotice(a.do === 'report' ? '신고했어요. 이 기기에서는 더 보이지 않아요.' : a.kind === 'post' ? '메모를 삭제했어요.' : '답글을 삭제했어요.')
    })
  }

  const nickBar = (
    <div className="ib-nick">
      <label htmlFor="ib-nickname">닉네임</label>
      <div>
        <input id="ib-nickname" ref={nickInput} value={nickname} maxLength={20} autoComplete="off" disabled={working} aria-invalid={!!badNick} aria-describedby="ib-nick-note" onChange={(e) => editNick(e.target.value)} />
        <button type="button" disabled={working} onClick={() => editNick(randomNickname(nickname))}>
          🎲 랜덤
        </button>
      </div>
      <small id="ib-nick-note" className={badNick ? 'bad' : ''} role={badNick ? 'alert' : undefined}>
        {badNick ?? '실명이나 연락처는 쓰지 마세요. 다른 사람과 닉네임이 같을 수 있어요.'}
      </small>
    </div>
  )

  return (
    <div className="inquiry-board">
      <header className="ib-head">
        <button type="button" onClick={back} disabled={working} aria-label={report ? '풀던 문제로' : view === 'list' ? '홈으로' : '게시판 목록으로'}>
          ‹
        </button>
        <b>{report ? '문제 문의' : view === 'compose' ? '메모 남기기' : '문의 게시판'}</b>
        {view === 'list' ? (
          <button type="button" onClick={() => setRefresh((n) => n + 1)} aria-label="새로고침" disabled={!now}>
            ↻
          </button>
        ) : (
          <span />
        )}
      </header>
      <main className="ib-main">
        {notice && (
          <p className="ib-notice" role="status">
            {notice}
          </p>
        )}
        {error && (
          <div className="ib-error" role="alert" ref={errorBox}>
            {error}
            {view === 'compose' && <small>쓴 글은 그대로 있어요.</small>}
            {view === 'detail' && !detail && (
              <button type="button" onClick={toList}>
                목록으로
              </button>
            )}
          </div>
        )}

        {view === 'list' &&
          (now?.error ? (
            <section className="ib-login">
              <span className="ib-big-note" aria-hidden>
                ✎
              </span>
              <h1>게시판을 준비 중이에요</h1>
              <p>{now.error.replace('게시판을 준비 중이에요. ', '')}</p>
              <button type="button" className="ib-primary" onClick={() => setRefresh((n) => n + 1)}>
                다시 시도
              </button>
            </section>
          ) : (
            <>
              <section className="ib-intro">
                <div>
                  <h1>문의 게시판</h1>
                  <p>익명으로 문의와 의견을 나눠 보세요.</p>
                </div>
                <button type="button" className="ib-primary" onClick={() => go('compose')}>
                  ＋ 메모 남기기
                </button>
              </section>
              <div className="ib-tabs" role="group" aria-label="글 종류">
                {TABS.map((t) => (
                  <button
                    type="button"
                    key={t.id}
                    className={tab === t.id ? 'active' : ''}
                    aria-pressed={tab === t.id}
                    onClick={() => {
                      setTab(t.id)
                      setPage(0)
                    }}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
              <div className="ib-find">
                <label className="ib-search">
                  <span aria-hidden>⌕</span>
                  <input
                    aria-label="제목과 내용 검색"
                    placeholder="메모 검색"
                    maxLength={80}
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value)
                      setPage(0)
                    }}
                  />
                </label>
                <button
                  type="button"
                  className={mine ? 'on' : ''}
                  aria-pressed={mine}
                  onClick={() => {
                    setMine(!mine)
                    setPage(0)
                  }}
                >
                  <i aria-hidden>{mine ? '✓' : ''}</i>내 글
                </button>
              </div>
              <p className="ib-privacy">🔒 비공개 글은 쓴 기기와 운영자에게만 보여요. 기기를 바꾸거나 앱을 지우면 다시 볼 수 없어요.</p>
              {!now && (
                <p className="ib-empty" role="status">
                  메모를 가져오는 중이에요…
                </p>
              )}
              {now?.list && !now.list.posts.length && (
                <div className="ib-empty">
                  <b>{search || mine || tab !== 'all' ? '조건에 맞는 메모가 없어요' : '아직 붙어 있는 메모가 없어요'}</b>
                </div>
              )}
              {now?.list && (
                <div className="ib-wall">
                  {now.list.posts.map((post) => (
                    <button type="button" className={`ib-note note-${post.color}`} key={post.id} onClick={() => openPost(post.id)}>
                      <i className="ib-pin" aria-hidden />
                      <span className="ib-note-top">
                        <span>
                          {categoryName(post.category)}
                          {post.is_private && ' · 🔒 비공개'}
                        </span>
                        <Status post={post} />
                      </span>
                      <strong>{post.title}</strong>
                      <p>{post.excerpt}</p>
                      <span className="ib-note-bottom">
                        <span>
                          {post.nickname}
                          {post.is_mine && ' (나)'}
                        </span>
                        <span>답글 {post.reply_count}</span>
                      </span>
                      <time dateTime={post.created_at}>{boardDate(post.created_at)}</time>
                    </button>
                  ))}
                </div>
              )}
              {now?.list && (page > 0 || now.list.has_more) && (
                <nav className="ib-pages" aria-label="게시글 페이지">
                  <button disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                    이전
                  </button>
                  <span>{page + 1} 페이지</span>
                  <button disabled={!now.list.has_more} onClick={() => setPage((p) => p + 1)}>
                    다음
                  </button>
                </nav>
              )}
            </>
          ))}

        {view === 'compose' && (
          <form className={`ib-compose note-${draft.color}`} onSubmit={submitPost}>
            <i className="ib-pin" aria-hidden />
            <h1>{report ? '어떤 점이 궁금한가요?' : '어떤 이야기를 남길까요?'}</h1>
            {nickBar}
            {draft.context ? (
              <div className="ib-context">
                <small>문제 문의에 함께 보내는 정보</small>
                <b>{draft.context}</b>
              </div>
            ) : (
              <fieldset disabled={working}>
                <legend>메모 유형</legend>
                <div className="ib-who ib-kinds">
                  {BOARD_CATEGORIES.map((c) => (
                    <button type="button" key={c.id} className={draft.category === c.id ? 'on' : ''} aria-pressed={draft.category === c.id} onClick={() => edit({ ...draft, category: c.id })}>
                      <b>{c.label}</b>
                      <small>{c.desc}</small>
                    </button>
                  ))}
                </div>
              </fieldset>
            )}
            <fieldset disabled={working}>
              <legend>메모 색상</legend>
              <div className="ib-colors">
                {NOTE_COLORS.map((c) => (
                  <button type="button" key={c.id} className={`note-${c.id} ${draft.color === c.id ? 'selected' : ''}`} aria-label={`${c.label} 메모`} aria-pressed={draft.color === c.id} onClick={() => edit({ ...draft, color: c.id })}>
                    {draft.color === c.id ? '✓' : ''}
                  </button>
                ))}
              </div>
            </fieldset>
            <label className="ib-field">
              제목
              <input required maxLength={TITLE_MAX} placeholder="한눈에 알 수 있는 제목" value={draft.title} disabled={working} onChange={(e) => edit({ ...draft, title: e.target.value })} />
              <small>
                {boardLength(draft.title)}/{TITLE_MAX}
              </small>
            </label>
            <label className="ib-field">
              내용
              <textarea required maxLength={BODY_MAX} rows={7} placeholder={report ? '문제나 해설에서 궁금하거나 이상한 점을 적어 주세요' : '궁금한 점이나 의견을 적어 주세요'} value={draft.body} disabled={working} onChange={(e) => edit({ ...draft, body: e.target.value })} />
              <small>{boardLength(draft.body)}/3,000</small>
            </label>
            <fieldset disabled={working}>
              <legend>누가 볼 수 있나요?</legend>
              <div className="ib-who">
                <button type="button" className={draft.is_private ? '' : 'on'} aria-pressed={!draft.is_private} onClick={() => edit({ ...draft, is_private: false })}>
                  <b>공개</b>
                  <small>모두 보고 답글을 달아요</small>
                </button>
                <button type="button" className={draft.is_private ? 'on' : ''} aria-pressed={draft.is_private} onClick={() => edit({ ...draft, is_private: true })}>
                  <b>🔒 비공개</b>
                  <small>나와 운영자만 봐요</small>
                </button>
              </div>
            </fieldset>
            <p className="ib-privacy">
              글에도 이름, 연락처 같은 개인정보는 적지 마세요.
              {draft.is_private && ' 비공개 글은 이 기기에서만 다시 볼 수 있고, 기기를 바꾸거나 앱을 지우면 볼 수 없어요.'}
            </p>
            <div className="ib-actions">
              <button type="button" className="ib-secondary" disabled={working} onClick={back}>
                취소
              </button>
              <button className="ib-primary" disabled={working || !draft.title.trim() || !draft.body.trim()}>
                {working ? '붙이는 중…' : '게시판에 붙이기'}
              </button>
            </div>
          </form>
        )}

        {view === 'sent' && (
          <section className="ib-login">
            <span className="ib-big-note" aria-hidden>
              ✓
            </span>
            <h1>문의를 남겼어요</h1>
            <p>답변은 홈의 문의 게시판에서 볼 수 있어요.</p>
            <button type="button" className="ib-primary" onClick={onBack}>
              풀던 문제로 돌아가기
            </button>
          </section>
        )}

        {view === 'detail' && !detail && !error && (
          <p role="status" className="ib-empty">
            메모를 여는 중이에요…
          </p>
        )}
        {view === 'detail' && detail && (
          <>
            <article className={`ib-detail note-${detail.post.color}`}>
              <i className="ib-pin" aria-hidden />
              <div className="ib-note-top">
                <span>
                  {categoryName(detail.post.category)} · {detail.post.is_private ? '🔒 비공개' : '공개'}
                </span>
                <Status post={detail.post} />
              </div>
              <h1>{detail.post.title}</h1>
              <p className="ib-byline">
                {detail.post.nickname}
                {detail.post.is_mine && ' (나)'} · {boardDate(detail.post.created_at)}
              </p>
              {detail.post.context && <p className="ib-context-line">{detail.post.context}</p>}
              <p className="ib-body t-pre">{detail.post.body}</p>
              <div className="ib-post-actions">
                {detail.post.is_mine ? (
                  <button className="ib-delete" disabled={working} onClick={() => setAsk({ do: 'delete', kind: 'post', id: detail.post.id })}>
                    글 삭제
                  </button>
                ) : (
                  <button disabled={working} onClick={() => setAsk({ do: 'report', kind: 'post', id: detail.post.id })}>
                    신고
                  </button>
                )}
              </div>
            </article>
            <section className="ib-comments">
              <h2>
                답글 <span>{detail.post.reply_count}</span>
              </h2>
              {!detail.replies.length && <p className="ib-privacy">아직 답글이 없어요.</p>}
              {detail.replies.map((r) => (
                <article key={r.id} className={`ib-comment ${r.is_operator ? 'from-admin' : ''}`}>
                  <div>
                    {r.is_operator ? <em>운영자</em> : <b>{r.nickname}</b>}
                    {r.is_mine && <small>(나)</small>}
                    {r.is_hidden && <small>운영자가 가린 답글이에요</small>}
                    <time dateTime={r.created_at}>{boardDate(r.created_at)}</time>
                  </div>
                  <p className="ib-body t-pre">{r.body}</p>
                  {r.is_mine ? (
                    <button className="ib-delete" disabled={working} onClick={() => setAsk({ do: 'delete', kind: 'reply', id: r.id })}>
                      삭제
                    </button>
                  ) : (
                    !r.is_operator &&
                    !detail.post.is_private && (
                      <button className="ib-report" disabled={working} onClick={() => setAsk({ do: 'report', kind: 'reply', id: r.id })}>
                        신고
                      </button>
                    )
                  )}
                </article>
              ))}
              {(detail.replies_offset > 0 || detail.replies_more) && (
                <nav className="ib-pages" aria-label="답글 페이지">
                  <button disabled={working || detail.replies_offset === 0} onClick={() => void load(detail.post.id, detail.replies_offset - PAGE)}>
                    이전 답글
                  </button>
                  <span>{Math.floor(detail.replies_offset / PAGE) + 1} 페이지</span>
                  <button disabled={working || !detail.replies_more} onClick={() => void load(detail.post.id, detail.replies_offset + PAGE)}>
                    다음 답글
                  </button>
                </nav>
              )}
              {!detail.post.is_hidden && (
                <form onSubmit={submitReply} className="ib-comment-form">
                  {nickBar}
                  <label className="ib-field">
                    답글 쓰기
                    <textarea rows={3} required maxLength={REPLY_MAX} value={reply} disabled={working} onChange={(e) => setReply(e.target.value)} placeholder="개인정보는 적지 마세요" />
                    <small>{boardLength(reply)}/1,500</small>
                  </label>
                  <div className="ib-actions">
                    <button className="ib-primary" disabled={working || !reply.trim()}>
                      {working ? '등록 중…' : '답글 달기'}
                    </button>
                  </div>
                </form>
              )}
            </section>
          </>
        )}
      </main>
      {ask && (
        <ConfirmDialog
          title={ask.do === 'close' ? '작성 중인 메모가 있어요' : ask.do === 'report' ? `이 ${ask.kind === 'post' ? '글' : '답글'}을 신고할까요?` : ask.kind === 'post' ? '메모와 답글을 모두 삭제할까요?' : '답글을 삭제할까요?'}
          stay={ask.do === 'close' ? '계속 쓰기' : '취소'}
          leave={ask.do === 'close' ? '저장 안 하고 닫기' : ask.do === 'report' ? '신고' : '삭제'}
          onStay={() => setAsk(null)}
          onLeave={() => answer(ask)}
        />
      )}
    </div>
  )
}

function Status({ post }: { post: { status: string; is_hidden: boolean } }) {
  if (post.is_hidden) return <em>운영자가 가린 글</em>
  return <em className={post.status === 'answered' ? 'answered' : ''}>{post.status === 'answered' ? '답변 완료' : '접수'}</em>
}
