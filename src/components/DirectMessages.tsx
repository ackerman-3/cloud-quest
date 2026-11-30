import { useEffect, useRef, useState, type FormEvent } from 'react'
import { callMessageRpc, MESSAGE_READ_EVENT, notifyMessagePush, watchDirectMessages, type RankRow } from '../cloud'
import { MessagePushSetting } from './MessagePushSetting'

interface InboxRow {
  peer_id: string
  body: string
  created_at: string
}

interface Message {
  id: string
  sender_id: string
  body: string
  created_at: string
}

interface MessageHistory {
  rows: Message[]
  hasEarlier: boolean
}

const dateTime = new Intl.DateTimeFormat('ko-KR', { dateStyle: 'short', timeStyle: 'short' })
const PAGE_SIZE = 30
const MESSAGE_RETENTION_MS = 14 * 24 * 60 * 60 * 1000

function mergeLatest(history: MessageHistory | null, rows: Message[]): MessageHistory {
  const latestIds = new Set(rows.map((message) => message.id))
  if (!history || !history.rows.some((message) => latestIds.has(message.id))) {
    return { rows, hasEarlier: rows.length === PAGE_SIZE }
  }
  return {
    rows: [...rows, ...history.rows.filter((message) => !latestIds.has(message.id) && Date.parse(message.created_at) + MESSAGE_RETENTION_MS > Date.now())],
    hasEarlier: history.hasEarlier,
  }
}

export function DirectMessages({ account, users, initialPeer, unreadByPeer, onClose }: {
  account: string
  users: RankRow[]
  initialPeer?: string
  unreadByPeer?: Record<string, number>
  onClose: () => void
}) {
  const [peer, setPeer] = useState(initialPeer)
  const [inbox, setInbox] = useState<InboxRow[] | null>(null)
  const [error, setError] = useState('')
  const [reload, setReload] = useState(0)
  const nickname = (id: string) => users.find((user) => user.user_id === id)?.nickname ?? '동료'

  useEffect(() => {
    if (!peer) return watchDirectMessages(account, undefined, () => setReload((count) => count + 1))
  }, [account, peer])

  useEffect(() => {
    if (peer) return
    let active = true
    callMessageRpc<InboxRow[]>('dm_inbox').then(
      (rows) => { if (active) { setInbox(rows); setError('') } },
      (err: Error) => { if (active) setError(err.message) },
    )
    return () => { active = false }
  }, [peer, reload])

  return (
    <div className="sheet-back" onClick={onClose}>
      <div className="sheet rk-sheet dm-sheet" role="dialog" aria-label="1:1 채팅" onClick={(event) => event.stopPropagation()}>
        <header className="sheet-head">
          {peer && <button className="ghost small" onClick={() => setPeer(undefined)}>대화 목록</button>}
          <b>{peer ? nickname(peer) : '대화 목록'}</b>
          <button className="ghost small" onClick={onClose}>닫기</button>
        </header>
        <div className="sheet-body">
          {peer ? <MessageThread key={peer} account={account} peer={peer} /> : (
            <>
              <div className="dm-controls">
                <MessagePushSetting key={account} />
                <button className="ghost small" onClick={() => setReload((count) => count + 1)}>새로고침</button>
              </div>
              {error && <p role="alert">{error}</p>}
              {!inbox && !error && <p role="status">채팅 목록을 불러오는 중이에요.</p>}
              {inbox?.length === 0 && <p>아직 대화가 없어요. 랭킹에서 동료 프로필을 열어 대화를 시작할 수 있어요.</p>}
              <ul className="dm-list">
                {inbox?.map((row) => (
                  <li key={row.peer_id}>
                    <button className="dm-inbox-row" onClick={() => setPeer(row.peer_id)}>
                      <b>
                        {nickname(row.peer_id)}
                        {!!unreadByPeer?.[row.peer_id] && <span className="dm-unread-count">미확인 {unreadByPeer[row.peer_id]}</span>}
                      </b>
                      <span>{row.body}</span>
                      <small>{dateTime.format(new Date(row.created_at))}</small>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function MessageThread({ account, peer }: { account: string; peer: string }) {
  const [history, setHistory] = useState<MessageHistory | null>(null)
  const [shownTime, setShownTime] = useState<string | null>(null)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [refreshing, setRefreshing] = useState(true)
  const [reload, setReload] = useState(0)
  const requestId = useRef<string | null>(null)
  const feed = useRef<HTMLUListElement>(null)
  const followLatest = useRef(true)
  const latestId = history?.rows[0]?.id
  const lastReceivedId = history?.rows.find((message) => message.sender_id === peer)?.id
  const oldestSentAt = history?.rows.at(-1)?.created_at

  useEffect(() => {
    if (!oldestSentAt) return
    const expiresAt = Date.parse(oldestSentAt) + MESSAGE_RETENTION_MS
    const timeout = window.setTimeout(() => {
      const now = Date.now()
      setHistory((current) => current && {
        rows: current.rows.filter((message) => Date.parse(message.created_at) + MESSAGE_RETENTION_MS > now),
        hasEarlier: false,
      })
    }, Math.max(0, expiresAt - Date.now()))
    return () => window.clearTimeout(timeout)
  }, [oldestSentAt])

  useEffect(() => watchDirectMessages(account, peer, () => setReload((count) => count + 1)), [account, peer])

  useEffect(() => {
    if (!lastReceivedId) return
    const markRead = () => {
      if (document.visibilityState !== 'visible') return
      callMessageRpc('dm_mark_read', { p_message: lastReceivedId }).then(
        () => window.dispatchEvent(new Event(MESSAGE_READ_EVENT)),
        () => {},
      )
    }
    markRead()
    document.addEventListener('visibilitychange', markRead)
    return () => document.removeEventListener('visibilitychange', markRead)
  }, [lastReceivedId])

  useEffect(() => {
    if (followLatest.current && feed.current) feed.current.scrollTop = feed.current.scrollHeight
  }, [latestId])

  useEffect(() => {
    let active = true
    callMessageRpc<Message[]>('dm_thread', { p_peer: peer }).then(
      (rows) => {
        if (!active) return
        setHistory((previous) => mergeLatest(previous, rows))
        setError('')
        setRefreshing(false)
      },
      (err: Error) => {
        if (!active) return
        setError(err.message)
        setRefreshing(false)
      },
    )
    return () => { active = false }
  }, [peer, reload])

  function refresh() {
    setRefreshing(true)
    setReload((count) => count + 1)
  }

  async function readEarlier() {
    const cursor = history?.rows.at(-1)
    if (!cursor || busy || refreshing) return
    setBusy(true)
    try {
      const rows = await callMessageRpc<Message[]>('dm_thread', { p_peer: peer, p_before_at: cursor.created_at, p_before_id: cursor.id })
      setHistory((previous) => {
        if (!previous || previous.rows.at(-1)?.id !== cursor.id) return previous
        return { rows: [...previous.rows, ...rows], hasEarlier: rows.length === PAGE_SIZE }
      })
      setError('')
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  async function send(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const body = draft.trim()
    if (!body || busy || refreshing) return
    setBusy(true)
    try {
      requestId.current ??= crypto.randomUUID()
      const sentId = requestId.current
      await callMessageRpc('dm_send', { p_id: sentId, p_peer: peer, p_body: body })
      notifyMessagePush(sentId)
      requestId.current = null
      setDraft('')
      setError('')
      followLatest.current = true
      refresh()
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const displayed = history && [...history.rows].reverse()

  return (
    <>
      <p className="dm-retention">메시지는 보낸 시점부터 14일 후 자동 삭제돼요.</p>
      <div className="dm-controls">
        {history?.hasEarlier && <button className="ghost small" onClick={readEarlier} disabled={busy || refreshing}>이전 메시지</button>}
        <button className="ghost small" onClick={refresh} disabled={busy || refreshing}>새로고침</button>
      </div>
      {!history && !error && <p role="status">대화를 불러오는 중이에요.</p>}
      {displayed?.length === 0 && <p>첫 메시지를 보내 보세요.</p>}
      <ul className="dm-list dm-feed" ref={feed} aria-label="대화 내역" onScroll={(event) => {
        const { scrollHeight, scrollTop, clientHeight } = event.currentTarget
        followLatest.current = scrollHeight - scrollTop - clientHeight < 48
      }}>
        {displayed?.map((message) => {
          const timeId = `dm-time-${message.id}`
          const expanded = shownTime === message.id
          return (
            <li key={message.id} className={message.sender_id === account ? 'dm-note mine' : 'dm-note'}>
              <button
                type="button"
                className="dm-bubble"
                aria-expanded={expanded}
                aria-controls={timeId}
                onClick={() => setShownTime(expanded ? null : message.id)}
              >
                {message.body}
              </button>
              <time id={timeId} dateTime={message.created_at} hidden={!expanded}>
                {dateTime.format(new Date(message.created_at))}
              </time>
            </li>
          )
        })}
      </ul>
      {error && <p role="alert">{error}</p>}
      <form className="dm-compose" onSubmit={send}>
        <textarea aria-label="메시지 내용" maxLength={500} placeholder="메시지 쓰기" value={draft} disabled={busy} onChange={(event) => {
          requestId.current = null
          setDraft(event.target.value)
        }} />
        <button className="play-btn" disabled={busy || refreshing || !history || !draft.trim()}>보내기</button>
      </form>
    </>
  )
}
