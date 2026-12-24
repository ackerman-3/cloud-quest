import { useState } from 'react'
import { GIFT_KINDS_NEED } from '../data/office'
import { GIFTS, giftPoints, GOLD, likesItem, PRESENTS, SNACKS, wishOf, type Friend, type GiftItem } from '../data/rewards'
import { presentTaste } from '../data/presents'
import type { SeatId } from '../data/cast'
import { Icon, Price } from './Kit'
import { giftKinds, today, type Progress } from '../store'

const fmt = (n: number) => n.toLocaleString('ko-KR')

/** 오늘 먹고 싶은 간식을 이미 챙겨 줬는지(보너스는 하루 한 번) */
const wishDone = (p: Progress, seat: SeatId, item: GiftItem) =>
  (p.gifts ?? []).some((g) => g.to === seat && g.item === item.id && today(new Date(g.ts)) === today())

function GiftIcon({ item }: { item: GiftItem }) {
  return item.id === 'sports' ? <span className="o-strawberry-latte" aria-hidden="true" /> : <span className="o-snack-emoji">{item.emoji}</span>
}

/** 선물 주기: 오늘 먹고 싶은 간식은 한 번에, 나머지는 골라서 준다 */
export function GiftPanel({
  progress,
  seat,
  friend,
  balance,
  showLikes,
  onGive,
}: {
  progress: Progress
  seat: SeatId
  friend: Friend
  balance: number
  /** 조금 친해지면(익숙한 동료부터) 좋아하는 것이 표시된다 */
  showLikes: boolean
  onGive: (item: GiftItem, wished: boolean) => void
}) {
  const [tab, setTab] = useState<'snack' | 'gift'>('snack')
  const [pick, setPick] = useState<GiftItem | null>(null)
  const wish = wishOf(friend, today())
  const done = wishDone(progress, seat, wish)
  const tried = giftKinds(progress)
  const isWish = (g: GiftItem) => g.id === wish.id && !done
  const short = (g: GiftItem) => `${fmt(g.price - balance)}${GOLD} 부족해요`

  return (
    <div className="gift-panel">
      <button className={`g-wish ${done ? 'done' : ''}`} disabled={done || balance < wish.price} onClick={() => onGive(wish, true)}>
        <GiftIcon item={wish} />
        <span>
          <small>{done ? '오늘 먹고 싶던 간식을 챙겨 줬어요' : '오늘 먹고 싶은 간식'}</small>
          <b>{wish.name}</b>
        </span>
        <em>{done ? <Icon name="check" size={18} width={3} /> : balance < wish.price ? short(wish) : `${fmt(wish.price)}${GOLD}로 바로 주기`}</em>
      </button>

      <div className="g-tabs in">
        <button className={tab === 'snack' ? 'on' : ''} onClick={() => (setTab('snack'), setPick(null))}>
          간식
        </button>
        <button className={tab === 'gift' ? 'on' : ''} onClick={() => (setTab('gift'), setPick(null))}>
          선물
        </button>
      </div>
      <ul className="o-snacks o-gifts">
        {(tab === 'snack' ? SNACKS : PRESENTS).map((g) => (
          <li key={g.id}>
            <button className={`o-snack ${pick?.id === g.id ? 'on' : ''}`} onClick={() => setPick(g)} aria-pressed={pick?.id === g.id}>
              <GiftIcon item={g} />
              <b>{g.name}</b>
              <Price n={g.price} className={balance < g.price ? 'poor' : ''} />
              {showLikes && likesItem(friend, g) && <i className="g-tag ok o-like">좋아함</i>}
              {!tried.has(g.id) && <i className="g-tag g-new">첫 선물</i>}
            </button>
          </li>
        ))}
      </ul>
      {pick && (
        <button className="primary gift-go" disabled={balance < pick.price} onClick={() => (onGive(pick, isWish(pick)), setPick(null))}>
          {balance < pick.price ? short(pick) : `${pick.emoji} ${fmt(pick.price)}${GOLD}로 주기 · 팀워크 +${showLikes ? giftPoints(friend, pick, isWish(pick)) : pick.points}${showLikes ? '' : '~'}`}
        </button>
      )}
      <p className="o-hint2">
        선물 도감 {GIFTS.filter((g) => tried.has(g.id)).length}/{GIFTS.length}
        {tried.size < GIFT_KINDS_NEED && ` · ${GIFT_KINDS_NEED}종류를 나누면 공동 기념품을 받아요`}
        <br />
        {friend.hint}
        <br />
        {presentTaste(friend.id).hint}
      </p>
    </div>
  )
}
