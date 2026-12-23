// 프로젝트 진행 이동 규칙(2026-12-23): 앞으로 / "‹ 이전" / 통과 / 배치 변경 / 이어하기.
// 화면(Play.tsx)과 검사(scripts/test-play-flow.ts)가 같은 규칙을 쓰도록 여기에만 둔다.

export interface Flow {
  /** 지금 보고 있는 단계 */
  step: number
  /** 지금까지 열린 가장 먼 단계. 이보다 앞 단계는 이미 통과한 것이다. 이어하기에는 이 값을 저장한다 */
  reached: number
  /** "‹ 이전"으로 들어온 단계인지(대화를 마지막 대사부터 보여 준다) */
  fromBack: boolean
}

export const startFlow = (step = 0): Flow => ({ step, reached: step, fromBack: false })

export const isPassed = (f: Flow) => f.step < f.reached

export const goNext = (f: Flow): Flow => ({ step: f.step + 1, reached: Math.max(f.reached, f.step + 1), fromBack: false })

export const goBack = (f: Flow): Flow => (f.step > 0 ? { ...f, step: f.step - 1, fromBack: true } : f)

/** 퀴즈를 맞혔거나 시뮬레이션을 모두 통과함: 다음 단계가 열린다 */
export const passStep = (f: Flow): Flow => (isPassed(f) ? f : { ...f, reached: f.step + 1 })

/** 설계 배치를 바꿈: 통과가 취소되어 다시 통과해야 앞으로 갈 수 있다 */
export const changeDesign = (f: Flow): Flow => (isPassed(f) ? { ...f, reached: f.step } : f)

/** 이어하기에 저장할 단계 번호(저장 형식은 예전 그대로) */
export const savedStep = (f: Flow, total: number) => Math.min(f.reached, total - 1)

/** 시뮬레이션 실행 뒤의 횟수. 통과한 배치를 그대로 다시 돌리면 세지 않는다 */
export const countSimRun = (f: Flow, runs: number) => (isPassed(f) ? runs : runs + 1)

/** 별점: 정답·해설을 보면 −1, 시뮬레이션 4회 이상이면 −1, 최소 1개 */
export const starsOf = (peeked: boolean, simRuns: number) => Math.max(1, 3 - (peeked ? 1 : 0) - (simRuns > 3 ? 1 : 0))
