// 칭호 — 조건은 앱 기록에서 판단한다(store.ts ownedTitles). 받으면 결과 화면이나 위쪽 알림으로 알리고, 기록 탭 "모은 칭호"에서 모두 보여 준다.
// 칭호 하나마다 골드도 준다(rewards.ts TITLE_GOLD, 계산은 store.ts titleGold).
export interface Title {
  id: string
  name: string
  how: string
}

export const TITLES: Title[] = [
  { id: 'rookie', name: '신입 아키텍트', how: '처음부터 보유' },
  { id: 'first_project', name: '첫 설계', how: '첫 프로젝트 완료' },
  { id: 'perfect', name: '완벽주의자', how: '프로젝트를 별 3개로 완료' },
  { id: 'desk_regular', name: '이제 제 자리인데요', how: '서로 다른 프로젝트 4개 완료' },
  { id: 'no_overtime', name: '칼퇴는 내가 지킨다', how: '하루에 서로 다른 프로젝트 3개 완료' },
  { id: 'second_take', name: '다시 온 그 녀석', how: '별 1~2개로 완료한 프로젝트를 다시 풀어 별 3개 달성' },
  { id: 'star_sniper', name: '별찍는 스나이퍼', how: '서로 다른 프로젝트 6개를 해설 없이 별 3개로 완료' },
  { id: 'senior_snack', name: '이 정도는 간식이지', how: '서로 다른 어려움 프로젝트 3개 완료' },
  { id: 'ten', name: '의뢰 수집가', how: '서로 다른 프로젝트 10개 완료' },
  { id: 'streak7', name: '꾸준함의 아이콘', how: '7일 연속 학습' },
  { id: 'junior', name: '주니어 아키텍트', how: '주니어로 승급' },
  { id: 'senior', name: '시니어 아키텍트', how: '시니어로 승급' },
  { id: 'all_clear', name: '올 클리어', how: '모든 프로젝트 완료' },
  { id: 'decorator', name: '인테리어 감각', how: '가구 3개 구매' },
  { id: 'team_player', name: '팀의 신뢰', how: '세 동료 모두와 "믿음직한 동료"' },
  { id: 'att3', name: '작심삼일 돌파', how: '3일 연속 출석' },
  { id: 'att7', name: '일주일 개근', how: '7일 연속 출석' },
  { id: 'att14', name: '2주 개근러', how: '14일 연속 출석' },
  { id: 'att30', name: '한 달 개근왕', how: '30일 연속 출석' },
]

/** 처음부터 가진 칭호. 보상 골드가 없다 */
export const FIRST_TITLE = 'rookie'

export const titleName = (id?: string | null) => TITLES.find((t) => t.id === id)?.name ?? ''
