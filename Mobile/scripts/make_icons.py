"""Health Saathi app icons: brand gradient (indigo -> blue -> cyan), white heart, plus inside.

Regenerates every image in assets/ that app.json uses. Needs Python with Pillow (pip install pillow).
Run from Mobile/:  python scripts/make_icons.py assets
A side-by-side check image is written next to the folder (icon-preview.png); delete it afterwards.
"""
import math
import sys
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(sys.argv[1] if len(sys.argv) > 1 else "assets")
SS = 4  # supersampling for smooth edges
STOPS = [(0x4F, 0x46, 0xE5), (0x25, 0x63, 0xEB), (0x08, 0x91, 0xB2)]


def gradient(size):
    """Diagonal gradient, top-left indigo to bottom-right cyan."""
    small = 256
    img = Image.new("RGB", (small, small))
    px = img.load()
    for y in range(small):
        for x in range(small):
            t = (x + y) / (2 * (small - 1))
            seg = 0 if t < 0.5 else 1
            local = (t - 0.5 * seg) / 0.5
            a, b = STOPS[seg], STOPS[seg + 1]
            px[x, y] = tuple(round(a[i] + (b[i] - a[i]) * local) for i in range(3))
    return img.resize((size, size), Image.BICUBIC)


def heart_points(cx, cy, width):
    pts = []
    for i in range(720):
        t = 2 * math.pi * i / 720
        x = 16 * math.sin(t) ** 3
        y = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((x, -y))
    xs = [p[0] for p in pts]
    ys = [p[1] for p in pts]
    scale = width / (max(xs) - min(xs))
    mid_y = (max(ys) + min(ys)) / 2
    return [(cx + x * scale, cy + (y - mid_y) * scale) for x, y in pts]


def mark_mask(size, width_ratio, cut_plus=True):
    """'L' mask: heart = 255; the plus inside is cut out (0) when cut_plus."""
    big = size * SS
    mask = Image.new("L", (big, big), 0)
    d = ImageDraw.Draw(mask)
    w = big * width_ratio
    cx, cy = big / 2, big / 2
    d.polygon(heart_points(cx, cy, w), fill=255)
    if cut_plus:
        arm = w * 0.32  # plus length
        thick = w * 0.11
        py = cy + w * 0.02  # the heart's visual centre sits a little high
        r = thick / 2
        d.rounded_rectangle([cx - arm / 2, py - thick / 2, cx + arm / 2, py + thick / 2], radius=r, fill=0)
        d.rounded_rectangle([cx - thick / 2, py - arm / 2, cx + thick / 2, py + arm / 2], radius=r, fill=0)
    return mask.resize((size, size), Image.LANCZOS)


def white_on(mask):
    img = Image.new("RGBA", mask.size, (255, 255, 255, 0))
    img.putalpha(mask)
    return img


def full_icon(size, width_ratio):
    """Gradient square with the white heart; the plus shows the gradient through it."""
    bg = gradient(size).convert("RGBA")
    bg.alpha_composite(white_on(mark_mask(size, width_ratio)))
    return bg


OUT.mkdir(parents=True, exist_ok=True)
full_icon(1024, 0.56).convert("RGB").save(OUT / "icon.png", optimize=True)
full_icon(48, 0.62).save(OUT / "favicon.png", optimize=True)
gradient(512).save(OUT / "android-icon-background.png", optimize=True)
# Adaptive icons crop to the middle ~66%, so the mark stays well inside it.
white_on(mark_mask(512, 0.40)).save(OUT / "android-icon-foreground.png", optimize=True)
white_on(mark_mask(432, 0.40)).save(OUT / "android-icon-monochrome.png", optimize=True)
# Splash: shown on the indigo background from app.json.
white_on(mark_mask(1024, 0.70)).save(OUT / "splash-icon.png", optimize=True)
# Preview of everything for checking.
prev = Image.new("RGBA", (1024 + 512 + 60, 1024), (241, 245, 249, 255))
prev.alpha_composite(full_icon(1024, 0.56), (0, 0))
fg = Image.new("RGBA", (512, 512))
fg.alpha_composite(gradient(512).convert("RGBA"))
fg.alpha_composite(white_on(mark_mask(512, 0.40)))
circle = Image.new("L", (512, 512), 0)
ImageDraw.Draw(circle).ellipse([0, 0, 511, 511], fill=255)
fg.putalpha(circle)
prev.alpha_composite(fg, (1024 + 30, 40))
splash = Image.new("RGBA", (512, 512), (0x4F, 0x46, 0xE5, 255))
splash.alpha_composite(white_on(mark_mask(1024, 0.70)).resize((256, 256), Image.LANCZOS), (128, 128))
prev.alpha_composite(splash, (1024 + 30, 512 - 20 + 40))
prev.convert("RGB").save(OUT.parent / "icon-preview.png")
print("done")
