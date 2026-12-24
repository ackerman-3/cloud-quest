// 보상(골드)·간식·선물·팀워크 데이터
// 저장 데이터 호환: 간식 기록은 Progress.gifts, 팀워크 점수 기준은 예전 호감도 수치를 그대로 이어서 쓴다.
import type { Line } from '../types'
import { NEW_FRIENDS } from './friends2'
import { DEFAULT_FRIENDS } from './friends-default'
import { EXTRA_LIKES, presentTaste } from './presents'

/** 화폐 단위 */
export const GOLD = 'G'

/** 프로젝트 완료 보상: 직급(난이도)별 기본 골드 */
export const LEVEL_GOLD: Record<1 | 2 | 3, number> = { 1: 100, 2: 200, 3: 300 }
/** 별 1개당 추가 골드(별 2개 → +20, 별 3개 → +40) */
export const STAR_BONUS = 20
/** 다른 날 다시 푼 "복습"은 기본 골드의 절반 */
export const REVIEW_RATE = 0.5
/** 클리어한 프로젝트의 퀴즈·구성도만 다시 하기: 기본 골드에 곱하는 비율(전체 수행보다 작게) */
export const PRACTICE_RATE = { quiz: 0.2, design: 0.3 } as const
/** 다시 하기 중 해설·정답을 보면 보상 절반 */
export const PRACTICE_PEEK_RATE = 0.5
/** 하루 첫 접속 출석 보상 */
export const ATTEND_GOLD = 10
/** 칭호 단계와 받을 때의 골드(titles.ts) */
export const TITLE_TIERS = [
  { name: '브론즈', gold: 20 },
  { name: '실버', gold: 30 },
  { name: '골드', gold: 50 },
  { name: '다이아', gold: 80 },
] as const
/** 단계가 없는 특별 칭호 */
export const SPECIAL_TITLE_GOLD = 30

export interface GiftItem {
  id: string
  emoji: string
  name: string
  price: number
  /** 기본 팀워크 */
  points: number
  /** 간식보다 비싼 '선물'. 사무실의 🎁 선물하기 목록에 나온다 */
  gift?: boolean
}

export const GIFTS: GiftItem[] = [
  { id: 'americano', emoji: '☕', name: '아이스 아메리카노', price: 50, points: 5 },
  { id: 'sports', emoji: '🥤', name: '딸기라떼', price: 70, points: 7 },
  { id: 'snack', emoji: '🍪', name: '편의점 간식 꾸러미', price: 80, points: 8 },
  { id: 'energy', emoji: '⚡', name: '에너지 드링크', price: 120, points: 12 },
  { id: 'tea', emoji: '🍵', name: '따뜻한 허브티', price: 100, points: 10 },
  { id: 'tangerine', emoji: '🍊', name: '제주 감귤', price: 150, points: 15 },
  { id: 'dessert', emoji: '🍰', name: '카페 디저트 세트', price: 180, points: 18 },
  { id: 'chicken', emoji: '🍗', name: '치킨 기프티콘', price: 250, points: 25 },
  { id: 'bungeo', emoji: '🐟', name: '붕어빵 한 봉지', price: 60, points: 6 },
  { id: 'icecream', emoji: '🍨', name: '컵 아이스크림', price: 90, points: 9 },
  { id: 'tteok', emoji: '🌶️', name: '떡볶이 세트', price: 140, points: 14 },
  { id: 'pizza', emoji: '🍕', name: '피자 한 판', price: 300, points: 30 },
  { id: 'beans', emoji: '🫘', name: '스페셜티 원두', price: 450, points: 45 },
  // ── 선물: 간식(최대 450G)보다 비싸다. 팀워크는 간식과 같이 가격의 1/10 ──
  // plant·book·pen·ticket은 예전 선물 기록과 같은 id를 그대로 쓴다(기록은 받은 점수로 저장돼 가격이 바뀌어도 안전)
  { id: 'plant', emoji: '🪴', name: '반려 식물 화분', price: 500, points: 50, gift: true },
  { id: 'blanket', emoji: '🧣', name: '포근한 무릎담요', price: 550, points: 55, gift: true },
  { id: 'book', emoji: '📘', name: '클라우드 기술 서적 세트', price: 600, points: 60, gift: true },
  { id: 'boardgame', emoji: '🎲', name: '보드게임', price: 650, points: 65, gift: true },
  { id: 'moodlamp', emoji: '💡', name: '책상 무드등', price: 700, points: 70, gift: true },
  { id: 'dripset', emoji: '🫖', name: '핸드드립 세트', price: 800, points: 80, gift: true },
  { id: 'pen', emoji: '🖋️', name: '이름 각인 만년필', price: 900, points: 90, gift: true },
  { id: 'keyboard', emoji: '⌨️', name: '기계식 키보드', price: 1000, points: 100, gift: true },
  { id: 'escape', emoji: '🔐', name: '방탈출 이용권', price: 1100, points: 110, gift: true },
  { id: 'hanwoo', emoji: '🥩', name: '한우 구이 상품권', price: 1200, points: 120, gift: true },
  { id: 'baseball', emoji: '⚾', name: '야구 직관 티켓 두 장', price: 1300, points: 130, gift: true },
  { id: 'camp', emoji: '🏕️', name: '캠핑 의자 세트', price: 1400, points: 140, gift: true },
  { id: 'ticket', emoji: '🎫', name: '콘서트 티켓 두 장', price: 1500, points: 150, gift: true },
  { id: 'headphone', emoji: '🎧', name: '노이즈캔슬링 헤드폰', price: 2000, points: 200, gift: true },
]

/** 사무실에서 나눌 수 있는 간식 */
export const SNACKS = GIFTS.filter((g) => !g.gift)
/** 사무실에서 줄 수 있는 선물(간식보다 비쌈) */
export const PRESENTS = GIFTS.filter((g) => g.gift)

/** 팀워크: 이야기하기(동료별 하루 1번), 함께한 프로젝트 완료(완료 수에 반영된 1회마다) */
export const TALK_POINTS = 3
export const PROJECT_POINTS = 3

/** 팀워크는 가격의 1/10. 좋아하는 것·오늘 먹고 싶은 간식은 고정 보너스(간식 +10, 선물 +20) */
export const LIKE_BONUS = { snack: 10, gift: 20 } as const

/** 팀워크 단계(공동 기념품 조건도 이 구간을 씀) */
export const BONDS = [
  { min: 0, name: '첫 인사' },
  { min: 50, name: '익숙한 동료' },
  { min: 150, name: '믿음직한 동료' },
  { min: 300, name: '최고의 파트너' },
]

/** 성격 하나의 대화·취향 데이터. 사람(이름·외모)과는 따로다(mates.ts) */
export interface Friend {
  id: string // 성격 id(cast.ts ALTS, 원년 멤버는 자리 id와 같음)
  /** 전문 분야(프로필 표시) */
  specialty: string
  /** 허당 면모·개성(프로필 표시) */
  quirk: string
  hint: string // 취향 힌트
  likes: string[]
  dislikes: string[]
  greet: string[] // 팀워크 단계별 인사(BONDS 순서)
  /** 이야기하기: 업무·협업·회사 일상 대화. 할 때마다 다음 대화로 넘어간다 */
  talks: Line[][]
  react: { like: string[]; normal: string[]; dislike: string[] }
  /** 선물별 전용 반응(있으면 우선) */
  special?: Record<string, string>
}

export const FRIENDS: Friend[] = [
  {
    id: 'lead',
    quirk: '칭찬 스티커에 진심이에요. 잘한 설계를 보면 어디가 좋았는지 콕 집어 말하고, 종류별로 모은 스티커를 노트에 붙여 줘요.',
    specialty: '아키텍처 설계 · 고객 제안',
    hint: '서랍에 칭찬 스티커와 달달한 간식이 가득해요. 팀원들과 나눠 먹는 간식을 좋아한대요.',
    likes: ['dessert', 'icecream', 'bungeo'],
    dislikes: ['energy'],
    greet: [
      '무슨 일이에요? 프로젝트 질문이면 언제든 와요.',
      '왔어요? 오늘 진행은 어때요?',
      '마침 잘 왔어요. 어제 설계에 붙일 칭찬 스티커를 고르던 참이에요.',
      '오늘도 같이 잘해 봅시다. 요즘 우리 팀에서 제일 든든한 사람이 누군지 알죠?',
    ],
    talks: [
      [
        { who: 'lead', text: '이번 주 고객 미팅, 요구사항 정리 잘 됐어요. 비용 얘기가 나왔을 때 바로 예약 인스턴스를 꺼낸 거 좋았어요.' },
        { who: 'me', text: '팀장님이 지난번에 비용부터 물어보라고 하셔서요.' },
        { who: 'lead', text: '그 습관이면 어느 프로젝트에서도 통해요.' },
      ],
      [
        { who: 'lead', text: '제안서 쓸 때 구성도부터 그려요, 글부터 써요?' },
        { who: 'me', text: '구성도부터요. 그려 봐야 빠진 게 보여서요.' },
        { who: 'lead', text: '저도요. 잘 그린 구성도 한 장이 슬라이드 열 장보다 설득력 있어요.' },
      ],
      [
        { who: 'lead', text: '스티커를 새로 샀어요. 이번엔 구름 모양이에요. 어제 장애 대응을 침착하게 했으니 첫 장은 여기 붙일게요.' },
        { who: 'me', text: '제 노트에 벌써 열 장째예요.' },
        { who: 'lead', text: '열 장이면 열 번 잘한 거예요. 뭘 잘했는지 옆에 적어 두면 다음 설계 때 도움이 돼요.' },
      ],
      [
        { who: 'lead', text: '장애 보고서는 누구 탓을 쓰는 문서가 아니에요. 같은 일이 다시 안 생기게 하는 문서예요.' },
        { who: 'me', text: '원인, 영향, 재발 방지 순서로 쓰면 될까요?' },
        { who: 'lead', text: '좋아요. 타임라인은 분 단위로 적어 둬요.' },
      ],
      [
        { who: 'lead', text: '다음 달 팀 워크숍 장소 투표 올렸어요. 꼭 눌러 줘요.' },
        { who: 'me', text: '바다 쪽에 한 표 할게요.' },
        { who: 'lead', text: '니콜라스는 벌써 바다에 세 번 눌렀더라고요. 한 번만 반영돼요.' },
      ],
      [
        { who: 'lead', text: '고객이 "무조건 가장 안전하게"라고 하면 뭐부터 물어봐요?' },
        { who: 'me', text: '예산이랑, 서비스가 멈춰도 괜찮은 시간이요.' },
        { who: 'lead', text: '정답. 안전에도 가격이 있다는 걸 고객과 같이 정해야 해요.' },
      ],
    ],
    react: {
      like: ['…이거 어떻게 알았어요? 진짜 좋아하는 거예요. 고마워요.', '취향을 정확히 짚었네요. 고객 요구사항만 잘 파악하는 게 아니었군요.'],
      normal: ['고마워요. 잘 먹을게요.', '신경 써 줘서 고마워요. 덕분에 오후도 힘내겠네요.'],
      dislike: ['고마워요. 그런데 저는 카페인에 약해서요… 팀원들이랑 나눌게요.'],
    },
    special: {
      dessert: '디저트네요! 오후 회의 전에 팀원 다 같이 나눠 먹어요. 오늘의 칭찬 스티커는 이걸로 확정이에요.',
      bungeo: '붕어빵이요? 따끈할 때 다 같이 먹어요. 이런 센스는 스티커 두 장감이에요.',
    },
  },
  {
    id: 'senior',
    quirk: '패킷 경로는 다 아는데 정작 본인은 길치예요. 매운 음식을 못 먹고, 창가 다육이에게 서비스 이름을 붙여 줘요.',
    specialty: '네트워크 · 보안',
    hint: '말수는 적지만 늘 옆에서 챙겨 줘요. 따뜻한 차와 귤, 커피에 곁들이는 디저트를 좋아해요.',
    likes: ['tea', 'tangerine', 'dessert'],
    dislikes: ['energy'],
    greet: [
      '아, 왔어요? 천천히 말해 줘요. 같이 보면 금방 풀릴 거예요.',
      '어제 그 구성도 다시 봤어요. 많이 늘었더라고요.',
      '오늘 하나 같이 공부해 볼래요? 저도 아직 헷갈리는 부분이 있어서요.',
      '요즘은 당신이랑 같이 설계하는 시간이 제일 든든해요. 우리 둘 다 많이 컸죠.',
    ],
    talks: [
      [
        { who: 'senior', text: '보안 그룹에 0.0.0.0/0으로 열어 둔 규칙 있으면 같이 봐요.' },
        { who: 'me', text: 'SSH 하나 열어 둔 게 있어요…' },
        { who: 'senior', text: 'Session Manager로 접속하면 22번은 닫아도 돼요. 오늘 같이 바꿔요.' },
      ],
      [
        { who: 'senior', text: '서브넷 IP 계산은 이제 익숙해졌어요?' },
        { who: 'me', text: '/24면 256개, AWS가 5개를 예약해서 251개요.' },
        { who: 'senior', text: '완벽해요. 처음엔 저도 손가락으로 셌어요.' },
      ],
      [
        { who: 'senior', text: '점심 먹고 잠깐 걸을래요? 오늘 하늘이 맑아요.' },
        { who: 'me', text: '좋아요. 남산 타워 보이는 쪽으로요.' },
        { who: 'senior', text: '걸으면서 VPC 피어링이랑 Transit Gateway 차이 얘기해 줄게요. 생각보다 재밌어요.' },
      ],
      [
        { who: 'senior', text: '고객사 방화벽 담당자가 우리 출발지 IP 목록을 달래요. NAT 게이트웨이 IP 확인해 줄래요?' },
        { who: 'me', text: 'AZ마다 하나씩이라 탄력적 IP가 두 개예요.' },
        { who: 'senior', text: '고마워요. 이렇게 꼼꼼하게 챙겨 주는 게 제일 큰 도움이에요.' },
      ],
      [
        { who: 'senior', text: '요즘 공부하는 거 있어요?' },
        { who: 'me', text: 'S3 스토리지 클래스 외우고 있어요.' },
        { who: 'senior', text: '외우기보다 "얼마나 자주 꺼내 보나"로 정리해 봐요. 그러면 안 헷갈려요.' },
      ],
      [
        { who: 'senior', text: '창가 다육이 "오로라"가 새잎을 냈어요.' },
        { who: 'me', text: '축하해요! 이름처럼 복제본이 생긴 건가요?' },
        { who: 'senior', text: '…그런 셈이죠. 옆에 작은 잎이 하나 더 났거든요.' },
      ],
    ],
    react: {
      like: ['…고마워요. 이런 거 받으면 저도 더 잘하고 싶어져요.', '기억해 줬네요. 조용히, 오래 아끼면서 쓸게요.'],
      normal: ['고마워요. 같이 먹어요.', '이런 거 안 챙겨도 괜찮은데… 그래도 기분 좋네요. 고마워요.'],
      dislike: ['고마워요. 그런데 카페인이 많으면 밤에 잠을 잘 못 자서요… 마음만 감사히 받을게요.', '고마워요. 이건 니콜라스가 보면 엄청 좋아하겠다. 같이 나눠 줘도 될까요?'],
    },
    special: {
      plant: '다육이네요. 천천히 자라는 게 꼭 우리 같아요. 창가에 두고, 같이 크는 거 지켜볼게요.',
      book: '이 책, 읽고 싶었어요. 다 읽으면 빌려줄게요. 그다음에 같이 이야기해요.',
      tangerine: '귤… 고마워요. 겨울엔 이게 제일 좋아요. 하나 까 줄게요, 같이 먹어요.',
      tea: '허브티네요. 오후에 이거 한 잔이면 머리가 맑아져요. 같이 한 잔 해요.',
      dessert: '디저트까지요? 회의 끝나고 다 같이 나눠 먹어요. 따뜻한 차랑 잘 어울리겠다.',
    },
  },
  {
    id: 'peer',
    quirk: '뭐든 자동화하지만 자기 알람은 못 맞춰요. 고기라면 부위는 몰라도 뭐든 좋아하는 고기 마니아인데, 직접 한 요리는 종종 장애 상황이에요.',
    specialty: '서버리스 · 자동화',
    hint: '고기라면 뭐든 좋아하고, 회식 장소도 늘 먼저 골라 둬요. 쓴 커피는 질색이지만 딸기라떼는 좋아한대요.',
    likes: ['snack', 'sports', 'chicken'],
    dislikes: ['americano'],
    greet: [
      '어, 동기! 뭐 필요한 거 있어?',
      '왔어? 나 방금 퀴즈 하나 맞혔다. 칭찬해 줘.',
      '오늘 점심 뭐 먹을래? 네가 골라.',
      '내 최고의 동기 왔다! 오늘도 같이 달리자.',
    ],
    talks: [
      [
        { who: 'peer', text: '동기야, Lambda 콜드 스타트 줄이는 법 알아?' },
        { who: 'me', text: '프로비저닝된 동시성 쓰면 되잖아.' },
        { who: 'peer', text: '오, 바로 나오네. 오늘은 내가 딸기라떼 산다!' },
      ],
      [
        { who: 'peer', text: '배포 스크립트 하나 만들었는데 봐 줄래? 버튼 하나면 다 올라가.' },
        { who: 'me', text: '롤백은 돼?' },
        { who: 'peer', text: '…롤백. 지금 바로 추가할게.' },
      ],
      [
        { who: 'peer', text: '점심에 헬스장 갔다가 EventBridge 스케줄 아이디어가 떠올랐어.' },
        { who: 'me', text: '운동하다가?' },
        { who: 'peer', text: '응. 스쿼트 세면서 cron 식을 세니까 머리에 쏙 들어오더라.' },
      ],
      [
        { who: 'peer', text: '어제 고객 미팅에서 내가 SQS 설명했는데 다들 고개 끄덕였어!' },
        { who: 'me', text: '어떻게 설명했는데?' },
        { who: 'peer', text: '대기 번호표라고 했지. 번호표를 뽑아 두면 손님이 몰려도 순서대로 처리되잖아.' },
      ],
      [
        { who: 'peer', text: '이번 주 수요일 스터디 주제 정했어. "장애 났을 때 제일 먼저 볼 지표".' },
        { who: 'me', text: '난 ALB 5xx 오류부터 볼래.' },
        { who: 'peer', text: '좋아, 나는 Lambda 오류율. 지는 사람이 간식 쏘기!' },
      ],
      [
        { who: 'peer', text: '워크숍 바다로 가면 서핑 배울 거야.' },
        { who: 'me', text: '넘어지면?' },
        { who: 'peer', text: '재시도하면 되지. 지수 백오프로 천천히 일어나기.' },
      ],
    ],
    react: {
      like: ['헐, 대박! 이거 완전 내 취향이잖아. 너 나 너무 잘 알아.', '진짜? 이걸 나한테? 오늘 운동 두 배로 한다!'],
      normal: ['오, 고마워! 잘 먹을게!', '와, 나 이거 먹어도 돼? 고맙다 동기야.'],
      dislike: ['아… 고마워. 근데 나 쓴 커피 못 마시는 거 알지? 시럽 세 번 넣어서 마실게!', '하하, 마음은 너무 고마운데 이건 나보다 잘 마실 사람이 있을 것 같은데?'],
    },
    special: {
      snack: '간식 꾸러미다! 오후 3시 당 충전 완료. 너 먼저 하나 골라.',
      sports: '딸기라떼다! 나 이거 진짜 좋아해. 다음엔 내가 살게, 동기야.',
      chicken: '치킨?! 오늘 저녁은 이거다. 혼자는 못 먹어, 같이 가자. 운동은… 내일 두 배로!',
    },
  },
]

FRIENDS.unshift(...DEFAULT_FRIENDS)
// 나머지 성격(friends2.ts, 자리는 cast.ts)
FRIENDS.push(...NEW_FRIENDS)

export const friend = (id: string) => FRIENDS.find((f) => f.id === id)!

export function bondOf(points: number) {
  let idx = 0
  BONDS.forEach((b, i) => {
    if (points >= b.min) idx = i
  })
  return { idx, ...BONDS[idx], next: BONDS[idx + 1]?.min ?? null }
}

/** 이 성격이 좋아하는 간식·선물인지 */
export const likesItem = (f: Friend, item: GiftItem) =>
  !!EXTRA_LIKES[f.id]?.[item.id] || (item.gift ? presentTaste(f.id).likes : f.likes).includes(item.id)

export const giftPoints = (f: Friend, item: GiftItem, wished = false) =>
  item.points + (wished || likesItem(f, item) ? LIKE_BONUS[item.gift ? 'gift' : 'snack'] : 0)

/** 받았을 때 할 수 있는 말. 좋아하는 물건은 전용 대사가 먼저다 */
export function giftReplies(f: Friend, item: GiftItem): string[] {
  const taste = presentTaste(f.id)
  if (likesItem(f, item)) {
    const own = EXTRA_LIKES[f.id]?.[item.id] ?? (item.gift ? taste.special[item.id] : f.special?.[item.id])
    return own ? [own] : item.gift ? taste.normal : f.react.like
  }
  if (item.gift) return taste.normal
  return f.dislikes.includes(item.id) ? f.react.dislike : f.react.normal
}

/** 오늘 먹고 싶은 간식: 날짜와 성격으로 정해져 하루 동안 같다(싫어하는 간식은 빠짐) */
export function wishOf(f: Friend, date: string): GiftItem {
  const pool = SNACKS.filter((g) => !f.dislikes.includes(g.id))
  let h = 7
  for (const ch of f.id + date) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return pool[h % pool.length]
}
