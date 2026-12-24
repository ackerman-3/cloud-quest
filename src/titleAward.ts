// "칭호 획득!" 창에 보여 줄 칭호. 앱을 쓰다가 새로 받은 것만 모은다(App.tsx).
// 앱을 열 때 이미 가진 칭호, 백업 불러오기, 초기화는 여기에 넣지 않으므로 창이 뜨지 않는다.
// 칭호와 골드는 기록에서 계산하므로, 창을 어떻게 닫아도 달라지지 않는다.
import { newTitles, type Progress } from './store'

/** 기록이 before에서 after로 바뀌며 새로 받은 칭호를 뒤에 더한다 */
export const addAwards = (waiting: string[], before: Progress, after: Progress) => [...new Set([...waiting, ...newTitles(before, after)])]

/** 문제를 풀거나 글을 쓰는 중에는 기다렸다가 나온 뒤에 한 번에 보여 준다 */
export const canShowAwards = (waiting: string[], now: { playing: boolean; writing: boolean }) => waiting.length > 0 && !now.playing && !now.writing
