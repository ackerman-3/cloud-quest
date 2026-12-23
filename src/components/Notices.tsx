// 공지사항: 누구나 읽고, 관리자만 등록·수정·삭제한다(관리자 확인은 서버가 한다)
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ConfirmDialog } from './ConfirmDialog'
import { useSheet } from './useSheet'
import { useCloud } from '../cloud'
import { NOTICE_BODY_MAX, NOTICE_TITLE_MAX, type Notice, type NoticeDraft } from '../data/notices'
import { deleteNotice, markNoticesSeen, refreshNotices, saveNotice, useNotices } from '../notices'

const dateText = (d: string) => new Date(d).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })

export function Notices({ onBack }: { onBack: () => void }) {
  const { notices, isAdmin, error, seen } = useNotices()
  // 이 화면을 열었을 때 안 본 공지에만 NEW를 붙인다(보는 동안 사라지지 않게)
  const [seenBefore] = useState(() => new Set(seen))
  const [open, setOpen] = useState<string | null>(null)
  const [draft, setDraft] = useState<NoticeDraft | null>(null)
  const [msg, setMsg] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // 삭제할지 물어보는 공지와 물어본 때의 계정(uid). 그사이 계정이 바뀌면 취소한다
  const { userId } = useCloud()
  const [asking, setAsking] = useState<{ n: Notice; uid?: string } | null>(null)
  if (asking && asking.uid !== userId) setAsking(null)

  useEffect(() => {
    void refreshNotices()
  }, [])
  useEffect(() => {
    if (notices) markNoticesSeen()
  }, [notices])

  const remove = async (n: Notice) => {
    if (busy) return
    setBusy(true)
    try {
      await deleteNotice(n.id)
      setMsg('공지를 삭제했어요.')
    } catch (e) {
      setMsg((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="notices">
      <header className="nt-head">
        <button className="rk-back" onClick={onBack} aria-label="홈으로">
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M15 5 L8 12 L15 19" />
          </svg>
        </button>
        <b>공지사항</b>
        {isAdmin && (
          <button className="nt-write" onClick={() => setDraft({ id: null, title: '', body: '', pinned: false })}>
            + 공지 쓰기
          </button>
        )}
      </header>
      {msg && (
        <p className="nt-msg" role="status">
          {msg}
        </p>
      )}
      {!notices ? (
        <section className="nt-empty">
          <p>{error ?? '공지를 불러오는 중이에요…'}</p>
          {error && (
            <button className="ghost small" onClick={() => void refreshNotices()}>
              다시 시도
            </button>
          )}
        </section>
      ) : notices.length === 0 ? (
        <section className="nt-empty">
          <p>아직 올라온 공지가 없어요.</p>
        </section>
      ) : (
        <ul className="nt-list">
          {notices.map((n) => (
            <li key={n.id} className={n.pinned ? 'pinned' : ''}>
              <button className="nt-row" onClick={() => setOpen(open === n.id ? null : n.id)} aria-expanded={open === n.id}>
                <span className="nt-tags">
                  {n.pinned && <em>중요</em>}
                  {!seenBefore.has(n.id) && <i>NEW</i>}
                  <small>
                    {dateText(n.created_at)}
                    {n.updated_at && ' · 수정됨'}
                  </small>
                </span>
                <b>{n.title}</b>
                <svg viewBox="0 0 24 24" aria-hidden>
                  <path d="M6 9 L12 15 L18 9" />
                </svg>
              </button>
              {open === n.id && (
                <div className="nt-body">
                  <p>{n.body}</p>
                  {isAdmin && (
                    <div className="nt-tools">
                      <button className="ghost small" onClick={() => setDraft({ id: n.id, title: n.title, body: n.body, pinned: n.pinned })}>
                        고치기
                      </button>
                      <button className="ghost small nt-del" onClick={() => setAsking({ n, uid: userId })} disabled={busy}>
                        삭제
                      </button>
                    </div>
                  )}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {draft && (
        <NoticeEditor
          initial={draft}
          onClose={() => setDraft(null)}
          onSaved={() => {
            setMsg(draft.id ? '공지를 고쳤어요.' : '공지를 올렸어요.')
            setDraft(null)
          }}
        />
      )}
      {asking && (
        <ConfirmDialog
          title="공지를 삭제할까요?"
          stay="취소"
          leave="삭제"
          onStay={() => setAsking(null)}
          onLeave={() => {
            setAsking(null)
            void remove(asking.n)
          }}
        />
      )}
    </div>
  )
}

function NoticeEditor({ initial, onClose, onSaved }: { initial: NoticeDraft; onClose: () => void; onSaved: () => void }) {
  const sh = useSheet(onClose)
  const [d, setD] = useState(initial)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // 같은 글을 다시 보내도 한 번만 등록되게 하는 번호
  const requestId = useRef<string>(undefined)
  const changed = d.title !== initial.title || d.body !== initial.body || d.pinned !== initial.pinned
  const [asking, setAsking] = useState(false)
  const leaving = useRef(false) // 저장 안 하고 닫기를 고른 뒤 창이 내려가는 동안에는 다시 묻지 않는다
  const close = () => {
    if (busy || leaving.current) return
    if (changed) setAsking(true)
    else sh.close()
  }
  const discard = () => {
    leaving.current = true
    setAsking(false)
    sh.close()
  }
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setErr(null)
    requestId.current ??= crypto.randomUUID()
    try {
      await saveNotice(d, requestId.current)
      onSaved()
    } catch (x) {
      setErr((x as Error).message)
      setBusy(false)
    }
  }
  return (
    <>
      <div className="sheet-back" ref={sh.back} onClick={close}>
        <div className="sheet" ref={sh.sheet} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={initial.id ? '공지 고치기' : '공지 쓰기'}>
          <header className="sheet-head">
            <b>{initial.id ? '공지 고치기' : '공지 쓰기'}</b>
            <button className="ghost small" onClick={close}>
              닫기
            </button>
          </header>
          <form className="sheet-body auth-form nt-form" onSubmit={submit}>
            <label>
              제목
              <input value={d.title} maxLength={NOTICE_TITLE_MAX} onChange={(e) => setD({ ...d, title: e.target.value })} required />
            </label>
            <label>
              내용
              <textarea value={d.body} maxLength={NOTICE_BODY_MAX} rows={8} onChange={(e) => setD({ ...d, body: e.target.value })} required />
            </label>
            <label className="nt-pin">
              <input type="checkbox" checked={d.pinned} onChange={(e) => setD({ ...d, pinned: e.target.checked })} />
              중요 공지로 맨 위에 두기
            </label>
            {err && (
              <p className="auth-err" role="alert">
                {err}
              </p>
            )}
            <button className="play-btn" disabled={busy || !d.title.trim() || !d.body.trim()}>
              {busy ? '올리는 중…' : initial.id ? '고친 내용 저장' : '공지 올리기'}
            </button>
          </form>
        </div>
      </div>
      {asking && <ConfirmDialog title="작성 중인 공지가 있어요" stay="계속 쓰기" leave="저장 안 하고 닫기" onStay={() => setAsking(false)} onLeave={discard} />}
    </>
  )
}
