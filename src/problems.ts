// 문제 문의에서 고를 수 있는 문제 목록.
// 잠긴 프로젝트는 넣지 않고, 질문 내용은 완료한 프로젝트만 담는다(풀기 전에 문제가 보이지 않게). 보기와 정답은 담지 않는다.
import { designContext, quizContext } from './data/board'
import { castProject } from './data/cast'
import type { Mates } from './data/mates'
import { LEVELS, PROJECTS } from './data/projects'
import { isCleared, unlockedLevel, type Progress } from './store'

export interface ProblemItem {
  label: string
  /** 완료한 프로젝트의 퀴즈 질문. 아니면 null */
  prompt: string | null
  /** 글에 붙는 정보. 퀴즈 해설의 "문제 문의"와 같은 형식 */
  context: string
}
export interface ProblemProject {
  id: string
  title: string
  org: string
  level: 1 | 2 | 3
  diff: string
  cleared: boolean
  items: ProblemItem[]
  search: string
}

const norm = (t: string) => t.toLowerCase().replace(/\s+/g, '')

/** openId: 진행 중인 프로젝트. 진행 중인 것, 최근에 푼 것, 나머지(쉬운 것부터) 순서로 돌려준다 */
export function problemProjects(p: Progress, mates: Mates, openId: string | null): ProblemProject[] {
  const last = new Map<string, number>()
  for (const x of [...p.completions, ...(p.practices ?? [])]) last.set(x.projectId, Math.max(last.get(x.projectId) ?? 0, x.ts))
  if (openId) last.set(openId, Infinity)
  const top = unlockedLevel(p)
  const rank = (id: string) => last.get(id) ?? 0
  return PROJECTS.filter((x) => x.level <= top || isCleared(p, x.id) || x.id === openId)
    .sort((a, b) => (rank(a.id) === rank(b.id) ? a.level - b.level : rank(b.id) > rank(a.id) ? 1 : -1))
    .map((x) => {
      const cleared = isCleared(p, x.id)
      const quizzes = (cleared ? castProject(x, mates) : x).steps.filter((s) => s.t === 'quiz')
      const items: ProblemItem[] = quizzes.map((s, i) => ({ label: `${i + 1}번 문제`, prompt: cleared ? s.quiz.prompt : null, context: quizContext(x.title, i + 1) }))
      if (x.steps.some((s) => s.t === 'design')) items.push({ label: '구성도 설계', prompt: null, context: designContext(x.title) })
      // 요약과 주제는 정답의 힌트가 될 수 있어 완료한 프로젝트만 검색에 쓴다
      const words = [x.title, x.org, ...(cleared ? [...x.topics, ...items.map((i) => i.prompt ?? '')] : [])]
      return { id: x.id, title: x.title, org: x.org, level: x.level, diff: LEVELS[x.level - 1].diff, cleared, items, search: words.map(norm).join('\n') }
    })
}

export const findProjects = (list: ProblemProject[], text: string, level: number) => list.filter((x) => (!level || x.level === level) && x.search.includes(norm(text)))
