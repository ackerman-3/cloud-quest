// 사무실 탭: 장면 배치(동료·가구 자리), 가구 상점 품목, 성과 기념품
// 장면은 아이소메트릭 방(scripts/office-room.ts가 그린 room.png)이고, 위치는 방 바닥 좌표(x: 오른쪽 벽 방향, y: 왼쪽 벽 방향, z: 높이)다.
// 가구 그림은 같은 스크립트가 만든 src/assets/office/*.png, officeArt.ts의 그림은 랭킹·메뉴 같은 작은 아이콘에만 쓴다.

/** 동료 위치(바닥 좌표, 발 위치) */
/** 동료 기본 자리 3개(팀장·선배·동기 순) */
export const DESK_SEATS: { x: number; y: number; flip?: boolean }[] = [
  { x: 22, y: 60, flip: true },
  { x: 60, y: 34 },
  { x: 50, y: 58 },
]

/** 항상 있는 가구(구매·교체 대상 아님) */
export const FIXTURES: { art: string; x: number; y: number; z?: number }[] = [{ art: 'desk_fixed', x: 8, y: 38 }]

// ── 예전 고정 자리(옛 배치 기록을 새 자유 배치로 옮길 때만 씀) ──
export type SlotKind = 'furniture' | 'display'

export interface Slot {
  id: string
  name: string
  kind: SlotKind
  /** 바닥 좌표(z는 책상·선반 위 높이) */
  x: number
  y: number
  z?: number
  /** 비워 둘 수 있는 자리 */
  optional?: boolean
  /** 바닥에 깔리는 물건(가장 먼저 그림) */
  floor?: boolean
}

export const SLOTS: Slot[] = [
  { id: 'rug', name: '바닥 러그', kind: 'furniture', x: 34, y: 46, optional: true, floor: true },
  { id: 'shelf', name: '전시 선반', kind: 'furniture', x: 48, y: 5 },
  { id: 'plant', name: '창가 화분', kind: 'furniture', x: 5, y: 70 },
  { id: 'coffee', name: '커피 코너', kind: 'furniture', x: 22, y: 10 },
  { id: 'desk', name: '책상 조명', kind: 'furniture', x: 3, y: 27, z: 15 },
  { id: 'corner', name: '안쪽 코너', kind: 'furniture', x: 6, y: 11, optional: true },
  // 선반 윗면의 기념품 자리(선반 높이 20). 장면에서는 선반을 눌러 고른다
  { id: 'show1', name: '선반 왼쪽', kind: 'display', x: 40, y: 5, z: 20, optional: true },
  { id: 'show2', name: '선반 가운데', kind: 'display', x: 48, y: 5, z: 20, optional: true },
  { id: 'show3', name: '선반 오른쪽', kind: 'display', x: 56, y: 5, z: 20, optional: true },
]

/**
 * 물건 종류(2026-12 자유 배치)
 * - floor: 바닥에 서는 가구. 끌어서 옮기고 방향(좌우 반전)을 바꿀 수 있다
 * - rug: 바닥에 까는 물건. 다른 러그와만 겹치지 않으면 가구 밑에도 깔 수 있다
 * - wall: 왼쪽·오른쪽 벽에 거는 장식
 * - small: 책상·선반 위 자리에 올리는 작은 물건(스탠드, 기념품)
 */
export type ItemKind = 'floor' | 'rug' | 'wall' | 'small'

export interface Furniture {
  id: string
  /** 예전 고정 자리(옛 배치 기록을 옮길 때만 씀) */
  slot?: string
  /** 상점·보관함 묶음 */
  group: string
  kind: ItemKind
  name: string
  price: number // 0 = 기본 제공
  art: string
  desc: string
}

/** 상점·보관함에 보이는 순서 */
export const GROUPS = ['책상', '식물', '커피 코너', '가전·조명', '수납·전시', '러그', '놀이·휴식', '벽 장식', '책상 소품']

export const FURNITURE: Furniture[] = [
  { id: 'desk_main', group: '책상', kind: 'floor', name: '업무 책상', price: 0, art: 'desk_fixed', desc: '모니터와 의자가 있는 내 자리' },
  { id: 'xmas_tree', group: '식물', kind: 'floor', name: '크리스마스 트리', price: 350, art: 'xmas_tree', desc: '별과 오너먼트로 꾸민 큰 트리, 선물 상자 포함' },
  { id: 'cactus', group: '식물', kind: 'floor', name: '선인장', price: 90, art: 'cactus', desc: '물을 자주 안 줘도 되는 작은 선인장' },
  { id: 'plant_basic', slot: 'plant', group: '식물', kind: 'floor', name: '기본 화분', price: 0, art: 'plant_basic', desc: '입사 때부터 있던 작은 화분' },
  { id: 'monstera', slot: 'plant', group: '식물', kind: 'floor', name: '몬스테라', price: 150, art: 'monstera', desc: '라탄 바구니에 담긴 큰 잎 식물' },
  { id: 'olive', slot: 'plant', group: '식물', kind: 'floor', name: '올리브 나무', price: 250, art: 'olive', desc: '은빛 잎이 차분한 실내 나무' },
  { id: 'palm', slot: 'plant', group: '식물', kind: 'floor', name: '아레카야자', price: 320, art: 'palm', desc: '창가를 시원하게 채우는 야자' },

  { id: 'mini_cactus', group: '책상 소품', kind: 'small', name: '미니 선인장', price: 60, art: 'mini_cactus', desc: '책상 위 초록 한 점' },
  { id: 'book_stack', group: '책상 소품', kind: 'small', name: '책 더미', price: 70, art: 'book_stack', desc: '읽으려고 쌓아 둔 책' },
  { id: 'desk_fan', group: '책상 소품', kind: 'small', name: '탁상 선풍기', price: 110, art: 'desk_fan', desc: '머리를 식혀 주는 작은 바람' },
  { id: 'lamp_basic', slot: 'desk', group: '책상 소품', kind: 'small', name: '기본 스탠드', price: 0, art: 'lamp_basic', desc: '책상마다 있는 흰색 스탠드' },
  { id: 'lamp_brass', slot: 'desk', group: '책상 소품', kind: 'small', name: '황동 스탠드', price: 120, art: 'lamp_brass', desc: '야근할 때 눈이 편한 따뜻한 불빛' },
  { id: 'lamp_mint', slot: 'desk', group: '책상 소품', kind: 'small', name: '민트 무드등', price: 180, art: 'lamp_mint', desc: '은은하게 빛나는 둥근 무드등' },

  { id: 'coffee_basic', slot: 'coffee', group: '커피 코너', kind: 'floor', name: '정수기', price: 0, art: 'coffee_basic', desc: '수납장 위의 기본 정수기' },
  { id: 'coffee_capsule', slot: 'coffee', group: '커피 코너', kind: 'floor', name: '캡슐 커피 머신', price: 200, art: 'coffee_capsule', desc: '버튼 하나로 내리는 커피' },
  { id: 'coffee_tea', slot: 'coffee', group: '커피 코너', kind: 'floor', name: '티 바', price: 300, art: 'coffee_tea', desc: '찻주전자와 쿠키 접시' },
  { id: 'coffee_espresso', slot: 'coffee', group: '커피 코너', kind: 'floor', name: '에스프레소 머신', price: 400, art: 'coffee_espresso', desc: '그라인더까지 갖춘 커피 코너' },

  { id: 'rug_navy', slot: 'rug', group: '러그', kind: 'rug', name: '네이비 러그', price: 150, art: 'rug_navy', desc: '크림색 테두리를 두른 차분한 남색 러그' },
  { id: 'rug_mint', slot: 'rug', group: '러그', kind: 'rug', name: '민트 줄무늬 러그', price: 200, art: 'rug_mint', desc: '산뜻한 민트 줄무늬' },
  { id: 'rug_lavender', group: '러그', kind: 'rug', name: '라벤더 러그', price: 280, art: 'rug_lavender', desc: '흰 마름모 무늬의 보라색 러그' },
  { id: 'rug_round', group: '러그', kind: 'rug', name: '민트 원형 러그', price: 320, art: 'rug_round', desc: '동심원 무늬의 큰 원형 러그' },
  { id: 'rug_check', slot: 'rug', group: '러그', kind: 'rug', name: '블루 체크 러그', price: 250, art: 'rug_check', desc: '하늘색 체크무늬' },

  { id: 'shelf_basic', slot: 'shelf', group: '수납·전시', kind: 'floor', name: '기본 수납장', price: 0, art: 'shelf_basic', desc: '기념품을 올려 두는 원목 상판의 흰 수납장' },
  { id: 'shelf_wood', slot: 'shelf', group: '수납·전시', kind: 'floor', name: '원목 책장', price: 300, art: 'shelf_wood', desc: '기술 서적이 꽂힌 낮은 책장' },
  { id: 'shelf_glass', slot: 'shelf', group: '수납·전시', kind: 'floor', name: '유리 진열장', price: 500, art: 'shelf_glass', desc: '남색 틀의 유리 진열장' },

  { id: 'floor_lamp', group: '가전·조명', kind: 'floor', name: '스탠드 조명', price: 180, art: 'floor_lamp', desc: '키 큰 갓 조명' },
  { id: 'fridge', group: '가전·조명', kind: 'floor', name: '미니 냉장고', price: 280, art: 'fridge', desc: '음료가 가득한 작은 냉장고' },
  { id: 'vending', group: '가전·조명', kind: 'floor', name: '음료 자판기', price: 500, art: 'vending', desc: '탕비실의 인기 스타' },
  { id: 'server_rack', group: '가전·조명', kind: 'floor', name: '서버 랙', price: 600, art: 'server_rack', desc: '불빛이 깜빡이는 온프레미스의 추억' },
  { id: 'bookcase', group: '수납·전시', kind: 'floor', name: '키 큰 책장', price: 350, art: 'bookcase', desc: '4단 가득 꽂힌 기술 서적' },
  { id: 'cafe_table', group: '놀이·휴식', kind: 'floor', name: '카페 테이블', price: 260, art: 'cafe_table', desc: '원형 테이블과 의자 두 개' },
  { id: 'sofa', group: '놀이·휴식', kind: 'floor', name: '2인 소파', price: 450, art: 'sofa', desc: '노란 쿠션이 있는 남색 소파' },
  { id: 'massage_chair', group: '놀이·휴식', kind: 'floor', name: '안마의자', price: 900, art: 'massage_chair', desc: '야근 후 10분의 행복' },
  { id: 'whiteboard', slot: 'corner', group: '놀이·휴식', kind: 'floor', name: '이동식 화이트보드', price: 200, art: 'whiteboard', desc: '구성도를 바로 그려 보는 보드' },
  { id: 'beanbag', slot: 'corner', group: '놀이·휴식', kind: 'floor', name: '빈백 소파', price: 300, art: 'beanbag', desc: '잠깐 쉬어 가는 민트 빈백' },
  { id: 'arcade', slot: 'corner', group: '놀이·휴식', kind: 'floor', name: '미니 아케이드', price: 800, art: 'arcade', desc: '점심시간 한 판의 즐거움' },

  { id: 'calendar_wall', group: '벽 장식', kind: 'wall', name: '벽 달력', price: 90, art: 'calendar_wall', desc: '마감일에 빨간 동그라미' },
  { id: 'world_map', group: '벽 장식', kind: 'wall', name: '세계 지도', price: 200, art: 'world_map', desc: '리전을 떠올리게 하는 지도' },
  { id: 'wall_tv', group: '벽 장식', kind: 'wall', name: '모니터링 대시보드', price: 450, art: 'wall_tv', desc: '그래프가 오르는 벽걸이 화면' },
  { id: 'board_basic', group: '벽 장식', kind: 'wall', name: '메모 게시판', price: 0, art: 'board_basic', desc: '포스트잇이 붙은 작은 게시판' },
  { id: 'clock', group: '벽 장식', kind: 'wall', name: '벽시계', price: 120, art: 'clock', desc: '정시 퇴근을 응원하는 시계' },
  { id: 'poster', group: '벽 장식', kind: 'wall', name: '아키텍처 포스터', price: 150, art: 'poster', desc: '구성도가 그려진 세로 포스터' },
  { id: 'frame_city', group: '벽 장식', kind: 'wall', name: '도시 풍경 액자', price: 180, art: 'frame_city', desc: '해 질 녘 빌딩 숲 그림' },
  { id: 'wall_plant', group: '벽 장식', kind: 'wall', name: '행잉 플랜트', price: 220, art: 'wall_plant', desc: '벽 선반에서 늘어지는 덩굴' },
  { id: 'cert', group: '벽 장식', kind: 'wall', name: '자격증 액자', price: 250, art: 'cert', desc: '합격의 기운을 담은 액자' },
  { id: 'neon', group: '벽 장식', kind: 'wall', name: '구름 네온사인', price: 380, art: 'neon', desc: '은은하게 빛나는 구름 모양 네온' },
]

export const furniture = (id: string) => FURNITURE.find((f) => f.id === id)

/** 추천 가구 가격대: 180G까지 / 300G까지 / 그보다 비싼 것 */
const RECOMMEND_BANDS = [180, 300, Infinity]
/**
 * 추천 가구 3개: 아직 없는 상품 중에서 가격대마다 하나씩 무작위로 고른다.
 * 어떤 가격대를 다 샀으면 남은 상품으로 채운다. dice(상품 id → 0~1)가 같으면 결과도 같다
 */
export function recommendFurniture(owned: (id: string) => boolean, dice: Record<string, number>): Furniture[] {
  const left = FURNITURE.filter((x) => x.price > 0 && !owned(x.id)).sort((a, b) => (dice[a.id] ?? 0) - (dice[b.id] ?? 0))
  const picks = RECOMMEND_BANDS.flatMap((max, i) => left.find((x) => x.price <= max && x.price > (RECOMMEND_BANDS[i - 1] ?? 0)) ?? [])
  const more = left.filter((x) => !picks.includes(x)).slice(0, 3 - picks.length)
  return [...picks, ...more].sort((a, b) => a.price - b.price)
}
/** 추천 순서를 정하는 주사위(사무실에 들어올 때마다 새로 굴린다) */
export const rollDice = (): Record<string, number> => Object.fromEntries(FURNITURE.map((x) => [x.id, Math.random()]))

/** 처음 배치 상태 */
export const DEFAULT_PLACED: Record<string, string | null> = {
  rug: null,
  shelf: 'shelf_basic',
  plant: 'plant_basic',
  coffee: 'coffee_basic',
  desk: 'lamp_basic',
  corner: null,
  show1: null,
  show2: null,
  show3: null,
}

export interface Memento {
  id: string
  name: string
  art: string
  /** 받는 조건(화면 표시) */
  how: string
  /** 세 동료와 함께 이루는 공동 기념품 */
  team?: boolean
}

// 받는 조건 판정은 store.ts의 earnedMementos()
export const MEMENTOS: Memento[] = [
  { id: 'm_first', name: '첫 프로젝트 머그', art: 'm_mug', how: '첫 프로젝트 완료' },
  { id: 'm_star', name: '별 세 개 명패', art: 'm_star', how: '프로젝트를 별 3개로 완료' },
  { id: 'm_ten', name: '프로젝트 10건 메달', art: 'm_medal', how: '서로 다른 프로젝트 10개 완료' },
  { id: 'm_streak', name: '7일 연속 달력', art: 'm_cal', how: '7일 연속 학습' },
  { id: 'm_junior', name: '주니어 승급 트로피', art: 'm_silver', how: '주니어 아키텍트로 승급' },
  { id: 'm_senior', name: '시니어 승급 트로피', art: 'm_gold', how: '시니어 아키텍트로 승급' },
  { id: 'm_all', name: '올 클리어 황금 구름', art: 'm_cloud', how: '모든 프로젝트 완료' },
  // 공동 기념품은 4개까지: 서버 랭킹(ranking-stars.sql)의 꾸미기 점수 상한이 기념품 11개 기준이다
  { id: 't_drip', name: '탕비실 공용 드립 세트', art: 'r_lead', how: '세 동료 모두와 "익숙한 동료" 달성', team: true },
  { id: 't_plant', name: '우리 팀 다육이', art: 'r_senior', how: '간식·선물 8종류 나누기', team: true },
  { id: 'team_photo', name: '팀 사진 액자', art: 'team_photo', how: '세 동료 모두와 "믿음직한 동료" 달성', team: true },
  { id: 't_flag', name: '우리 팀 우승 깃발', art: 't_flag', how: '세 동료 모두와 "최고의 파트너" 달성', team: true },
]

export const memento = (id: string) => MEMENTOS.find((m) => m.id === id)

/** 공동 기념품 '우리 팀 다육이'에 필요한 간식·선물 종류 수 */
export const GIFT_KINDS_NEED = 8
