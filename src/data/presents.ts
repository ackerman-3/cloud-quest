// 동료별 선물 취향과 반응. 품목은 rewards.ts의 GIFTS(gift: true)에 있다.
// 연애 느낌 없이 동료 사이로 쓴다. 케이·변의주·니콜라스는 티켓 두 장이면 플레이어와 같이 간다.

export interface PresentTaste {
  /** 좋아하는 선물(팀워크 +20) */
  likes: string[]
  /** 선물 취향 힌트(선물 목록 아래에 표시) */
  hint: string
  /** 좋아하는 선물별 전용 반응 */
  special: Record<string, string>
  /** 그 밖의 선물을 받았을 때 */
  normal: string[]
}

export const PRESENT_TASTES: Record<string, PresentTaste> = {
  lead: {
    likes: ['dripset', 'pen', 'hanwoo', 'ticket', 'headphone'],
    hint: '커피 도구 이야기가 나오면 눈이 반짝여요. 집중할 땐 조용한 걸 좋아하고, 쉬는 날엔 공연과 맛집을 챙긴대요.',
    special: {
      dripset: '핸드드립 세트… 이 드리퍼, 추출이 고르게 되는 모델이에요. 내일 아침에 이걸로 내려서 팀원 다 같이 마실까요?',
      pen: '이름까지 새겼네요. 설계 검토 서명은 앞으로 이걸로 할게요. 오래 쓸게요, 고마워요.',
      hanwoo: '한우 상품권이요? 고마워요. 이거 먹고 이번 제안 마감까지 힘내 볼게요. 고기 다음 커피는 제가 살게요.',
      ticket: '콘서트 티켓 두 장이네요. 같이 가요. 공연 전에 근처 좋은 카페에 들르는 건 어때요? 괜찮은 곳 몇 군데 알아요.',
      headphone: '설계 검토할 때 이거 쓰고 집중할게요. 커피 내릴 땐 잠깐 빼고요. 물 끓는 소리는 들어야 하니까요. 고마워요.',
    },
    normal: ['이렇게 큰 선물을… 고마워요. 잘 쓸게요.', '신경 많이 썼네요. 고마워요. 이번 프로젝트도 같이 잘 마무리해요.'],
  },
  senior: {
    likes: ['plant', 'book', 'baseball', 'hanwoo', 'ticket', 'headphone'],
    hint: '창가 다육이에게 서비스 이름을 붙여 줘요. 야구를 정말 좋아해서 시즌엔 응원 팀 경기 결과부터 확인해요.',
    special: {
      plant: '…새 식구네요. 이름은 뭐로 할까요. 오래 살라고 ‘Glacier’ 어때요? 잘 키울게요.',
      book: '이 책, 읽고 싶었어요. 다 읽고 나면 빌려줄게요. 같이 공부해요.',
      baseball: '야구 직관이에요? 저 야구 진짜 좋아해요. 응원 유니폼도 있어요. 두 장이니까 같이 가요. 응원하는 법은 제가 알려 줄게요.',
      hanwoo: '한우라니… 고마워요. 이거 먹고 힘내서 다음 프로젝트도 잘해 볼게요. 우리 같이 잘 마무리해요.',
      ticket: '콘서트 티켓이네요. 두 장이니까 같이 가요. 신나게 놀고 와서 내일부터 또 같이 열심히 해요.',
      headphone: '헤드폰이네요. 공부할 때 쓰면 집중이 더 잘 되겠어요. 소중히 쓸게요, 고마워요.',
    },
    normal: ['고마워요. 이렇게까지 안 해도 되는데… 그래도 기분 좋네요.', '소중히 쓸게요. 고마워요.'],
  },
  peer: {
    likes: ['hanwoo', 'baseball', 'ticket', 'headphone'],
    hint: '고기라면 부위는 몰라도 다 좋아해요. 신나는 공연과 운동을 좋아한대요.',
    special: {
      hanwoo: '한우?! 와, 진짜 대박이다! 부위는 잘 모르지만 한우면 다 맛있는 거 알지? 제대로 구워 먹고 힘 팍팍 낼게. 고마워, 최고야!',
      baseball: '야구 직관? 솔직히 나 야구는 잘 몰라. 근데 두 장이면 같이 가는 거지? 가서 치킨이랑 맛있는 거 잔뜩 먹자!',
      ticket: '콘서트 두 장! 당연히 같이 가는 거지? 퇴근하고 바로 출발해서 제일 신나게 놀다 오자!',
      headphone: '헤드폰?! 운동할 때 이거 끼면 기록 바로 갱신이다. 진짜 고마워!',
    },
    normal: ['와, 이거 비싼 거잖아! 고마워, 잘 쓸게!', '이걸 나한테? 고마워, 다음엔 내가 고기 쏠게!'],
  },
  boan: {
    likes: ['plant', 'pen'],
    hint: '회의실 창가 화분을 직접 돌봐요. 마지막 확인 메모는 꼭 펜으로 남긴대요.',
    special: {
      plant: '화분이네요. 회의실 창가에 두면 다들 좀 쉬어 가겠어요. 물 주는 건 제가 마지막으로 확인할게요.',
      pen: '마지막 확인 메모 쓸 때 잘 쓸게요. 이름까지 새겨 줘서 고마워요.',
    },
    normal: ['이렇게 챙겨 줘서 고마워요. 잘 쓸게요.', '고마워요. 덕분에 오늘 하루가 기분 좋게 끝나겠네요.'],
  },
  server: {
    likes: ['dripset', 'book'],
    hint: '커피를 직접 내려 마시는 걸 좋아하고, 설명할 자료를 늘 책에서 찾아요.',
    special: {
      dripset: '드립 세트네요. 물 붓는 순서를 그림으로 그려 둘까 했는데… 이번엔 그냥 마실게요. 고마워요.',
      book: '좋은 책이에요. 읽고 나서 화살표 세 개로 요약해서 알려 줄게요.',
    },
    normal: ['고마워요. 잘 쓸게요.', '이런 선물은 처음 받아 봐요. 고마워요.'],
  },
  coding: {
    likes: ['keyboard', 'ticket'],
    hint: '타자 소리 좋은 키보드를 찾고 있고, 좋아하는 가수 콘서트는 꼭 챙긴대요.',
    special: {
      keyboard: '기계식 키보드! 체크리스트 칠 때 손맛이 다르겠다. 고마워, 진짜 잘 쓸게!',
      ticket: '콘서트 티켓이다! 친구랑 가야지. 준비물 체크리스트부터 만들 거야. 고마워!',
    },
    normal: ['우와, 고마워! 잘 쓸게.', '이거 받아도 돼? 고마워. 다음엔 내가 챙길게!'],
  },
  bahee: {
    likes: ['dripset', 'headphone'],
    hint: '블랙커피를 직접 내려 마시고, 집중할 때는 주변 소음을 싫어해요.',
    special: {
      dripset: '…드립 세트네. 매일 쓸게. 깨끗하게 관리해서.',
      headphone: '헤드폰. 집중할 때 딱 필요했어. 고마워. 잘 쓸게.',
    },
    normal: ['고마워. 잘 쓸게.', '이렇게까지 안 해도 돼. …그래도 고마워.'],
  },
  jiae: {
    likes: ['keyboard', 'headphone'],
    hint: '새 장비라면 일단 뜯어보고 싶어 해요. 밤샘 실험엔 음악이 꼭 필요하대요.',
    special: {
      keyboard: '키보드다! 키캡부터 다 뽑아 볼 거야. 아, 다시 끼울 거야. 고마워!',
      headphone: '이거 노캔 진짜 좋은 거잖아. 밤샘 실험할 때 쓸게. 완전 신난다, 고마워!',
    },
    normal: ['오, 고마워! 잘 쓸게.', '센스 있네. 고마워!'],
  },
  yeager: {
    likes: ['baseball', 'ticket'],
    hint: '경기장이든 공연장이든 현장 분위기를 좋아한대요.',
    special: {
      baseball: '직관이다! 친구랑 가서 목 쉬도록 응원할게. 고마워!',
      ticket: '콘서트? 가족이랑 가면 좋아하겠다. 고마워, 진짜 잘 다녀올게.',
    },
    normal: ['고마워! 잘 쓸게.', '이거 비싼 거잖아. 고마워, 다음엔 내가 쏠게.'],
  },
}

const FALLBACK: PresentTaste = { likes: [], hint: '', special: {}, normal: ['고마워요. 잘 쓸게요.'] }

export function presentTaste(id: string): PresentTaste {
  return PRESENT_TASTES[id] ?? FALLBACK
}

export function presentLikes(id: string): string[] {
  return presentTaste(id).likes
}
