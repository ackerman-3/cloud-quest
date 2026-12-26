// 새 사용자에게 보여 주지 않는 머리와 소품. 무엇을 숨길지는 이 파일에서만 정한다.
// 예전부터 쓰던 사람(Progress.early)은 모두 고를 수 있다. 나중에 상품과 연결할 때도 pickable 한 곳만 고치면 된다.
// 저장된 모습을 읽고 그리는 데에는 쓰지 않는다. 그래서 이미 입고 있는 모습은 누구에게서도 바뀌지 않는다.
import type { Hair } from '../pixel'
import type { Progress } from '../store'

const HAIRS: Hair[] = [
  'hippie', // 히피펌
  'puff-curls', // 폭탄머리
  'half-up', // 반묶음
  'twin-buns', // 방울번
  'flower-wave', // 꽃핀 웨이브
  'ribbon-pony', // 리본 포니테일
  'ribbon-tails', // 리본 양갈래
  'petal-bob', // 꽃잎 단발
  'see-through', // 시스루 댄디
  'volume-part', // 볼륨 가르마
  'wolf-1', // 울프컷 1
  'wolf-2', // 울프컷 2
  'comma', // 쉼표 가르마
  'quiff', // 올린 앞머리
  'top-knot', // 작은 상투
]
const PROPS = [
  'earring', // 귀걸이
  'chain', // 목걸이
  'headset', // 헤드셋
  'mug', // 머그컵
]
export const EXTRAS: { hair: string[]; prop: string[] } = { hair: HAIRS, prop: PROPS }

export type CanPick = (kind: keyof typeof EXTRAS, id: string) => boolean
/** 이 사람이 고를 수 있는 머리와 소품인지 */
export const pickable = (p: Pick<Progress, 'early'>): CanPick => (kind, id) => !!p.early || !EXTRAS[kind].includes(id)
