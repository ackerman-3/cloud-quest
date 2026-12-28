import { useEffect, useMemo, useState } from 'react'
import type { Look } from '../pixel'
import { drawAvatar, WIDTH, HEIGHT } from '../art/avatar'

// 연속된 도트를 묶고 같은 색은 한 경로에 담는다.
function pathsOf(data: Uint32Array) {
  const paths = new Map<number, string>()
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH;) {
      const start = x
      const color = data[y * WIDTH + x++]
      while (x < WIDTH && data[y * WIDTH + x] === color) x++
      if (!color) continue
      const width = x - start
      paths.set(color, (paths.get(color) ?? '') + `M${start} ${y}h${width}v1h-${width}z`)
    }
  }
  return Array.from(paths, ([color, d]) => ({
    fill: `rgb(${color & 255},${(color >>> 8) & 255},${(color >>> 16) & 255})`,
    d,
  }))
}

interface SpriteProps {
  cfg: Look & { name?: string }
  talking?: boolean
  /** 말하지 않을 때도 입을 벌리고 있음 */
  gape?: boolean
  /** 눈을 뜬 채로 깜빡이지 않음 */
  awake?: boolean
  className?: string
  flip?: boolean
  still?: boolean
  /** 보이는 범위(얼굴만 보기 등). 없으면 전신 */
  view?: string
}
/** 얼굴만 네모나게 보이는 범위 */
export const FACE_VIEW = '5 2 50 50'

export function Sprite({ cfg, talking, gape, awake, className, flip, still, view }: SpriteProps) {
  const [blink, setBlink] = useState(false)
  const [mouthClosed, setMouthClosed] = useState(false)

  useEffect(() => {
    if (still || awake) return
    const t = window.setTimeout(() => setBlink(!blink), blink ? 130 : 2600 + Math.random() * 2400)
    return () => window.clearTimeout(t)
  }, [blink, still, awake])

  useEffect(() => {
    if (!talking || still) return
    const id = window.setInterval(() => setMouthClosed((closed) => !closed), 120)
    return () => {
      window.clearInterval(id)
      setMouthClosed(false)
    }
  }, [talking, still])

  const open = talking && !still ? !mouthClosed : !!gape
  const closedEyes = blink && !still && !awake
  const paths = useMemo(() => pathsOf(drawAvatar(cfg, closedEyes, open).data), [cfg, closedEyes, open])
  return (
    <svg
      className={className}
      viewBox={view ?? `0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="xMidYMax meet"
      shapeRendering="crispEdges"
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
      aria-label={cfg.name}
    >
      {paths.map(({ fill, d }) => <path key={fill} fill={fill} d={d} />)}
    </svg>
  )
}
