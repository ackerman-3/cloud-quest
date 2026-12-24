// 기록 탭 맨 위 "칭호 수집" 카드와 도감. 받음 여부와 진행은 store.ts titleStatus가 기록에서 계산한다.
import { useEffect, useRef, useState } from 'react'
import { tierName, TITLE_SERIES } from '../data/titles'
import { nextTitles, titleStatus, type Progress, type TitleStatus } from '../store'
import { markTitlesSeen, unseenTitles } from '../titlesSeen'
import { Icon, Price } from './Kit'
import { Sheet } from './Sheet'
import { TitleBadge } from './TitleBadge'
import '../records.css'

const SLOTS = 8
const LEAD: Partial<Record<string, string>> = { teamwork: '가장 낮은 팀워크 ', streak: '가장 길게 ', attendance: '가장 길게 ', oneDay: '하루에 ' }
const progressText = ({ t, cur, need }: TitleStatus) => `${LEAD[t.count] ?? ''}${cur}/${need}${t.unit}`

function Badge({ s, fresh, open, onOpen }: { s: TitleStatus; fresh: boolean; open?: boolean; onOpen: () => void }) {
  return (
    <button type="button" className={`tl-badge ${s.got ? 'got' : ''} ${open ? 'on' : ''} ${fresh ? 'fresh' : ''}`} aria-expanded={open} aria-label={`${s.t.name}, ${tierName(s.t)}, ${s.got ? '받음' : `아직 못 받음, ${progressText(s)}`}`} onClick={onOpen}>
      <span className="tl-art">
        <TitleBadge t={s.t} got={s.got} />
        {fresh && <em className="g-tag new">NEW</em>}
      </span>
      <small className={`tl-tier t${s.t.tier}`}>{tierName(s.t)}</small>
      <span className="tl-name">{s.t.name}</span>
    </button>
  )
}

function Bar({ s }: { s: TitleStatus }) {
  return (
    <div className="bar" aria-hidden>
      <i style={{ width: `${(s.cur / s.need) * 100}%` }} />
    </div>
  )
}

/** 기록을 통째로 바꿀 때(불러오기·초기화)는 key를 바꿔 새로 띄운다 */
export function TitleCard({ p }: { p: Progress }) {
  const all = titleStatus(p)
  const got = all.filter((s) => s.got)
  // 이 화면을 열 때 이미 봤던 칭호. 여기 없는데 받은 것이 NEW다
  const [seen] = useState(() => {
    const unseen = unseenTitles(p)
    return new Set(got.map((s) => s.t.id).filter((id) => !unseen.has(id)))
  })
  useEffect(() => markTitlesSeen(p), [p])
  const isFresh = (s: TitleStatus) => s.got && !seen.has(s.t.id)
  const [book, setBook] = useState<{ id: string | null } | null>(null)

  const next = nextTitles(all)
  const best = [...got].sort((a, b) => Number(isFresh(b)) - Number(isFresh(a)) || b.t.gold - a.t.gold)
  const shown = best.slice(0, Math.max(SLOTS - 3, SLOTS - next.length))
  const slots = [...shown, ...next.slice(0, SLOTS - shown.length)]
  return (
    <section className="card title-card">
      <div className="card-head">
        <h2>
          칭호 수집 <span className="g-count">{got.length}/{all.length}</span>
        </h2>
        <button className="ghost small" onClick={() => setBook({ id: null })}>
          도감 열기
        </button>
      </div>
      <div className="bar tl-total" role="progressbar" aria-label="모은 칭호" aria-valuenow={got.length} aria-valuemin={0} aria-valuemax={all.length}>
        <i style={{ width: `${(got.length / all.length) * 100}%` }} />
      </div>
      <div className="tl-grid">
        {slots.map((s) => (
          <Badge key={s.t.id} s={s} fresh={isFresh(s)} onOpen={() => setBook({ id: s.t.id })} />
        ))}
      </div>
      {next.length ? (
        <button type="button" className="g-row tl-next" onClick={() => setBook({ id: next[0].t.id })}>
          <span className="g-row-text">
            <b>다음 도전: {next[0].t.name}</b>
            <small>
              {next[0].t.how} · {progressText(next[0])}
            </small>
          </span>
          <Price n={next[0].t.gold} sign="+" />
        </button>
      ) : (
        <p className="tl-next">
          <b>칭호 {all.length}개를 모두 모았어요. 정말 대단해요!</b>
        </p>
      )}
      {book && <TitleBook all={all} isFresh={isFresh} start={book.id} onClose={() => setBook(null)} />}
    </section>
  )
}

/** 도감: 계열마다 브론즈부터 다이아까지 한 줄. 배지를 누르면 그 줄 아래에 조건·진행·골드가 나온다 */
function TitleBook({ all, isFresh, start, onClose }: { all: TitleStatus[]; isFresh: (s: TitleStatus) => boolean; start: string | null; onClose: () => void }) {
  const [open, setOpen] = useState(start)
  const detail = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (open) detail.current?.scrollIntoView({ block: open === start ? 'center' : 'nearest' })
  }, [open, start])
  return (
    <Sheet title={`칭호 도감 ${all.filter((s) => s.got).length}/${all.length}`} onClose={onClose}>
      {TITLE_SERIES.map((series) => {
        const row = all.filter((s) => s.t.series === series.id)
        const sel = row.find((s) => s.t.id === open)
        return (
          <section key={series.id} className="tl-series">
            <h3>
              {series.name} <small>{series.about}</small>
              <span>
                {row.filter((s) => s.got).length}/{row.length}
              </span>
            </h3>
            <div className="tl-grid">
              {row.map((s) => (
                <Badge key={s.t.id} s={s} fresh={isFresh(s)} open={s === sel} onOpen={() => setOpen(s === sel ? null : s.t.id)} />
              ))}
            </div>
            {sel && (
              <div className="tl-detail" ref={detail} role="status">
                <b>
                  {sel.t.name} <small className={`tl-tier t${sel.t.tier}`}>{tierName(sel.t)}</small>
                </b>
                <p>{sel.t.how}</p>
                {!sel.got && <Bar s={sel} />}
                <p className="tl-state">
                  <span className={sel.got ? 'rr-ok' : ''}>
                    {sel.got && <Icon name="check" size={14} width={3} />}
                    {sel.got ? '받았어요' : progressText(sel)}
                  </span>
                  <span>
                    {sel.got ? '' : '받으면 '}
                    <Price n={sel.t.gold} sign="+" />
                  </span>
                </p>
              </div>
            )}
          </section>
        )
      })}
    </Sheet>
  )
}
