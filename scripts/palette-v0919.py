"""v0.9.19 팔레트 전환 — 보라/인디고 → 테라코타·에스프레소 (일회성 마이그레이션)

  python3 scripts/palette-v0919.py [--check]

src/styles.css · src/lib/art.js · src/app.js(파형 폴백) 의 색 리터럴을
정확히 같은 값끼리 바꿉니다. 값이 겹치지 않도록 긴 문자열부터 처리합니다.
"""
import os
import re
import sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# 값 → 값 (대소문자 무시 매칭, 출력은 통일 표기)
HEX = {
    # ── 브랜드 램프 ─────────────────────────────────────────
    "#F5F3FF": "#FDF4F0",
    "#EFEDFF": "#FBE8E1",
    "#DCD6FF": "#F6D3C7",
    "#BFB6FF": "#EFB4A2",
    "#8E80FF": "#E2907A",
    "#7B68FF": "#D06B50",
    "#5B4BFF": "#BC4830",
    "#4A3AE8": "#9E3A26",
    "#3B2DC4": "#7E2C1B",
    "#2C2196": "#5E2013",
    "#F3F1FF": "#FCF2ED",
    # ── 브랜드 그라디언트·보라 잔재 ─────────────────────────
    "#6C5EFF": "#C9563C",
    "#6755FF": "#BC4830",
    "#6555FF": "#BC4830",
    "#5A49F8": "#BC4830",
    "#5646FA": "#BC4830",
    "#5546F5": "#BC4830",
    "#5343F6": "#BC4830",
    "#4B3BEA": "#9E3A26",
    "#4A38E6": "#9E3A26",
    "#4839E4": "#9E3A26",
    "#CFC8FF": "#F3C7B8",
    "#B9B0FF": "#EDAF9C",
    "#B3A9FF": "#EDAF9C",
    "#E3DDFF": "#F9E0D5",
    "#DAD5FF": "#F7D8CB",
    "#D8D3FF": "#F6D5C8",
    "#F1EEFF": "#FDF2ED",
    "#EDEAFF": "#FCEFE8",
    # ── 차가운 회색·파란 틴트 ───────────────────────────────
    "#FAFAFC": "#FAF8F5",
    "#FCFCFE": "#FCFAF7",
    "#F4F5F8": "#F5F2ED",
    "#EFF1F5": "#EFEBE5",
    "#E6E8EC": "#E8E3DC",
    "#E8ECF2": "#EAE4DC",
    "#D3D7DF": "#D6CFC6",
    "#9BA3AF": "#A29A92",
    "#6B7280": "#6F6862",
    "#4B5563": "#57504A",
    "#374151": "#3F3934",
    "#1F2937": "#2A2521",
    "#111827": "#1A1613",
    "#0B0F17": "#0F0C0A",
    "#98A2B4": "#A0978E",
    "#6E7A8E": "#776E66",
    "#646B78": "#6C635B",
    "#EEF4FF": "#FDF3EC",
    "#F4F8FF": "#FDF4EE",
    "#D9E8FF": "#F7E6DA",
    "#F5F7FC": "#FAF7F3",
    "#F3F6FC": "#FAF6F1",
    "#F3F5FA": "#FAF6F1",
    "#F1F4FA": "#F9F5F1",
    "#EDF0F7": "#F0EBE5",
    "#E2E7F0": "#E9E4DD",
    "#CED5E2": "#D8D1C8",
    # ── 2차: 남은 쿨 블루·바이올렛 잔재 ─────────────────────
    "#C6BFFF": "#F6CDBD",
    "#4E3EE9": "#9E3A26",
    "#EAF3FF": "#FDF1E9",
    "#F7F9FB": "#FAF7F3",
    "#E1E6EB": "#E6E0D8",
    "#EBEDF2": "#EDE8E1",
    "#F1F3F6": "#F3EFE8",
    "#F1F3F5": "#F3EFE8",
    "#A7B1C2": "#ABA29A",
    "#CFD6DD": "#D4CDC4",
    "#DFE3E8": "#E2DCD4",
    # ── 3차: 다크 테마에 남은 쿨 그레이·네이비 ──────────────
    "#626A78": "#6B625A",
    "#5B6472": "#645B53",
    "#3B3B44": "#3E3630",
    "#3A3E43": "#3D352F",
    "#34343C": "#39312A",
    "#2E2E35": "#332C25",
    "#292C30": "#2D2721",
    "#262B31": "#2A241E",
    "#26262C": "#2A2420",
    "#23272B": "#28221D",
    "#23262B": "#28221D",
    "#202027": "#251F1B",
    "#1E2124": "#221D19",
    "#1B1D22": "#1F1A17",
    "#191B1F": "#1D1815",
    # ── 다크 테마의 남색 표면 → 따뜻한 차콜 ─────────────────
    "#121725": "#17130F",
    "#1A2130": "#231D17",
    "#171E2E": "#221B16",
    "#161C2B": "#201A15",
    "#222A3A": "#2B231D",
    "#1C2B40": "#2B221A",
    "#1B2232": "#261F19",
    "#151B29": "#1F1813",
    "#263043": "#2F261E",
    "#232B3C": "#2C241D",
    "#19202F": "#231C17",
    "#141A28": "#1E1712",
    "#0F1420": "#191310",
    "#333D52": "#3D342C",
    "#2F3849": "#3A3129",
    "#B7C0D0": "#C4BCB4",
    "#C6CEDC": "#D2CAC2",
    "#97A1B4": "#A0978E",
    # ── 세이지 시절의 초록 회색 → 웜 뉴트럴 ─────────────────
    "#14241D": "#2A1B15",
    "#1B332A": "#3A231A",
    "#171A18": "#191512",
    "#1F2321": "#231E1A",
    "#242927": "#282320",
    "#292E2B": "#2D2723",
    "#3A403C": "#40382F",
    "#D2D6D1": "#D6CFC8",
    "#B7BDB7": "#C0B9B1",
    "#9AA19B": "#A19890",
    "#7C837E": "#827971",
    "#E6E8E3": "#E8E1DA",
    "#F4F5F0": "#F6F1EA",
}

RGB = {
    "17,24,39": "26,22,19",
    "16,24,40": "26,22,19",
    "15,23,42": "25,21,18",
    "11,15,23": "15,12,10",
    "11,18,32": "15,12,10",
    "12,17,28": "18,14,12",
    "18,23,37": "24,20,17",
    "91,75,255": "188,72,48",
    "124,109,255": "224,144,122",
    "70,52,210": "158,58,38",
    "74,58,232": "158,58,38",
    "28,14,86": "86,31,19",
    "24,12,74": "72,26,15",
}

FILES = ["src/styles.css", "src/lib/art.js", "src/app.js"]


def migrate(text, stats):
    for src, dst in sorted(HEX.items(), key=lambda kv: -len(kv[0])):
        pat = re.compile(re.escape(src), re.I)
        text, n = pat.subn(dst, text)
        if n:
            stats[src] = stats.get(src, 0) + n
    def rgb_sub(m):
        key = ",".join(x.strip() for x in m.group(2).split(","))
        if key in RGB:
            stats[f"rgb({key})"] = stats.get(f"rgb({key})", 0) + 1
            return f"{m.group(1)}({RGB[key]}"
        return m.group(0)
    text = re.sub(r"(rgba?)\(\s*(\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3})", rgb_sub, text)
    return text


def main():
    total = {}
    for rel in FILES:
        path = os.path.join(HERE, rel)
        with open(path, encoding="utf-8") as fp:
            text = fp.read()
        stats = {}
        out = migrate(text, stats)
        if "--check" in sys.argv:
            print(rel, sum(stats.values()), "replacements would apply")
        elif out != text:
            with open(path, "w", encoding="utf-8") as fp:
                fp.write(out)
            print(rel, sum(stats.values()), "replaced")
        else:
            print(rel, "unchanged")
        for k, v in stats.items():
            total[k] = total.get(k, 0) + v
    print("total", sum(total.values()))


main()
