// 공지사항 읽기. 쓰기·수정·삭제는 운영자 페이지에서 한다
import { useEffect, useState } from 'react'
import { markNoticesSeen, refreshNotices, useNotices } from '../notices'

const dateText = (d: string) => new Date(d).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })

export function Notices({ onBack }: { onBack: () => void }) {
  const { notices, error, seen } = useNotices()
  // 이 화면을 열었을 때 안 본 공지에만 NEW를 붙인다(보는 동안 사라지지 않게)
  const [seenBefore] = useState(() => new Set(seen))
  const [open, setOpen] = useState<string | null>(null)

  useEffect(() => {
    void refreshNotices()
  }, [])
  useEffect(() => {
    if (notices) markNoticesSeen()
  }, [notices])

  return (
    <div className="notices">
      <header className="nt-head">
        <button className="nt-back" onClick={onBack} aria-label="홈으로">
          <svg viewBox="0 0 24 24" aria-hidden>
            <path d="M15 5 L8 12 L15 19" />
          </svg>
        </button>
        <b>공지사항</b>
      </header>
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
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
