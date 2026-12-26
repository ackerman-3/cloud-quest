// 게시판: 익명 문의("문의" 탭)와 공지("공지" 탭, Notices.tsx). 두 탭은 서로 다른 서버 함수를 불러서 한쪽이 안 돼도 다른 쪽은 보인다.
// 문의(2026-12-23): 누구나 읽고 쓴다. 공개 글은 누구나, 비공개 글은 쓴 기기와 운영자만 본다(판정은 서버).
// 사용자가 쓴 글은 모두 일반 글자로만 그린다.
import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { addBoardReply, boardMessage, createBoardPost, deleteMine, getBoardPost, keptDrafts, listBoard, reportBoard, requestIds, type BoardTab } from '../board'
import { boardNickname, saveNickname } from '../boardDevice'
import { BOARD_CATEGORIES, boardDate, boardDay, boardLength, BODY_MAX, categoryName, newDraft, REPLY_MAX, TITLE_MAX, type BoardCategory, type BoardDetail, type BoardKind, type BoardList, type PostDraft } from '../data/board'
import { cleanNickname, nicknameError, randomNickname } from '../data/nicknames'
import { refreshNotices, useNotices } from '../notices'
import { PixelArt } from './Art'
import { ConfirmDialog } from './ConfirmDialog'
import { Check, Icon, TopBar } from './Kit'
import { NoticeList, PinnedNotices } from './Notices'
import { ProblemPicker } from './ProblemPicker'
import type { ProblemProject } from '../problems'
import '../board.css'

/** 확인 창에 물어볼 일. 대상은 물어본 때의 번호를 담아 둔다 */
type Ask = { do: 'close' } | { do: 'delete' | 'report'; kind: BoardKind; id: string }
const TABS: { id: BoardTab; label: string }[] = [{ id: 'all', label: '전체' }, ...BOARD_CATEGORIES]
const PAGE = 50

/** problems: 문제 문의에서 고를 수 있는 문제. report: 문제 해설에서 연 문제 문의. 미리 골라 둘 문제이며, 쓰기 화면부터 열고 보낸 뒤 onBack으로 문제에 돌아간다. onWriting: 글이나 답글을 쓰는 중인지 알린다 */
export function InquiryBoard({ problems, onBack, onWriting, report = null }: { problems: ProblemProject[]; onBack: () => void; onWriting?: (on: boolean) => void; report?: string | null }) {
  const news = useNotices()
  // 처음에는 늘 문의 탭. openNotice는 중요 공지 줄을 눌러 왔을 때 펼칠 공지
  const [section, setSection] = useState<'ask' | 'notice'>('ask')
  const [openNotice, setOpenNotice] = useState<string | null>(null)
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
  const [picking, setPicking] = useState(false)
  const pickButton = useRef<HTMLButtonElement>(null)
  const [postId] = useState(requestIds)
  const [replyId] = useState(requestIds)
  const busy = useRef(false)
  const opened = useRef(0)

  const writing = view === 'compose' || (view === 'detail' && !!reply.trim())
  useEffect(() => {
    onWriting?.(writing)
    return () => onWriting?.(false)
  }, [writing, onWriting])

  // 목록: 조건이 바뀌면 다시 불러오고, 늦게 온 예전 응답은 버린다
  const query = JSON.stringify([tab, mine, search, page, refresh])
  useEffect(() => {
    if (view !== 'list' || section !== 'ask') return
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
  }, [view, section, query, page, tab, mine, search])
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
  const show = (next: typeof section, id: string | null = null) => {
    setSection(next)
    setOpenNotice(id)
    setNotice(null)
    window.scrollTo(0, 0)
  }
  const onTabKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const next = section === 'ask' ? 'notice' : 'ask'
    show(next)
    document.getElementById(`ib-t-${next}`)?.focus()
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
      setNotice('글을 올렸어요.')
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
      setNotice(a.do === 'report' ? '신고했어요. 이 기기에서는 더 보이지 않아요.' : a.kind === 'post' ? '글을 삭제했어요.' : '답글을 삭제했어요.')
    })
  }

  const pinned = <PinnedNotices notices={news.notices} onOpen={(id) => show('notice', id)} />
  const nickBar = (
    <div className="ib-nick">
      <label htmlFor="ib-nickname">닉네임</label>
      <div>
        <input id="ib-nickname" className="g-input" ref={nickInput} value={nickname} maxLength={20} autoComplete="off" disabled={working} aria-invalid={!!badNick} aria-describedby="ib-nick-note" onChange={(e) => editNick(e.target.value)} />
        <button type="button" className="ghost" disabled={working} onClick={() => editNick(randomNickname(nickname))}>
          랜덤
        </button>
      </div>
      <small id="ib-nick-note" className={badNick ? 'bad' : ''} role={badNick ? 'alert' : undefined}>
        {badNick ?? '실명이나 연락처 같은 개인정보는 쓰지 마세요.'}
      </small>
    </div>
  )

  return (
    <div className="inquiry-board">
      <TopBar title={report ? '문제 문의' : view === 'compose' ? '글쓰기' : '게시판'} onBack={back} backLabel={report ? '풀던 문제로' : view === 'list' ? '홈으로' : '게시판 목록으로'} backOff={working}>
        {view === 'list' && (
          <button
            type="button"
            className="g-icon-btn end"
            onClick={() => {
              void refreshNotices()
              if (section === 'ask') setRefresh((n) => n + 1)
            }}
            aria-label="다시 불러오기"
            disabled={section === 'ask' && !now}
          >
            <Icon name="refresh" size={22} />
          </button>
        )}
      </TopBar>
      {view === 'list' && news.enabled && (
        <div className="g-tabs ib-sections" role="tablist" aria-label="게시판" onKeyDown={onTabKey}>
          {(
            [
              ['ask', '문의'],
              ['notice', '공지'],
            ] as const
          ).map(([id, label]) => (
            <button type="button" key={id} id={`ib-t-${id}`} className={section === id ? 'on' : ''} role="tab" aria-selected={section === id} aria-controls="ib-panel" tabIndex={section === id ? 0 : -1} aria-label={id === 'notice' && news.unseen > 0 ? `공지, 새 공지 ${news.unseen}개` : undefined} onClick={() => show(id)}>
              {label}
              {id === 'notice' && news.unseen > 0 && <em className="g-num" aria-hidden>{news.unseen > 9 ? '9+' : news.unseen}</em>}
            </button>
          ))}
        </div>
      )}
      <main className="ib-main" id="ib-panel" {...(view === 'list' && news.enabled ? { role: 'tabpanel', 'aria-labelledby': `ib-t-${section}` } : {})}>
        {notice && (
          <p className="ok-note" role="status">
            {notice}
          </p>
        )}
        {error && (
          <div className="bad-note" role="alert" ref={errorBox}>
            {error}
            {view === 'compose' && <small>쓴 글은 그대로 있어요.</small>}
            {view === 'detail' && !detail && (
              <button type="button" className="ghost small" onClick={toList}>
                목록으로
              </button>
            )}
          </div>
        )}

        {view === 'list' && section === 'notice' && <NoticeList key={openNotice} start={openNotice} />}
        {view === 'list' &&
          section === 'ask' &&
          (now?.error ? (
            <>
              {pinned}
              <section className="ib-login">
                <span className="ib-mark" aria-hidden>
                  <Icon name="refresh" size={28} />
                </span>
                <h2>문의를 불러오지 못했어요</h2>
                <p>{now.error}</p>
                <button type="button" className="primary" onClick={() => setRefresh((n) => n + 1)}>
                  다시 시도
                </button>
              </section>
            </>
          ) : (
            <>
              <section className="ib-intro">
                <div>
                  <h2>무엇이든 편하게 남겨 주세요</h2>
                  <p>글은 익명으로 올라가요.</p>
                </div>
                <button type="button" className="primary" onClick={() => go('compose')}>
                  글쓰기
                </button>
              </section>
              {pinned}
              <div className="ib-find">
                <label className="g-field">
                  <Icon name="search" />
                  <input
                    aria-label="제목과 내용 검색"
                    placeholder="검색"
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
                  className="ib-mine"
                  aria-pressed={mine}
                  onClick={() => {
                    setMine(!mine)
                    setPage(0)
                  }}
                >
                  <Check on={mine} />
                  내 글
                </button>
              </div>
              <div className="g-filters" role="group" aria-label="글 종류">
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
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>
              {!now && (
                <p className="ib-empty" role="status">
                  글을 불러오는 중이에요…
                </p>
              )}
              {now?.list && !now.list.posts.length && (
                <div className="ib-empty">
                  <PostIcon id={tab === 'all' ? 'question' : tab} />
                  <b>{search || mine || tab !== 'all' ? '조건에 맞는 글이 없어요' : '아직 글이 없어요'}</b>
                </div>
              )}
              {!!now?.list?.posts.length && (
                <ul className="ib-list">
                  {now.list.posts.map((post) => (
                    <li key={post.id}>
                      <button type="button" className="card ib-row" onClick={() => openPost(post.id)}>
                        <PostIcon id={post.category} />
                        <span className="ib-row-text">
                          <span className="ib-row-top">
                            {post.is_private && <Lock />}
                            <b className="t-1">{post.title}</b>
                            <Status post={post} />
                          </span>
                          <span className="ib-excerpt t-1">{post.excerpt}</span>
                          <span className="ib-row-meta">
                            <span className="t-1">
                              {post.nickname}
                              {post.is_mine && ' (나)'} · <time dateTime={post.created_at}>{boardDay(post.created_at)}</time>
                            </span>
                            <i className={post.reply_count ? 'on' : ''}>답글 {post.reply_count}</i>
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {now?.list && (page > 0 || now.list.has_more) && (
                <nav className="ib-pages" aria-label="게시글 페이지">
                  <button className="ghost small" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                    이전
                  </button>
                  <span>{page + 1} 페이지</span>
                  <button className="ghost small" disabled={!now.list.has_more} onClick={() => setPage((p) => p + 1)}>
                    다음
                  </button>
                </nav>
              )}
              <p className="ib-privacy lock">
                <PixelArt name="i_lock" />
                <span>비공개 글은 기기를 바꾸거나 앱을 지우면 다시 볼 수 없어요.</span>
              </p>
            </>
          ))}

        {view === 'compose' && (
          <form className="card ib-compose" onSubmit={submitPost}>
            {nickBar}
            {!report && (
              <fieldset disabled={working}>
                <legend>분류</legend>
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
            {draft.category === 'question' && (
              <fieldset disabled={working}>
                <legend>
                  어떤 문제인가요? <small>안 골라도 돼요</small>
                </legend>
                <div className={`ib-context ${draft.context ? '' : 'none'}`}>
                  {draft.context && <b>{draft.context}</b>}
                  <span key="act">
                    <button type="button" ref={pickButton} className={draft.context ? 'ghost small' : 'ghost'} aria-label={draft.context ? '문제 바꾸기' : undefined} aria-haspopup="dialog" onClick={() => setPicking(true)}>
                      {draft.context ? '바꾸기' : '문제 고르기'}
                    </button>
                    {draft.context && (
                      <button
                        type="button"
                        className="ghost small"
                        aria-label="고른 문제 지우기"
                        onClick={() => {
                          edit({ ...draft, context: null })
                          pickButton.current?.focus()
                        }}
                      >
                        지우기
                      </button>
                    )}
                  </span>
                </div>
              </fieldset>
            )}
            <label className="ib-field">
              제목
              <input className="g-input" required maxLength={TITLE_MAX} value={draft.title} disabled={working} onChange={(e) => edit({ ...draft, title: e.target.value })} />
              <small>
                {boardLength(draft.title)}/{TITLE_MAX}
              </small>
            </label>
            <label className="ib-field">
              내용
              <textarea className="g-input" required maxLength={BODY_MAX} rows={7} placeholder={report ? '문제나 해설에서 궁금하거나 이상한 점을 적어 주세요' : '궁금한 점이나 의견을 적어 주세요'} value={draft.body} disabled={working} onChange={(e) => edit({ ...draft, body: e.target.value })} />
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
                  <b>
                    <Lock /> 비공개
                  </b>
                  <small>나와 운영자만 봐요</small>
                </button>
              </div>
            </fieldset>
            {draft.is_private && <p className="ib-privacy">비공개 글은 기기를 바꾸거나 앱을 지우면 다시 볼 수 없어요.</p>}
            <div className="ib-actions">
              <button type="button" className="ghost" disabled={working} onClick={back}>
                취소
              </button>
              <button className="primary" disabled={working || !draft.title.trim() || !draft.body.trim()}>
                {working ? '올리는 중…' : '글 올리기'}
              </button>
            </div>
          </form>
        )}

        {view === 'sent' && (
          <section className="ib-login">
            <span className="ib-mark" aria-hidden>
              <Icon name="check" size={30} width={3} />
            </span>
            <h2>문의를 남겼어요</h2>
            <p>답변은 홈의 게시판에서 볼 수 있어요.</p>
            <button type="button" className="primary" onClick={onBack}>
              풀던 문제로 돌아가기
            </button>
          </section>
        )}

        {view === 'detail' && !detail && !error && (
          <p role="status" className="ib-empty">
            글을 여는 중이에요…
          </p>
        )}
        {view === 'detail' && detail && (
          <>
            <article className="card ib-detail">
              <div className="ib-detail-top">
                <span>
                  <PostIcon id={detail.post.category} />
                  <i>{categoryName(detail.post.category)}</i> · {detail.post.is_private && <Lock />}
                  {detail.post.is_private ? '비공개' : '공개'}
                </span>
                <Status post={detail.post} />
              </div>
              <h2>{detail.post.title}</h2>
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
                  <button className="ib-report" disabled={working} onClick={() => setAsk({ do: 'report', kind: 'post', id: detail.post.id })}>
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
                <article key={r.id} className={`card ib-comment ${r.is_operator ? 'from-admin' : ''}`}>
                  <div>
                    {r.is_operator ? <em className="g-tag op">운영자</em> : <b>{r.nickname}</b>}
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
                  <button className="ghost small" disabled={working || detail.replies_offset === 0} onClick={() => void load(detail.post.id, detail.replies_offset - PAGE)}>
                    이전 답글
                  </button>
                  <span>{Math.floor(detail.replies_offset / PAGE) + 1} 페이지</span>
                  <button className="ghost small" disabled={working || !detail.replies_more} onClick={() => void load(detail.post.id, detail.replies_offset + PAGE)}>
                    다음 답글
                  </button>
                </nav>
              )}
              {!detail.post.is_hidden && (
                <form onSubmit={submitReply} className="card ib-comment-form">
                  {nickBar}
                  <label className="ib-field">
                    답글 쓰기
                    <textarea className="g-input" rows={3} required maxLength={REPLY_MAX} value={reply} disabled={working} onChange={(e) => setReply(e.target.value)} placeholder="답글을 적어 주세요" />
                    <small>{boardLength(reply)}/1,500</small>
                  </label>
                  <div className="ib-actions">
                    <button className="primary" disabled={working || !reply.trim()}>
                      {working ? '등록 중…' : '답글 달기'}
                    </button>
                  </div>
                </form>
              )}
            </section>
          </>
        )}
      </main>
      {picking && <ProblemPicker projects={problems} value={draft.context} onPick={(context) => edit({ ...draft, context })} onClose={() => setPicking(false)} />}
      {ask && (
        <ConfirmDialog
          title={ask.do === 'close' ? '작성 중인 글이 있어요' : ask.do === 'report' ? `이 ${ask.kind === 'post' ? '글' : '답글'}을 신고할까요?` : ask.kind === 'post' ? '글과 답글을 모두 삭제할까요?' : '답글을 삭제할까요?'}
          stay={ask.do === 'close' ? '계속 쓰기' : '취소'}
          leave={ask.do === 'close' ? '저장 안 하고 닫기' : ask.do === 'report' ? '신고' : '삭제'}
          onStay={() => setAsk(null)}
          onLeave={() => answer(ask)}
        />
      )}
    </div>
  )
}

const MARKS: Record<BoardCategory, string> = { question: 'Q', bug: '!', etc: '+' }
/** 분류 아이콘. 모양은 글자로, 뜻은 화면 낭독용 이름으로 전한다 */
function PostIcon({ id }: { id: BoardCategory }) {
  return (
    <span className={`ib-ic ${id}`} role="img" aria-label={categoryName(id)}>
      {MARKS[id] ?? '+'}
    </span>
  )
}

/** 비공개 자물쇠 */
function Lock() {
  return (
    <svg className="ib-lock" viewBox="0 0 16 16" role="img" aria-label="비공개">
      <path d="M5 7V5a3 3 0 0 1 6 0v2" />
      <rect x="3" y="7" width="10" height="7" rx="1.8" />
    </svg>
  )
}

function Status({ post }: { post: { status: string; is_hidden: boolean } }) {
  if (post.is_hidden) return <em className="g-tag">운영자가 가린 글</em>
  return <em className={`g-tag ${post.status === 'answered' ? 'ok' : ''}`}>{post.status === 'answered' ? '답변 완료' : '접수'}</em>
}
