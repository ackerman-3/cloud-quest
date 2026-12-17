import type { Look } from '../pixel'
import { mix, type Raster } from './raster'

const fabric = (c: string) => ({
  base: c, edge: mix(c, '#200f21', 0.67), shade: mix(c, '#2a192f', 0.24), light: mix(c, '#fff5ea', 0.28),
})

// 목 아래 40칸. 소매·시계·손은 옷을 바꿔도 같은 손목을 기준으로 그린다.
export function drawOutfit(g: Raster, c: Look) {
  const p = fabric(c.bottom)
  const m = fabric(c.jacket ?? c.vneck ?? c.top)
  const s = fabric(c.shoes)
  const skinEdge = mix(c.skin, '#42152b', 0.72)
  const shadow = mix(c.skin, '#be5252', 0.35)
  const mirror = (path: string) => {
    let i = 0
    return path.replace(/[\d.]+/g, n => String(i++ % 2 ? +n : 60 - +n))
  }
  const sides = (draw: (d: (path: string) => string, left: boolean) => void) => {
    draw(path => path, true)
    draw(mirror, false)
  }
  sides((d, left) => {
    const leg = c.skirt ? c.legs ?? c.skin : p.base
    g.fill(d('M20 62 L30 62 L30 66 L28.5 68 L28.5 79 L22 79 L21 71Z'), leg, c.skirt && !c.legs ? skinEdge : p.edge, 1.3)
    g.line(d('M23 70 L24 77'), mix(leg, '#562331', 0.16), 1.5)
    const shoe = parseInt(c.shoes.slice(1,3),16) > 180
    const flat = !shoe && c.flats
    g.fill(d('M22 79 L28.5 79 L28.5 83 L27 84 L21 84 Q19 82 22 79Z'), s.base, s.edge, 1.4)
    g.line(d('M21 83 L28 83'), s.shade)
    if (flat) g.fill(d('M23 79 L28 79 L28 81 L21 82Z'), c.skin)
    else {
      g.line(d('M22 81 L27 81'), s.light, 1.4)
      g.line(d('M24 80 L27 80'), s.shade)
    }
    g.fill(d('M14 62 L19 63 L19 67 Q16 69 13.5 67 L13 64Z'), c.skin, skinEdge, 1.3)
    g.line(d('M14 66 L15 67'), shadow)
    if (c.rolled) g.fill(d('M16 56 L21 57 L18 65 L14 64Z'), c.skin, skinEdge)
    const sleeve = c.rolled
      ? 'M25 46 Q20 46 15 56 L21 59 L26 52Z'
      : 'M25 46 Q20 45 14 60 L14 63 L19 65 L25 54Z'
    g.fill(d(sleeve), m.base, m.edge, 1.4)
    if (c.rolled) g.line(d('M16 55 L21 57'),m.light,2)
    else {
      g.line(d('M15 60 L20 61'),m.shade,2)
      g.line(d('M15 62 L19 63'),m.light,1.6)
      g.line(d('M17 59 L20 52'),m.light)
    }
    if (left && c.watch) {
      g.line('M14 63 L19 64', c.watch, 2)
      g.rect(16,62,'#dbe9f4',2,2)
    }
  })
  if (c.skirt) {
    g.fill('M21 63 L39 63 L42 73 Q30 76 18 73Z',p.base,p.edge,1.5)
    for (const x of [23,27,32,36]) g.rect(x,67,p.shade,1,6)
  }
  if (c.belt) {
    g.rect(20,64,c.belt,20,2)
    g.rect(28,64,'#c8c8d7',4,2)
  }
  const inner = fabric(c.top)
  g.fill('M24 46 L27 44 L33 44 L36 46 L38 53 L40 64 Q30 66 20 64 L22 53Z',c.top,inner.edge,1.3)
  g.fill('M27 44 L33 44 L33 48 Q30 50 27 48Z',shadow)
  g.line('M27 48 Q30 50 33 48',inner.shade)
  if (c.print) g.fill('M26 56 Q26 54 28 54 Q30 50 32 54 Q35 54 34 57 L26 57Z',mix(c.top,'#466ce2',0.75))
  if (c.vneck) {
    g.fill('M24 46 L30 54 L36 46 L37 52 L40 64 Q30 66 20 64 L23 52Z',m.base,m.edge,1.3)
    g.line('M24 49 L30 56 L36 49',m.shade,1.2)
  }
  if (c.shirt || c.tie || c.vneck) {
    sides(d => g.fill(d('M26 45 L30 49 L27 52 L24 47Z'),inner.light,inner.shade))
    if (!c.vneck && !c.tie) {
      g.rect(30,50,inner.shade,1,14)
      for (const y of [52,56,60]) g.rect(29,y,inner.edge)
      g.line('M33 54 L37 54 L37 58 L33 58Z',inner.shade)
    }
    if (c.tie) g.fill('M28 49 L32 49 L31 52 L32 60 L30 62 L28 60 L29 52Z', c.tie, fabric(c.tie).edge)
  }
  if (c.jacket) {
    g.rect(28,62,inner.shade,4,1)
    sides(d => {
      g.fill(d('M21 56 L21 53 L19 52 L22 47 L25 45 L27 45 L27 65 L26 66 L19 66Z'), m.base)
      g.line(d('M21 53 L19 66 L27 66 L27 45 L24 45 L21 48'),m.edge,1.5)
      g.line(d('M20 65 L26 65'),m.shade,1.5)
      if (c.hoodie) {
        g.fill(d('M21 45 L27 44 L27 51 Q21 49 21 45Z'), m.shade,m.edge)
        g.line(d('M25 50 L25 55'), '#fffaeb')
      } else {
        g.fill(d('M25 45 L27 45 L27 58 L23 53 L24 51 L22 50Z'),m.base,m.edge)
        g.line(d('M24 49 L25 46'),m.light)
      }
      g.line(d('M20 60 L25 60 L25 63 L20 63'),m.shade,1.5)
    })
  } else if (!c.shirt) {
    g.line('M21 62 Q30 64 39 62',m.shade,1.5)
    for (let x = 22; x <= 38; x+=3) g.rect(x,63,m.shade,1,2)
  }
  if (c.chain) g.line('M26 47 L30 51 L34 47','#9ca4ba',1.4)
  if (c.badge) {
    g.line('M25 46 L30 55 L35 46',m.shade,2.3)
    g.line('M25 45 L30 55 L35 45',c.badge,1.6)
    g.rect(27,55,m.shade,6,5)
    g.rect(27,54,'#fffefa',6,5)
    g.rect(28,55,'#788ec9',4,3)
  }
  if (c.mug) {
    const mug = fabric(c.mug)
    g.fill('M43 60 L47 60 L47 64 L43 64Z',c.skin,mug.edge,1.5)
    g.fill('M37 59 L44 59 L44 66 L38 66Z',mug.base,mug.edge,1.3)
    g.rect(38,59,'#945431',5)
    g.rect(39,61,mug.light,1,4)
  }
}
