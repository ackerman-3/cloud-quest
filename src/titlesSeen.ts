// 이미 본 칭호. 새 배지의 "NEW" 표시에만 쓰고, 학습 기록과는 다른 키에 둔다(백업에도 들어가지 않는다).
import { KEY_PREFIX } from './env'
import { ownedTitles, type Progress } from './store'

export const TITLES_SEEN_KEY = KEY_PREFIX + 'cloud-quest-titles-seen-v1'

const read = (): string[] | null => {
  try {
    const v: unknown = JSON.parse(localStorage.getItem(TITLES_SEEN_KEY) ?? 'null')
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string') : null
  } catch {
    return null
  }
}

/** 지금 가진 칭호를 모두 본 것으로 한다(기록 탭에서 봤을 때, 백업을 불러오거나 초기화했을 때) */
export function markTitlesSeen(p: Progress) {
  try {
    localStorage.setItem(TITLES_SEEN_KEY, JSON.stringify([...ownedTitles(p)]))
  } catch {
    /* 저장 공간을 못 쓰면 표시만 다시 보일 뿐이다 */
  }
}

/** 앱을 열 때 한 번: 처음 업데이트한 기기에서는 이미 가진 칭호가 NEW로 뜨지 않게 본 것으로 적어 둔다 */
export function startTitlesSeen(p: Progress) {
  if (!read()) markTitlesSeen(p)
}

/** 아직 기록 탭에서 보지 않은 새 칭호 */
export function unseenTitles(p: Progress): Set<string> {
  const seen = read()
  return new Set(seen ? [...ownedTitles(p)].filter((id) => !seen.includes(id)) : [])
}
