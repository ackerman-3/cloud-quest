// 캐릭터 미리보기용: npx tsx scripts/looks-demo.ts > looks.json
import { drawAvatar, HEIGHT, WIDTH } from '../src/art/avatar'
import { CHARS } from '../src/data/characters'
const out = Object.fromEntries(Object.entries(CHARS).map(([k, c]) => {
  const { data } = drawAvatar(c)
  const grid = Array.from({ length: HEIGHT }, (_, y) => Array.from({ length: WIDTH }, (_, x) => {
    const color = data[y * WIDTH + x]
    return color ? '#' + [0, 8, 16].map((shift) => ((color >>> shift) & 255).toString(16).padStart(2, '0')).join('') : null
  }))
  return [k, { name: `${c.name} · ${c.role}`, grid }]
}))
console.log(JSON.stringify(out))
