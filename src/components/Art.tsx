// 도트 그림: 아이콘(officeArt.ts)과 가구·기념품 PNG
import { useMemo } from 'react'
import { ART, ART_PAL } from '../data/officeArt'
import { SPRITES } from '../data/officeSprites'

/** officeArt.ts의 픽셀 아트를 SVG로 그린다(같은 색이 이어지는 칸은 한 사각형으로) */
export function PixelArt({ name, className, title }: { name: string; className?: string; title?: string }) {
  const rows = ART[name]
  const rects = useMemo(() => {
    const out: { x: number; y: number; w: number; c: string }[] = []
    rows?.forEach((row, y) => {
      let x = 0
      while (x < row.length) {
        const ch = row[x]
        if (ch === '.') {
          x++
          continue
        }
        let w = 1
        while (row[x + w] === ch) w++
        out.push({ x, y, w, c: ART_PAL[ch] })
        x += w
      }
    })
    return out
  }, [rows])
  if (!rows) return null
  return (
    <svg className={className} viewBox={`0 0 ${rows[0].length} ${rows.length}`} shapeRendering="crispEdges" role={title ? 'img' : undefined} aria-label={title}>
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.c} />
      ))}
    </svg>
  )
}

// 아이소메트릭 가구 그림(scripts/office-room.ts가 만든 PNG)
const FURN_IMG = Object.fromEntries(
  Object.entries(import.meta.glob('../assets/office/*.png', { eager: true, query: '?url', import: 'default' })).map(([k, v]) => [
    k.split('/').pop()!.replace('.png', ''),
    v as string,
  ]),
)

/** 가구·기념품은 아이소 PNG, 나머지는 픽셀 아트 */
export function ItemArt({ name, className, title }: { name: string; className?: string; title?: string }) {
  if (FURN_IMG[name] && SPRITES[name]) return <img src={FURN_IMG[name]} className={className} alt={title ?? ''} draggable={false} />
  return <PixelArt name={name} className={className} title={title} />
}
