#!/usr/bin/env python3
"""app-icons-v0912.py — v0.9.12 '말풍선 인형' 3D 일러스트로 앱 아이콘·파비콘·OG 카드

원본: shots-v0912/candG2.png (images CLI 로 만든 3D 클레이 일러스트)
   · 밝은 크림 바탕 · 따뜻한 살구색 말풍선 인형 · 큰 순한 눈 두 개 · 입 없음

  icon-512.png / icon-192.png          꽉 찬 정사각(모서리는 OS가 깎음)
  icon-maskable-512.png                안전 영역 92% (원형 마스크 대비)
  apple-touch-icon.png                 180, 꽉 찬 정사각
  favicon-32.png / favicon-16.png      캐릭터를 꽉 채운 작은 크기
  og-image.png                         1200×630 공유 카드
  art-src/sogon-character-v0912.png    원본(768) — 다음에 다시 쓸 소스

  python3 scripts/app-icons-v0912.py
"""
import os
from PIL import Image, ImageDraw, ImageFont, ImageFilter

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ROOT = HERE
SHOTS = os.path.join(ROOT, "shots-v0912")
SRC = os.path.join(SHOTS, "candG2.png")

CREAM = (254, 238, 216)
INK = (43, 33, 38)
INK_SOFT = (122, 104, 96)
PEACH = (247, 148, 87)
FONT = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf"
FONT_SERIF = "/usr/share/fonts/pickle-hwp/NotoSerifCJKkr-Regular.otf"

# 캐릭터 실제 경계 (1254 원본에서 잰 값)
BBOX = (166, 271, 1022, 997)


def master():
    im = Image.open(SRC).convert("RGB")
    cx = (BBOX[0] + BBOX[2]) / 2
    cy = (BBOX[1] + BBOX[3]) / 2
    half = 575
    box = (int(cx - half), int(cy - half), int(cx + half), int(cy + half))
    box = (max(0, box[0]), max(0, box[1]), min(im.width, box[2]), min(im.height, box[3]))
    m = im.crop(box)
    if m.size != (1150, 1150):
        m = m.resize((1150, 1150), Image.LANCZOS)
    return m


def save_png(im, path, colors=256):
    q = im.convert("RGB").quantize(colors=colors, method=Image.MEDIANCUT, dither=Image.FLOYDSTEINBERG)
    q.save(path, optimize=True)
    return os.path.getsize(path)


def tight(m):
    """캐릭터만 꽉 채운 정사각 — 파비콘용."""
    x0 = int(m.width * 0.10)
    return m.crop((x0, x0, m.width - x0, m.height - x0))


def og(m):
    W, H = 1200, 630
    card = Image.new("RGBA", (W, H), (255, 247, 238, 255))

    # 오른쪽 뒤로 번지는 따뜻한 빛
    glow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    cx, cy, R = 980, 315, 330
    for i in range(26, 0, -1):
        r = int(R * i / 26)
        a = int(10 + (26 - i) * 2.4)
        gd.ellipse((cx - r, cy - r, cx - r * 0.55 + r, cy + r), fill=(255, 206, 164, a))
    glow = glow.filter(ImageFilter.GaussianBlur(40))
    card = Image.alpha_composite(card, glow)

    # 앱 아이콘 타일
    tile = 372
    tx, ty = 800, 129
    icon = m.resize((tile, tile), Image.LANCZOS).convert("RGBA")
    mask = Image.new("L", (tile * 4, tile * 4), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, tile * 4 - 1, tile * 4 - 1), radius=int(tile * 4 * 0.235), fill=255)
    mask = mask.resize((tile, tile), Image.LANCZOS)

    shadow = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    ImageDraw.Draw(shadow).rounded_rectangle(
        (tx - 6, ty + 26, tx + tile + 6, ty + tile + 40), radius=int(tile * 0.235), fill=(206, 142, 92, 120))
    shadow = shadow.filter(ImageFilter.GaussianBlur(28))
    card = Image.alpha_composite(card, shadow)

    tile_im = Image.new("RGBA", (tile, tile), (0, 0, 0, 0))
    tile_im.paste(icon, (0, 0), mask)
    card.alpha_composite(tile_im, (tx, ty))

    d = ImageDraw.Draw(card)
    d.text((70, 58), "소곤", font=ImageFont.truetype(FONT, 52), fill=INK)
    d.text((172, 80), "SOGON", font=ImageFont.truetype(FONT, 22), fill=(242, 150, 92))
    f1 = ImageFont.truetype(FONT, 60)
    d.text((70, 176), "녹음 하나면", font=f1, fill=INK)
    d.text((70, 248), "축어록부터 상담일지까지", font=f1, fill=INK)
    d.text((72, 350), "로그인 없이 · 음성은 이 기기에서 · 무료 베타",
           font=ImageFont.truetype(FONT, 28), fill=INK_SOFT)
    d.line((72, 442, 208, 442), fill=(255, 190, 132), width=4)
    d.text((72, 470), "상담사를 위한 기록 도구", font=ImageFont.truetype(FONT, 25), fill=(150, 128, 118))
    card.convert("RGB").save(os.path.join(ROOT, "og-image.png"), quality=94)


def main():
    m = master()
    os.makedirs(os.path.join(ROOT, "art-src"), exist_ok=True)
    art = m.resize((768, 768), Image.LANCZOS)
    art.save(os.path.join(ROOT, "art-src", "sogon-character-v0912.png"), optimize=True)

    sizes = {
        "icon-512.png": 512,
        "icon-192.png": 192,
        "apple-touch-icon.png": 180,
    }
    for name, px in sizes.items():
        im = m.resize((px, px), Image.LANCZOS)
        kb = save_png(im, os.path.join(ROOT, name)) / 1024
        print(f"  {name:24s} {px}px  {kb:.0f}KB")

    # 마스커블 — 가운데 92%, 바탕은 아이콘 모서리 색으로 채움
    mk = Image.new("RGB", (512, 512), CREAM)
    small = m.resize((int(512 * 0.92), int(512 * 0.92)), Image.LANCZOS)
    mk.paste(small, ((512 - small.width) // 2, (512 - small.height) // 2))
    print(f"  icon-maskable-512.png    512px  {save_png(mk, os.path.join(ROOT, 'icon-maskable-512.png')) / 1024:.0f}KB")

    # 파비콘 — 캐릭터를 꽉 채워 16px에서도 눈이 남게
    t = tight(m)
    for px in (32, 16):
        im = t.resize((px, px), Image.LANCZOS)
        if px == 16:
            im = im.filter(ImageFilter.UnsharpMask(radius=1.2, percent=60, threshold=2))
        path = os.path.join(ROOT, f"favicon-{px}.png")
        im.save(path, optimize=True)
        print(f"  favicon-{px}.png{'':13s} {px}px  {os.path.getsize(path) / 1024:.1f}KB")

    og(m)
    print(f"  og-image.png              1200x630  {os.path.getsize(os.path.join(ROOT, 'og-image.png')) / 1024:.0f}KB")


if __name__ == "__main__":
    main()
