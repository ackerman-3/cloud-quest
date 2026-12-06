// 계절 꾸미기 스위치
// - 'christmas': 홈 라운지가 크리스마스 그림(assets/lounge-xmas.webp)으로 바뀌고 눈이 내린다
// - 'none': 원래 라운지(assets/lounge.webp, 원본 그대로 보관 중)
// 크리스마스가 끝나면 아래 값을 'none'으로 바꾸고 git-test.bat → git-save.bat 하면 원래대로 돌아간다.
// 크리스마스 그림은 scripts/xmas-lounge.py가 원본 위에 덧그려 만든다(원본 파일은 건드리지 않음).
export type Season = 'none' | 'christmas'
export const SEASON: Season = 'christmas'
