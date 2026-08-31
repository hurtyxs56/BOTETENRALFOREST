#!/usr/bin/env python3
"""Buduje tekstury PNG resource packa Papieża (pixel-art + ikony z grafik)."""
from __future__ import annotations

import shutil
import struct
import zlib
from collections import deque
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
ASSETS_IN = Path(r"C:\Users\PC\.cursor\projects\c-Users-PC-EternalForest\assets")
OUT = ROOT / "src" / "main" / "resources" / "resourcepack" / "assets" / "papiez" / "textures" / "item"
OUT.mkdir(parents=True, exist_ok=True)

TRANSPARENT = (0, 0, 0, 0)
GOLD = (218, 172, 48, 255)
GOLD_D = (148, 104, 22, 255)
GOLD_L = (255, 228, 130, 255)
WHITE = (246, 244, 236, 255)
WHITE_D = (210, 205, 190, 255)
RED = (186, 32, 42, 255)
RED_D = (118, 18, 26, 255)
OUTLINE = (32, 22, 12, 255)
WOOD = (96, 60, 32, 255)
WOOD_D = (58, 34, 16, 255)
SKIN = (228, 186, 146, 255)
SKIN_D = (186, 132, 96, 255)
LOCK = (90, 90, 98, 255)
EYE = (40, 28, 22, 255)


def write_png(path: Path, pixels: list[list[tuple[int, int, int, int]]]) -> None:
    h = len(pixels)
    w = len(pixels[0])
    raw = bytearray()
    for row in pixels:
        raw.append(0)
        for r, g, b, a in row:
            raw.extend((r, g, b, a))

    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    ihdr = struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(png)


def blank(size: int) -> list[list[tuple[int, int, int, int]]]:
    return [[TRANSPARENT for _ in range(size)] for _ in range(size)]


def setp(px, x, y, c) -> None:
    if 0 <= y < len(px) and 0 <= x < len(px[0]):
        px[y][x] = c


def fill_rect(px, x0, y0, x1, y1, c) -> None:
    for y in range(y0, y1 + 1):
        for x in range(x0, x1 + 1):
            setp(px, x, y, c)


def paint_grid(px, x, y, grid: list[str], palette: dict[str, tuple[int, int, int, int]]) -> None:
    for dy, row in enumerate(grid):
        for dx, ch in enumerate(row):
            if ch in palette and palette[ch] is not None:
                setp(px, x + dx, y + dy, palette[ch])


def scale2(px):
    h, w = len(px), len(px[0])
    out = blank(w * 2)
    # blank() uses size for both dims; rebuild
    out = [[TRANSPARENT for _ in range(w * 2)] for _ in range(h * 2)]
    for y in range(h):
        for x in range(w):
            c = px[y][x]
            out[y * 2][x * 2] = c
            out[y * 2][x * 2 + 1] = c
            out[y * 2 + 1][x * 2] = c
            out[y * 2 + 1][x * 2 + 1] = c
    return out


def make_key_32():
    px = blank(32)
    pal = {
        ".": None,
        "K": OUTLINE,
        "G": GOLD,
        "D": GOLD_D,
        "L": GOLD_L,
        "W": WHITE,
        "R": RED,
        "C": WHITE_D,
    }
    grid = [
        "................................",
        ".............KKKK...............",
        "............KWWWWK..............",
        "...........KWWLLWWK.............",
        "..........KWWLRRLWWK............",
        "..........KWLRRRRLWK............",
        "..........KWWLRRLWWK............",
        "...........KWWLLWWK.............",
        "............KWWWWK..............",
        ".............KGGK...............",
        ".............KLGK...............",
        ".............KGCK...............",
        ".............KLGK...............",
        ".............KGCK...............",
        ".............KLGK...............",
        ".............KGCK...............",
        ".............KLGK...............",
        ".............KGCK...............",
        ".............KLGK...............",
        ".............KGCK...............",
        ".............KLGK...............",
        "...........KKKGKKK..............",
        "..........KDDGLGDDK.............",
        "..........KD.KLG.DK.............",
        "..........KD.KLG.DK.............",
        "..........KD.KLLKDK.............",
        "..........KDDK..KDDK............",
        "...........KKKKKKKK.............",
        "................................",
        "................................",
        "................................",
        "................................",
    ]
    paint_grid(px, 0, 0, grid, pal)
    return px


def make_chest_32(open_lid: bool):
    px = blank(32)
    pal = {
        ".": None,
        "K": OUTLINE,
        "G": GOLD,
        "D": GOLD_D,
        "L": GOLD_L,
        "W": WHITE,
        "R": RED,
        "N": RED_D,
        "O": WOOD,
        "B": WOOD_D,
        "S": LOCK,
        "C": WHITE_D,
    }
    if open_lid:
        grid = [
            "................................",
            "......KKKKKKKKKKKKKKKK..........",
            ".....KLLLLGGGGGGGGGLLLK.........",
            "....KLWWGGRRRWWWRRGGWWLK........",
            "....KLWWGGRRRWWWRRGGWWLK........",
            "....KLGGGGRRRWWWRRGGGGLK........",
            ".....KDDDDDDDDDDDDDDDDK.........",
            "................................",
            "....KKKKKKKKKKKKKKKKKKKK........",
            "....KGGGGGGGGGGGGGGGGGGK........",
            "....KGWWWRRRWWWRRRWWWWGK........",
            "....KGWWWRRRWWWRRRWWWWGK........",
            "....KGGGGGGGSGGGGGGGGGGK........",
            "....KOGGGGLSSLGGGGGGGOK.........",
            "....KOBGGGGSSGGGGGGGBOK.........",
            "....KOOGGGGLWLGGGGGBOOK.........",
            "....KOOGGGGWWLGGGGGBOOK.........",
            "....KOOGGGGLWLGGGGGBOOK.........",
            "....KOBGGGGGGGGGGGGGBOK.........",
            "....KOGGGGGRNRGGGGGGGOK.........",
            "....KGGGGGGRWRGGGGGGGGK.........",
            "....KGGGGGGRNRGGGGGGGGK.........",
            "....KGGGGGGGGGGGGGGGGGK.........",
            "....KDDDDDDDDDDDDDDDDDK.........",
            "....KBBK..........KBBK.........",
            "....KBK............KBK..........",
            "....KK..............KK..........",
            "................................",
            "................................",
            "................................",
            "................................",
            "................................",
        ]
    else:
        grid = [
            "................................",
            "................................",
            "....KKKKKKKKKKKKKKKKKKKK........",
            "....KLLLLGGGGGGGGGGGLLLK........",
            "....KLWWGGRRRWWWRRGGWWLK........",
            "....KLWWGGRRRWWWRRGGWWLK........",
            "....KLGGGGRRRWWWRRGGGGLK........",
            "....KGGGGGGGGSGGGGGGGGGK........",
            "....KGGGGGGGSSGGGGGGGGGK........",
            "....KGGGGGGGSGGGGGGGGGGK........",
            "....KGGWWWRRRWWWRRRWWGGK........",
            "....KGGWWWRRRWWWRRRWWGGK........",
            "....KGGGGGGGSGGGGGGGGGGK........",
            "....KOGGGGLSSLGGGGGGGOK.........",
            "....KOBGGGGSSGGGGGGGBOK.........",
            "....KOOGGGGLWLGGGGGBOOK.........",
            "....KOOGGGGWWLGGGGGBOOK.........",
            "....KOOGGGGLWLGGGGGBOOK.........",
            "....KOBGGGGGGGGGGGGGBOK.........",
            "....KOGGGGGRNRGGGGGGGOK.........",
            "....KGGGGGGRWRGGGGGGGGK.........",
            "....KGGGGGGRNRGGGGGGGGK.........",
            "....KGGGGGGGGGGGGGGGGGK.........",
            "....KDDDDDDDDDDDDDDDDDK.........",
            "....KBBK..........KBBK.........",
            "....KBK............KBK..........",
            "....KK..............KK..........",
            "................................",
            "................................",
            "................................",
            "................................",
            "................................",
        ]
    paint_grid(px, 0, 0, grid, pal)
    return px


def make_pope_32():
    px = blank(32)
    pal = {
        ".": None,
        "K": OUTLINE,
        "G": GOLD,
        "D": GOLD_D,
        "L": GOLD_L,
        "W": WHITE,
        "C": WHITE_D,
        "R": RED,
        "N": RED_D,
        "S": SKIN,
        "T": SKIN_D,
        "E": EYE,
    }
    grid = [
        "................................",
        "...........KKKKKKK..............",
        "..........KLLGGGllK.............".replace("l", "L"),
        ".........KLWWGWGWWLK............",
        ".........KLWGGGGGWLK............",
        ".........KLWWGRGWWLK............",
        "..........KWWGGWWWK.............",
        "...........KSSSSSK..............",
        "..........KSTSEEETSK............",
        "..........KSTSSSSTSK............",
        "...........KTSSSSTK.............",
        "............KTTTTK..............",
        "...........KGWWWCGK.............",
        "..........KWWWWWWWWK............",
        ".........KWWCWWWWCWWK...........",
        ".........KWWWWWWWWWWK...........",
        ".........KWWWRRRRWWWK...........",
        ".........KWWWNNNNWWWK...........",
        ".........KWWWWWWWWWWK...........",
        "........KKWWWWWWWWWWKK..........",
        ".......KGKWWWWWWWWWWKGK.........",
        ".......KGKWWCWWWWCWWKGK.........",
        ".......KDKWWWWWWWWWWKDK.........",
        "........KKWWWWWWWWWWKK..........",
        ".........KWWWWWWWWWWK...........",
        ".........KCCCCCCCCCCK...........",
        "..........KWWWWWWWWK............",
        "..........KWWK..KWWK............",
        "..........KWWK..KWWK............",
        "..........KDDK..KDDK............",
        "...........KK....KK.............",
        "................................",
    ]
    paint_grid(px, 0, 0, grid, pal)
    return px


def make_atlas_64():
    """Atlas UV: złoto, biel, czerwień, drewno, skóra — do modeli 3D."""
    px = blank(64)
    fill_rect(px, 0, 0, 31, 31, GOLD)
    fill_rect(px, 4, 4, 27, 8, GOLD_L)
    fill_rect(px, 2, 24, 29, 29, GOLD_D)
    fill_rect(px, 32, 0, 63, 31, GOLD_D)
    fill_rect(px, 36, 4, 59, 12, GOLD)
    fill_rect(px, 0, 32, 31, 63, WHITE)
    fill_rect(px, 4, 36, 27, 42, WHITE_D)
    fill_rect(px, 32, 32, 47, 63, RED)
    fill_rect(px, 34, 48, 45, 61, RED_D)
    fill_rect(px, 48, 32, 63, 47, WOOD)
    fill_rect(px, 50, 40, 61, 46, WOOD_D)
    fill_rect(px, 48, 48, 63, 63, SKIN)
    fill_rect(px, 50, 56, 61, 62, SKIN_D)
    # krzyż na złocie
    fill_rect(px, 14, 10, 17, 22, WHITE)
    fill_rect(px, 10, 13, 21, 16, WHITE)
    fill_rect(px, 14, 11, 17, 21, GOLD_L)
    fill_rect(px, 11, 13, 20, 16, GOLD_L)
    return px


def make_particle_8():
    px = blank(8)
    fill_rect(px, 2, 2, 5, 5, GOLD_L)
    setp(px, 3, 3, WHITE)
    setp(px, 4, 4, GOLD)
    return px


def make_wieko_32():
    px = blank(32)
    pal = {
        ".": None,
        "K": OUTLINE,
        "G": GOLD,
        "D": GOLD_D,
        "L": GOLD_L,
        "W": WHITE,
        "R": RED,
    }
    grid = [
        "................................",
        "................................",
        "....KKKKKKKKKKKKKKKKKKKK........",
        "....KLLLLGGGGGGGGGGGLLLK........",
        "....KLWWGGRRRWWWRRGGWWLK........",
        "....KLWWGGRRRWWWRRGGWWLK........",
        "....KLGGGGRRRWWWRRGGGGLK........",
        "....KGGGGGGGGGGGGGGGGGGK........",
        "....KGGGGGGGGGGGGGGGGGGK........",
        "....KDDDDDDDDDDDDDDDDDDK........",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
        "................................",
    ]
    paint_grid(px, 0, 0, grid, pal)
    return px


def chroma_icon(src: Path, dest: Path, size: int = 64) -> None:
    im = Image.open(src).convert("RGBA")
    w, h = im.size
    pix = im.load()

    def dist(a, b) -> int:
        return abs(a[0] - b[0]) + abs(a[1] - b[1]) + abs(a[2] - b[2])

    visited = [[False] * w for _ in range(h)]
    q = deque()
    seeds = [(0, 0), (w - 1, 0), (0, h - 1), (w - 1, h - 1), (w // 2, 0), (0, h // 2)]
    for sx, sy in seeds:
        q.append((sx, sy))
        visited[sy][sx] = True
    bg = pix[2, 2]

    def is_bg(p) -> bool:
        r, g, b, a = p
        if a < 20:
            return True
        if r > 160 and b > 160 and g < 140:
            return True
        if dist(p, bg) < 70 and g < r and g < b + 40:
            return True
        return False

    while q:
        x, y = q.popleft()
        p = pix[x, y]
        if not is_bg(p):
            continue
        pix[x, y] = (0, 0, 0, 0)
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx]:
                visited[ny][nx] = True
                q.append((nx, ny))

    bbox = im.getbbox()
    if bbox:
        im = im.crop(bbox)
    # kwadrat z marginesem
    side = max(im.size)
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    ox = (side - im.size[0]) // 2
    oy = (side - im.size[1]) // 2
    canvas.paste(im, (ox, oy), im)
    canvas = canvas.resize((size, size), Image.Resampling.LANCZOS)
    canvas.save(dest)


def main() -> None:
    write_png(OUT / "klucz_papieza.png", scale2(make_key_32()))
    write_png(OUT / "skrzynka_papieza.png", scale2(make_chest_32(False)))
    write_png(OUT / "skrzynka_papieza_open.png", scale2(make_chest_32(True)))
    write_png(OUT / "skrzynka_wieko.png", scale2(make_wieko_32()))
    write_png(OUT / "papiez.png", scale2(make_pope_32()))
    write_png(OUT / "atlas.png", make_atlas_64())
    write_png(OUT / "particle.png", scale2(scale2(make_particle_8())))

    key_src = ASSETS_IN / "klucz-papieza-texture.png"
    chest_src = ASSETS_IN / "skrzynka-papieza-texture.png"
    pope_src = ASSETS_IN / "papiez-npc-texture.png"
    if key_src.exists():
        chroma_icon(key_src, OUT / "klucz_papieza_icon.png", 64)
    else:
        shutil.copyfile(OUT / "klucz_papieza.png", OUT / "klucz_papieza_icon.png")
    if chest_src.exists():
        chroma_icon(chest_src, OUT / "skrzynka_papieza_icon.png", 64)
    else:
        shutil.copyfile(OUT / "skrzynka_papieza.png", OUT / "skrzynka_papieza_icon.png")
    if pope_src.exists():
        chroma_icon(pope_src, OUT / "papiez_icon.png", 64)
    else:
        shutil.copyfile(OUT / "papiez.png", OUT / "papiez_icon.png")
    print("Tekstury zapisane w", OUT)


if __name__ == "__main__":
    main()
