import type { SeatId } from './cast'

/**
 * 성격 id → 자리. 이 id들은 예전에 인물 id로도 쓰여서, 옛 기록의 선물(gifts.to)·대화(talks.to)·팀(team)·
 * 위치(layout의 'mate:<id>')와 지금 고른 성격(mates.persona)에 그대로 남아 있다.
 * ⚠️ id를 바꾸거나 빼면 그 사람과 쌓은 팀워크가 사라지고 고른 성격이 기본으로 돌아간다(scripts/test-old-mates.ts).
 */
const PERSONA_SEATS: Record<string, SeatId> = {
  boan: 'lead',
  lead: 'lead',
  bahee: 'lead',
  jake: 'lead',
  server: 'senior',
  senior: 'senior',
  jiae: 'senior',
  jungwon: 'senior',
  coding: 'peer',
  peer: 'peer',
  yeager: 'peer',
  sunwoo: 'peer',
}

/** 성격 id(옛 인물 id)나 자리 id가 어느 자리인지. 모르는 id면 null */
export const seatOf = (id: string): SeatId | null => (Object.hasOwn(PERSONA_SEATS, id) ? PERSONA_SEATS[id] : null)
