import { useEffect, useMemo, useState } from 'react'
import type { Look } from '../pixel'

import { drawFine, W, H } from '../pixel'
import { smoothImage } from '../smooth'

export function Sprite({ cfg, talking, className, flip }: { cfg: Look & { name?: string }; talking?: boolean; className?: string; flip?: boolean }) {
  const [blink, setBlink] = useState(false)
  const [mouth, setMouth] = useState(false)

  useEffect(() => {
    let t: number
    const loop = () => {
      t = window.setTimeout(() => {
        setBlink(true)
        window.setTimeout(() => setBlink(false), 140)
        loop()
      }, 2400 + Math.random() * 2600)
    }
    loop()
    return () => clearTimeout(t)
  }, [])

  useEffect(() => {
    if (!talking) {
      setMouth(false)
      return
    }
    const id = window.setInterval(() => setMouth((m) => !m), 140)
    return () => clearInterval(id)
  }, [talking])

  const url = useMemo(() => {
    const { grid, power } = drawFine(cfg, blink, mouth)
    return smoothImage(grid, power)
  }, [cfg, blink, mouth])
  return (
    <svg
      className={className}
      viewBox={`0 0 ${W} ${H}`}
      style={flip ? { transform: 'scaleX(-1)' } : undefined}
      aria-label={cfg.name}
    >
      <image href={url} width={W} height={H} />
    </svg>
  )
}
