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
  className?: string
  flip?: boolean
  still?: boolean
}

export function Sprite({ cfg, talking, className, flip, still }: SpriteProps) {
  const [blink, setBlink] = useState(false)
  const [mouthClosed, setMouthClosed] = useState(false)

  useEffect(() => {
    if (still) return
    const t = window.setTimeout(() => setBlink(!blink), blink ? 130 : 2600 + Math.random() * 2400)
    return () => window.clearTimeout(t)
  }, [blink, still])

  useEffect(() => {
    if (!talking || still) return
    const id = window.setInterval(() => setMouthClosed((closed) => !closed), 120)
    return () => {
      window.clearInterval(id)
      setMouthClosed(false)
    }
  }, [talking, still])

  const open = !!talking && !still && !mouthClosed
  const closedEyes = blink && !still
  const paths = useMemo(() => pathsOf(drawAvatar(cfg, closedEyes, open).data), [cfg, closedEyes, open])
  return (
    <svg
      className={className}
      viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
      preserveAspectRatio="xMidYMax meet"
      shapeRendering="crispEdges"
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
      aria-label={cfg.name}
    >
      {paths.map(({ fill, d }) => <path key={fill} fill={fill} d={d} />)}
    </svg>
  )
}
