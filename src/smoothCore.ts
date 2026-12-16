// 픽셀 그림의 계단 모양 테두리를 부드러운 곡선으로 바꾸는 계산(화면 요소를 쓰지 않아 스크립트에서도 쓴다)
// 1) 대각선 모서리를 채워 2배로 늘리고(EPX) 2) 칸마다 주변에서 가장 많은 색을 골라 테두리를 둥글린다.
// 새 색을 섞지 않으므로 원래 색과 작은 무늬(눈, 안경테)가 그대로 남는다.

/** 색 번호 칸(0은 투명)을 scale배 크기의 색 번호 칸으로. power[번호]가 1보다 크면 작은 무늬도 또렷하게, 작으면 가늘게 남는다 */
export function smoothCells(src: Int32Array, w: number, h: number, scale: number, power?: ArrayLike<number>): Int32Array {
  const W2 = w * 2
  const H2 = h * 2
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : src[y * w + x])
  const big = new Int32Array(W2 * H2)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = at(x, y)
      const fine = (v: number) => !!power && power[v] > 1.3
      const a = at(x, y - 1)
      const b = at(x + 1, y)
      const c = at(x - 1, y)
      const d = at(x, y + 1)
      const i = y * 2 * W2 + x * 2
      if (fine(p) || fine(a) || fine(b) || fine(c) || fine(d)) {
        big[i] = big[i + 1] = big[i + W2] = big[i + W2 + 1] = p
        continue
      }
      big[i] = c === a && c !== d && a !== b ? a : p
      big[i + 1] = a === b && a !== c && b !== d ? b : p
      big[i + W2] = d === c && d !== b && c !== a ? c : p
      big[i + W2 + 1] = b === d && b !== a && d !== c ? d : p
    }

  const R = 2
  const SIGMA = 0.85
  const step = scale / 2 // 2배 칸 하나가 차지하는 결과 픽셀 수
  // 칸 안의 위치마다 주변 칸의 무게를 미리 계산
  const weight: number[][] = []
  for (let s = 0; s < step; s++) {
    const off = (s + 0.5) / step - 0.5
    weight.push(Array.from({ length: R * 2 + 1 }, (_, k) => Math.exp(-((k - R - off) ** 2) / (2 * SIGMA * SIGMA))))
  }
  const OW = w * scale
  const out = new Int32Array(OW * h * scale)
  const cols: number[] = []
  const sums: number[] = []
  const near = new Int32Array((R * 2 + 1) ** 2)
  for (let y = 0; y < H2; y++)
    for (let x = 0; x < W2; x++) {
      const me = big[y * W2 + x]
      let same = true
      let n = 0
      for (let dy = -R; dy <= R; dy++)
        for (let dx = -R; dx <= R; dx++) {
          const xx = x + dx
          const yy = y + dy
          const v = xx < 0 || yy < 0 || xx >= W2 || yy >= H2 ? 0 : big[yy * W2 + xx]
          near[n++] = v
          if (v !== me) same = false
        }
      for (let sy = 0; sy < step; sy++)
        for (let sx = 0; sx < step; sx++) {
          let best = me
          if (!same) {
            cols.length = 0
            sums.length = 0
            for (let k = 0; k < n; k++) {
              const wgt = weight[sy][(k / (R * 2 + 1)) | 0] * weight[sx][k % (R * 2 + 1)] * (power ? power[near[k]] : 1)
              const j = cols.indexOf(near[k])
              if (j < 0) {
                cols.push(near[k])
                sums.push(wgt)
              } else sums[j] += wgt
            }
            let top = -1
            for (let j = 0; j < cols.length; j++)
              if (sums[j] > top) {
                top = sums[j]
                best = cols[j]
              }
          }
          out[(y * step + sy) * OW + x * step + sx] = best
        }
    }
  return out
}
