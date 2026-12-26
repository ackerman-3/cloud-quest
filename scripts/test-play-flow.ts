// 프로젝트 진행 중 "‹ 이전" 이동 규칙 검사: 앞뒤 이동, 이어하기, 별점, 완료 기록·골드
import assert from 'node:assert/strict'
import { PROJECTS } from '../src/data/projects'
import { changeDesign, countSimRun, goBack, goNext, isPassed, passStep, savedStep, starsOf, startFlow } from '../src/playFlow'
import { completionGold, newTitles, titleGold, dropSession, emptyProgress, goldBalance, loadProgress, loadSession, PROGRESS_KEY, recordCompletion, saveProgress, saveSession, SESSION_KEY } from '../src/store'

const storage = new Map<string, string>()
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => storage.get(k) ?? null,
    setItem: (k: string, v: string) => storage.set(k, v),
    removeItem: (k: string) => storage.delete(k),
  },
})

// 배정 0 → 미팅 1 → 퀴즈 2 → 퀴즈 3 → 설계 4 → 마무리 5
const project = PROJECTS.find((p) => p.steps.map((s) => s.t).join() === 'talk,talk,quiz,quiz,design,talk')!
assert.ok(project, '퀴즈 2개짜리 프로젝트가 있어야 검사할 수 있음')
const total = project.steps.length
const at = (step: number) => {
  let f = startFlow()
  while (f.step < step) f = goNext(f)
  return f
}

// ── 한 칸씩 앞뒤로 ──
const first = startFlow()
assert.equal(goBack(first), first, '맨 처음에서는 더 뒤로 가지 않음')
let f = goBack(at(4))
assert.deepEqual(f, { step: 3, reached: 4, fromBack: true }, '뒤로 가도 가장 멀리 간 단계는 그대로')
assert.ok(isPassed(f), '되돌아간 단계는 이미 통과한 단계(맞힌 퀴즈는 해설을 바로 보여 줌)')
assert.deepEqual(goNext(f), { step: 4, reached: 4, fromBack: false }, '다시 앞으로 오면 설계는 아직 통과 전')
assert.ok(!isPassed(goNext(f)))

// ── 퀴즈: 맞히면 다음을 누르기 전이라도 통과로 남는다 ──
f = at(2)
assert.ok(!isPassed(goNext(goBack(f))), '못 맞힌 문제는 되돌아왔다 와도 다시 풀어야 함')
f = passStep(f)
assert.ok(isPassed(goNext(goBack(f))), '맞힌 문제는 되돌아왔다 와도 맞힌 상태')
assert.equal(passStep(f), f, '두 번 통과해도 더 멀리 가지 않음')

// ── 시뮬레이션 횟수와 별점 ──
f = at(4)
let runs = 0
for (let i = 0; i < 3; i++) runs = countSimRun(f, runs)
f = passStep(f)
assert.equal(countSimRun(f, runs), 3, '통과한 배치를 그대로 다시 돌리면 세지 않음')
f = goBack(goNext(f))
assert.ok(isPassed(f), '마무리에서 설계로 돌아오면 통과 상태 그대로')
assert.equal(starsOf(false, countSimRun(f, runs)), 3, '구경만 해서는 별이 깎이지 않음')
f = changeDesign(f)
assert.ok(!isPassed(f), '배치를 바꾸면 다시 통과해야 함')
assert.equal(starsOf(false, countSimRun(f, runs)), 2, '바꾼 뒤의 실행은 4회째로 세어 별 -1')
assert.equal(starsOf(true, 3), 2)
assert.equal(starsOf(true, 9), 1, '최소 1개')

// ── 이어하기: 저장 형식은 그대로, 가장 멀리 간 단계에서 시작 ──
const design = { nodes: [], edges: [] }
const save = (flow: typeof f) => saveSession({ projectId: project.id, step: savedStep(flow, total), design, peeked: true, simRuns: 3, savedAt: 1 })
save(goBack(goBack(at(4))))
assert.deepEqual(Object.keys(JSON.parse(storage.get(SESSION_KEY)!)).sort(), ['design', 'peeked', 'projectId', 'savedAt', 'simRuns', 'step'], '저장 형식이 예전과 같음')
assert.equal(loadSession()!.step, 4, '되돌아가 보던 중에 나가도 설계에서 이어짐')
assert.equal(loadSession()!.peeked, true, '해설을 본 기록은 되돌아가도 남음')
save(changeDesign(goBack(at(5))))
assert.equal(loadSession()!.step, 4, '마무리에서 돌아와 배치를 바꾸고 나가면 마무리로 건너뛸 수 없음')
assert.ok(!isPassed(startFlow(loadSession()!.step)), '이어한 설계는 다시 통과해야 함')
assert.equal(savedStep(passStep(at(5)), total), 5, '저장 단계는 마지막 단계를 넘지 않음')
storage.set(SESSION_KEY, JSON.stringify({ projectId: project.id, step: 3, design, peeked: false, simRuns: 0, savedAt: 1 }))
f = startFlow(loadSession()!.step)
assert.deepEqual([f.step, isPassed(f), isPassed(goBack(f))], [3, false, true], '예전 저장 기록도 그대로 열리고 앞 단계는 통과로 봄')

// ── 끝까지 오가도 완료는 마지막에 한 번 ──
let p = emptyProgress()
let done = 0
const step = () => {
  if (f.step + 1 < total) f = goNext(f)
  else {
    done++
    const r = recordCompletion(p, project.id, starsOf(false, 3), false)
    const got = newTitles(p, r.next)
    const shown = completionGold(r.completion) + titleGold(got)
    assert.ok(got.includes('design-1') && titleGold(got) > 0)
    assert.equal(goldBalance(r.next) - goldBalance(p), shown, '결과 화면의 골드 합계 = 실제로 늘어난 잔액')
    p = r.next
  }
}
f = startFlow()
for (let i = 0; i < total - 1; i++) step()
for (let i = 0; i < total - 1; i++) f = goBack(f)
assert.deepEqual([f.step, f.reached, done], [0, total - 1, 0], '처음까지 되돌아가도 완료 기록은 없음')
for (let i = 0; i < total; i++) step()
assert.deepEqual([done, p.completions.length], [1, 1], '완료 기록·골드는 한 번만')

// ── 그만두기: 저장하고 나가기는 이어서, 저장 안 하고 나가기는 처음부터 ──
saveProgress(p)
storage.set('cloud-quest-titles-seen-v1', '["design-1"]')
const others = () => JSON.stringify([...storage].filter(([k]) => k !== SESSION_KEY))
const kept = others()
const gold = goldBalance(loadProgress())
// 저장하고 나가기는 저장된 내용을 그대로 둔다: 다시 열면 설계에서, 해설을 본 표시와 실행 횟수도 이어진다
save(at(4))
let s = loadSession()
assert.deepEqual([startFlow(s?.step).step, starsOf(s!.peeked, s!.simRuns + 1)], [4, 1], '저장하고 나가면 보던 곳과 깎인 별이 이어짐')
// 그 뒤 다시 열어 저장 안 하고 나가면 전에 저장해 둔 것까지 지워진다
dropSession(project.id)
s = loadSession()
assert.equal(storage.has(SESSION_KEY), false, '전에 저장해 둔 진행 내용도 지워짐')
assert.deepEqual([startFlow(s?.step), starsOf(s?.peeked ?? false, s?.simRuns ?? 0)], [startFlow(), 3], '다시 열면 처음부터, 별도 3개에서 시작')
assert.equal(others(), kept, '완료 기록과 다른 저장 값은 그대로')
assert.equal(goldBalance(loadProgress()), gold, '골드 그대로')
assert.ok(storage.has(PROGRESS_KEY) && loadProgress().completions.length === 1, '완료와 별 그대로')
// 다른 프로젝트의 진행 내용은 건드리지 않는다
save(at(4))
const mine = storage.get(SESSION_KEY)
dropSession(PROJECTS.find((x) => x.id !== project.id)!.id)
assert.equal(storage.get(SESSION_KEY), mine, '다른 프로젝트의 진행 내용은 그대로')

console.log('프로젝트 앞뒤 이동 검사 통과')
