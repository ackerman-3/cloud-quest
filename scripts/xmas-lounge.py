# 크리스마스 라운지 그림 만들기(원본 lounge.webp는 건드리지 않음)
# 실행: python3 scripts/xmas-lounge.py → src/assets/lounge-xmas.webp
# 원본 그림 위에 트리·선물·전구 줄·리스를 3px 픽셀 단위로 덧그린다.
import math, random
from PIL import Image, ImageDraw

SRC = 'src/assets/lounge.webp'
OUT = 'src/assets/lounge-xmas.webp'
PX = 3  # 원본 그림의 픽셀 한 칸 크기에 맞춤
random.seed(7)

im = Image.open(SRC).convert('RGBA')
W, H = im.size
# 덧그림은 투명 레이어에 그린 뒤 마지막에 원본 위에 합성(반투명 그림자·불빛이 제대로 섞이도록)
ov = Image.new('RGBA', im.size, (0, 0, 0, 0))
d = ImageDraw.Draw(ov)

def hexc(h, a=255):
    h = h.lstrip('#'); return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)
def blk(x, y, c, n=1):
    """(x, y) 픽셀 칸(3px 단위 격자)에 n×n 칸 칠하기"""
    d.rectangle([x * PX, y * PX, (x + n) * PX - 1, (y + n) * PX - 1], fill=hexc(c) if isinstance(c, str) else c)

OUT_C = '#14361f'
G1, G2, G3 = '#1f6b3a', '#2e8a4a', '#4fb06a'

# ── 트리(오른쪽 바닥) ──
cx, base = 248, 148          # 격자 좌표(×3 = 그림 px): 가운데 x 744, 화분 아래 y 444
# 바닥 그림자
for x in range(cx - 34, cx + 35):
    for y in range(base - 1, base + 3):
        if ((x - cx) / 34) ** 2 + ((y - base) / 2.2) ** 2 <= 1:
            blk(x, y, (40, 52, 80, 55))
# 화분(빨간 바구니)
for y in range(base - 9, base):
    w = 8 if y < base - 7 else 7
    for x in range(cx - w, cx + w + 1):
        edge = abs(x - cx) == w or y == base - 9 or y == base - 1
        blk(x, y, OUT_C if edge else ('#c63d36' if (x + y) % 4 else '#a32f2a'))
for x in range(cx - 8, cx + 9):
    blk(x, base - 8, '#f2d27a')
# 기둥
for y in range(base - 13, base - 9):
    for x in range(cx - 2, cx + 3):
        blk(x, y, '#6b4423' if abs(x - cx) < 2 else OUT_C)
# 잎 3단
tiers = [(base - 13, 32, 24), (base - 31, 26, 22), (base - 48, 19, 20), (base - 62, 11, 16)]
leaf = set()
for bot, half, hgt in tiers:
    for y in range(bot - hgt, bot):
        t = (bot - y) / hgt
        w = int(half * (1 - t) + 1.5)
        for x in range(cx - w, cx + w + 1):
            # 단 아래쪽 가장자리를 물결 모양으로
            if y == bot - 1 and (x - cx) % 5 == 0 and abs(x - cx) > 2: continue
            leaf.add((x, y))
top_y = min(y for _, y in leaf)
for (x, y) in leaf:
    edge = any((x + dx, y + dy) not in leaf for dx, dy in ((1, 0), (-1, 0), (0, 1), (0, -1)))
    if edge:
        c = OUT_C
    else:
        shade = (x - cx) / 25
        c = G3 if shade < -0.35 else (G2 if shade < 0.25 else G1)
        if (x * 7 + y * 3) % 11 == 0: c = G1
    blk(x, y, c)
# 가지 끝 하이라이트
for bot, half, hgt in tiers:
    for x in range(cx - half + 2, cx + half - 1, 3):
        if (x, bot - 2) in leaf: blk(x, bot - 2, G3)
# 금색 가랜드(사선)
for k, (bot, half, hgt) in enumerate(tiers[:3]):
    for x in range(cx - half + 3, cx + half - 2):
        y = int(bot - hgt * 0.35 - (x - cx) * 0.28 * (1 if k % 2 else -1))
        if (x, y) in leaf: blk(x, y, '#f3c54a' if x % 2 else '#ffe28a')
# 오너먼트
cols = ['#e5484d', '#3b82f6', '#f5c84c', '#ffffff', '#c084fc', '#e5484d']
inner = [p for p in leaf if all((p[0] + dx, p[1] + dy) in leaf for dx in (-1, 0, 1, 2) for dy in (-1, 0, 1, 2))]
random.shuffle(inner)
placed = []
for (x, y) in inner:
    if len(placed) >= 34: break
    if any(abs(x - a) < 5 and abs(y - b) < 4 for a, b in placed): continue
    placed.append((x, y))
    c = cols[len(placed) % len(cols)]
    blk(x, y, c, 2); blk(x, y, '#ffffff')          # 반짝임
    blk(x + 1, y + 1, (0, 0, 0, 60))
# 꼬마전구
for (x, y) in random.sample(inner, 34):
    if any(abs(x - a) < 2 and abs(y - b) < 2 for a, b in placed): continue
    blk(x, y, random.choice(['#fff3b0', '#ffd166', '#ff8fa3', '#9be7ff']))
# 별
sx, sy = cx, top_y - 3
star = ["...y...", "..yyy..", "yyyYyyy", ".yyYyy.", ".yy.yy.", "y.....y"]
for j, row in enumerate(star):
    for i, ch in enumerate(row):
        if ch != '.':
            blk(sx - 3 + i, sy - 2 + j, '#ffe066' if ch == 'y' else '#fff6c2')
for (dx, dy) in ((-5, -3), (5, -3), (0, -5)):
    blk(sx + dx, sy + dy, (255, 240, 170, 170))

# ── 선물 상자 ──
def gift(x0, y0, w, h, body, ribbon):
    for y in range(y0, y0 + h):
        for x in range(x0, x0 + w):
            edge = x in (x0, x0 + w - 1) or y in (y0, y0 + h - 1)
            c = OUT_C if edge else body
            if not edge and (x == x0 + w // 2 or y == y0 + h // 3): c = ribbon
            blk(x, y, c)
    blk(x0 + w // 2 - 1, y0 - 1, ribbon); blk(x0 + w // 2 + 1, y0 - 1, ribbon)
gift(cx - 30, base - 7, 9, 8, '#3b82f6', '#f5c84c')
gift(cx + 13, base - 9, 10, 10, '#e5484d', '#ffffff')
gift(cx + 23, base - 5, 7, 6, '#2fbf8f', '#e5484d')
gift(cx - 20, base - 4, 6, 5, '#f5c84c', '#e5484d')

# ── 창틀 위 전구 줄(물결 모양) ──
y0 = 15  # 격자 y(= 45px)
for x in range(12, W // PX - 6):
    y = y0 + int(2.2 * math.sin((x - 12) / 9 * math.pi) ** 2)
    blk(x, y, '#3b4a63')
    if (x - 12) % 9 == 4:
        c = ['#e5484d', '#f5c84c', '#2fbf8f', '#3b82f6', '#ff8fa3'][((x - 12) // 9) % 5]
        glow = Image.new('RGBA', im.size, (0, 0, 0, 0))
        ImageDraw.Draw(glow).ellipse([x * PX - 4, (y + 1) * PX - 4, (x + 2) * PX + 3, (y + 3) * PX + 3], fill=hexc(c, 55))
        ov.alpha_composite(glow)
        blk(x, y + 1, c, 2)
        blk(x, y + 1, '#ffffff')

# ── 리스(왼쪽 기둥) ──
wx, wy, r = 7, 52, 7
for x in range(wx - r - 1, wx + r + 2):
    for y in range(wy - r - 1, wy + r + 2):
        dist = math.hypot(x - wx, y - wy)
        if r - 3 <= dist <= r:
            blk(x, y, G2 if (x + y) % 3 else G3)
        elif r < dist <= r + 0.9 or r - 3.9 <= dist < r - 3:
            blk(x, y, OUT_C)
for a in range(0, 360, 45):
    x = int(wx + (r - 1.5) * math.cos(math.radians(a))); y = int(wy + (r - 1.5) * math.sin(math.radians(a)))
    blk(x, y, '#e5484d')
for (x, y) in ((wx - 2, wy + r - 1), (wx + 1, wy + r - 1), (wx - 1, wy + r), (wx, wy + r), (wx - 2, wy + r + 1), (wx + 1, wy + r + 1)):
    blk(x, y, '#c63d36')

# ── 창밖: 살짝 겨울빛 + 내리는 눈(정지 그림) ──
win = (30, 45, 905, 315)  # 창 영역(px)
px = im.load()
for y in range(win[1], win[3]):
    for x in range(win[0], win[2]):
        r_, g_, b_, a_ = px[x, y]
        if b_ > r_ + 20 and b_ > 150:   # 하늘색 부분만
            px[x, y] = (min(255, r_ + 14), min(255, g_ + 10), min(255, b_ + 4), a_)
for _ in range(260):
    x = random.randrange(win[0], win[2]); y = random.randrange(win[1] + 10, win[3])
    s = random.choice((2, 2, 3))
    d.rectangle([x, y, x + s - 1, y + s - 1], fill=(255, 255, 255, random.choice((170, 210, 240))))

im.alpha_composite(ov)
im.convert('RGB').save(OUT, 'WEBP', quality=92)
im.convert('RGB').save('/tmp/lounge-xmas.png')
print('saved', OUT)
