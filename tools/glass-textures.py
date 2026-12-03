"""Builds the glass UI textures in public/ui/img from the AI-generated images in design/glass-src.

    pip install pillow numpy
    python tools/glass-textures.py

- Sheens: light on frosted glass -> pure white, brightness as transparency (times SHEEN_*).
- Orbs: the glass spheres cut out of their black background.
- Map: the walking route Uni -> Thai Lotus drawn along real streets of the map image.
- Photo: resized.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = ROOT / 'design' / 'glass-src'
OUT = ROOT / 'public' / 'ui' / 'img'

# Strength of the light reflection on cards and on the narrow bars (0..1).
SHEEN_CARD = 0.3
SHEEN_WIDE = 0.35

# Route in pixels of design/glass-src/map.webp (1600 x 656): Uni bottom left -> Thai Lotus top right.
ROUTE = [(650, 610), (800, 610), (800, 328), (1264, 328), (1264, 210)]


def rgb(name):
    return np.asarray(Image.open(SRC / name).convert('RGB')).astype(np.float32) / 255


def lum(a):
    return 0.2126 * a[..., 0] + 0.7152 * a[..., 1] + 0.0722 * a[..., 2]


def save(img, name, lossless=False, quality=86):
    # exact=True keeps the colour under transparent pixels. Lossy WebP turns it
    # black otherwise, which shows up as dark fringes on the panels.
    if lossless:
        img.save(OUT / name, 'WEBP', lossless=True, exact=True, quality=100, method=6)
    else:
        img.save(OUT / name, 'WEBP', quality=quality, method=6, exact=True)
    print(f'{name:24} {img.size[0]}x{img.size[1]}  {(OUT / name).stat().st_size // 1024} KiB')


def sheen(src, box, size, name, strength):
    a = rgb(src)[box[1]:box[3], box[0]:box[2]]  # inside the glass plate, without its edge
    L = lum(a)
    lo, hi = np.percentile(L, 1), np.percentile(L, 99.7)
    out = np.ones(a.shape[:2] + (4,), np.float32)
    out[..., 3] = np.clip((L - lo) / (hi - lo), 0, 1) * strength
    img = Image.fromarray((out * 255).round().astype(np.uint8), 'RGBA').resize(size, Image.LANCZOS)
    save(img, name, lossless=True)


def orb(src, cx, cy, r, name, darken):
    a = rgb(src)
    h, w = a.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    alpha = np.clip(r + 0.5 - np.hypot(xx - cx, yy - cy), 0, 1)  # 1 px anti-aliased edge
    out = np.dstack([a * darken, alpha])  # darker: the white letter on top stays readable
    m = int(np.ceil(r)) + 2
    crop = out[int(cy) - m:int(cy) + m, int(cx) - m:int(cx) + m]
    img = Image.fromarray((crop * 255).round().astype(np.uint8), 'RGBA').resize((256, 256), Image.LANCZOS)
    save(img, name, quality=90)


def street_share(L, p, q, thr):
    (x0, y0), (x1, y1) = p, q
    n = int(max(abs(x1 - x0), abs(y1 - y0)))
    xs = np.linspace(x0, x1, n).round().astype(int)
    ys = np.linspace(y0, y1, n).round().astype(int)
    return float((L[ys, xs] > thr).mean())


def route_map(name):
    a = rgb('map.webp')
    L = lum(a)
    thr = np.percentile(L, 90) - 0.03  # streets are the brightest tenth of the map
    for p, q in zip(ROUTE, ROUTE[1:]):
        assert street_share(L, p, q, thr) > 0.9, f'route segment {p}->{q} leaves the streets'
    S = 2  # draw at double size, then scale down for smooth lines
    base = Image.fromarray((np.clip(a * 0.9, 0, 1) * 255).round().astype(np.uint8), 'RGB')
    base = base.resize((base.width * S, base.height * S), Image.LANCZOS).convert('RGBA')
    pts = [(x * S, y * S) for x, y in ROUTE]

    def polyline(draw, width, color):
        draw.line(pts, fill=color, width=width, joint='curve')
        for x, y in pts:
            draw.ellipse([x - width / 2, y - width / 2, x + width / 2, y + width / 2], fill=color)

    glow = Image.new('RGBA', base.size, (0, 0, 0, 0))
    polyline(ImageDraw.Draw(glow), 34 * S, (59, 130, 246, 150))
    base = Image.alpha_composite(base, glow.filter(ImageFilter.GaussianBlur(14 * S)))
    line = Image.new('RGBA', base.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(line)
    polyline(d, 11 * S, (96, 165, 250, 255))
    polyline(d, 4 * S, (219, 234, 254, 255))
    for (x, y), fill in ((pts[0], (59, 130, 246, 255)), (pts[-1], (251, 191, 36, 255))):  # start blue, goal amber
        for rad, col in ((17 * S, (255, 255, 255, 255)), (12 * S, fill)):
            d.ellipse([x - rad, y - rad, x + rad, y + rad], fill=col)
    base = Image.alpha_composite(base, line).convert('RGB')
    save(base.resize((1024, 420), Image.LANCZOS), name, quality=84)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    sheen('sheen-card.webp', (116, 119, 811, 1032), (384, 504), 'glass-sheen-card.webp', SHEEN_CARD)
    sheen('sheen-wide.webp', (72, 92, 1932, 440), (768, 144), 'glass-sheen-wide.webp', SHEEN_WIDE)
    orb('orb-m.webp', 511.5, 511.5, 292.5, 'orb-m.webp', 0.92)
    orb('orb-t.webp', 511.5, 511.5, 316.5, 'orb-t.webp', 0.82)
    route_map('map-route.webp')
    photo = Image.open(SRC / 'place-thai-lotus.webp').convert('RGB').resize((384, 384), Image.LANCZOS)
    save(photo, 'place-thai-lotus.webp', quality=82)
