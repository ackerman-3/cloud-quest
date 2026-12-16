import { useEffect, useState } from 'react'
import type { Mood } from '../pixel'
import { useReducedMotion } from './useReducedMotion'

// 같은 문장이 연속으로 나와도 대사 순서가 바뀌면 새로 시작한다.
export function useDialogue(text: string, index: number) {
  const instant = useReducedMotion()
  const [cursor, setCursor] = useState({ text, index, shown: 0 })
  if (cursor.index !== index || cursor.text !== text) setCursor({ text, index, shown: 0 })
  const typing = !instant && cursor.shown < text.length
  useEffect(() => {
    if (!typing) return
    const timer = window.setTimeout(() => {
      setCursor((prev) => ({ ...prev, shown: prev.shown + 2 }))
    }, 28)
    return () => window.clearTimeout(timer)
  }, [cursor, typing])
  return {
    typing,
    visible: typing ? text.slice(0, cursor.shown) : text,
    reveal: () => setCursor({ text, index, shown: text.length }),
  }
}

// 감정이 명확한 문장만 강조하고 기술 설명은 기본 표정으로 둔다.
export function lineMood(text: string): Mood {
  if (/잘했|해냈|훌륭|멋지|완벽|축하|성공했|수고했/.test(text)) return 'proud'
  if (/걱정|곤란|불안|큰일|곤혹|무서|두려|난감/.test(text)) return 'worried'
  if (/^(어라|어머|헉|앗|우와|와[!,]|정말[?])|[?!][!?]/.test(text)) return 'surprised'
  if (/반가|안녕|고마|감사|덕분|기뻐|최고|좋아요|다행|ㅎㅎ|하하/.test(text)) return 'happy'
  return 'neutral'
}
