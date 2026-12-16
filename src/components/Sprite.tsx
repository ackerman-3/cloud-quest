import { useEffect, useMemo, useState } from 'react'
import { useReducedMotion } from './useReducedMotion'
import { drawLook, W, H, type Look, type Mood } from '../pixel'
export type { Mood } from '../pixel'

const moodLabel = { happy: '활짝 웃음', proud: '뿌듯함', worried: '걱정', surprised: '놀람', neutral: '' }

function toRects(grid: (string | null)[][]) {
  const rects: { x: number; y: number; w: number; c: string }[] = []
  grid.forEach((row, y) => {
    let x = 0
    while (x < W) {
      const c = row[x]
      if (!c) {
        x++
        continue
      }
      let w = 1
      while (x + w < W && row[x + w] === c) w++
      rects.push({ x, y, w, c })
      x += w
    }
  })
  return rects
}

interface SpriteProps {
  cfg: Look & { name?: string }
  talking?: boolean
  className?: string
  flip?: boolean
  mood?: Mood
}

export function Sprite({ cfg, talking, className, flip, mood = 'neutral' }: SpriteProps) {
  const still = useReducedMotion()
  const [blink, setBlink] = useState(false)
  const [mouth, setMouth] = useState(false)
  const canBlink = !still && mood !== 'happy'

  useEffect(() => {
    if (!canBlink) return
    let t: number
    const loop = () => {
      t = window.setTimeout(() => {
        setBlink(true)
        t = window.setTimeout(() => {
          setBlink(false)
          loop()
        }, 140)
      }, 2400 + Math.random() * 2600)
    }
    loop()
    return () => {
      clearTimeout(t)
      setBlink(false)
    }
  }, [canBlink])

  useEffect(() => {
    if (!talking || still) return
    const id = window.setInterval(() => setMouth((m) => !m), 140)
    return () => {
      clearInterval(id)
      setMouth(false)
    }
  }, [talking, still])

  const rects = useMemo(() => toRects(drawLook(cfg, blink, mouth, mood)), [cfg, blink, mouth, mood])
  return (
    <svg
      className={className}
      viewBox={`0 0 ${W} ${H}`}
      shapeRendering="crispEdges"
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
      role={cfg.name ? 'img' : undefined}
      aria-hidden={cfg.name ? undefined : true}
      aria-label={cfg.name && mood !== 'neutral' ? `${cfg.name}, ${moodLabel[mood]}` : cfg.name}
    >
      {rects.map((r, i) => (
        <rect key={i} x={r.x} y={r.y} width={r.w} height={1} fill={r.c} />
      ))}
    </svg>
  )
}
