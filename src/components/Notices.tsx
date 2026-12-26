// 공지 화면(기록 탭의 "앱 정보"에서 연다)과, 홈에 뜨는 안 읽은 중요 공지 줄. 읽기만 하고 쓰기·수정·삭제는 운영자 페이지에서 한다
import { useEffect, useState } from 'react'
import type { Notice } from '../data/notices'
import { markNoticesSeen, refreshNotices, useNotices } from '../notices'
import { Icon, TopBar } from './Kit'
import '../board.css'

const dateText = (d: string) => new Date(d).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })

/** 공지 화면. start: 처음부터 펼칠 공지 */
export function NoticeScreen({ start, onBack, backLabel }: { start: string | null; onBack: () => void; backLabel: string }) {
  return (
    <div className="inquiry-board">
      <TopBar title="공지" onBack={onBack} backLabel={backLabel}>
        <button type="button" className="g-icon-btn end" onClick={() => void refreshNotices()} aria-label="다시 불러오기">
          <Icon name="refresh" size={22} />
        </button>
      </TopBar>
      <main className="ib-main">
        <NoticeList start={start} />
      </main>
    </div>
  )
}

/** 이 목록이 화면에 있을 때만 공지를 본 것으로 한다. start: 처음부터 펼칠 공지 */
function NoticeList({ start }: { start: string | null }) {
  const { notices, error, seen } = useNotices()
  // 이 화면을 열었을 때 안 본 공지에만 NEW를 붙인다(보는 동안 사라지지 않게)
  const [seenBefore] = useState(() => new Set(seen))
  const [open, setOpen] = useState(start)

  useEffect(() => {
    void refreshNotices()
  }, [])
  useEffect(() => {
    if (notices) markNoticesSeen()
  }, [notices])

  const failed = error && (
    <div className={notices ? 'bad-note' : 'ib-empty'} role="alert">
      <p>{error}</p>
      <button type="button" className="ghost small" onClick={() => void refreshNotices()}>
        다시 시도
      </button>
    </div>
  )
  if (!notices)
    return (
      failed || (
        <p className="ib-empty" role="status">
          공지를 불러오는 중이에요…
        </p>
      )
    )
  return (
    <>
      {failed}
      {!notices.length && <p className="ib-empty">아직 올라온 공지가 없어요.</p>}
      <ul className="nt-list">
        {notices.map((n) => (
          <li key={n.id} className="card">
            <button type="button" className="nt-row" onClick={() => setOpen(open === n.id ? null : n.id)} aria-expanded={open === n.id}>
              <span className="nt-tags">
                {n.pinned && <em className="g-tag imp">중요</em>}
                {!seenBefore.has(n.id) && <em className="g-tag new">NEW</em>}
                <small>
                  {dateText(n.created_at)}
                  {n.updated_at && ' · 수정됨'}
                </small>
              </span>
              <b>{n.title}</b>
              <Icon name="down" className="g-chev" />
            </button>
            {open === n.id && (
              <div className="nt-body">
                <p className="t-pre">{n.body}</p>
              </div>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}

/** 홈의 안 읽은 중요 공지: 글마다 한 줄. 공지 화면을 열면 본 것이 되어 사라진다 */
export function PinnedNotices({ onOpen }: { onOpen: (id: string) => void }) {
  const { notices, seen } = useNotices()
  const pinned: Notice[] = notices?.filter((n) => n.pinned && !seen.includes(n.id)) ?? []
  if (!pinned.length) return null
  return (
    <ul className="card ib-pinned" aria-label="중요 공지">
      {pinned.map((n) => (
        <li key={n.id}>
          <button type="button" id={`hm-n-${n.id}`} className="g-row" onClick={() => onOpen(n.id)}>
            <em className="g-tag imp">중요</em>
            <b className="g-row-text t-1">{n.title}</b>
            <Icon name="right" size={18} className="g-chev" />
          </button>
        </li>
      ))}
    </ul>
  )
}
