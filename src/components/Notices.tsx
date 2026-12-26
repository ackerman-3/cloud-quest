// 문의 화면의 "공지" 탭과, "내 문의" 탭 맨 위의 중요 공지 줄. 읽기만 하고 쓰기·수정·삭제는 운영자 페이지에서 한다
import { useEffect, useState } from 'react'
import type { Notice } from '../data/notices'
import { markNoticesSeen, refreshNotices, useNotices } from '../notices'
import { Icon } from './Kit'

const dateText = (d: string) => new Date(d).toLocaleDateString('ko-KR', { year: 'numeric', month: 'long', day: 'numeric' })

/** 이 목록이 화면에 있을 때만 공지를 본 것으로 한다. start: 처음부터 펼칠 공지 */
export function NoticeList({ start }: { start: string | null }) {
  const { notices, error, seen } = useNotices()
  // 이 탭을 열었을 때 안 본 공지에만 NEW를 붙인다(보는 동안 사라지지 않게)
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

/** 내 문의 탭의 중요 공지: 글마다 한 줄. 여기서 보이는 것만으로는 본 것으로 치지 않는다 */
export function PinnedNotices({ notices, onOpen }: { notices: Notice[] | null; onOpen: (id: string) => void }) {
  const pinned = notices?.filter((n) => n.pinned) ?? []
  if (!pinned.length) return null
  return (
    <ul className="ib-pinned" aria-label="중요 공지">
      {pinned.map((n) => (
        <li key={n.id}>
          <button type="button" className="g-row" onClick={() => onOpen(n.id)}>
            <em className="g-tag imp">중요</em>
            <b className="g-row-text t-1">{n.title}</b>
            <Icon name="right" size={18} className="g-chev" />
          </button>
        </li>
      ))}
    </ul>
  )
}
