// 자동 생성 파일: scripts/office-room.py 를 고친 뒤 python3 scripts/office-room.py 로 다시 만드세요.
// 방 크기와 투영 원점, 가구 그림별 크기(w,h)와 기준점(ax,ay: 바닥 중심이 그림에서 놓이는 위치)
export const ROOM = {"W": 432, "H": 282, "OX": 224, "OY": 66, "RX": 100, "RY": 108, "RH": 60, "SHELF_H": 20, "WIN": [12, 64, 20, 49]}
export const SPRITES: Record<string, { w: number; h: number; ax: number; ay: number; front: number }> = {
 "board_basic": {
  "w": 28,
  "h": 13,
  "ax": 14.0,
  "ay": 13,
  "front": 0
 },
 "clock": {
  "w": 15,
  "h": 15,
  "ax": 7.5,
  "ay": 15,
  "front": 0
 },
 "frame_city": {
  "w": 26,
  "h": 18,
  "ax": 13.0,
  "ay": 18,
  "front": 0
 },
 "cert": {
  "w": 20,
  "h": 15,
  "ax": 10.0,
  "ay": 15,
  "front": 0
 },
 "poster": {
  "w": 18,
  "h": 25,
  "ax": 9.0,
  "ay": 25,
  "front": 0
 },
 "wall_plant": {
  "w": 18,
  "h": 26,
  "ax": 9.0,
  "ay": 26,
  "front": 0
 },
 "neon": {
  "w": 32,
  "h": 17,
  "ax": 16.0,
  "ay": 17,
  "front": 0
 },
 "wall_tv": {
  "w": 34,
  "h": 21,
  "ax": 17.0,
  "ay": 21,
  "front": 0
 },
 "world_map": {
  "w": 30,
  "h": 17,
  "ax": 15.0,
  "ay": 17,
  "front": 0
 },
 "calendar_wall": {
  "w": 13,
  "h": 16,
  "ax": 6.5,
  "ay": 16,
  "front": 0
 },
 "rubber_duck": {
  "w": 9,
  "h": 8,
  "ax": 4.5,
  "ay": 8,
  "front": 0
 },
 "mini_tree": {
  "w": 11,
  "h": 15,
  "ax": 5.5,
  "ay": 15,
  "front": 0
 },
 "desk_fan": {
  "w": 10,
  "h": 13,
  "ax": 5.0,
  "ay": 13,
  "front": 0
 },
 "mini_cactus": {
  "w": 7,
  "h": 9,
  "ax": 3.5,
  "ay": 9,
  "front": 0
 },
 "book_stack": {
  "w": 12,
  "h": 8,
  "ax": 6.0,
  "ay": 8,
  "front": 0
 },
 "desk_fixed": {
  "w": 89,
  "h": 58,
  "ax": 44,
  "ay": 37,
  "front": 20
 },
 "lamp_basic": {
  "w": 10,
  "h": 15,
  "ax": 5,
  "ay": 15,
  "front": 0
 },
 "lamp_brass": {
  "w": 12,
  "h": 17,
  "ax": 4,
  "ay": 17,
  "front": 0
 },
 "lamp_mint": {
  "w": 10,
  "h": 13,
  "ax": 5,
  "ay": 13,
  "front": 0
 },
 "coffee_basic": {
  "w": 57,
  "h": 49,
  "ax": 28,
  "ay": 34,
  "front": 9
 },
 "coffee_capsule": {
  "w": 57,
  "h": 47,
  "ax": 28,
  "ay": 32,
  "front": 9
 },
 "coffee_espresso": {
  "w": 57,
  "h": 48,
  "ax": 28,
  "ay": 33,
  "front": 9
 },
 "coffee_tea": {
  "w": 57,
  "h": 43,
  "ax": 28,
  "ay": 28,
  "front": 9
 },
 "rug_navy": {
  "w": 161,
  "h": 81,
  "ax": 80,
  "ay": 40,
  "front": -999
 },
 "rug_mint": {
  "w": 161,
  "h": 81,
  "ax": 80,
  "ay": 40,
  "front": -999
 },
 "rug_check": {
  "w": 161,
  "h": 81,
  "ax": 80,
  "ay": 40,
  "front": -999
 },
 "rug_lavender": {
  "w": 161,
  "h": 81,
  "ax": 80,
  "ay": 40,
  "front": -999
 },
 "rug_round": {
  "w": 114,
  "h": 58,
  "ax": 57,
  "ay": 29,
  "front": -999
 },
 "xmas_tree": {
  "w": 51,
  "h": 81,
  "ax": 25,
  "ay": 66,
  "front": 8
 },
 "sofa": {
  "w": 73,
  "h": 51,
  "ax": 36,
  "ay": 32,
  "front": 9
 },
 "cafe_table": {
  "w": 89,
  "h": 56,
  "ax": 44,
  "ay": 33,
  "front": 10
 },
 "floor_lamp": {
  "w": 25,
  "h": 43,
  "ax": 12,
  "ay": 38,
  "front": 2
 },
 "server_rack": {
  "w": 37,
  "h": 51,
  "ax": 18,
  "ay": 41,
  "front": 4
 },
 "vending": {
  "w": 41,
  "h": 51,
  "ax": 20,
  "ay": 40,
  "front": 5
 },
 "bookcase": {
  "w": 53,
  "h": 61,
  "ax": 26,
  "ay": 47,
  "front": 7
 },
 "fridge": {
  "w": 33,
  "h": 35,
  "ax": 16,
  "ay": 26,
  "front": 4
 },
 "massage_chair": {
  "w": 45,
  "h": 43,
  "ax": 22,
  "ay": 31,
  "front": 7
 },
 "cactus": {
  "w": 17,
  "h": 21,
  "ax": 8,
  "ay": 16,
  "front": 2
 },
 "shelf_basic": {
  "w": 65,
  "h": 53,
  "ax": 32,
  "ay": 36,
  "front": 16.0
 },
 "shelf_wood": {
  "w": 65,
  "h": 53,
  "ax": 32,
  "ay": 36,
  "front": 16.0
 },
 "shelf_glass": {
  "w": 65,
  "h": 53,
  "ax": 32,
  "ay": 36,
  "front": 16.0
 },
 "whiteboard": {
  "w": 47,
  "h": 49,
  "ax": 24,
  "ay": 38,
  "front": 0
 },
 "beanbag": {
  "w": 27,
  "h": 19,
  "ax": 13,
  "ay": 13,
  "front": 0
 },
 "arcade": {
  "w": 39,
  "h": 47,
  "ax": 22,
  "ay": 38,
  "front": 4
 },
 "plant_basic": {
  "w": 25,
  "h": 27,
  "ax": 12,
  "ay": 20,
  "front": 3
 },
 "monstera": {
  "w": 25,
  "h": 35,
  "ax": 12,
  "ay": 28,
  "front": 3
 },
 "olive": {
  "w": 25,
  "h": 38,
  "ax": 12,
  "ay": 31,
  "front": 3
 },
 "palm": {
  "w": 25,
  "h": 40,
  "ax": 12,
  "ay": 33,
  "front": 3
 }
}
