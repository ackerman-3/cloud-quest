import type { Mood } from './homeReact'

/**
 * 프로젝트(팀장)·학습(선배)·기록(동기) 탭에서 동료가 건네는 격려 한마디. 키는 성격 id.
 * 이름과 개인 소재(취미, 물건, 음식)는 넣지 않는다. 동기 문구는 자리가 좁아 한 줄(14자 안팎)로 쓴다.
 */
export const CHEERS: Record<string, string[]> = {
  boan: ['요구사항부터 천천히 읽어 봐요. 믿고 맡길게요.', '급할 것 없어요. 하나씩 확인하면서 가요.', '막히면 언제든 불러요. 같이 볼게요.'],
  lead: ['작은 것 하나도 놓치지 않고 칭찬할게요.', '시작하려는 마음부터 이미 잘하고 있어요.', '팀원 다 같이 응원하고 있어요. 편하게 시작해요.'],
  bahee: ['서두르지 마. 차근차근 하면 돼.', '네 판단 믿어. 막히면 말해.', '조건부터 정리해. 그럼 훨씬 쉬워져.'],
  jake: ['이번 프로젝트도 멋지게 해내 봐요!', '틀려도 괜찮아요. 다시 도전하면 되죠!', '준비됐어요? 자신 있게 가 봐요!'],
  server: ['헷갈리면 그림으로 먼저 봐요. 훨씬 쉬워요.', '질문은 언제든 좋아요.', '흐름을 하나만 그려 봐도 프로젝트가 편해져요.'],
  senior: ['천천히 봐도 괜찮아요.', '한 장만 읽어도 충분해요. 모르면 같이 봐요.', '헷갈리는 건 자연스러워요. 다시 보면 보여요.'],
  jiae: ['일단 하나 읽고, 바로 해 보자!', '틀려도 돼. 해 보면서 배우는 거야.', '궁금한 것부터 골라 봐.'],
  jungwon: ['시작 전에 하나만 보고 가시죠. 금방이에요.', '핵심만 챙기면 돼요. 나머진 나중에요.', '오늘 볼 만큼만 정하고 시작해요.'],
  coding: ['하나씩 체크해 보자!', '다음 칸도 채워 보자!', '같이 하면 금방이야!'],
  peer: ['오늘도 같이 달리자!', '힘내서 한 건 더!', '준비됐지? 가자!'],
  yeager: ['고민 말고 바로 가자.', '하나만 끝내고 보자.', '지금 하면 금방 끝나.'],
  sunwoo: ['와, 오늘도 왔네!', '우리 오늘도 힘내자!', '너 진짜 잘할 거야!'],
}

/**
 * 홈에서 동료를 누르면 하는 한마디 [글, 기분]. 성격마다 10개. 기분은 표정과 몸짓을 정한다(homeReact.ts).
 * 말풍선 한 줄에 들어가게 16자까지만 쓰고, 위의 규칙(이름, 개인 소재 없음)은 같다.
 * 언제 누가 눌러도 맞는 말만 쓴다. 아침과 밤, 지난 기록이나 "오늘도 왔네"처럼 전에 왔다는 말은 넣지 않는다
 */
export const HOME_CHEERS: Record<string, [text: string, mood: Mood][]> = {
  boan: [
    ['왔어요? 천천히 시작해요.', 'calm'],
    ['편하게 해요. 믿고 있어요.', 'steady'],
    ['하나씩 하면 충분해요.', 'calm'],
    ['얼굴 보니 반갑네요.', 'happy'],
    ['네, 듣고 있어요.', 'calm'],
    ['확인했어요. 이상 없어요.', 'proud'],
    ['한 번 더 눌러도 괜찮아요.', 'playful'],
    ['갑자기 부르니 쑥스럽네요.', 'shy'],
    ['모르는 건 같이 확인해요.', 'steady'],
    ['급한 일 아니면 쉬어 가요.', 'calm'],
  ],
  lead: [
    ['와 줘서 고마워요.', 'happy'],
    ['지금도 잘하고 있어요.', 'proud'],
    ['톡 누르는 것도 잘하네요.', 'playful'],
    ['칭찬할 준비는 늘 돼 있어요.', 'proud'],
    ['저까지 힘이 나네요.', 'excited'],
    ['궁금해하는 거, 좋은데요?', 'happy'],
    ['쉬는 것도 잘하는 거예요.', 'calm'],
    ['틀려도 제가 편들게요.', 'steady'],
    ['저도 칭찬받고 싶네요.', 'shy'],
    ['반가워서 웃음이 나네요.', 'happy'],
  ],
  bahee: [
    ['왔어? 무리하지 마.', 'calm'],
    ['잘하고 있어. 계속 가.', 'steady'],
    ['쉬엄쉬엄 해도 돼.', 'calm'],
    ['왜? 할 말 있어?', 'playful'],
    ['듣고 있어. 말해.', 'calm'],
    ['그만 눌러. 간지러워.', 'shy'],
    ['…반갑긴 하네.', 'shy'],
    ['모르겠으면 그냥 물어봐.', 'steady'],
    ['누른 김에 쉬었다 가.', 'calm'],
    ['안 웃었어. 기분 탓이야.', 'playful'],
  ],
  jake: [
    ['기다렸어요! 시작할까요?', 'excited'],
    ['자, 한번 이겨 봐요!', 'steady'],
    ['이 기세로 쭉 가요!', 'excited'],
    ['오, 반응 속도 좋은데요?', 'playful'],
    ['누르기 시합이면 자신 있어요!', 'proud'],
    ['저 방금 이긴 거 맞죠?', 'playful'],
    ['질 것 같으면 절 불러요.', 'steady'],
    ['숨 고르기도 작전이에요.', 'calm'],
    ['틀리면 다음 판이 있죠!', 'happy'],
    ['좋아요, 손 풀고 가요!', 'happy'],
  ],
  server: [
    ['어서 와요. 반가워요.', 'happy'],
    ['궁금하면 편하게 물어봐요.', 'calm'],
    ['오늘은 뭘 그려 볼까요?', 'excited'],
    ['질문이에요? 좋아요.', 'happy'],
    ['복잡하면 나눠서 봐요.', 'calm'],
    ['말로 안 되면 그려 볼게요.', 'steady'],
    ['제 설명, 너무 길었나요?', 'shy'],
    ['방금 그건 무슨 신호예요?', 'playful'],
    ['큰 그림부터 보면 쉬워요.', 'proud'],
    ['잠깐 쉬면 더 잘 보여요.', 'calm'],
  ],
  senior: [
    ['왔어요? 반가워요.', 'happy'],
    ['천천히 해도 괜찮아요.', 'calm'],
    ['조용히 응원하고 있어요.', 'shy'],
    ['아, 깜짝이야. 저 불렀어요?', 'shy'],
    ['필요하면 여기 있을게요.', 'steady'],
    ['말 걸어 줘서 고마워요.', 'happy'],
    ['오늘은 조금만 해도 돼요.', 'calm'],
    ['저 지금 웃는 거예요.', 'playful'],
    ['어려우면 같이 봐요.', 'steady'],
    ['살살 눌러 주세요.', 'shy'],
  ],
  jiae: [
    ['왔어? 뭐부터 해 볼까?', 'excited'],
    ['일단 해 보자. 그게 빨라.', 'steady'],
    ['오늘 하나 만들어 보자!', 'excited'],
    ['오, 눌러 보는 거 좋아.', 'proud'],
    ['한 번 더 누르면 뭐 될까?', 'playful'],
    ['안 되면 다르게 해 보지 뭐.', 'steady'],
    ['방금 그거, 실험이지?', 'playful'],
    ['머리 아프면 잠깐 쉬어.', 'calm'],
    ['실수해도 돼. 나도 해.', 'happy'],
    ['너 온 거 보니 신난다!', 'happy'],
  ],
  jungwon: [
    ['오셨네요. 타이밍 좋아요.', 'happy'],
    ['오늘 할 것만 딱 하시죠.', 'steady'],
    ['방금 누르신 거, 봤어요.', 'playful'],
    ['저 바쁜 척하고 있었어요.', 'playful'],
    ['어려운 건 쪼개면 돼요.', 'steady'],
    ['쉴 땐 확실히 쉬시죠.', 'calm'],
    ['칭찬은 조금만 할게요.', 'proud'],
    ['힘 뺄 데는 빼도 돼요.', 'calm'],
    ['계속 누르시면 퇴근해요.', 'playful'],
    ['반가운 티 냈나요, 저?', 'shy'],
  ],
  coding: [
    ['인사 완료, 체크!', 'proud'],
    ['왔구나! 같이 하자.', 'happy'],
    ['하나씩 하면 돼!', 'steady'],
    ['오늘 할 일, 하나만 적자.', 'calm'],
    ['누르기도 목록에 넣을까?', 'playful'],
    ['어, 나 뭐 빠뜨렸어?', 'shy'],
    ['쉬는 시간도 체크해 둬.', 'calm'],
    ['헷갈리면 나랑 맞춰 보자.', 'steady'],
    ['끝낸 건 크게 표시하자!', 'excited'],
    ['네가 와서 한 칸 채웠다!', 'happy'],
  ],
  peer: [
    ['왔다! 같이 달리자!', 'excited'],
    ['오늘 느낌 좋은데?', 'proud'],
    ['신난다! 뭐부터 할까?', 'excited'],
    ['하이파이브! 짝!', 'excited'],
    ['한 번 더! 한 번 더!', 'playful'],
    ['으하하, 간지러워!', 'shy'],
    ['가만히 있기 힘들다!', 'excited'],
    ['쉬고 나서 또 달리면 돼!', 'happy'],
    ['몰라도 돼, 같이 알아 가!', 'steady'],
    ['네가 부르니까 힘난다!', 'happy'],
  ],
  yeager: [
    ['왔네. 바로 시작하자.', 'steady'],
    ['고민될 땐 일단 하나.', 'steady'],
    ['좋아, 지금이 딱이야.', 'excited'],
    ['불렀지? 바로 왔어.', 'proud'],
    ['쉴 거면 제대로 쉬어.', 'calm'],
    ['틀렸어? 고치면 끝이야.', 'steady'],
    ['나 누를 시간에 하나 더!', 'playful'],
    ['막히면 나 불러. 바로 가.', 'happy'],
    ['뭐야, 심심했어?', 'playful'],
    ['…인사는 나도 좋아해.', 'shy'],
  ],
  sunwoo: [
    ['우와, 왔구나!', 'excited'],
    ['와, 나 부른 거야?', 'excited'],
    ['넌 잘할 수 있어!', 'steady'],
    ['헉, 깜짝 놀랐잖아!', 'shy'],
    ['나 지금 엄청 반가워!', 'happy'],
    ['헤헤, 한 번 더 해 줘!', 'playful'],
    ['어려워도 같이면 괜찮아!', 'happy'],
    ['잠깐 쉬자! 숨 크게, 후!', 'calm'],
    ['너 오니까 확 밝아졌어!', 'happy'],
    ['좋아 좋아, 그거야!', 'proud'],
  ],
}

/** 목록에서 직전 것을 빼고 하나 고르는 함수. 직전 문구는 저장하지 않으므로 앱을 껐다 켜면 처음부터 */
const picker = (lines: Record<string, string[]>) => {
  const last = new Map<string, string>()
  return (persona: string): string => {
    const pool = (lines[persona] ?? []).filter((t) => t !== last.get(persona))
    const t = pool[Math.floor(Math.random() * pool.length)] ?? ''
    last.set(persona, t)
    return t
  }
}
/** 지금 성격의 격려 한마디(프로젝트·학습·기록 탭) */
export const pickCheer = picker(CHEERS)

const bags = new Map<string, { left: number[]; last: number }>()
/** 지금 성격의 홈 한마디. 10개를 모두 보여 준 뒤에 다시 섞고, 섞은 첫 문구는 직전 문구와 다르다. 저장하지 않는다 */
export function pickHomeCheer(persona: string): { text: string; mood: Mood } {
  const lines = HOME_CHEERS[persona]
  const bag = bags.get(persona) ?? { left: [], last: -1 }
  const fresh = !bag.left.length
  if (fresh) bag.left = lines.map((_, i) => i)
  const pool = fresh ? bag.left.filter((i) => i !== bag.last) : bag.left
  bag.last = pool[Math.floor(Math.random() * pool.length)]
  bag.left = bag.left.filter((i) => i !== bag.last)
  bags.set(persona, bag)
  const [text, mood] = lines[bag.last]
  return { text, mood }
}
