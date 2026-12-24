// 칭호(2026-12-24에 새로 짬): 6개 계열 x 4단계 + 특별 4개. 조건은 앱 기록에서만 계산하고(store.ts titleStatus) 따로 저장하지 않는다.
// 예전 19개 칭호의 id(first_project, att3 등)는 다시 쓰지 않는다. 배지 그림은 components/TitleBadge.tsx.
import { SPECIAL_TITLE_GOLD, TITLE_TIERS } from './rewards'

export type TitleSeries = 'design' | 'skill' | 'hard' | 'steady' | 'review' | 'team' | 'special'
/** 무엇을 세는지(store.ts titleCounts) */
export type TitleCount = 'done' | 'perfect' | 'hard' | 'streak' | 'review' | 'talked' | 'teamwork' | 'oneDay' | 'comeback' | 'furniture' | 'attendance'

export interface Title {
  id: string
  name: string
  how: string
  series: TitleSeries
  /** 1 브론즈, 2 실버, 3 골드, 4 다이아, 0 특별 */
  tier: 0 | 1 | 2 | 3 | 4
  gold: number
  count: TitleCount
  /** 'all'은 지금 있는 프로젝트 수(어려움 계열은 어려움 프로젝트 수) */
  need: number | 'all'
  /** 진행 표시: "3/10" 뒤에 붙는 말 */
  unit: string
}

export const TITLE_SERIES: { id: TitleSeries; name: string; about: string }[] = [
  { id: 'design', name: '설계', about: '서로 다른 프로젝트 완료' },
  { id: 'skill', name: '실력', about: '해설을 보지 않고 별 3개' },
  { id: 'hard', name: '도전', about: '어려움 프로젝트 완료' },
  { id: 'steady', name: '꾸준함', about: '가장 길었던 연속 학습' },
  { id: 'review', name: '복습', about: '다른 날 다시 완료, 다시 하기' },
  { id: 'team', name: '팀워크', about: '세 동료 모두와 친해지기' },
  { id: 'special', name: '특별', about: '특별한 순간' },
]

type Step = [need: number | 'all', name: string, how: string, count?: TitleCount, unit?: string]
const line = (series: TitleSeries, count: TitleCount, unit: string, steps: Step[]): Title[] =>
  steps.map(([need, name, how, c, u], i) => ({
    id: `${series}-${i + 1}`, name, how, series, tier: (i + 1) as Title['tier'], gold: TITLE_TIERS[i].gold, count: c ?? count, need, unit: u ?? unit,
  }))
const special = (id: string, name: string, how: string, count: TitleCount, need: number, unit: string): Title => ({
  id: `special-${id}`, name, how, series: 'special', tier: 0, gold: SPECIAL_TITLE_GOLD, count, need, unit,
})

export const TITLES: Title[] = [
  ...line('design', 'done', '개 완료', [
    [1, '첫 삽 뜬 날', '첫 프로젝트 완료'],
    [10, '의뢰가 줄 서는 집', '서로 다른 프로젝트 10개 완료'],
    [25, '믿고 맡기는 설계자', '서로 다른 프로젝트 25개 완료'],
    ['all', '클라우드 정복자', '모든 프로젝트 완료'],
  ]),
  ...line('skill', 'perfect', '개 달성', [
    [1, '혼자서도 잘해요', '해설을 보지 않고 별 3개로 완료'],
    [5, '컨닝은 사절', '서로 다른 프로젝트 5개를 해설 없이 별 3개로 완료'],
    [15, '머릿속에 서버실', '서로 다른 프로젝트 15개를 해설 없이 별 3개로 완료'],
    [30, '걸어 다니는 공식 문서', '서로 다른 프로젝트 30개를 해설 없이 별 3개로 완료'],
  ]),
  ...line('hard', 'hard', '개 완료', [
    [1, '매운맛 입문', '어려움 프로젝트 1개 완료'],
    [3, '이 정도는 간식이지', '서로 다른 어려움 프로젝트 3개 완료'],
    [8, '장애는 내 친구', '서로 다른 어려움 프로젝트 8개 완료'],
    ['all', '새벽 호출 해결사', '모든 어려움 프로젝트 완료'],
  ]),
  ...line('steady', 'streak', '일', [
    [3, '작심삼일 돌파', '3일 연속으로 프로젝트 완료'],
    [7, '꾸준함의 아이콘', '7일 연속으로 프로젝트 완료'],
    [14, '2주째 출근 도장', '14일 연속으로 프로젝트 완료'],
    [30, '한 달 개근왕', '30일 연속으로 프로젝트 완료'],
  ]),
  ...line('review', 'review', '번', [
    [1, '다시 온 그 녀석', '다른 날 다시 완료하거나 퀴즈·구성도 다시 하기 1번'],
    [5, '오답은 두 번 안 해', '다른 날 다시 완료하거나 퀴즈·구성도 다시 하기 5번'],
    [15, '복습이 체질', '다른 날 다시 완료하거나 퀴즈·구성도 다시 하기 15번'],
    [30, '망각 곡선 파괴자', '다른 날 다시 완료하거나 퀴즈·구성도 다시 하기 30번'],
  ]),
  ...line('team', 'teamwork', '점', [
    [3, '안녕하세요, 신입입니다', '세 동료와 한 번씩 이야기하기', 'talked', '명'],
    [50, '탕비실 단골', '세 동료 모두와 "익숙한 동료" 되기'],
    [150, '팀의 신뢰', '세 동료 모두와 "믿음직한 동료" 되기'],
    [300, '전설의 드림팀', '세 동료 모두와 "최고의 파트너" 되기'],
  ]),
  special('leave', '칼퇴는 내가 지킨다', '하루에 서로 다른 프로젝트 3개 완료', 'oneDay', 3, '개 완료'),
  special('comeback', '역전 홈런', '별 1~2개로 끝낸 프로젝트를 다시 해 별 3개 달성', 'comeback', 1, '번'),
  special('interior', '인테리어 감각', '서로 다른 가구 5개 구매', 'furniture', 5, '개 구매'),
  special('attendance', '출석부의 전설', '30일 연속 출석', 'attendance', 30, '일'),
]

export const titleOf = (id: string) => TITLES.find((t) => t.id === id)
/** 등급 이름(색만으로 구분하지 않게 글자로도 쓴다) */
export const tierName = (t: Title) => (t.tier ? TITLE_TIERS[t.tier - 1].name : '특별')
/** 새 칭호 알림 글: 칭호마다 실제 금액을 적는다 */
export const titleNews = (ids: string[]) => ids.flatMap((id) => titleOf(id) ?? []).map((t) => `${t.name} +${t.gold}G`).join(' · ')
