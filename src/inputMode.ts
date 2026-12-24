/**
 * 지금 터치·마우스로 쓰는지 키보드로 쓰는지 <html data-input="pointer">로 알려 준다(초점 테두리는 kit.css).
 * 아이폰 Safari는 터치로 연 창에서도 코드로 초점을 옮긴 버튼에 :focus-visible을 켜서, CSS만으로는 둘을 가릴 수 없다.
 * 표시가 없으면 키보드로 보고 테두리를 보여 준다.
 */
export function watchInputMode() {
  const root = document.documentElement
  const pointer = () => {
    root.dataset.input = 'pointer'
  }
  // 휴대폰·태블릿은 화면을 누르기 전에 창(칭호 획득 등)이 먼저 뜰 수 있어 처음부터 터치로 본다
  if (matchMedia('(pointer: coarse)').matches) pointer()
  document.addEventListener('pointerdown', pointer, { capture: true, passive: true })
  document.addEventListener(
    'keydown',
    (e) => {
      if (['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return
      // 화면 키보드로 글자를 쓰는 것은 키보드로 이동하는 것이 아니다
      const typing = e.target instanceof Element && e.target.matches('input:not([type="checkbox"]), textarea')
      if (!typing || e.key === 'Tab') delete root.dataset.input
    },
    { capture: true },
  )
}
