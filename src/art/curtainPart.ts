// "커튼 가르마"(2026-12-31). 60×86칸 그림판에 한 칸씩 정리한 도트(왼쪽 절반, x 8~29)를 좌우로 뒤집어 찍고, 오른쪽만 조금 다르게 고친다
// # 외곽선  k 가는 머릿결  d 넓은 그늘  h 고른 머리색  g 은은한 윤기  . 비움(얼굴이 보임)  s 피부색(가는 앞머리 사이로 눈썹이 비치지 않게)
import { mix, type Raster } from './raster'

const ROWS: [number, string][] = Object.entries({
  2: '.................#####',
  3: '.............####hhhhh',
  4: '...........####hhhhhhd',
  5: '.........###hhhhhhhdkk',
  6: '.......###hhhhhhhddkkk',
  7: '......##hhhhhhhdddhhkk',
  8: '.....##hhgghhddhhhhhhk',
  9: '....##hhgghhddhhhhkkkk',
  10: '...##hhgghhddhhhkkhhhk',
  11: '...#hhgghhddhhhkhhhhkk',
  12: '..##hhhhhddhhhkhhhkkkk',
  13: '..#hhhhhddhghkhhhkk###',
  14: '.##hhhhddhgghkhhhk##..',
  15: '.#hhhhhddhgghkhhk##...',
  16: '.#hghhddhhghkhhhk#....',
  17: '##hghhddhhhkhhdhk#....',
  18: '#hhghddhhhhkhhdhk#....',
  19: '#hhhhddhhhkhhhdhhk#...',
  20: '.#hhddhhhhkhhdhkhh#...',
  21: '#hhhddhhhkhhhdhkkh#...',
  22: '#hhhddhhhkhhdhhksh#...',
  23: '##hhddhhhkhhdhkshks...',
  24: '.#hhddhhkhhdhhkshks...',
  25: '.#hhddhhkhhdhkshkss...',
  26: '.##hddhhkhdhksssss....',
  27: '..#hddhkhhk...........',
  28: '..#hdhhkkk............',
  29: '..##hdhkk.............',
  30: '...#hdh#..............',
  31: '...#hdh#..............',
  32: '...##hh#..............',
  33: '....#h##..............',
  34: '....###...............',
}).map(([y, r]) => [+y, r])

// 오른쪽만 다른 줄: 정수리의 작은 홈과 윤기 자리
const RIGHT: Record<number, string> = {
  2: '..............###..###',
  3: '............####h##hhh',
  4: '..........####hhhhhhhd',
  14: '.##hhhhddhhghkhhhk##..',
  15: '.#hhhhhddhgghkhhk##...',
  16: '.#hhhhddhgghkhhhk#....',
  18: '#hghhddhhhhkhhdhk#....',
  19: '#hghhddhhhkhhhdhhk#...',
  20: '#hhhddhhhhkhhdhkhh#...',
  22: '.#hhddhhhkhhdhhksh#...',
  23: '.#hhddhhhkhhdhkshks...',
}

export function drawCurtainPart(g: Raster, hair: string, skin: string) {
  // 밝은 머리색은 그늘이 줄무늬로 보이지 않게 옅게, 아주 어두운 머리색은 결이 묻히지 않게 윤기를 조금 더 준다
  const n = parseInt(hair.slice(1), 16), lum = (n >> 16) * 0.3 + ((n >> 8) & 255) * 0.59 + (n & 255) * 0.11
  const t = Math.max(0, Math.min(1, (lum - 110) / 80))
  const c: Record<string, string> = {
    '#': mix(hair, '#200d1c', 0.68), k: mix(hair, '#1c0a10', 0.55 - 0.13 * t), d: mix(hair, '#330c0a', 0.33 - 0.13 * t), h: hair, s: skin, g: mix(hair, '#ffd9c4', lum < 60 ? 0.25 : 0.17),
  }
  for (const [y, row] of ROWS) {
    g.map(8, y, [row], c)
    g.map(30, y, [RIGHT[y] ?? row], c, true)
  }
}
