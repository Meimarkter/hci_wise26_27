"""Builds the glass UI textures in public/ui/img from the AI-generated images in design/glass-src.

    pip install pillow numpy
    python tools/glass-textures.py

- Sheens: light on frosted glass -> pure white, brightness as transparency (times SHEEN_*).
- Orbs and app icon: the round glass shapes cut out of their black background; the icon also
  becomes public/favicon.png.
- Map (light, Apple-Maps-like): the walking route Uni -> Thai Lotus drawn along real streets.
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

# Route in pixels of design/glass-src/map.webp (1600 x 656): Uni bottom left -> along the main
# street below the park -> up and right -> Thai Lotus top right.
ROUTE = [(560, 528), (1010, 528), (1010, 328), (1184, 328), (1184, 150)]
ROUTE_MARGIN = 80  # map pixels kept around the route
BLUE = (0, 122, 255)  # Apple system blue, as on the panels
AMBER = (255, 159, 10)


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
    base = Image.fromarray((np.clip(a, 0, 1) * 255).round().astype(np.uint8), 'RGB')
    base = base.resize((base.width * S, base.height * S), Image.LANCZOS).convert('RGBA')
    pts = [(x * S, y * S) for x, y in ROUTE]

    def polyline(draw, width, color):
        draw.line(pts, fill=color, width=width, joint='curve')
        for x, y in pts:
            draw.ellipse([x - width / 2, y - width / 2, x + width / 2, y + width / 2], fill=color)

    # The card shows the map only ~0.4 m wide, so lines and dots are drawn thick.
    glow = Image.new('RGBA', base.size, (0, 0, 0, 0))
    polyline(ImageDraw.Draw(glow), 44 * S, BLUE + (80,))
    base = Image.alpha_composite(base, glow.filter(ImageFilter.GaussianBlur(14 * S)))
    # Soft shadow under the end points, so the white rings stand out on the light map.
    shadow = Image.new('RGBA', base.size, (0, 0, 0, 0))
    ds = ImageDraw.Draw(shadow)
    for x, y in (pts[0], pts[-1]):
        ds.ellipse([x - 32 * S, y - 29 * S, x + 32 * S, y + 35 * S], fill=(0, 0, 0, 70))
    base = Image.alpha_composite(base, shadow.filter(ImageFilter.GaussianBlur(4 * S)))
    line = Image.new('RGBA', base.size, (0, 0, 0, 0))
    d = ImageDraw.Draw(line)
    polyline(d, 22 * S, BLUE + (255,))
    polyline(d, 7 * S, (110, 180, 255, 255))
    for (x, y), fill in ((pts[0], BLUE), (pts[-1], AMBER)):  # start blue, goal amber
        for rad, col in ((30 * S, (255, 255, 255)), (21 * S, fill)):
            d.ellipse([x - rad, y - rad, x + rad, y + rad], fill=col + (255,))
    base = Image.alpha_composite(base, line).convert('RGB')
    # Crop around the route (aspect of the output) so it fills the small map.
    xs, ys = zip(*ROUTE)
    h = min(a.shape[0], max(ys) - min(ys) + 2 * ROUTE_MARGIN)
    w = min(a.shape[1], round(h * 1024 / 420))
    x0 = min(max((min(xs) + max(xs) - w) // 2, 0), a.shape[1] - w)
    y0 = min(max((min(ys) + max(ys) - h) // 2, 0), a.shape[0] - h)
    base = base.crop((x0 * S, y0 * S, (x0 + w) * S, (y0 + h) * S))
    save(base.resize((1024, 420), Image.LANCZOS), name, quality=84)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    sheen('sheen-card.webp', (116, 119, 811, 1032), (384, 504), 'glass-sheen-card.webp', SHEEN_CARD)
    sheen('sheen-wide.webp', (72, 92, 1932, 440), (768, 144), 'glass-sheen-wide.webp', SHEEN_WIDE)
    orb('orb-m.webp', 511.5, 511.5, 292.5, 'orb-m.webp', 0.92)
    orb('orb-t.webp', 511.5, 511.5, 316.5, 'orb-t.webp', 0.82)
    orb('icon-ontime.webp', 511.5, 511.5, 360.5, 'ontime-icon.webp', 1.0)
    icon = Image.open(OUT / 'ontime-icon.webp').convert('RGBA').resize((64, 64), Image.LANCZOS)
    icon.save(ROOT / 'public' / 'favicon.png', optimize=True)
    print('favicon.png              64x64')
    route_map('map-route.webp')
    photo = Image.open(SRC / 'place-thai-lotus.webp').convert('RGB').resize((384, 384), Image.LANCZOS)
    save(photo, 'place-thai-lotus.webp', quality=82)
