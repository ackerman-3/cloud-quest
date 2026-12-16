import { useMemo } from 'react'
import { smoothImage } from '../smooth'

/** 글자 한 개가 한 칸인 픽셀 그림('.'은 투명)을 매끈하게 보여 준다 */
export function SmoothArt({ rows, pal, className, label, role }: { rows: string[]; pal: Record<string, string>; className?: string; label?: string; role?: 'img' }) {
  const url = useMemo(() => smoothImage(rows.map((r) => [...r].map((ch) => (ch === '.' ? null : pal[ch])))), [rows, pal])
  const w = rows[0].length
  const h = rows.length
  return (
    <svg className={className} viewBox={`0 0 ${w} ${h}`} role={role} aria-label={label}>
      <image href={url} width={w} height={h} />
    </svg>
  )
}
