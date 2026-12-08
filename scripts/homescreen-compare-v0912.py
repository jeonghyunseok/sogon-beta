#!/usr/bin/env python3
"""homescreen-compare-v0912.py — 아이폰 홈 화면 실물 크기 비교 시트

실제 사용자 스크린샷(IMG_9038)에서 피클·클로바노트 아이콘을 잘라
후보 아이콘들을 같은 크기·같은 어두운 배경에 나란히 놓습니다.
"""
import os
from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHOTS = os.path.join(HERE, "shots-v0912")
PHOTO = os.path.join(HERE, "..", "..", "attachments", "2026-12-08",
                     "IMG_9038-7d4b1cba95cf46d49c21e064f75cbcf3.jpg")
FONT = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf"
FONT_B = "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Bold.otf"
if not os.path.exists(FONT_B):
    FONT_B = FONT

BG = (30, 34, 44)
SIZE = 188          # 스크린샷 속 아이콘 실측 크기
PITCH = 282
RADIUS = 0.223      # iOS 아이콘 모서리


def icon(img, size=SIZE, inset=0.0):
    """정사각 후보 이미지를 둥근 모서리 아이콘으로."""
    w, h = img.size
    if inset:
        d = int(min(w, h) * inset)
        img = img.crop((d, d, w - d, h - d))
    img = img.convert("RGB").resize((size, size), Image.LANCZOS)
    mask = Image.new("L", (size * 4, size * 4), 0)
    ImageDraw.Draw(mask).rounded_rectangle(
        (0, 0, size * 4 - 1, size * 4 - 1), radius=int(size * 4 * RADIUS), fill=255)
    mask = mask.resize((size, size), Image.LANCZOS)
    out = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    out.paste(img, (0, 0), mask)
    return out


def label(draw, cx, y, text, color=(226, 230, 240), size=25, font=FONT):
    f = ImageFont.truetype(font, size)
    w = draw.textlength(text, font=f)
    draw.text((cx - w / 2, y), text, font=f, fill=color)


def main():
    photo = Image.open(PHOTO).convert("RGB")
    pickle = photo.crop((91, 1496, 285, 1685))
    clova = photo.crop((361, 1496, 553, 1685))
    before = photo.crop((900, 1496, 1095, 1685))

    names = ["A", "B", "C", "D", "F", "G", "I", "A2", "G2"]
    cands = {n: Image.open(os.path.join(SHOTS, f"cand{n}.png")) for n in names}
    # 최종 자리는 실제로 배포하는 파일을 씁니다.
    cands["G2"] = Image.open(os.path.join(HERE, "icon-512.png"))

    rows = [
        [("pickle", pickle), ("clova", clova), ("G2", cands["G2"]), ("A2", cands["A2"])],
        [("G", cands["G"]), ("A", cands["A"]), ("C", cands["C"]), ("F", cands["F"])],
        [("I", cands["I"]), ("D", cands["D"]), ("B", cands["B"]), ("before", before)],
    ]

    W = 1170
    header = 150
    row_h = SIZE + 78
    foot = 250
    H = header + row_h * len(rows) + foot
    sheet = Image.new("RGB", (W, H), BG)
    d = ImageDraw.Draw(sheet)

    d.text((60, 46), "소곤 v0.9.12 — 아이폰 홈 화면 실물 크기 비교",
           font=ImageFont.truetype(FONT_B, 44), fill=(255, 255, 255))
    d.text((60, 100), "왼쪽 두 개가 사용자가 보낸 실제 아이폰 화면의 피클·클로바노트. 오른쪽 후보들이 그 옆에서 같은 크기로 보입니다.",
           font=ImageFont.truetype(FONT, 24), fill=(160, 168, 184))

    FINAL = {"G2": "최종 · 배포 아이콘", "A2": "보정 A · 구름"}
    labels = {"pickle": "피클 (실제)", "clova": "클로바노트", "before": "소곤 (이전 · 무섭다고 한 것)"}
    for ri, row in enumerate(rows):
        y = header + ri * row_h
        start = (W - PITCH * len(row) + (PITCH - SIZE)) // 2
        for ci, (key, img) in enumerate(row):
            x = start + ci * PITCH
            if key in ("pickle", "clova", "before"):
                ic = img  # 이미 스크린샷 그대로 둥근 사각형
                ic = ic.resize((SIZE, SIZE), Image.LANCZOS).convert("RGBA")
            else:
                ic = icon(img, inset=0.0)
            sheet.paste(ic, (x, y), ic)
            text = labels.get(key, FINAL.get(key, f"후보 {key}"))
            color = (255, 255, 255) if key != "before" else (255, 170, 170)
            label(d, x + SIZE / 2, y + SIZE + 18, text, color=color, size=24)

    # 작은 크기 확인 — 홈 화면보다 더 작게 보이는 자리(설정 목록·알림)
    y0 = header + row_h * len(rows) + 6
    d.line((60, y0 - 18, W - 60, y0 - 18), fill=(60, 66, 80), width=2)
    d.text((60, y0), "작은 크기에서도 눈이 살아남는가 — 64px · 32px",
           font=ImageFont.truetype(FONT_B, 26), fill=(255, 255, 255))
    smalls = ["G2", "A2", "G", "C", "F", "A"]
    x = 60
    for key in smalls:
        img = cands[key]
        for s, dy in ((64, 42), (32, 122)):
            ic = icon(img, size=s)
            sheet.paste(ic, (x, y0 + dy), ic)
        label(d, x + 32, y0 + 168, key, size=20)
        x += 96
    before_small = before.resize((64, 64), Image.LANCZOS).convert("RGBA")
    sheet.paste(before_small, (x, y0 + 42), before_small)
    d.text((x - 4, y0 + 168), "이전", font=ImageFont.truetype(FONT, 20), fill=(255, 170, 170))

    out = os.path.join(SHOTS, "homescreen-compare.png")
    sheet.save(out, quality=95)
    print("saved", out, sheet.size)


if __name__ == "__main__":
    main()
