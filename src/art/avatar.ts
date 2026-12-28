import type { BrowStyle, Look } from '../pixel'
import { ring } from './hair'
import { mix, Raster } from './raster'
import { hairLayers } from './avatarHair'
import { drawOutfit } from './avatarOutfit'

export const WIDTH = 60
export const HEIGHT = 86

// 왼쪽 눈. 오른쪽은 좌우 반전. H는 안광이고 금색 별은 별도 레이어다.
const round = [
  '....KKKKK..',
  '..KKKKKKKK.',
  '.KKWWDDDDDD',
  '.K.WWDDDHHD',
  '.K.WWDDDHHD',
  '...WWDDDDDD',
  '...WWDIIIID',
  '...WWDiiiID',
  '....WWDIID.',
]
const slim = [
  '...........',
  '...........',
  '.....KKKK..',
  '..KKKKKKKKK',
  '.KKWWDDDHHD',
  '...WWIIIHHD',
  '....WIiiiID',
  '.....WIIID.',
]
const cat = [
  'K..........',
  '.KKKKKKK...',
  '..KKKKKKKK.',
  '...KWDDDHHD',
  '...KWWDDHHD',
  '....WWIDIID',
  '....WWiiiID',
  '.....WIIIID',
  '.......DD..',
]
const closed = ['..KK.....KK', '...KKKKKKK.']

function eyes(g: Raster, c: Look, blink: boolean) {
  const ink = mix(c.hair, '#210e1c',0.75)
  const colors = {
    K: ink, W: '#fffafa', D: mix(c.eye,'#23101b',0.5), I: c.eye,
    i: mix(c.eye,'#ffbb83',0.25), H: '#ffffff',
  }
  const rows = blink ? closed : c.narrow ? slim : c.sharp ? cat : round
  const y = blink ? 34 : 28
  for (const right of [false,true]) {
    const x = right ? 34 : 15
    g.map(x,y,rows,colors,right)
    if (blink) continue
    if (c.lashes) {
      g.map(right ? 40 : 14,29,['K.....','KKK...','..KK..','KKKK..'],colors,right)
    }
    if (c.starEyes) {
      const sx = right ? 37 : 22
      g.rect(sx-1,34,'#ffdc92',3)
      g.rect(sx,33,'#ffdc92',1,3)
      g.rect(sx,34,'#fff8cc')
    }
    if (c.sparkle) {
      const sx = right ? 37 : 22
      g.rect(sx-2,34,'#ffdc92',5)
      g.rect(sx,32,'#ffdc92',1,5)
      g.rect(sx-1,34,'#fff8cc',3)
      g.rect(sx,33,'#fff8cc',1,3)
    }
  }
}

// 선택 버튼과 실제 캐릭터가 같은 눈썹 도트를 사용한다.
export const browPixels: Record<BrowStyle, string[]> = {
  soft:     ['........', '...####.', '.##.....', '........'],
  straight: ['........', '........', '#######.', '........'],
  bold:     ['........', '.######.', '########', '........'],
  arch:     ['..####..', '.#....##', '#.......', '........'],
  gentle:   ['......##', '....###.', '..###...', '##......'],
  angled:   ['##......', '.###....', '...###..', '.....###'],
  raised:   ['..####..', '.##...##', '........', '........'],
}

function eyebrows(g: Raster, c: Look) {
  const kind = c.browStyle ?? (c.brow ? 'raised' : 'soft')
  const ink = mix(c.hair, '#260d19', 0.68)
  const colors = { '#': ink }
  const y = c.glasses ? 22 : 23
  g.map(18, y, browPixels[kind === 'raised' ? 'soft' : kind], colors)
  g.map(34, y, browPixels[kind], colors, true)
}

function face(g: Raster, c: Look, talk: boolean, partedFringe: boolean) {
  const skin = c.skin
  const rim = mix(skin,'#4d1024',0.78)
  const shade = mix(skin,'#c44d48',0.3)
  const jaw = c.sharp && !c.roundFace ? 'Q30 52 16 38' : 'Q40 44 33 44 L27 44 Q20 44 16 38'
  const crown = c.hairStyle === 'bald'
    ? 'M14 35 C10 20 18 9.5 30 9.5 C42 9.5 50 20 46 35'
    : partedFringe
      ? 'M14 22 C14 6 46 6 46 22'
      : 'M15 22 Q27 3 45 22'
  g.fill(crown+' L44 38 '+jaw+'Z',skin,rim,1.15)
  if (c.hairStyle === 'bald') {
    g.line('M17 20 Q19 15 23 14 M25 13 L26 13', mix(skin, '#fff6ef', 0.58), 1.8)
    g.line('M41 15 Q46 22 45 30', shade, 1.5)
  }
  g.fill('M14 34 Q10 32 12 37 L16 39Z',skin,rim,1.4)
  g.fill('M46 34 Q50 32 48 37 L44 39Z',skin,rim,1.4)
  g.line('M14 35 L14 36 M46 35 L46 36',shade,1.6)
  if (c.beard) {
    const stubble = mix(skin, mix(c.hair, '#271721', 0.46), 0.76)
    g.fill('M17 38 Q30 46 43 38 Q39 44 33 44 L27 44 Q21 44 17 38Z', mix(skin, stubble, 0.28))
    for (const [x, y] of [[18,38],[20,40],[22,41],[23,39],[24,42],[25,40],[26,38],[26,43],[27,41],[28,42],[29,43]]) {
      g.rect(x, y, stubble)
      g.rect(59-x, y, stubble)
    }
  }
  if (c.blush) {
    const cheek = mix(skin,'#ff656d',0.48)
    for (const x of [20,40]) g.fill(ring(x,38.5,1.85),cheek)
  }
  if (c.flush) {
    const cheek = mix(skin,'#ff5566',0.66)
    for (const x of [18,37]) g.map(x,37,['.ccc.','ccccc','.ccc.'],{ c:cheek })
  }
  if (c.tired) g.line('M20 37 L25 37 M35 37 L40 37',shade,1.5)
  const lip = c.lips ?? mix(rim,'#64182d',0.68)
  if (talk) {
    g.map(27,37,['.kkkk.','kiiiik','kittik','.kttk.','..kk..'],{ k:lip,i:'#8d354a',t:'#fc9189' })
  } else if (c.sideSmile) {
    // 화면 오른쪽 입꼬리만 한 칸 올라간다
    g.map(27, 37, ['....kk', 'kkkk..'], { k: lip })
  } else if (c.smirk) {
    g.map(27, 37, ['s....s', 'tkkkkt'], { k: lip, s: mix(lip, skin, 0.4), t: mix(lip, skin, 0.6) })
  } else g.rect(28,38,lip,4,c.lips ? 2 : 1)
}

function accessories(g: Raster,c: Look) {
  if (c.glasses) {
    for (const x of [21,39]) {
      const frame = c.softGlasses ? ring(x,33,6.4) : `M${x-7} 28 L${x+7} 28 L${x+6} 38 L${x-6} 38Z`
      g.line(frame,c.glasses,c.softGlasses ? 1.35 : 1.9)
    }
    g.line('M27 32 Q30 31 33 32 M13 31 L15 31 M45 31 L47 31',c.glasses,1.4)
  }
  if (c.earring) for (const x of [13,47]) {
    g.fill(ring(x,39,1.4),'#ffdc78','#98633b')
    g.rect(x-1,38,'#fffadf')
  }
  if (c.headset) {
    g.line('M10 32 C1 1 59 1 50 32','#292538',3)
    for (const x of [10,50]) {
      g.fill(ring(x,33,4),'#555169','#22212b',1.5)
      g.rect(x-1,31,'#9294ae',2,4)
    }
    g.line('M11 36 L15 41 L24 41','#292538',1.6)
    g.rect(22,40,'#494252',4,3)
  }
}

export function drawAvatar(c: Look, blink = false, talk = false) {
  const g = new Raster(WIDTH, HEIGHT)
  const hair = hairLayers(g,c)
  hair.back()
  drawOutfit(g,c)
  face(g,c,talk,hair.partedFringe)
  if (hair.partedFringe) eyebrows(g,c)
  hair.front()
  if (!hair.partedFringe) eyebrows(g,c)
  eyes(g,c,blink)
  hair.braid()
  accessories(g,c)
  return g
}
