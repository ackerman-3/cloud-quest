import { useEffect, useRef, useState, type FormEvent } from 'react'
import { requestIds } from '../board'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { useSheet } from '../components/useSheet'
import { boardDate } from '../data/board'
import { NOTICE_BODY_MAX, NOTICE_TITLE_MAX, type Notice, type NoticeDraft } from '../data/notices'
import { deleteNotice, listNotices, saveNotice } from './api'

export function AdminNotices({ fail }: { fail: (e: unknown) => string }) {
  const [notices, setNotices] = useState<Notice[] | null>(null)
  const [draft, setDraft] = useState<NoticeDraft | null>(null)
  const [asking, setAsking] = useState<string | null>(null)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const load = () => listNotices().then(setNotices, (e: unknown) => setError(fail(e)))
  useEffect(() => {
    void load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const remove = async (id: string) => {
    setAsking(null)
    setBusy(true)
    setError(null)
    setMessage(null)
    try {
      await deleteNotice(id)
      await load()
      setMessage('공지를 삭제했어요.')
    } catch (e) {
      setError(fail(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <button type="button" className="primary ad-new" onClick={() => setDraft({ id: null, title: '', body: '', pinned: false })}>
        + 공지 쓰기
      </button>
      {message && (
        <p className="ok-note" role="status">
          {message}
        </p>
      )}
      {error && (
        <div className="bad-note" role="alert">
          {error}
          <button
            type="button"
            onClick={() => {
              setError(null)
              void load()
            }}
          >
            다시 시도
          </button>
        </div>
      )}
      {!notices && !error && <p className="ib-empty">불러오는 중이에요…</p>}
      {notices && !notices.length && <p className="ib-empty">아직 올린 공지가 없어요.</p>}
      <ul className="ad-notices">
        {notices?.map((n) => (
          <li key={n.id} className="card">
            <small>
              {n.pinned && '중요 · '}
              {boardDate(n.created_at)}
              {n.updated_at && ' · 수정됨'}
            </small>
            <b>{n.title}</b>
            <p className="t-pre">{n.body}</p>
            <div className="ad-tools">
              <button disabled={busy} onClick={() => setDraft({ id: n.id, title: n.title, body: n.body, pinned: n.pinned })}>
                고치기
              </button>
              <button className="bad" disabled={busy} onClick={() => setAsking(n.id)}>
                삭제
              </button>
            </div>
          </li>
        ))}
      </ul>
      {draft && (
        <NoticeEditor
          initial={draft}
          fail={fail}
          onClose={() => setDraft(null)}
          onSaved={() => {
            setMessage(draft.id ? '공지를 고쳤어요.' : '공지를 올렸어요.')
            setDraft(null)
            void load()
          }}
        />
      )}
      {asking && <ConfirmDialog title="공지를 삭제할까요?" stay="취소" leave="삭제" onStay={() => setAsking(null)} onLeave={() => void remove(asking)} />}
    </>
  )
}

function NoticeEditor({ initial, fail, onClose, onSaved }: { initial: NoticeDraft; fail: (e: unknown) => string; onClose: () => void; onSaved: () => void }) {
  const { back, sheet, close: closeSheet } = useSheet(onClose)
  const [d, setD] = useState(initial)
  const [err, setErr] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  const [requestId] = useState(requestIds)
  const leaving = useRef(false) // 저장 안 하고 닫기를 고른 뒤 창이 내려가는 동안에는 다시 묻지 않는다
  const changed = d.title !== initial.title || d.body !== initial.body || d.pinned !== initial.pinned
  const close = () => {
    if (busy || leaving.current) return
    if (changed) setAsking(true)
    else closeSheet()
  }
  const discard = () => {
    leaving.current = true
    setAsking(false)
    closeSheet()
  }
  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (busy) return
    setBusy(true)
    setErr(null)
    try {
      await saveNotice(d, requestId(JSON.stringify(d)))
      onSaved()
    } catch (x) {
      setErr(fail(x))
      setBusy(false)
    }
  }
  return (
    <>
      <div className="sheet-back" ref={back} onClick={close}>
        <div className="sheet" ref={sheet} onClick={(e) => e.stopPropagation()} role="dialog" aria-label={initial.id ? '공지 고치기' : '공지 쓰기'}>
          <header className="sheet-head">
            <b>{initial.id ? '공지 고치기' : '공지 쓰기'}</b>
            <button className="ghost small" onClick={close}>
              닫기
            </button>
          </header>
          <form className="sheet-body ad-form" onSubmit={submit}>
            <label>
              제목
              <input className="g-input" value={d.title} maxLength={NOTICE_TITLE_MAX} onChange={(e) => setD({ ...d, title: e.target.value })} required />
            </label>
            <label>
              내용
              <textarea className="g-input" value={d.body} maxLength={NOTICE_BODY_MAX} rows={8} onChange={(e) => setD({ ...d, body: e.target.value })} required />
            </label>
            <label className="ad-pin">
              <input type="checkbox" checked={d.pinned} onChange={(e) => setD({ ...d, pinned: e.target.checked })} />
              중요 공지로 맨 위에 두기
            </label>
            {err && (
              <p className="ad-err" role="alert">
                {err}
              </p>
            )}
            <button className="primary" disabled={busy || !d.title.trim() || !d.body.trim()}>
              {busy ? '올리는 중…' : initial.id ? '고친 내용 저장' : '공지 올리기'}
            </button>
          </form>
        </div>
      </div>
      {asking && <ConfirmDialog title="작성 중인 공지가 있어요" stay="계속 쓰기" leave="저장 안 하고 닫기" onStay={() => setAsking(false)} onLeave={discard} />}
    </>
  )
}
