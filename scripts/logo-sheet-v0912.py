#!/usr/bin/env python3
"""logo-sheet-v0912.py — v0.9.12 로고 시트 · 홈 화면 적용 후 비교

  shots-v0912/homescreen-after.png   사용자가 보낸 아이폰 화면의 소곤 자리만 새 아이콘으로 바꾼 그림
  shots-v0912/logo-sheet.png         아이콘 크기별 · 헤더 · OG 카드 · 이전/이후

  python3 scripts/logo-sheet-v0912.py
"""
import os
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(ROOT, "shots-v0912")
PHOTO = os.path.join(ROOT, "..", "..", "attachments", "2026-12-08",
                     "IMG_9038-7d4b1cba95cf46d49c21e064f75cbcf3.jpg")
FONT = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf"
CREAM = (255, 248, 240)
INK = (38, 30, 34)
MUTED = (140, 124, 116)


def font(px):
    return ImageFont.truetype(FONT, px)


def rounded(im, size, radius=0.223):
    im = im.convert("RGB").resize((size, size), Image.LANCZOS)
    mask = Image.new("L", (size * 4, size * 4), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1),
                                           radius=int(size * 4 * radius), fill=255)
    mask = mask.resize((size, size), Image.LANCZOS)
    out = Image.new("RGB", (size, size), CREAM)
    out.paste(im, (0, 0), mask)
    return out


def homescreen_after():
    photo = Image.open(PHOTO).convert("RGB")
    icon = Image.open(os.path.join(ROOT, "icon-512.png"))
    # 원본에서 소곤 아이콘은 x 900~1095, y 1496~1685
    size = 198
    im = icon.convert("RGB").resize((size, size), Image.LANCZOS)
    mask = Image.new("L", (size * 4, size * 4), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, size * 4 - 1, size * 4 - 1),
                                           radius=int(size * 4 * 0.223), fill=255)
    mask = mask.resize((size, size), Image.LANCZOS)
    photo.paste(im, (897, 1492), mask)
    out = os.path.join(SHOTS, "homescreen-after.png")
    photo.save(out, quality=95)
    print("saved", out)


def sheet():
    icon = Image.open(os.path.join(ROOT, "icon-512.png"))
    W, H = 1240, 1040
    s = Image.new("RGB", (W, H), CREAM)
    d = ImageDraw.Draw(s)

    d.text((60, 44), "소곤 · Sogon — v0.9.12 로고 시트", font=font(40), fill=INK)
    d.text((60, 96), "3D 클레이 일러스트 '말풍선 인형' · 입 없음 · 밝은 크림 바탕", font=font(23), fill=MUTED)

    # 1. 큰 아이콘
    s.paste(rounded(icon, 330), (60, 150))
    d.text((60, 492), "icon-512.png (앱 · PWA · maskable)", font=font(21), fill=MUTED)

    # 2. 크기 사다리 — 192 / 96 한 줄, 48 / 32 / 16 한 줄
    d.text((440, 148), "같은 아이콘, 다른 크기", font=font(22), fill=INK)
    s.paste(rounded(icon, 190), (440, 172))
    d.text((646, 258), "192px", font=font(20), fill=MUTED)
    s.paste(rounded(icon, 96), (440, 392))
    d.text((548, 464), "96px", font=font(20), fill=MUTED)
    x = 620
    for px in (48, 32, 16):
        s.paste(rounded(icon, px), (x, 416 + (48 - px)))
        d.text((x, 476), f"{px}", font=font(18), fill=MUTED)
        x += 74

    # 3. 앱 헤더 실제 화면
    hz = Image.open(os.path.join(SHOTS, "_header-zoom.png"))
    hz.thumbnail((360, 120), Image.LANCZOS)
    s.paste(hz, (830, 392))
    d.text((830, 392 + hz.height + 10), "앱 헤더 (mark.js · 30px)", font=font(21), fill=MUTED)
    d.text((830, 392 + hz.height + 40), "같은 캐릭터를 벡터로 옮겨", font=font(19), fill=MUTED)
    d.text((830, 392 + hz.height + 66), "30px에서도 무섭지 않게 살아남습니다.", font=font(19), fill=MUTED)

    # 4. 파비콘
    fav = Image.open(os.path.join(ROOT, "favicon-32.png")).resize((72, 72), Image.NEAREST)
    s.paste(fav, (60, 580))
    d.text((150, 580), "favicon-32 (2.25배 확대) · 16px에서도 눈이 남게", font=font(21), fill=INK)
    d.text((150, 612), "icon.svg 는 같은 캐릭터의 벡터판 (헤더 마크와 같은 좌표계).", font=font(19), fill=MUTED)

    # 5. OG 카드
    og = Image.open(os.path.join(ROOT, "og-image.png"))
    og.thumbnail((520, 300), Image.LANCZOS)
    s.paste(og, (60, 680))
    d.text((60, 680 + og.height + 10), "og-image.png (공유 카드 1200×630)", font=font(21), fill=MUTED)

    # 6. 홈 화면 적용 후 (축소)
    after = Image.open(os.path.join(SHOTS, "homescreen-after.png"))
    after = after.crop((0, 1180, 1170, 1797))
    after.thumbnail((540, 400), Image.LANCZOS)
    s.paste(after, (650, 600))
    d.text((650, 600 + after.height + 10), "아이폰 홈 화면 적용 후 (실제 화면에 합성)", font=font(21), fill=MUTED)

    out = os.path.join(SHOTS, "logo-sheet.png")
    s.save(out)
    print("saved", out)


if __name__ == "__main__":
    homescreen_after()
    sheet()
