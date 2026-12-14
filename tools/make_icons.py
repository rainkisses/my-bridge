"""브릿지 PWA 아이콘 생성기

인디고 그라데이션 타일 위에 흰색 자물쇠(자물쇠 = 종단간 암호화, 타일의 빛 번짐 = 기기 사이 연결).
- icon-192.png / icon-512.png: PWA 설치 아이콘(마스커블 안전 영역 준수, 모서리 투명 없음)
- apple-touch-icon.png: iOS 홈 화면용 180px
- favicon-32.png: 브라우저 탭용 소형 PNG

사용: python3 tools/make_icons.py
"""
from PIL import Image, ImageDraw, ImageFilter

SS = 4                 # 슈퍼샘플 배율
BASE = 1024            # 디자인 캔버스
W = BASE * SS

BODY_W, BODY_H, BODY_TOP = 440, 292, 452
RADIUS = 60
RING_R, STROKE = 126, 68
INK = (76, 70, 229)          # #4c46e5 (테마 인디고)


def lerp(a, b, t):
    return tuple(round(a[i] + (b[i] - a[i]) * t) for i in range(3))


def S(v):
    return int(round(v * SS))


def build():
    # 대각선 인디고 그라데이션
    grad = Image.new("RGB", (BASE, BASE))
    gp = grad.load()
    tl, br = (124, 114, 255), (52, 42, 172)
    for y in range(BASE):
        for x in range(BASE):
            t = (x + y) / (2 * (BASE - 1))
            gp[x, y] = lerp(tl, br, t)
    img = grad.resize((W, W), Image.BICUBIC).convert("RGBA")
    cx = W // 2

    # 좌상단 부드러운 빛무리 (입체감)
    glow = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    ImageDraw.Draw(glow).ellipse(
        [cx - S(560), S(-260), cx + S(360), S(620)],
        fill=(255, 255, 255, 26))
    glow = glow.filter(ImageFilter.GaussianBlur(S(90)))
    img = Image.alpha_composite(img, glow)

    body_l, body_r = cx - S(BODY_W / 2), cx + S(BODY_W / 2)
    body_t, body_b = S(BODY_TOP), S(BODY_TOP + BODY_H)

    # 자물쇠 그림자
    shadow = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle(
        [body_l, body_t + S(20), body_r, body_b + S(20)],
        radius=S(RADIUS), fill=(24, 18, 96, 62))
    shadow = shadow.filter(ImageFilter.GaussianBlur(S(26)))
    img = Image.alpha_composite(img, shadow)

    # 고리(shackle)
    ring = Image.new("RGBA", (W, W), (0, 0, 0, 0))
    rd = ImageDraw.Draw(ring)
    rd.arc([cx - S(RING_R), body_t - S(RING_R),
            cx + S(RING_R), body_t + S(RING_R)],
           start=180, end=360, fill=(255, 255, 255, 255), width=S(STROKE))
    for dx in (-S(RING_R), S(RING_R)):
        rd.line([(cx + dx, body_t - S(1)), (cx + dx, body_t + S(34))],
                fill=(255, 255, 255, 255), width=S(STROKE))
    img = Image.alpha_composite(img, ring)

    # 몸통
    draw = ImageDraw.Draw(img, "RGBA")
    draw.rounded_rectangle([body_l, body_t, body_r, body_b],
                           radius=S(RADIUS), fill=(255, 255, 255, 255))

    # 열쇠 구멍
    hole_cy = body_t + S(BODY_H * 0.42)
    draw.ellipse([cx - S(50), hole_cy - S(50), cx + S(50), hole_cy + S(50)],
                 fill=INK + (255,))
    draw.rounded_rectangle([cx - S(18), hole_cy, cx + S(18), hole_cy + S(96)],
                           radius=S(18), fill=INK + (255,))

    return img.convert("RGB")


if __name__ == "__main__":
    art = build()
    for size, name in ((512, "icon-512.png"), (192, "icon-192.png"),
                       (180, "apple-touch-icon.png"), (32, "favicon-32.png")):
        art.resize((size, size), Image.LANCZOS).save(name, optimize=True)
        print("saved", name)
