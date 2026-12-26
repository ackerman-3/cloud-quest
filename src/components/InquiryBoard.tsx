// 문제 신고 및 피드백: 운영자에게 보낸 내용과 답변(기록 탭의 "앱 정보"에서 연다). 문제 해설의 "문제 문의"도 이 화면을 쓴다.
// 다른 사용자의 글과 답글은 보여 주지 않는다(2026-12-26, 거르는 곳은 board.ts). 사용자가 쓴 글은 모두 일반 글자로만 그린다.
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { addBoardReply, boardMessage, createBoardPost, deleteMine, getBoardPost, keptDrafts, listBoard, requestIds } from '../board'
import { BOARD_CATEGORIES, boardDate, boardDay, boardLength, BODY_MAX, categoryName, newDraft, REPLY_MAX, TITLE_MAX, type BoardCategory, type BoardDetail, type BoardKind, type BoardList, type PostDraft } from '../data/board'
import { PixelArt } from './Art'
import { ConfirmDialog } from './ConfirmDialog'
import { Icon, TopBar } from './Kit'
import { ProblemPicker } from './ProblemPicker'
import type { ProblemProject } from '../problems'
import '../board.css'

/** 확인 창에 물어볼 일. 대상은 물어본 때의 번호를 담아 둔다 */
type Ask = { do: 'close' } | { do: 'delete'; kind: BoardKind; id: string }

const LOST = '기기를 바꾸거나 앱을 지우면 보낸 내용과 답변을 다시 볼 수 없어요.'

/** problems: 문제 문의에서 고를 수 있는 문제. report: 문제 해설에서 연 문제 문의. 미리 골라 둘 문제이며, 쓰기 화면부터 열고 보낸 뒤 onBack으로 문제에 돌아간다. onWriting: 쓰는 중인지 알린다 */
export function InquiryBoard({ problems, onBack, onWriting, report = null }: { problems: ProblemProject[]; onBack: () => void; onWriting?: (on: boolean) => void; report?: string | null }) {
  const [view, setView] = useState<'list' | 'compose' | 'detail' | 'sent'>(report ? 'compose' : 'list')
  const [page, setPage] = useState(0)
  const [refresh, setRefresh] = useState(0)
  const [result, setResult] = useState<{ query: string; list?: BoardList; error?: string } | null>(null)
  const [detail, setDetail] = useState<Pick<BoardDetail, 'post' | 'replies'> | null>(null)
  const [draft, setDraft] = useState<PostDraft>(() => keptDrafts.get(report ?? '') ?? newDraft(report))
  const [reply, setReply] = useState('')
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

  // 목록: 쪽이 바뀌면 다시 불러오고, 늦게 온 예전 응답은 버린다
  const query = JSON.stringify([page, refresh])
  useEffect(() => {
    if (view !== 'list') return
    let live = true
    listBoard(page).then(
      (list) => live && setResult({ query, list }),
      (e: unknown) => live && setResult({ query, error: boardMessage(e) }),
    )
    return () => {
      live = false
    }
  }, [view, query, page])
  const now = result?.query === query ? result : null

  // 보내기 버튼은 아래쪽, 오류는 위쪽에 있으므로 오류가 생기면 보이는 곳으로 옮긴다
  useEffect(() => {
    if (error) errorBox.current?.scrollIntoView({ block: 'center' })
  }, [error])

  // 쓰다 만 문의는 화면을 옮기거나 전송이 실패해도 남긴다
  const edit = (next: PostDraft) => {
    setDraft(next)
    if (next.title.trim() || next.body.trim()) keptDrafts.set(report ?? '', next)
    else keptDrafts.delete(report ?? '')
  }
  const dropDraft = () => {
    keptDrafts.delete(report ?? '')
    setDraft(newDraft(report))
  }

  const load = async (id: string) => {
    const n = ++opened.current
    setDetail(null)
    try {
      const next = await getBoardPost(id)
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
    void run(async () => {
      const id = await createBoardPost(draft, postId(JSON.stringify(draft)))
      dropDraft()
      if (report) return go('sent')
      openPost(id)
      setNotice('보냈어요. 답변이 오면 여기에서 볼 수 있어요.')
    })
  }
  const submitReply = (e: FormEvent) => {
    e.preventDefault()
    if (!detail) return
    const { post } = detail
    void run(async () => {
      await addBoardReply(post, reply, replyId(post.id + reply))
      setReply('')
      await load(post.id)
      setNotice('보냈어요.')
    })
  }
  const answer = (a: Ask) => {
    setAsk(null)
    if (a.do === 'close') {
      dropDraft()
      return leave()
    }
    void run(async () => {
      await deleteMine(a.kind, a.id)
      if (a.kind === 'post') toList()
      else if (detail) await load(detail.post.id)
      setNotice('삭제했어요.')
    })
  }

  return (
    <div className="inquiry-board">
      <TopBar title={report ? '문제 문의' : view === 'compose' ? '작성하기' : '문제 신고 및 피드백'} onBack={back} backLabel={report ? '풀던 문제로' : view === 'list' ? '기록으로' : '목록으로'} backOff={working}>
        {view === 'list' && (
          <button
            type="button"
            className="g-icon-btn end"
            onClick={() => setRefresh((n) => n + 1)}
            aria-label="다시 불러오기"
            disabled={!now}
          >
            <Icon name="refresh" size={22} />
          </button>
        )}
      </TopBar>
      <main className="ib-main">
        {notice && (
          <p className="ok-note" role="status">
            {notice}
          </p>
        )}
        {error && (
          <div className="bad-note" role="alert" ref={errorBox}>
            {error}
            {view === 'compose' && <small>쓴 내용은 그대로 있어요.</small>}
            {view === 'detail' && !detail && (
              <button type="button" className="ghost small" onClick={toList}>
                목록으로
              </button>
            )}
          </div>
        )}

        {view === 'list' &&
          (now?.error ? (
            <section className="ib-login">
              <span className="ib-mark" aria-hidden>
                <Icon name="refresh" size={28} />
              </span>
              <h2>보낸 내용을 불러오지 못했어요</h2>
              <p>{now.error}</p>
              <button type="button" className="primary" onClick={() => setRefresh((n) => n + 1)}>
                다시 시도
              </button>
            </section>
          ) : (
            <>
              <section className="ib-intro">
                <div>
                  <h2>불편한 점이나 의견을 알려 주세요</h2>
                  <p>나와 운영자만 볼 수 있어요.</p>
                </div>
                <button type="button" className="primary" onClick={() => go('compose')}>
                  작성하기
                </button>
              </section>
              {!now && (
                <p className="ib-empty" role="status">
                  불러오는 중이에요…
                </p>
              )}
              {now?.list && !now.list.posts.length && (
                <div className="ib-empty">
                  <PostIcon id="question" />
                  <b>아직 보낸 내용이 없어요</b>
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
                            <b className="t-1">{post.title}</b>
                            <Status post={post} />
                          </span>
                          <span className="ib-excerpt t-1">{post.excerpt}</span>
                          <span className="ib-row-meta">
                            {categoryName(post.category)} · <time dateTime={post.created_at}>{boardDay(post.created_at)}</time>
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {now?.list && (page > 0 || now.list.has_more) && (
                <nav className="ib-pages" aria-label="보낸 내용 페이지">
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
                <span>{LOST}</span>
              </p>
            </>
          ))}

        {view === 'compose' && (
          <form className="card ib-compose" onSubmit={submitPost}>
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
            <p className="ib-privacy">
              실명이나 연락처 같은 개인정보는 쓰지 마세요. {LOST}
            </p>
            <div className="ib-actions">
              <button type="button" className="ghost" disabled={working} onClick={back}>
                취소
              </button>
              <button className="primary" disabled={working || !draft.title.trim() || !draft.body.trim()}>
                {working ? '보내는 중…' : report ? '문의 보내기' : '보내기'}
              </button>
            </div>
          </form>
        )}

        {view === 'sent' && (
          <section className="ib-login">
            <span className="ib-mark" aria-hidden>
              <Icon name="check" size={30} width={3} />
            </span>
            <h2>문의를 보냈어요</h2>
            <p>답변은 기록 탭의 ‘문제 신고 및 피드백’에서 볼 수 있어요.</p>
            <button type="button" className="primary" onClick={onBack}>
              풀던 문제로 돌아가기
            </button>
          </section>
        )}

        {view === 'detail' && !detail && !error && (
          <p role="status" className="ib-empty">
            여는 중이에요…
          </p>
        )}
        {view === 'detail' && detail && (
          <>
            <article className="card ib-detail">
              <div className="ib-detail-top">
                <span>
                  <PostIcon id={detail.post.category} />
                  <i>{categoryName(detail.post.category)}</i>
                </span>
                <Status post={detail.post} />
              </div>
              <h2>{detail.post.title}</h2>
              <p className="ib-byline">{boardDate(detail.post.created_at)}</p>
              {detail.post.context && <p className="ib-context-line">{detail.post.context}</p>}
              <p className="ib-body t-pre">{detail.post.body}</p>
              <div className="ib-post-actions">
                <button className="ib-delete" disabled={working} onClick={() => setAsk({ do: 'delete', kind: 'post', id: detail.post.id })}>
                  삭제
                </button>
              </div>
            </article>
            <section className="ib-comments">
              <h2>답변</h2>
              {!detail.replies.length && <p className="ib-privacy">아직 답변이 없어요.</p>}
              {detail.replies.map((r) => (
                <article key={r.id} className={`card ib-comment ${r.is_operator ? 'from-admin' : ''}`}>
                  <div>
                    {r.is_operator ? <em className="g-tag op">운영자</em> : <b>나</b>}
                    {r.is_hidden && <small>운영자가 가린 글이에요</small>}
                    <time dateTime={r.created_at}>{boardDate(r.created_at)}</time>
                  </div>
                  <p className="ib-body t-pre">{r.body}</p>
                  {r.is_mine && (
                    <button className="ib-delete" disabled={working} onClick={() => setAsk({ do: 'delete', kind: 'reply', id: r.id })}>
                      삭제
                    </button>
                  )}
                </article>
              ))}
              {!detail.post.is_private && <p className="ib-privacy">예전에 공개로 쓴 글이에요. 더 알려 줄 내용은 새로 작성해 주세요.</p>}
              {detail.post.is_private && !detail.post.is_hidden && (
                <form onSubmit={submitReply} className="card ib-comment-form">
                  <label className="ib-field">
                    이어서 쓰기
                    <textarea className="g-input" rows={3} required maxLength={REPLY_MAX} value={reply} disabled={working} onChange={(e) => setReply(e.target.value)} placeholder="더 알려 줄 내용을 적어 주세요" />
                    <small>{boardLength(reply)}/1,500</small>
                  </label>
                  <div className="ib-actions">
                    <button className="primary" disabled={working || !reply.trim()}>
                      {working ? '보내는 중…' : '보내기'}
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
          title={ask.do === 'close' ? '쓰던 내용이 있어요' : ask.kind === 'post' ? '보낸 내용과 답변을 모두 삭제할까요?' : '이 글을 삭제할까요?'}
          stay={ask.do === 'close' ? '계속 쓰기' : '취소'}
          leave={ask.do === 'close' ? '저장 안 하고 닫기' : '삭제'}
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

function Status({ post }: { post: { status: string; is_hidden: boolean } }) {
  if (post.is_hidden) return <em className="g-tag">운영자가 가린 글</em>
  return <em className={`g-tag ${post.status === 'answered' ? 'ok' : ''}`}>{post.status === 'answered' ? '답변 완료' : '접수'}</em>
}
