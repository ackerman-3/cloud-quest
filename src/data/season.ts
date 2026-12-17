// 계절 꾸미기 스위치
// - 'christmas': 홈 라운지 위에 크리스마스 장식(assets/xmas/)이 겹쳐지고 전구가 반짝이며 눈이 내린다
// - 'none': 장식 없이 원래 라운지(assets/lounge.webp)만 보인다
// 크리스마스가 끝나면 아래 값을 'none'으로 바꾸고 git-test.bat → git-save.bat 하면 원래대로 돌아간다.
// 장식 그림은 npx tsx scripts/xmas-lounge.ts로 만든다(라운지 그림은 건드리지 않음).
export type Season = 'none' | 'christmas'
export const SEASON: Season = 'christmas'
