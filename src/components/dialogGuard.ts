/** 창이 뜨자마자·닫히자마자 들어온 누르기(버튼을 두 번 누른 경우)는 이 시간 동안 무시한다 */
export const GUARD_MS = 350

/** 답한 버튼을 두 번 눌렀을 때 두 번째 누르기가 창 아래에 있던 버튼을 누르지 않게 한다 */
export function swallowClicks() {
  const stop = (e: Event) => {
    e.preventDefault()
    e.stopPropagation()
  }
  window.addEventListener('click', stop, true)
  window.setTimeout(() => window.removeEventListener('click', stop, true), GUARD_MS)
}
