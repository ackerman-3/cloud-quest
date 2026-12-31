import type { Look } from '../pixel'
import { HAIR_ART, ring } from './hair'
import { mix, type Raster } from './raster'
import { drawCurtainPart } from './curtainPart'

// 60×86 격자에서 앞머리와 뒷머리를 분리한다. 얼굴과 어깨 위치는 머리 모양과 무관하다.
export function hairLayers(g: Raster, look: Look) {
  const style = look.hairStyle
  const hair = look.hair
  const wolf = style === 'wolf-1' || style === 'wolf-2'
  const looseWaves = style === 'half-up' || style === 'flower-wave' || style === 'wave'
  const ribbon = style === 'twin-buns' || style === 'ribbon-pony'
  const bob = style === 'bob-1' || style === 'bob-2'
  const styledFringe = bob || style === 'hippie' || looseWaves || ribbon || style === 'short-f' || style === 'pony' || style === 'lowpony' || style === 'bun' || style === 'ribbon-tails'
  const partedFringe = styledFringe || wolf || style === 'see-through' || style === 'volume-part' || style === 'puff-curls' || style === 'curtain-part'
  const edge = mix(hair, '#200d1c', 0.68)
  const dark = mix(hair, '#230e1c', 0.36)
  const light = mix(hair, '#ffe0ce', 0.21)
  const shine = mix(hair, '#ffd5dd', 0.47)
  const fill = (path: string, color = hair) => g.fill(path, color, edge, 1.4)
  const streak = (path: string, color = dark, w = 1.6) => g.line(path, color, w)
  const art = HAIR_ART[style]
  // 기존 헤어의 제어점을 새 두상과 헤어라인에 맞춘다.
  const x = (n: number) => 30 + (n - 48) * 0.805
  const y = (n: number) => n < 40 ? n * 0.67 + 0.5 : 27.3 + (n - 40) * 0.59
  const adapt = (path: string) => {
    let i = 0
    return path.replace(/-?[\d.]+/g, (n) => String(i++ % 2 ? y(+n) : x(+n)))
  }
  function pair(draw: (path: (d: string) => string) => void) {
    draw(d => d)
    draw(d => {
      let i = 0
      return d.replace(/[\d.]+/g, n => String(i++ % 2 ? +n : 60 - +n))
    })
  }
  function bun(cx: number, cy: number, r: number) {
    fill(ring(cx, cy, r))
    g.line(ring(cx, cy, r * 0.58), dark, 1.4)
    g.rect(cx - 3, cy - 3, shine, 3, 2)
    g.rect(cx, cy - 4, light, 2)
  }

  // 감아 올린 두 개의 번과 매듭 아래로 떨어지는 좁은 리본.
  function doubleBuns() {
    pair(d => {
      g.fill(d('M10 15 Q0 16 2 20 Q4 21 8 17 L4 25 L6 26 L11 16Z'), '#d7cedf', '#655969', 1.1)
      streak(d('M3 18 L7 17 M6 22 L8 19'), '#fff0e7', 1)
      fill(d('M16 10 Q17 1 10 2 Q5 2 4 7 C0 10 1 17 8 17 Q14 16 16 10Z'))
      streak(d('M5 6 Q6 14 14 12 M3 9 Q5 17 12 15 M7 3 Q13 4 14 10'), edge, 1.3)
      streak(d('M6 6 Q7 9 10 10 M10 4 L12 6'), light, 2.4)
      streak(d('M6 7 L8 8 M10 5 L11 5'), shine, 1.2)
    })
  }

  function flowingBack(path: string) {
    const long = style !== 'half-up'
    pair(d => streak(d(long
      ? 'M10 26 C8 40 0 42 7 49'
      : 'M10 29 C11 39 3 40 8 47'), edge, 1.1))
    g.clip(path, () => pair(d => {
      streak(d('M10 29 C14 40 4 42 10 50 Q14 55 10 60'), hair, 5)
      streak(d('M13 32 C15 39 7 43 13 50 Q17 54 12 60 M17 36 C11 45 22 49 16 55'), edge, 1.3)
      streak(d('M10 40 Q7 44 9 46 M11 50 L12 52 M14 46 L15 48'), light, 1.6)
      streak(d('M8 43 L8 44'), shine, 1)
    }))
  }

  function highPony(path: string) {
    g.clip(path, () => {
      streak('M32 6 Q45 -2 50 15 M50 29 C61 38 42 43 51 54', hair, 5)
      streak('M31 6 Q44 -3 48 12 M51 19 C62 34 47 42 56 49 M48 35 Q43 43 49 51', edge, 1.6)
      streak('M36 4 Q39 2 43 5 M53 28 L55 32 M50 40 L49 43 M52 47 L54 48', light, 2)
    })
  }

  function bobBack(path: string) {
    const inward = style === 'bob-1'
    pair(d => streak(d(inward ? 'M9 24 C7 33 2 39 10 42' : 'M10 22 Q4 32 11 39'), edge, 1.1))
    g.clip(path, () => pair(d => {
      streak(d(inward ? 'M10 28 C8 38 10 45 17 44' : 'M10 26 Q14 40 10 46'), hair, 4)
      streak(d(inward ? 'M12 31 Q9 43 16 45' : 'M12 28 Q10 37 15 44 M15 39 L17 46'), edge, 1.3)
      streak(d('M9 34 L9 37'), light, 1.3)
    }))
  }

  function hippieBack(path: string) {
    pair(d => streak(d('M9 29 C8 35 1 36 7 43 C10 48 3 48 8 53'), edge, 1.1))
    g.clip(path, () => pair(d => {
      streak(d('M10 29 C15 38 3 39 10 46 C16 52 6 51 12 57'), hair, 5)
      streak(d('M13 32 C14 37 7 40 13 45 C19 49 8 53 15 58 M8 32 Q10 35 7 39 Q4 43 8 46 Q11 49 7 53'), edge, 1.4)
      streak(d('M10 38 Q7 41 9 43 M12 47 L12 49 M9 52 L10 54'), light, 1.5)
    }))
  }

  function puffCurls(path: string) {
    const ink = mix(hair, '#100a18', 0.64)
    const mid = mix(hair, '#dccbba', 0.16)
    pair(d => {
      // 외곽의 잔곱슬과 귀 옆으로 떨어지는 가닥.
      streak(d('M16 9 Q10 10 12 6 M8 19 Q2 20 4 15 M6 26 Q1 29 2 24 M8 35 Q5 39 4 36 M17 42 Q14 45 12 41'), edge, 1.4)
      streak(d('M13 28 C10 31 17 32 14 35 Q12 37 15 39'), ink, 1.6)
      streak(d('M7 32 Q8 37 11 35 M13 40 Q13 43 16 42 M18 43 L20 45'), mid, 1.3)
    })
    g.clip(path, () => pair(d => {
      streak(d('M29 9 Q25 4 21 10 Q18 15 15 10 M16 17 Q10 15 12 22 Q14 26 8 26 M23 20 Q19 22 17 18'), mid, 2.4)
      streak(d('M29 11 Q25 5 23 11 Q21 17 17 12 M30 14 Q26 9 22 16 Q21 21 17 19 Q13 18 15 24 Q15 27 11 28 M12 13 Q6 14 10 19 Q12 23 6 23'), ink, 1.4)
      streak(d('M13 11 L15 10 M12 15 L14 14 M19 16 L20 14 M8 28 L9 30 M24 8 L26 8 M10 21 L11 22'), light, 1.7)
    }))
    streak('M24 2 Q28 1 30 6 Q33 0 37 3 M40 7 Q45 7 43 3 M49 9 Q52 13 54 9', ink, 1.4)
    // 앞머리의 컬을 서로 어긋나게 둔다.
    for (const curl of ['M30 13 C35 18 24 18 29 21 Q32 22 29 25', 'M21 16 Q22 20 19 20 Q15 21 19 25', 'M36 15 C35 20 41 17 38 22 Q36 24 40 25']) {
      streak(curl, ink, 3.3)
      streak(curl, hair, 1.6)
    }
    streak('M30 15 Q31 17 28 18 M19 20 Q17 21 18 22 M37 18 L39 19', mid, 1.2)
  }

  function braids() {
    if (art.tailFront) tail()
    if (style !== 'twin-braids') return
    for (const left of [true, false]) {
      const cx = left ? 15 : 45
      for (let i = 0; i < 4; i++) {
        const y = 38 + i * 5
        fill(`M${cx-3} ${y} Q${cx+1} ${y} ${cx+2} ${y+5} Q${cx-4} ${y+5} ${cx-3} ${y}Z`)
        fill(`M${cx+3} ${y+1} Q${cx+4} ${y+6} ${cx-1} ${y+6} Q${cx-1} ${y+2} ${cx+3} ${y+1}Z`, dark)
        g.rect(cx - 2, y + 1, light, 2)
        g.rect(cx + 1, y + 3, shine)
      }
      fill(`M${cx} 58 L${cx+2} 64 L${cx-2} 63Z`)
      g.rect(cx - 2, 58, '#ad4e70', 4, 2)
      g.rect(cx - 1, 58, '#ffbdc6', 2)
    }
  }
  function tail() {
    if (!art.tail) return
    const path = adapt(art.tail)
    fill(path)
    g.clip(path, () => {
      if (style === 'braid') {
        for (let i = 0; i < 4; i++) streak(`M10 ${37 + 6 * i} L17 ${42 + 6 * i} L20 ${38 + 6 * i}`)
        g.rect(10, 60, '#c65d75', 9, 2)
      }
      for (const [a,b,c,d] of art.tailEnds ?? []) {
        streak(`M${x(a)} ${y(b)} Q${x(a)+3} ${y((b+d)/2)} ${x(c)} ${y(d)}`)
      }
    })
    if (art.tie) g.rect(x(art.tie[0]) - 1, y(art.tie[1]), '#ebaf72', 3, 3)
  }

  function back() {
    if (style === 'bald') return
    if (style === 'long' && art.back) {
      const path = adapt(art.back)
      fill(path, dark)
      // 어깨 뒤에서 풀리는 바깥 머리카락과 몸 쪽으로 감기는 안쪽 결.
      pair(d => streak(d('M9 30 C9 43 1 46 2 54 Q2 57 5 58'), edge, 1.05))
      g.clip(path, () => pair(d => {
        streak(d('M10 28 C12 44 4 50 11 60'), hair, 4)
        streak(d('M15 35 C15 45 8 54 13 63'), edge, 1.4)
        streak(d('M17 38 C19 45 12 53 15 61'), hair, 2)
        streak(d('M10 44 Q7 51 9 55'), light, 1.1)
      }))
      return
    }
    if (style === 'bun') {
      fill('M20 12 C18 8 21 3 25 3 Q30 -1 35 3 C39 3 42 8 40 12Z')
      pair(d => {
        streak(d('M26 3 Q22 6 27 11 M22 5 Q21 9 24 11'), edge, 1.15)
        streak(d('M26 4 L25 6 M22 7 L23 9'), light, 1.5)
      })
      fill('M30 1 C24 1 24 10 30 10 C36 10 36 1 30 1Z')
      streak('M29 3 L28 5 M31 3 L32 4', shine, 1.5)
    } else if (style === 'twin-buns') {
      doubleBuns()
    } else if (style === 'top-knot') {
      bun(30, 6, 5.5)
      streak('M28 2 Q24 6 29 10 M32 2 Q36 6 32 10', edge, 1.2)
      g.rect(26, 9, '#383244', 10, 2)
    } else if (style === 'ribbon-tails') {
      pair(d => {
        fill(d('M14 15 C3 7 2 18 4 27 C6 37 0 40 2 48 Q3 53 7 51 C4 55 9 59 13 56 Q9 56 12 51 C18 46 10 40 12 32 Q14 21 16 18Z'))
        streak(d('M9 16 C4 20 11 28 7 38 C1 49 10 47 8 54 M10 37 Q14 43 11 48'), edge, 1.4)
        streak(d('M6 20 L6 23 M6 41 L5 45 M10 48 L10 50'), light, 1.8)
      })
    }
    if (style !== 'swept') {
      if (!art.tailFront) tail()
      if (art.back) {
        const path = adapt(art.back)
        fill(path, dark)
        if (looseWaves) flowingBack(path)
        if (bob) bobBack(path)
        if (style === 'hippie') hippieBack(path)
        if (style === 'ribbon-pony') highPony(path)
        if (style === 'pony') {
          g.clip(path, () => {
            streak('M40 7 C48 -1 53 12 52 23 C50 32 57 44 49 49', hair, 5)
            streak('M42 6 Q50 2 50 21 M53 17 Q59 33 54 41 M48 35 Q51 42 47 46', edge, 1.4)
            streak('M44 5 L47 5 M53 13 L54 17 M51 34 L52 38', light, 1.8)
          })
          streak('M37 6 Q40 3 44 8', '#734859', 4)
          streak('M37 6 Q40 3 44 8', '#ffdbc1', 2)
        }
        if (wolf) g.clip(path, () => pair(d => {
          streak(d('M15 37 Q18 42 16 47 M20 41 Q22 46 18 49'), mix(hair, '#c1b6c9', 0.14), 1.5)
          streak(d('M18 40 Q20 43 18 47 M22 42 L23 48'), edge, 1.2)
        }))
      }
      g.fill('M10 23 L49 23 L49 35 L11 35Z', dark)
    }
  }
  function ponyBow() {
    pair(d => {
      g.fill(d('M30 6 Q24 1 20 3 L20 7 L15 9 L18 11 L25 7 L30 8Z'), '#ffe5df', '#695064', 1.3)
      streak(d('M21 4 Q25 3 28 6'), '#fff9e8', 2)
      streak(d('M23 6 L28 7 M19 9 L21 8'), '#cbaabc', 1.3)
    })
    g.fill('M28 5 L32 5 L32 8 L28 8Z', '#ffcfad', '#855972', 1.1)
    g.rect(29, 5, '#fff5da', 2)
  }

  function softFringe(path: string) {
    const half = style === 'half-up'
    const ink = mix(hair, '#140e18', 0.63)
    const sheen = mix(hair, ribbon ? '#c3bee5' : '#ffcb9f', 0.39)
    const mid = mix(hair, ribbon ? '#b8c1e6' : '#ffe0c9', 0.14)
    g.clip(path, () => pair(d => {
      streak(d('M30 8 Q23 2 14 14 M29 10 C20 5 20 23 11 25'), mid, 3)
      streak(d('M30 8 Q23 1 12 16 M30 11 C22 5 20 25 11 26'), ink, 1.35)
      if (half || style === 'bun') {
        streak(d('M10 14 Q10 19 16 20 M9 18 Q10 23 14 23 M10 24 L13 27'), ink, 1.6)
        streak(d('M11 14 Q12 17 17 18 M10 20 L13 22'), light, 1.2)
      }
      streak(d('M15 13 L17 11 M19 14 L21 12 M24 15 L25 13'), sheen, 1.8)
      streak(d('M14 14 L15 12 M22 15 L23 14'), light, 1.2)
    }))
    pair(d => {
      if (style === 'bob-1') {
        fill(d('M13 27 C15 35 9 42 19 43 Q14 48 11 42 Q9 36 13 27Z'))
        streak(d('M13 33 Q10 40 15 43'), mid, 1.3)
      } else if (style === 'bob-2') {
        streak(d('M12 25 Q9 39 17 44 M15 28 Q14 35 17 37'), ink, 1.5)
        streak(d('M12 32 Q11 36 13 39'), mid, 1)
      } else if (style === 'short-f') {
        streak(d('M14 25 Q12 33 16 36'), ink, 1.1)
      } else if (ribbon || style === 'lowpony' || style === 'bun' || style === 'ribbon-tails') {
        if (ribbon) {
          g.fill(d('M24 13 Q21 19 24 25 Q23 19 26 13Z'), hair, ink, 1)
          streak(d('M22 18 Q21 23 17 26'), ink, 1.1)
        }
        streak(d('M15 29 C16 36 9 37 13 42 Q16 46 13 47'), ink, 2)
        streak(d('M15 32 Q10 38 13 41'), mid, 1)
      } else {
        streak(d('M15 29 C16 36 10 40 16 44'), ink, 2.5)
        streak(d('M14 34 Q12 39 14 42'), mid, 1.3)
      }
    })
    if (bob) {
      streak('M27 12 Q26 21 30 25 M31 12 Q30 20 35 25', ink, 1.15)
      streak('M28 14 L28 16 M30 15 L30 16 M33 14 L34 16', sheen, 1.5)
      if (style === 'bob-2') streak('M25 14 Q20 19 22 26 M35 15 Q37 22 42 25', ink, 1.35)
    } else if (style === 'hippie') {
      pair(d => {
        const lock = d('M25 12 C22 18 30 21 25 25')
        streak(lock, ink, 3.2)
        streak(lock, hair, 1.5)
        streak(d('M25 14 Q24 17 26 19'), mid, 1.1)
        fill(d('M14 40 C8 48 18 48 14 53 Q12 57 17 57 Q15 55 19 53 C24 48 15 47 17 42Z'))
        streak(d('M15 43 C11 48 21 49 16 55'), ink, 1.3)
        streak(d('M16 46 L18 48 M16 51 L16 53'), light, 1.7)
      })
    } else if (half) {
      g.fill('M28 10 Q25 21 28 25 Q27 19 30 11Z M30 11 Q29 21 33 25 Q31 18 32 10Z M32 11 Q36 17 35 24 Q39 19 34 11Z', hair, ink, 1)
      streak('M28 13 L27 18 M31 13 L31 16 M34 14 L36 18', mid, 1.3)
    } else if (style === 'lowpony') {
      g.fill('M28 11 Q28 23 33 26 Q30 21 30 11Z', hair, ink, 1)
      streak('M32 14 Q35 22 43 25', ink, 1.1)
      streak('M41 42 Q44 44 48 41', '#654453', 3.7)
      streak('M41 42 Q44 44 48 41', '#c0a9bb', 1.6)
      streak('M46 46 L48 48 M50 51 L51 54', light, 1.6)
    } else if (style === 'ribbon-tails') {
      pair(d => {
        g.fill(d('M12 15 L7 11 Q5 8 9 7 L13 14 L9 22 L7 21 L10 17 Q1 18 6 13Z'), '#f3a9be', '#853d5a', 1.2)
        streak(d('M8 9 L10 12 M6 15 L8 15'), '#ffe4e6', 1.6)
        g.fill(d('M10 13 L13 14 L12 17 L9 16Z'), '#fbd2d6', '#853d5a', 1)
      })
      streak('M26 16 L27 23 M30 18 L31 24 M34 16 L35 23', ink, 1.2)
    } else if (style === 'short-f' || style === 'pony') {
      streak('M25 13 Q24 20 31 25 M30 13 Q30 20 35 24 M34 15 Q37 22 43 25', ink, 1.25)
      streak('M27 14 L28 17 M32 15 L33 17', sheen, 1.4)
    } else if (style === 'bun' || style === 'wave') {
      streak('M28 14 Q27 20 30 24 M31 14 Q31 20 35 24', mid, 1.4)
      if (style === 'bun') streak('M20 11 Q30 5 40 11', ink, 1.2)
    } else if (style === 'flower-wave') {
      streak('M28 13 Q27 21 30 24 M31 13 Q31 19 35 24', mid, 1.4)
      pair(d => {
        fill(d('M12 40 C6 49 17 53 12 59 Q17 58 17 54 Q20 56 18 58 C25 55 14 49 16 43Z'))
        streak(d('M12 44 C10 51 17 52 15 57'), edge, 1.2)
        streak(d('M13 48 L14 50 M16 51 L17 52'), light, 1.7)
      })
      streak('M43 22 L49 19 M44 24 L49 21', '#f7c89d', 1.3)
      g.map(45, 16, ['.....bb.', '..pp.bbb', '.pwwp.b.', 'ppggpp..', '.pwwp...', '..pp....'], {
        p: '#ffb5bb', w: '#fff1db', g: '#ffcc60', b: '#94dedd',
      })
    } else if (style === 'ribbon-pony') ponyBow()
  }

  // 같은 둥근 두상 위에서 가르마의 높이와 앞머리의 흐름을 다르게 그린다.
  function partedLocks(path: string) {
    const airy = style === 'see-through' || style === 'wolf-1'
    const ink = mix(hair, '#100c17', 0.64)
    const body = mix(hair, airy ? '#ffd7ae' : '#a5b9ed', 0.11)
    const glint = mix(hair, airy ? '#ffd2b1' : '#c0cdf3', 0.4)
    const tip = mix(hair, look.skin, 0.25)
    g.clip(path, () => {
      if (airy) {
        pair(d => {
          streak(d('M29 6 Q21 3 14 15 M26 9 Q22 21 12 24'), body, 3)
          streak(d('M30 7 C24 0 17 17 10 20 M29 9 C23 5 24 23 12 27 M15 21 L12 29'), ink, 1.3)
          streak(d('M17 10 L14 14 M21 13 L19 16 M25 13 L24 15'), glint, 1.7)
          streak(d('M17 14 L18 13 M22 15 L21 16 M27 13 L26 14'), light, 1.1)
        })
      } else if (wolf) {
        // 가운데를 열고 관자놀이 쪽으로 길게 흘러내리는 두 겹의 옆머리.
        pair(d => {
          streak(d('M30 8 Q22 0 11 18 M28 11 Q20 6 16 24 Q14 28 10 29'), body, 3)
          streak(d('M30 9 C23 0 14 14 10 20 M30 13 C24 5 19 12 18 22 Q16 27 11 29 M14 20 L11 25'), ink, 1.3)
          streak(d('M14 12 L16 10 M18 14 L20 12 M22 15 L23 14'), glint, 1.8)
        })
      } else {
        streak('M30 6 Q22 1 11 15 M28 10 Q17 5 12 22 M32 7 Q43 5 50 20 M34 11 Q39 22 47 24', body, 3)
        streak('M31 8 C21 0 16 17 9 20 M30 11 C20 3 14 15 15 27 M31 10 Q38 4 48 18 M32 12 Q39 8 43 21 L49 24 M35 14 Q37 22 45 26', ink, 1.4)
        streak('M14 13 L17 10 M19 12 L21 10 M25 10 L26 11 M38 14 L39 16 M42 13 L44 15 M45 12 L46 13', glint, 1.7)
        streak('M12 16 L14 14 M17 13 L19 11 M35 14 L36 16 M40 13 L41 15', light, 1)
      }
    })
    if (wolf) {
      streak('M22 4 Q26 1 30 4 Q33 2 37 3', ink, 1.25)
      pair(d => streak(d('M10 21 Q14 20 17 16 M12 28 Q13 32 16 34'), body, 1.2))
    }
    if (airy) {
      streak('M19 5 Q25 0 30 5 Q35 0 41 5', dark, 1)
      streak('M25 6 Q28 6 30 8 Q32 6 35 6', body, 1.5)
      streak('M30 5 L30 7', ink, 1)
      // 두 가닥의 간격과 끝의 굵기를 한 칸 단위로 조절한다.
      g.map(25, 10, [
        '...khhhhk..',
        '...khkkhhk.',
        '...khk.khk.',
        '...khk.kbhk',
        '...khk.kbhk',
        '...khk..khk',
        '...khk..khk',
        '...bhk..khk',
        '...hk...khk',
        '...hk...khk',
        '..shk...kh.',
        '..hk....kh.',
        '.sh....kh..',
        '.h.....hs..',
        '.s....hs...',
        '.....s.....',
      ], { k: ink, h: hair, b: body, s: tip })
      streak('M36 15 Q39 19 38 25 M23 19 Q21 24 17 26', tip, 1.1)
    } else if (wolf) {
      streak('M30 13 Q31 8 38 7 M30 13 Q25 5 19 10', ink, 1.5)
      g.fill('M36 12 Q32 23 37 27 Q34 22 37 13Z', hair, ink, 1)
      streak('M35 14 Q33 18 35 23 M21 14 Q18 21 21 26', body, 1.2)
      streak('M23 13 Q19 21 24 27 M38 15 Q39 24 44 27', ink, 1.3)
    } else {
      streak('M12 11 C16 5 24 -1 31 6 Q35 2 41 6', dark, 1)
      g.fill('M30 12 C27 14 24 21 29 26 Q25 19 32 12Z', hair, ink, 1)
      streak('M35 13 Q36 20 42 25 M20 15 Q15 20 19 27', ink, 1.1)
      streak('M30 13 Q27 16 27 19 M19 15 Q16 17 17 22', body, 1)
    }
  }
  function shortLocks(path: string) {
    const ink = mix(hair, '#130e18', 0.62)
    const mid = mix(hair, '#f1c2ab', 0.13)
    const gloss = mix(hair, '#efd1be', 0.38)
    if (style === 'curly') {
      // 서로 겹치는 나선과 이마에 내려오는 짧은 컬.
      for (const [a,b] of [[30,7],[21,9],[39,9],[14,14],[46,14],[10,21],[50,21],[25,14],[35,14],[17,20],[43,20]]) {
        g.shift(a,b,()=>{
          g.fill(ring(0,0,5),mid,ink,1.25)
          streak('M4 1 C3 6 -5 4 -3 -1 Q0 -5 2 -1 Q3 2 0 1',ink,1.25)
          streak('M-3 -2 L-1 -3 M1 -3 L2 -2', gloss,1.6)
        })
      }
      for(const a of [21,29,37]) g.shift(a,17,()=>{
        const curl = 'M2 0 C-4 4 6 6 0 9'
        streak(curl,ink,4)
        streak(curl,hair,2)
        streak('M0 3 L1 5',mid,1)
      })
      streak('M13 10 Q12 6 16 7 M40 7 Q44 3 45 10 M10 23 Q6 26 9 28',ink,1.4)
      return
    }
    g.clip(path, () => {
      if (style === 'quiff') {
        streak('M10 19 Q16 8 29 16 M16 11 Q30 3 33 15 M36 6 Q42 10 36 16 M42 16 Q49 17 51 21', mid,3)
        streak('M9 21 Q13 11 27 16 M16 10 Q27 6 31 15 M29 4 Q38 6 34 16 M37 16 Q44 13 41 6 M40 16 Q47 12 47 8', ink,1.35)
        streak('M15 14 L19 13 M23 9 L27 9 M30 10 L31 11 M39 9 L39 11 M45 17 L48 18',gloss,1.6)
      } else if (style === 'top-knot' || style === 'slick') {
        pair(d=>{
          const knot = style === 'top-knot'
          streak(d(knot ? 'M13 20 Q12 15 22 10 M24 17 Q20 13 27 9' : 'M9 20 Q13 12 25 15 M15 9 Q23 6 28 14'),mid,3)
          streak(d(knot ? 'M17 21 Q13 16 21 10 M21 18 Q18 15 24 9 M27 17 Q23 13 29 9' : 'M9 24 Q13 14 24 16 M11 16 Q17 9 26 15 M18 7 Q24 7 28 14'),ink,1.3)
          streak(d(knot ? 'M18 14 L18 16 M23 12 L23 14 M27 12 L27 13' : 'M14 16 L18 14 M20 10 L23 11 M26 9 L27 11'),gloss,1.6)
        })
      } else if (style === 'center') {
        pair(d=>{
          streak(d('M30 10 Q23 1 14 14 M29 12 Q24 7 21 17 Q19 23 12 24'),mid,3)
          streak(d('M30 9 Q26 3 21 7 M30 13 C19 4 23 23 11 25 M18 17 Q16 21 11 22'),ink,1.3)
          streak(d('M15 13 L17 11 M20 15 L22 13 M24 14 L25 13'),gloss,1.8)
        })
      } else if (style === 'side') {
        streak('M11 20 Q16 8 20 13 M21 11 Q25 2 41 10 M23 12 Q29 12 36 18 L48 22',mid,3)
        streak('M20 8 L22 15 M11 23 Q13 13 19 14 M22 11 Q26 5 34 8 M24 13 C30 10 35 22 49 21 M25 15 Q31 22 37 23',ink,1.3)
        streak('M13 15 L15 12 M17 14 L18 13 M33 15 L35 16 M39 11 L42 13 M43 15 L45 16',gloss,1.6)
      } else if (style === 'buzz') {
        streak('M13 17 L15 15 M17 15 L18 14 M21 15 L22 15 M39 14 L40 15 M43 15 L46 17',light,1.4)
      } else {
        const split = style === 'twoblock' ? 36 : 32
        streak('M'+split+' 9 Q24 3 12 20 M37 10 Q43 12 48 19',mid,3)
        streak('M'+split+' 9 Q27 4 19 12 M'+split+' 11 Q26 11 19 22 M39 13 Q42 20 50 23 M26 16 L23 21',ink,1.4)
        streak('M15 15 L18 12 M20 15 L22 13 M25 16 L26 15 M40 13 L42 15 M44 13 L46 15',gloss,1.85)
      }
    })
    if (style === 'center') pair(d=>streak(d('M23 17 Q22 23 17 26'),ink,1.3))
  }
  function front() {
    if (style === 'bald') return
    if (style === 'curtain-part') return drawCurtainPart(g, hair, look.skin)
    if (style === 'swept') {
      const path = 'M12 34 L9 29 L6 30 L9 24 Q5 25 3 22 Q8 22 11 16 L7 17 Q11 11 17 10 L13 6 Q18 8 23 6 Q30 3 34 7 L32 2 Q37 3 38 9 Q42 8 48 13 L53 13 L50 16 L57 22 L52 23 L55 30 L50 28 L48 34 L44 28 Q38 24 36 17 Q33 24 25 28 L27 22 L21 25 L23 21 Q16 25 12 34Z'
      fill(path)
      shortLocks(path)
    } else {
      const path = adapt(art.cap)
      if (art.under) fill(adapt(art.under), dark)
      fill(path)
      if (['quiff','top-knot','side','center','messy','twoblock','curly','slick','buzz'].includes(style)) return shortLocks(path)
      if (style === 'puff-curls') return puffCurls(path)
      if (styledFringe) return softFringe(path)
      if (partedFringe) return partedLocks(path)
      if (art.puffs) {
        for (const [a,b,r] of art.puffs) {
          g.fill(ring(x(a), y(b)+1, r*0.74), hair, dark)
          streak(`M${x(a)-2} ${y(b)} L${x(a)} ${y(b)-2}`, light)
        }
        return
      }
      g.clip(path, () => {
        for (const [a,b] of art.ends) {
          const [u,v] = art.root
          streak(`M${x(a)} ${y(b)} L${x(a*0.67+u*0.33)} ${y(b*0.67+v*0.33)}`, dark, 1.2)
        }
        if (style === 'long') {
          pair(d => {
            streak(d('M30 10 Q25 5 17 13 M30 14 C24 9 19 18 15 25 L10 32'), dark, 1.2)
            streak(d('M18 14 Q12 20 11 28'), dark, 1)
            streak(d('M14 13 Q17 16 23 16'), light, 1.6)
            streak(d('M15 13 L16 14 M19 15 L20 15'), shine, 1.2)
          })
          streak('M31 4 Q29 9 30 15', edge, 1.2)
        }
        if (style === 'comma') streak('M32 10 Q40 19 30 23 M12 22 Q17 17 22 10', dark, 1.6)
        if (style === 'petal-bob') pair(d => streak(d('M11 25 Q14 34 7 38 M15 38 L12 41'), light, 1.8))
      })

      if (art.flat || style === 'long') return
    }
    streak('M16 14 L20 11 M20 15 L22 13 M25 16 L26 16 M41 16 L42 17 M44 14 L45 15', shine, 2.2)
    streak('M20 16 L23 15 M43 12 L45 14', light, 1.2)
  }
  return { back, front, braid: braids, partedFringe }
}
