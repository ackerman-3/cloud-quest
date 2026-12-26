import { useEffect, useState } from 'react'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { boardDate } from '../data/board'
import { BLOCK_UNREADY, isUnready, listBlocks, unblockDevice, type Block } from './api'

/** 차단한 기기 목록. 기기 값은 서버가 보내지 않아, 그 기기에서 온 최근 문의로 알아본다 */
export function AdminBlocks({ fail, onOpen }: { fail: (e: unknown) => string; onOpen: (postId: string) => void }) {
  const [page, setPage] = useState(0)
  const [refresh, setRefresh] = useState(0)
  const [result, setResult] = useState<{ query: string; blocks?: Block[]; more?: boolean; error?: string; unready?: boolean } | null>(null)
  const [asking, setAsking] = useState<Block | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const query = `${page}/${refresh}`
  useEffect(() => {
    let live = true
    listBlocks(page).then(
      (r) => live && setResult({ query, blocks: r.blocks, more: r.has_more }),
      (e: unknown) => live && setResult(isUnready(e) ? { query, unready: true } : { query, error: fail(e) }),
    )
    return () => {
      live = false
    }
    // fail은 화면을 다시 그릴 때마다 새로 만들어지지만 하는 일은 같다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, page])
  const now = result?.query === query ? result : null

  const unblock = async (b: Block) => {
    setAsking(null)
    setBusy(true)
    setNotice(null)
    setError(null)
    try {
      await unblockDevice(b.id)
      setNotice('차단을 풀었어요.')
      if (page > 0 && now?.blocks?.length === 1) setPage(page - 1)
      setRefresh((n) => n + 1)
    } catch (e) {
      setError(fail(e))
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <p className="ib-privacy">차단된 기기는 새로 보내거나 이어 쓸 수 없어요. 받은 답변과 공지는 계속 봐요. 앱을 지우고 다시 깔면 새 기기로 보여서 막지 못해요.</p>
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
      {!now && <p className="ib-empty">불러오는 중이에요…</p>}
      {now?.unready && (
        <p className="card" role="status">
          {BLOCK_UNREADY}
        </p>
      )}
      {now?.error && (
        <div className="bad-note" role="alert">
          {now.error}
          <button type="button" onClick={() => setRefresh((n) => n + 1)}>
            다시 시도
          </button>
        </div>
      )}
      {now?.blocks && !now.blocks.length && <p className="ib-empty">차단한 기기가 없어요.</p>}
      <ul className="ad-notices">
        {now?.blocks?.map((b) => (
          <li key={b.id} className="card">
            <b className="t-2">{b.post_title ?? '남은 문의 없음'}</b>
            <small>
              {boardDate(b.created_at)}에 차단 · 이 기기의 문의 {b.post_count}개
            </small>
            <div className="ad-tools">
              {b.post_id && (
                <button disabled={busy} onClick={() => onOpen(b.post_id!)} aria-label={`문의 보기: ${b.post_title}`}>
                  문의 보기
                </button>
              )}
              <button disabled={busy} onClick={() => setAsking(b)} aria-label={`차단 풀기: ${b.post_title ?? '남은 문의 없음'}`}>
                차단 풀기
              </button>
            </div>
          </li>
        ))}
      </ul>
      {now?.blocks && (page > 0 || now.more) && (
        <nav className="ib-pages" aria-label="차단 목록 페이지">
          <button className="ghost small" disabled={page === 0} onClick={() => setPage(page - 1)}>
            이전
          </button>
          <span>{page + 1} 페이지</span>
          <button className="ghost small" disabled={!now.more} onClick={() => setPage(page + 1)}>
            다음
          </button>
        </nav>
      )}
      {asking && (
        <ConfirmDialog title="차단을 풀까요?" stay="취소" leave="차단 풀기" onStay={() => setAsking(null)} onLeave={() => void unblock(asking)}>
          이 기기에서 다시 문의를 보낼 수 있어요.
        </ConfirmDialog>
      )}
    </>
  )
}
