// 사무실 방·가구 그림(src/assets/office)을 매끈하게 다듬어 src/assets/office-smooth 에 저장한다.
// 원본 그림을 고치거나 새로 만들면 다시 실행: npx tsx scripts/smooth-office.ts
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { deflateSync, inflateSync } from 'node:zlib'
import { smoothCells } from '../src/smoothCore'

const FROM = 'src/assets/office/'
const TO = 'src/assets/office-smooth/'
const SCALE = 4

const CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})
const crc = (b: Buffer) => {
  let c = 0xffffffff
  for (const v of b) c = CRC[(c ^ v) & 255] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
const chunk = (type: string, data: Buffer) => {
  const body = Buffer.concat([Buffer.from(type), data])
  const out = Buffer.alloc(body.length + 8)
  out.writeUInt32BE(data.length, 0)
  body.copy(out, 4)
  out.writeUInt32BE(crc(body), body.length + 4)
  return out
}

/** 8비트 PNG(RGB·RGBA·팔레트)를 RGBA로 읽는다 */
function read(file: string) {
  const b = readFileSync(file)
  let w = 0
  let h = 0
  let type = 0
  let plte = Buffer.alloc(0)
  let trns = Buffer.alloc(0)
  const idat: Buffer[] = []
  for (let i = 8; i < b.length; ) {
    const len = b.readUInt32BE(i)
    const name = b.toString('latin1', i + 4, i + 8)
    const d = b.subarray(i + 8, i + 8 + len)
    if (name === 'IHDR') {
      w = d.readUInt32BE(0)
      h = d.readUInt32BE(4)
      type = d[9]
      if (d[8] !== 8 || d[12] || ![2, 3, 6].includes(type)) throw new Error(`${file}: 지원하지 않는 PNG 형식`)
    } else if (name === 'PLTE') plte = Buffer.from(d)
    else if (name === 'tRNS') trns = Buffer.from(d)
    else if (name === 'IDAT') idat.push(d)
    i += len + 12
  }
  const n = type === 6 ? 4 : type === 2 ? 3 : 1
  const raw = inflateSync(Buffer.concat(idat))
  const row = w * n
  const px = Buffer.alloc(row * h)
  for (let y = 0; y < h; y++) {
    const f = raw[y * (row + 1)]
    for (let x = 0; x < row; x++) {
      const a = x >= n ? px[y * row + x - n] : 0
      const up = y ? px[(y - 1) * row + x] : 0
      const c = x >= n && y ? px[(y - 1) * row + x - n] : 0
      const q = a + up - c
      const [pa, pb, pc] = [Math.abs(q - a), Math.abs(q - up), Math.abs(q - c)]
      const add = [0, a, up, (a + up) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? up : c][f]
      px[y * row + x] = raw[y * (row + 1) + 1 + x] + add
    }
  }
  const at = (i: number): number[] =>
    type === 3 ? [...plte.subarray(px[i] * 3, px[i] * 3 + 3), trns[px[i]] ?? 255] : [px[i * n], px[i * n + 1], px[i * n + 2], n === 4 ? px[i * n + 3] : 255]
  return { w, h, at }
}

mkdirSync(TO, { recursive: true })
let total = 0
const files = readdirSync(FROM).filter((f) => f.endsWith('.png'))
for (const f of files) {
  const { w, h, at } = read(FROM + f)
  const ids = new Map<string, number>()
  const cols: number[][] = [[0, 0, 0, 0]]
  const src = new Int32Array(w * h).map((_, i) => {
    const c = at(i)
    if (!c[3]) return 0
    const k = c.join()
    if (!ids.has(k)) ids.set(k, cols.push(c) - 1)
    return ids.get(k)!
  })
  // 아주 작은 그림은 모서리를 깎으면 모양이 달라져서 살짝만 둥글린다
  const tiny = w * h < 700
  const out = smoothCells(src, w, h, SCALE, cols.map(() => (tiny ? 1.31 : 1)))
  const W = w * SCALE
  const H = h * SCALE
  // 색이 256개 이하이면 팔레트 PNG로 저장해 용량을 줄인다
  const small = cols.length <= 256
  const n = small ? 1 : 4
  const raw = Buffer.alloc((W * n + 1) * H)
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const id = out[y * W + x]
      const o = y * (W * n + 1) + 1 + x * n
      if (small) raw[o] = id
      else raw.set(cols[id], o)
    }
  const head = Buffer.alloc(13)
  head.writeUInt32BE(W, 0)
  head.writeUInt32BE(H, 4)
  head[8] = 8
  head[9] = small ? 3 : 6
  const png = Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', head),
    ...(small ? [chunk('PLTE', Buffer.from(cols.flatMap((c) => c.slice(0, 3)))), chunk('tRNS', Buffer.from(cols.map((c) => c[3])))] : []),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
  writeFileSync(TO + f, png)
  total += png.length
}
console.log(`${files.length}개 저장, 합계 ${Math.round(total / 1024)}KB`)
