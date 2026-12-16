// 프로필 사진: 동물 픽셀 아바타(scripts/animal-art.py → data/animalArt.ts)
import { ANIMALS, ANIMAL_IDS } from '../data/animalArt'
import { SmoothArt } from './SmoothArt'

/** 동물 아바타 id. 예전 값이거나 비어 있으면 seed(사용자 id 등)로 정해진 동물을 쓴다 */
export function animalFor(name?: string | null, seed = '') {
  if (name && ANIMALS[name]) return name
  let h = 0
  for (const ch of seed) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return ANIMAL_IDS[h % ANIMAL_IDS.length]
}

export function AnimalAvatar({ name, seed, className }: { name?: string | null; seed?: string; className?: string }) {
  const id = animalFor(name, seed)
  const art = ANIMALS[id]
  return <SmoothArt rows={art.rows} pal={art.pal} className={className} role="img" label={art.label} />
}
