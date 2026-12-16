import { createContext, useContext } from 'react'
import { CHARS, type CharCfg } from '../data/characters'

/** 프로젝트 대화·퀴즈에서 쓰는 캐릭터 표. App이 지금 동료 모습(mates.ts charsOf)을 넣어 준다 */
export const CharsContext = createContext<Record<string, CharCfg>>(CHARS)
export const useChars = () => useContext(CharsContext)
