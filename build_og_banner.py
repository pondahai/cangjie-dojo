#!/usr/bin/env python3
"""
Composite a 1200x630 8-bit retro pixel-art social share banner (og-banner.png):
- Left: Chu Bong-Foo portrait downsampled to authentic chunky 64x64 8-bit quantized pixel art
- Right: Authentic 24x24 '倉' (OIAR) and '頡' (GRMBC) generated LIVE from SCG.EXE (INT 60H)
"""
import os
import sys
from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.abspath("./cbflabs-font-archeology/demo/python"))
from scg_render import MingzhuSCG

PORTRAIT_SRC = r"C:\Users\USER\.gemini\antigravity-cli\brain\3544a3bf-2f77-482a-89a5-161ec49ff227\chu_bong_foo_pixel_portrait_1798447901743.jpg"
SCG_EXE = os.path.abspath("./cangjie-dojo/libmingzhu/SCG.EXE")
OUT_PATH = os.path.abspath("./cangjie-dojo/og-banner.png")

W, H = 1200, 630
BG = (11, 17, 32)       # #0b1120 deep 8-bit navy
CYAN = (56, 189, 248)   # #38bdf8
CYAN_DK = (14, 116, 144)
GOLD = (251, 191, 36)   # #fbbf24
CREAM = (254, 249, 195) # #fef9c3
WHITE = (248, 250, 252)
SLATE = (148, 163, 184)


def make_8bit_portrait(src_path: str, low_res: int = 64, out_size: int = 448) -> Image.Image:
    im = Image.open(src_path).convert("RGB")
    # Center-crop square
    w, h = im.size
    side = min(w, h)
    im = im.crop(((w - side) // 2, (h - side) // 2, (w + side) // 2, (h + side) // 2))
    # Downscale to authentic low-res 64x64 pixel grid
    small = im.resize((low_res, low_res), Image.Resampling.BILINEAR)
    # Quantize to crisp 16-color 8-bit retro palette with Floyd-Steinberg dithering
    quant = small.quantize(colors=16, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).convert("RGB")
    # Snap near-background dark navy pixels cleanly to exact BG
    px = quant.load()
    for y in range(low_res):
        for x in range(low_res):
            r, g, b = px[x, y]
            if r < 24 and g < 32 and b < 56:
                px[x, y] = BG
    # Nearest-neighbor upscale for razor-sharp chunky 8-bit pixels
    return quant.resize((out_size, out_size), Image.Resampling.NEAREST)


def draw_scg_glyph(canvas: Image.Image, scg: MingzhuSCG, code: str, x0: int, y0: int, scale: int, fg, shadow):
    res = scg.render_cangjie(code, size_mode=3)
    w, h, grid = res
    draw = ImageDraw.Draw(canvas)
    # 8-bit chunky drop shadow (1 pixel block down-right)
    for py in range(h):
        for px in range(w):
            if grid[py][px]:
                sx = x0 + (px + 1) * scale
                sy = y0 + (py + 1) * scale
                draw.rectangle([sx, sy, sx + scale - 1, sy + scale - 1], fill=shadow)
    # Main crisp 8-bit glyph pixels
    for py in range(h):
        for px in range(w):
            if grid[py][px]:
                gx = x0 + px * scale
                gy = y0 + py * scale
                draw.rectangle([gx, gy, gx + scale - 1, gy + scale - 1], fill=fg)


def main():
    canvas = Image.new("RGB", (W, H), BG)
    draw = ImageDraw.Draw(canvas)

    # Subtle 8-bit pixel dot-matrix grid in background
    for y in range(0, H, 16):
        for x in range(0, W, 16):
            draw.point((x, y), fill=(22, 34, 58))

    # Crisp 8-bit double border frame (no rounded anti-aliased corners!)
    draw.rectangle([16, 16, W - 17, H - 17], outline=CYAN_DK, width=4)
    draw.rectangle([28, 28, W - 29, H - 29], outline=(30, 58, 95), width=2)
    # Gold 8-bit corner pixels
    for cx, cy in [(16, 16), (W - 28, 16), (16, H - 28), (W - 28, H - 28)]:
        draw.rectangle([cx, cy, cx + 12, cy + 12], fill=GOLD)

    # Left: 8-bit Chu Bong-Foo portrait inside crisp pixel frame
    portrait = make_8bit_portrait(PORTRAIT_SRC, low_res=64, out_size=448)
    px0, py0 = 64, 91
    draw.rectangle([px0 - 8, py0 - 8, px0 + 448 + 7, py0 + 448 + 7], fill=(15, 23, 42), outline=CYAN, width=4)
    canvas.paste(portrait, (px0, py0))

    # Vertical 8-bit pixel divider
    for y in range(84, H - 84, 16):
        draw.rectangle([552, y, 555, y + 7], fill=(51, 65, 85))

    # Right: Authentic SCG.EXE 24x24 '倉' (OIAR) & '頡' (GRMBC) at 10x scale (240x240 each!)
    scg = MingzhuSCG(SCG_EXE)
    draw_scg_glyph(canvas, scg, "OIAR", x0=592, y0=148, scale=10, fg=WHITE, shadow=CYAN_DK)
    draw_scg_glyph(canvas, scg, "GRMBC", x0=878, y0=148, scale=10, fg=CREAM, shadow=(146, 64, 14))

    # Retro 8-bit pixel label bar underneath
    try:
        font_lg = ImageFont.truetype(r"C:\Windows\Fonts\consolab.ttf", 26)
        font_sm = ImageFont.truetype(r"C:\Windows\Fonts\consola.ttf", 18)
    except Exception:
        font_lg = ImageFont.load_default()
        font_sm = ImageFont.load_default()

    # Tag pill: CANGJIE DOJO
    draw.rectangle([596, 434, 1126, 482], fill=(15, 23, 42), outline=CYAN, width=3)
    draw.text((624, 446), "CANGJIE DOJO  //  SCG.EXE 83KB", fill=CYAN, font=font_lg)

    # Authentic Cangjie codes + retro tagline
    draw.text((600, 502), "OIAR [55 2E 01 CB 6F 0D ...]  +  GRMBC", fill=GOLD, font=font_sm)
    draw.text((600, 532), "100% REAL-TIME 8086 DYNAMIC FONT ENGINE", fill=SLATE, font=font_sm)

    # Subtle 8-bit scanlines every 4px for authentic CRT vibe (very gentle)
    px_all = canvas.load()
    for y in range(0, H, 4):
        for x in range(W):
            r, g, b = px_all[x, y]
            px_all[x, y] = (int(r * 0.92), int(g * 0.92), int(b * 0.92))

    canvas.save(OUT_PATH)
    print(f"Saved 8-bit OG banner: {OUT_PATH} ({os.path.getsize(OUT_PATH):,d} bytes)")


if __name__ == "__main__":
    main()
