// 코드로 그린 픽셀 그림(캐릭터, 동물 프로필, 기념품)을 매끈한 그림 주소로 바꾼다. 같은 그림은 한 번만 계산한다.
import { smoothCells } from './smoothCore'

const SCALE = 8
const LIMIT = 400
const cache = new Map<string, string>()

/** grid: 줄마다 '#rrggbb' 또는 null(투명). power: 칸마다 무늬를 남기는 힘(없으면 모두 1) */
export function smoothImage(grid: (string | null)[][], power?: number[][]): string {
  const h = grid.length
  const w = grid[0].length
  // 같은 색이라도 힘이 다르면 다른 번호를 쓴다(0은 투명)
  const ids = new Map<string, number>()
  const rgb: number[] = [0]
  const pw: number[] = [1]
  const src = new Int32Array(w * h)
  grid.forEach((row, y) =>
    row.forEach((c, x) => {
      if (!c) return
      const p = power?.[y][x] ?? 1
      const k = c + p
      let id = ids.get(k)
      if (!id) {
        id = rgb.length
        ids.set(k, id)
        rgb.push(parseInt(c.slice(1, 7), 16))
        pw.push(p)
      }
      src[y * w + x] = id
    }),
  )
  const key = [...ids.keys()].join() + '|' + w + '|' + src.join()
  const hit = cache.get(key)
  if (hit) return hit

  const out = smoothCells(src, w, h, SCALE, pw)
  const cv = document.createElement('canvas')
  cv.width = w * SCALE
  cv.height = h * SCALE
  const ctx = cv.getContext('2d')!
  const img = ctx.createImageData(cv.width, cv.height)
  out.forEach((id, i) => {
    if (!id) return
    const c = rgb[id]
    img.data[i * 4] = c >> 16
    img.data[i * 4 + 1] = (c >> 8) & 255
    img.data[i * 4 + 2] = c & 255
    img.data[i * 4 + 3] = 255
  })
  ctx.putImageData(img, 0, 0)
  const url = cv.toDataURL()
  if (cache.size >= LIMIT) cache.delete(cache.keys().next().value!)
  cache.set(key, url)
  return url
}
