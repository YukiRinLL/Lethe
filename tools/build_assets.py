"""Build blue-toned transparent PNG cutouts + web backgrounds for the Lethe site."""
import os, math, random
from collections import deque
from PIL import Image, ImageDraw, ImageFilter, ImageOps, ImageChops
import numpy as np

ROOT = r'C:\Users\CLUO28\Desktop\Lethe'
SRC = os.path.join(ROOT, 'source')
ASSETS = os.path.join(ROOT, 'assets')
BG = os.path.join(ASSETS, 'bg')
CUT = os.path.join(ASSETS, 'cutouts')
os.makedirs(BG, exist_ok=True)
os.makedirs(CUT, exist_ok=True)

LANCZOS = Image.Resampling.LANCZOS
random.seed(11)

ICE = (214, 232, 255)
AZURE = (92, 148, 255)
NAVY = (5, 10, 28)
DEEP = (10, 24, 62)


# ---------------------------------------------------------------- helpers
def hexarr(im):
    return np.asarray(im.convert('RGBA')).astype(np.float32)


def save_rgba(arr, path):
    Image.fromarray(np.clip(arr, 0, 255).astype('uint8'), 'RGBA').save(path, optimize=True)


def glow_from_alpha(alpha_img, color, radius, strength=1.0):
    g = alpha_img.filter(ImageFilter.GaussianBlur(radius))
    a = np.asarray(g).astype(np.float32) * strength
    out = np.zeros(a.shape + (4,), np.float32)
    out[..., 0] = color[0]; out[..., 1] = color[1]; out[..., 2] = color[2]
    out[..., 3] = np.clip(a, 0, 255)
    return Image.fromarray(out.astype('uint8'), 'RGBA')


def largest_components(mask, keep=1):
    h, w = mask.shape
    visited = np.zeros_like(mask, dtype=bool)
    comps = []
    for y in range(h):
        for x in range(w):
            if mask[y, x] and not visited[y, x]:
                q = deque([(y, x)])
                visited[y, x] = True
                pts = []
                while q:
                    cy, cx = q.popleft()
                    pts.append((cy, cx))
                    for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1)):
                        ny, nx = cy + dy, cx + dx
                        if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not visited[ny, nx]:
                            visited[ny, nx] = True
                            q.append((ny, nx))
                comps.append(pts)
    comps.sort(key=len, reverse=True)
    out = np.zeros_like(mask, dtype=bool)
    for pts in comps[:keep]:
        for y, x in pts:
            out[y, x] = True
    return out


def fill_holes(mask, iters=2):
    m = Image.fromarray((mask * 255).astype('uint8'))
    for _ in range(iters):
        m = m.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))
    return np.asarray(m) > 127


def ramp(arr, stops):
    xs = [s[0] for s in stops]
    out = np.zeros(arr.shape + (3,), np.float32)
    for c in range(3):
        out[..., c] = np.interp(arr, xs, [s[1][c] for s in stops])
    return out


# ---------------------------------------------------------------- backgrounds
BG_MAP = {
    'river.jpg': 'b3d1a2f43561b93b985091c6129781f3.jpg',
    'rain_city.jpg': '4262ab09204abeeed3670acfe8cd36c7.jpg',
    'sea_cat.jpg': '05ee7a6a2113bea235c09084bf841dc5.jpg',
    'jelly_bg.jpg': 'b227d30645e1362385a6ae25b740bf55.jpg',
    'star_bg.jpg': '1ff01b9aac570ce2775af46120c07c45.jpg',
    'nebula.jpg': '2444d265d59b71b8f98740aaa193b34c.jpg',
    'bridge.jpg': '9da09b07066ef6a95ec8437f7e578a4f.jpg',
    'city.jpg': 'e3a28109efac6f3e64f7c916f4a691ce.jpg',
    'cat_halo.jpg': '85fd7f2b24dc17e395f445e870cb6d60.jpg',
    'hand.jpg': 'dd9da7ade349e39862b4477e360d5e25.jpg',
    'crt.jpg': 'Image_1797406433064_969.jpg',
    'car.jpg': 'b74976963f9a5b643ac45d60d064295c.jpg',
    'choker.jpg': 'Image_1797406419793_849.jpg',
    'moon_src.jpg': '06db52fd03086fead850fd6374d70d45.jpg',
    'history.jpg': 'Screenshot_2026-12-16-15-38-48-89_9d26c6446fd7bb8e41d99b6262b17def.jpg',
    'catsky.jpg': '1fc9ab0a69f9b2c714133e99f2b1e3ac.jpg',
    'dive.jpg': 'Image_1797406403961_668.jpg',
}

for out_name, src_name in BG_MAP.items():
    p = os.path.join(SRC, src_name)
    if not os.path.exists(p):
        print('MISSING', src_name)
        continue
    im = Image.open(p).convert('RGB')
    mx = 1600
    if max(im.size) > mx:
        sc = mx / max(im.size)
        im = im.resize((round(im.width * sc), round(im.height * sc)), LANCZOS)
    im.save(os.path.join(BG, out_name), quality=84, optimize=True, progressive=True)
    print('bg', out_name, im.size)


# ---------------------------------------------------------------- moon disc
moon_src = Image.open(os.path.join(SRC, BG_MAP['moon_src.jpg'])).convert('L')
w, h = moon_src.size
patch = moon_src.crop((int(w * 0.38), int(h * 0.22), int(w * 0.98), int(h * 0.82)))
patch = ImageOps.autocontrast(patch).resize((960, 960), LANCZOS)
g = np.asarray(patch).astype(np.float32) / 255.0
g = np.clip((g - 0.05) * 1.18, 0, 1)
rgb = ramp(g, [(0.0, (8, 16, 44)), (0.35, (38, 72, 160)), (0.65, (118, 162, 246)),
               (0.86, (196, 222, 255)), (1.0, (246, 251, 255))])
yy, xx = np.mgrid[0:960, 0:960].astype(np.float32)
rr = np.sqrt((xx - 480) ** 2 + (yy - 480) ** 2)
alpha = np.clip((466 - rr) / 6.0, 0, 1)
alpha *= 0.96
out = np.dstack([rgb, alpha * 255])
save_rgba(out, os.path.join(CUT, 'moon.png'))
print('cut moon.png')

# crescent moon (glowing)
S = 2
N = 512 * S
m = Image.new('L', (N, N), 0)
d = ImageDraw.Draw(m)
d.ellipse((N * 0.14, N * 0.10, N * 0.86, N * 0.82), fill=255)
d.ellipse((N * 0.30, N * 0.02, N * 1.02, N * 0.72), fill=0)
m = m.filter(ImageFilter.GaussianBlur(N * 0.006))
g1 = m.filter(ImageFilter.GaussianBlur(N * 0.03))
g2 = m.filter(ImageFilter.GaussianBlur(N * 0.09))
core = m.resize((512, 512), LANCZOS)
halo1 = g1.resize((512, 512), LANCZOS)
halo2 = g2.resize((512, 512), LANCZOS)
base = Image.new('RGBA', (512, 512), (0, 0, 0, 0))
base = Image.alpha_composite(base, glow_from_alpha(halo2, (60, 120, 255), 10, 0.75))
base = Image.alpha_composite(base, glow_from_alpha(halo1, (150, 198, 255), 4, 0.9))
c = np.zeros((512, 512, 4), np.float32)
c[..., 0] = 236; c[..., 1] = 245; c[..., 2] = 255
c[..., 3] = np.asarray(core).astype(np.float32) * 1.1
base = Image.alpha_composite(base, Image.fromarray(np.clip(c, 0, 255).astype('uint8'), 'RGBA'))
base.save(os.path.join(CUT, 'crescent.png'), optimize=True)
print('cut crescent.png')


# ---------------------------------------------------------------- glowing star
def make_star(name, size=512, fill=(246, 250, 255), halo=(70, 130, 255)):
    S = 3
    W = size * S
    m = Image.new('L', (W, W), 0)
    d = ImageDraw.Draw(m)
    cx = cy = W / 2
    R = W * 0.33
    r = R * 0.43
    pts = []
    for i in range(10):
        ang = -math.pi / 2 + i * math.pi / 5
        rad = R if i % 2 == 0 else r
        pts.append((cx + math.cos(ang) * rad, cy + math.sin(ang) * rad))
    d.polygon(pts, fill=255)
    core = m.filter(ImageFilter.GaussianBlur(W * 0.004)).resize((size, size), LANCZOS)
    g1 = m.filter(ImageFilter.GaussianBlur(W * 0.025)).resize((size, size), LANCZOS)
    g2 = m.filter(ImageFilter.GaussianBlur(W * 0.10)).resize((size, size), LANCZOS)
    base = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    base = Image.alpha_composite(base, glow_from_alpha(g2, halo, 6, 0.8))
    base = Image.alpha_composite(base, glow_from_alpha(g1, (150, 196, 255), 3, 0.95))
    c = np.zeros((size, size, 4), np.float32)
    c[..., 0], c[..., 1], c[..., 2] = fill
    c[..., 3] = np.asarray(core).astype(np.float32) * 1.15
    base = Image.alpha_composite(base, Image.fromarray(np.clip(c, 0, 255).astype('uint8'), 'RGBA'))
    base.save(os.path.join(CUT, name), optimize=True)


make_star('star.png', 512)
make_star('star_small.png', 160)
print('cut star.png / star_small.png')


# ---------------------------------------------------------------- butterfly extraction
bf_src = Image.open(os.path.join(SRC, BG_MAP['rain_city.jpg'])).convert('RGB')
w, h = bf_src.size
region = bf_src.crop((int(w * 0.15), int(h * 0.22), int(w * 0.85), int(h * 0.70)))
rw = 420
rh = int(region.height * rw / region.width)
small = region.resize((rw, rh), LANCZOS)
arr = np.asarray(small).astype(np.float32) / 255.0
lum = 0.2126 * arr[..., 0] + 0.7152 * arr[..., 1] + 0.0722 * arr[..., 2]
# butterfly is bright + cyan (blue & green high, red lower)
cyanish = (arr[..., 2] + arr[..., 1]) * 0.5 - arr[..., 0] * 0.55
mask0 = (lum > 0.52) | ((lum > 0.36) & (cyanish > 0.30))
m = Image.fromarray((mask0 * 255).astype('uint8'))
m = m.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.MinFilter(5))
mask1 = np.asarray(m) > 127
# keep components in central band
mask1[:, :int(rw * 0.02)] = False
mask1[:, int(rw * 0.98):] = False
comp = largest_components(mask1, keep=1)
comp = fill_holes(comp, 2)
# grow gently into dimmer wing edges (restricted to the main component neighbourhood)
grow = Image.fromarray((comp * 255).astype('uint8')).filter(ImageFilter.MaxFilter(5))
comp2 = (np.asarray(grow) > 127) & ((lum > 0.24) | (cyanish > 0.20))
comp = fill_holes(comp, 1)
fullmask = comp | fill_holes(comp2, 1)
fullmask = largest_components(fill_holes(fullmask, 2), keep=1)
alpha_small = Image.fromarray((fullmask * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(0.8))
alpha = alpha_small.resize(region.size, LANCZOS)
# crop bbox
am = np.asarray(alpha)
ys, xs = np.where(am > 24)
if len(xs) > 0:
    pad = 12
    x0, x1 = max(xs.min() - pad, 0), min(xs.max() + pad, region.width)
    y0, y1 = max(ys.min() - pad, 0), min(ys.max() + pad, region.height)
    region_c = region.crop((x0, y0, x1, y1))
    alpha_c = alpha.crop((x0, y0, x1, y1))
    # brighten / colour-grade butterfly into ice-blue
    ra = np.asarray(region_c).astype(np.float32) / 255.0
    ra = np.clip(ra * 1.12 + 0.03, 0, 1)
    rgbc = ramp(0.2126 * ra[..., 0] + 0.7152 * ra[..., 1] + 0.0722 * ra[..., 2],
                [(0.0, (10, 20, 52)), (0.35, (58, 104, 214)), (0.7, (156, 196, 255)),
                 (1.0, (246, 251, 255))])
    out = np.dstack([rgbc, np.asarray(alpha_c).astype(np.float32)])
    bf_img = Image.fromarray(np.clip(out, 0, 255).astype('uint8'), 'RGBA')
    side = 900
    sc = min(side / bf_img.width, side / bf_img.height)
    bf_img = bf_img.resize((max(1, round(bf_img.width * sc)), max(1, round(bf_img.height * sc))), LANCZOS)
    bf_img.save(os.path.join(CUT, 'butterfly.png'), optimize=True)
    print('cut butterfly.png', bf_img.size)


# ---------------------------------------------------------------- clean open-source game-icons SVGs
import re
ICON_DIR = os.path.join(ASSETS, 'icons')
for fn in sorted(os.listdir(ICON_DIR)):
    if not fn.endswith('.svg'):
        continue
    fp = os.path.join(ICON_DIR, fn)
    s = open(fp, 'r', encoding='utf-8').read()
    if 'data-clean="1"' in s:
        continue
    s = re.sub(r'<path[^>]*d="M0 0h512v512H0z"[^>]*/?>', '', s)
    s = re.sub(r'<path[^>]*fill="#000"[^>]*/>', '', s)
    s = s.replace('fill="#fff"', 'fill="#dceaff"')
    s = s.replace('<svg ', '<svg data-clean="1" ', 1)
    open(fp, 'w', encoding='utf-8').write(s)
print('icons cleaned')


# ---------------------------------------------------------------- jellyfish (procedural)
def make_jelly(name, w=520, h=900, seed=1, tintr=1.0):
    rnd = random.Random(seed)
    S = 2
    W, H = w * S, h * S
    tent = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    dt = ImageDraw.Draw(tent)
    # oral arms: translucent ribbons
    for k in range(4):
        x0 = W * 0.5 + (k - 1.5) * W * 0.085
        length = H * (0.56 + rnd.uniform(-0.04, 0.06))
        amp = W * 0.05 * (1 if k % 2 else -1)
        ph = rnd.uniform(0, 6.28)
        pts = []
        for i in range(41):
            t = i / 40
            y = H * 0.35 + t * length
            x = x0 + math.sin(t * 5.5 + ph + k) * amp * (0.35 + t * 1.25) + (k - 1.5) * W * 0.03 * t
            pts.append((x, y))
        for width, alpha in ((int(W * 0.055), 40), (int(W * 0.022), 76), (int(W * 0.007), 150)):
            dt.line(pts, fill=(int(150 * tintr), 200, 255, alpha), width=width, joint='curve')
    # thin tentacles
    for k in range(10):
        x0 = W * 0.5 + (k - 4.5) * W * 0.044
        length = H * (0.46 + rnd.uniform(0, 0.2))
        amp = W * rnd.uniform(0.03, 0.07)
        ph = rnd.uniform(0, 6.28)
        f = rnd.uniform(5, 9)
        pts = []
        for i in range(49):
            t = i / 48
            y = H * 0.33 + t * length
            x = x0 + math.sin(t * f + ph) * amp * (0.2 + t) + (k - 4.5) * W * 0.045 * t
            pts.append((x, y))
        dt.line(pts, fill=(int(180 * tintr), 222, 255, 105), width=max(2, int(W * 0.0055)), joint='curve')

    body = Image.new('L', (W, H), 0)
    db = ImageDraw.Draw(body)
    bx0, by0, bx1, by1 = W * 0.15, H * 0.09, W * 0.85, H * 0.37
    db.ellipse((bx0, by0, bx1, by1), fill=255)
    db.rectangle((0, H * 0.275, W, H), fill=0)
    for k in range(7):
        fx = bx0 + (bx1 - bx0) * (k + 0.5) / 7
        fy = H * 0.275
        r = W * 0.055
        db.ellipse((fx - r, fy - r * 0.8, fx + r, fy + r * 0.8), fill=255)
    # hollow underside of the bell
    db.ellipse((bx0 + W * 0.10, H * 0.225, bx1 - W * 0.10, H * 0.325), fill=0)
    body = body.filter(ImageFilter.GaussianBlur(1.4 * S))
    body_np = np.asarray(body).astype(np.float32) / 255.0

    ridges = Image.new('L', (W, H), 0)
    dr = ImageDraw.Draw(ridges)
    cx, cy = W * 0.5, H * 0.24
    rx, ry = (bx1 - bx0) * 0.48, (by1 - by0) * 0.50
    for k in range(11):
        ang = math.pi * (0.16 + 0.68 * k / 10)
        x2 = cx + math.cos(ang) * rx
        y2 = cy - math.sin(ang) * ry + H * 0.075
        dr.line((cx + (x2 - cx) * 0.12, cy - H * 0.06, x2, y2), fill=115, width=int(2.4 * S))
    ridges = ridges.filter(ImageFilter.GaussianBlur(1.3 * S))
    ridge_np = np.asarray(ridges).astype(np.float32) / 255.0 * body_np

    yy = np.linspace(0, 1, H, dtype=np.float32)[:, None]
    fall = np.clip(1 - (yy - 0.06) / 0.42, 0, 1)
    arrb = np.zeros((H, W, 4), np.float32)
    arrb[..., 0] = 120 + 110 * fall
    arrb[..., 1] = 178 + 62 * fall
    arrb[..., 2] = 255
    arrb[..., 0] += ridge_np * 130
    arrb[..., 1] += ridge_np * 70
    arrb[..., 2] += ridge_np * 15
    arrb[..., 3] = np.clip(body_np * 190 + ridge_np * 70, 0, 255)
    body_img = Image.fromarray(np.clip(arrb, 0, 255).astype('uint8'), 'RGBA')

    combined = ImageChops.lighter(body, ImageChops.lighter(tent.split()[3], ridges))
    glow = combined.filter(ImageFilter.GaussianBlur(W * 0.035))
    base = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    base = Image.alpha_composite(base, glow_from_alpha(glow, (60, 122, 255), 2, 0.9))
    base = Image.alpha_composite(base, tent)
    base = Image.alpha_composite(base, body_img)
    out = base.resize((w, h), LANCZOS)
    out.save(os.path.join(CUT, name), optimize=True)
    print('cut', name)


make_jelly('jelly1.png', 520, 900, seed=3)
make_jelly('jelly2.png', 440, 820, seed=8, tintr=0.95)
make_jelly('jelly3.png', 320, 640, seed=15, tintr=1.05)


# ---------------------------------------------------------------- gothic moth
def moth(name, glowing=False, size=640):
    S = 2
    N = size * S
    mask = Image.new('L', (N, N), 0)
    d = ImageDraw.Draw(mask)

    def P(pts):
        return [(x * N, y * N) for x, y in pts]

    def mirror(pts):
        return [(1 - x, y) for x, y in pts]

    fore = [(0.52, 0.34), (0.66, 0.16), (0.78, 0.07), (0.90, 0.09), (0.975, 0.19),
            (0.955, 0.31), (0.86, 0.41), (0.74, 0.47), (0.62, 0.47), (0.53, 0.45)]
    hind = [(0.53, 0.46), (0.66, 0.50), (0.80, 0.55), (0.895, 0.64), (0.90, 0.75),
            (0.84, 0.84), (0.795, 0.955), (0.745, 0.82), (0.66, 0.74), (0.57, 0.66), (0.53, 0.58)]
    for w_pts in (fore, hind):
        d.polygon(P(w_pts), fill=255)
        d.polygon(P(mirror(w_pts)), fill=255)
    # body & head
    d.ellipse(P([(0.475, 0.29), (0.525, 0.75)]), fill=255)
    d.ellipse(P([(0.465, 0.255), (0.535, 0.335)]), fill=255)
    # feathery antennae
    for sgn in (-1, 1):
        for k in range(10):
            t = k / 9
            ax = 0.5 + sgn * (0.02 + 0.115 * t)
            ay = 0.27 - 0.20 * (t ** 0.8)
            ex = ax + sgn * (0.03 + 0.02 * t)
            ey = ay - 0.035
            d.line(P([(ax, ay), (ex, ey)]), fill=255, width=int(N * 0.012))
        d.line(P([(0.5, 0.28), (0.5 + sgn * 0.135, 0.065)]), fill=255, width=int(N * 0.016))

    if glowing:
        # erase decorative eye-spots / moon cut-outs
        for cx, cy, r in [(0.79, 0.26, 0.052), (0.77, 0.66, 0.040)]:
            for mx in (cx, 1 - cx):
                d.ellipse(P([(mx - r, cy - r), (mx + r, cy + r)]), fill=0)
        for cx, cy, r in [(0.79, 0.26, 0.028), (0.77, 0.66, 0.020)]:
            for mx in (cx, 1 - cx):
                d.ellipse(P([(mx - r, cy - r), (mx + r, cy + r)]), fill=150)
        # scalloped edge dots
        for cx, cy in [(0.88, 0.22), (0.92, 0.31), (0.70, 0.14), (0.60, 0.24), (0.84, 0.72), (0.70, 0.62)]:
            for mx in (cx, 1 - cx):
                d.ellipse(P([(mx - 0.013, cy - 0.013), (mx + 0.013, cy + 0.013)]), fill=90)

    mask = mask.filter(ImageFilter.GaussianBlur(N * 0.002))
    core = mask.resize((size, size), LANCZOS)
    base = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    if glowing:
        g1 = mask.filter(ImageFilter.GaussianBlur(N * 0.025)).resize((size, size), LANCZOS)
        g2 = mask.filter(ImageFilter.GaussianBlur(N * 0.07)).resize((size, size), LANCZOS)
        base = Image.alpha_composite(base, glow_from_alpha(g2, (56, 118, 255), 4, 0.85))
        base = Image.alpha_composite(base, glow_from_alpha(g1, (140, 190, 255), 3, 0.9))
        c = np.zeros((size, size, 4), np.float32)
        c[..., 0] = 188; c[..., 1] = 220; c[..., 2] = 255
        c[..., 3] = np.asarray(core).astype(np.float32) * 1.05
        base = Image.alpha_composite(base, Image.fromarray(np.clip(c, 0, 255).astype('uint8'), 'RGBA'))
    else:
        g1 = mask.filter(ImageFilter.GaussianBlur(N * 0.018))
        base = Image.alpha_composite(base, glow_from_alpha(g1.resize((size, size), LANCZOS), (60, 110, 230), 2, 0.55))
        c = np.zeros((size, size, 4), np.float32)
        c[..., 0] = 4; c[..., 1] = 9; c[..., 2] = 24
        c[..., 3] = np.asarray(core).astype(np.float32) * 1.05
        base = Image.alpha_composite(base, Image.fromarray(np.clip(c, 0, 255).astype('uint8'), 'RGBA'))
    base.save(os.path.join(CUT, name), optimize=True)
    print('cut', name)


moth('moth_dark.png', glowing=False)
moth('moth_glow.png', glowing=True)


# ---------------------------------------------------------------- ornate key
def make_key():
    w, h = 220, 660
    S = 3
    W, H = w * S, h * S
    m = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(m)
    cx = W * 0.5
    # bow rings
    d.ellipse((cx - 78 * S, 14 * S, cx + 78 * S, 170 * S), outline=255, width=16 * S)
    for ox, oy in [(0, -34), (0, 34), (-34, 0), (34, 0)]:
        d.ellipse((cx + (ox - 22) * S, (92 + oy - 22) * S, cx + (ox + 22) * S, (92 + oy + 22) * S),
                  outline=255, width=9 * S)
    d.polygon([(cx, 72 * S), (cx + 18 * S, 92 * S), (cx, 112 * S), (cx - 18 * S, 92 * S)], fill=255)
    # collars
    d.rounded_rectangle((cx - 30 * S, 168 * S, cx + 30 * S, 196 * S), radius=6 * S, fill=255)
    d.rounded_rectangle((cx - 20 * S, 196 * S, cx + 20 * S, 222 * S), radius=5 * S, fill=255)
    # shaft
    d.rectangle((cx - 8 * S, 222 * S, cx + 8 * S, 636 * S), fill=255)
    d.rectangle((cx - 13 * S, 560 * S, cx + 13 * S, 578 * S), fill=255)
    # bit / wards
    d.polygon([(cx + 8 * S, 480 * S), (cx + 74 * S, 480 * S), (cx + 74 * S, 506 * S),
               (cx + 54 * S, 506 * S), (cx + 54 * S, 524 * S), (cx + 38 * S, 524 * S),
               (cx + 38 * S, 540 * S), (cx + 8 * S, 540 * S)], fill=255)
    d.polygon([(cx + 8 * S, 556 * S), (cx + 60 * S, 556 * S), (cx + 60 * S, 580 * S),
               (cx + 44 * S, 580 * S), (cx + 44 * S, 596 * S), (cx + 8 * S, 596 * S)], fill=255)
    core = m.filter(ImageFilter.GaussianBlur(0.8 * S)).resize((w, h), LANCZOS)
    g = m.filter(ImageFilter.GaussianBlur(8 * S)).resize((w, h), LANCZOS)
    base = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    base = Image.alpha_composite(base, glow_from_alpha(g, (70, 130, 255), 2, 0.8))
    a = np.asarray(core).astype(np.float32) / 255.0
    c = np.zeros((h, w, 4), np.float32)
    c[..., 0] = 200; c[..., 1] = 222; c[..., 2] = 255
    c[..., 3] = a * 245
    base = Image.alpha_composite(base, Image.fromarray(np.clip(c, 0, 255).astype('uint8'), 'RGBA'))
    base.save(os.path.join(CUT, 'key.png'), optimize=True)
    print('cut key.png')


make_key()


# ---------------------------------------------------------------- hourglass
def make_hourglass():
    w, h = 320, 560
    S = 3
    W, H = w * S, h * S
    m = Image.new('L', (W, H), 0)
    d = ImageDraw.Draw(m)
    lw = 10 * S
    cx = W * 0.5
    # top & bottom bars
    d.rounded_rectangle((36 * S, 20 * S, W - 36 * S, 52 * S), radius=10 * S, outline=255, width=lw)
    d.rounded_rectangle((36 * S, H - 52 * S, W - 36 * S, H - 20 * S), radius=10 * S, outline=255, width=lw)
    # glass outline (two triangles with slight curve via lines)
    d.line([(78 * S, 56 * S), (W - 78 * S, 56 * S)], fill=255, width=lw)
    d.line([(78 * S, H - 56 * S), (W - 78 * S, H - 56 * S)], fill=255, width=lw)
    d.line([(78 * S, 56 * S), (cx - 10 * S, H * 0.47), (78 * S, H - 56 * S)], fill=255, width=lw, joint='curve')
    d.line([(W - 78 * S, 56 * S), (cx + 10 * S, H * 0.47), (W - 78 * S, H - 56 * S)], fill=255, width=lw, joint='curve')
    # sand: upper remaining + falling stream + lower pile
    d.polygon([(116 * S, 76 * S), (W - 116 * S, 76 * S), (cx + 18 * S, 230 * S), (cx - 18 * S, 230 * S)], fill=210)
    d.line([(cx, 232 * S), (cx, H - 120 * S)], fill=210, width=5 * S)
    d.polygon([(cx - 74 * S, H - 76 * S), (cx + 74 * S, H - 76 * S), (cx + 22 * S, 372 * S), (cx - 22 * S, 372 * S)], fill=210)
    core = m.filter(ImageFilter.GaussianBlur(1.0 * S)).resize((w, h), LANCZOS)
    g = m.filter(ImageFilter.GaussianBlur(9 * S)).resize((w, h), LANCZOS)
    a = np.asarray(core).astype(np.float32) / 255.0
    base = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    base = Image.alpha_composite(base, glow_from_alpha(g, (70, 130, 255), 2, 0.8))
    c = np.zeros((h, w, 4), np.float32)
    c[..., 0] = 205; c[..., 1] = 226; c[..., 2] = 255
    c[..., 3] = a * 240
    base = Image.alpha_composite(base, Image.fromarray(np.clip(c, 0, 255).astype('uint8'), 'RGBA'))
    base.save(os.path.join(CUT, 'hourglass.png'), optimize=True)
    print('cut hourglass.png')


make_hourglass()


# ---------------------------------------------------------------- candle with blue flame
def make_candle():
    w, h = 360, 720
    S = 3
    W, H = w * S, h * S
    # glow for flame
    flame = Image.new('L', (W, H), 0)
    df = ImageDraw.Draw(flame)
    cx = W * 0.5
    fy = 150 * S
    df.polygon([(cx, fy - 92 * S), (cx + 34 * S, fy - 10 * S), (cx + 26 * S, fy + 42 * S),
                (cx, fy + 62 * S), (cx - 26 * S, fy + 42 * S), (cx - 34 * S, fy - 10 * S)], fill=255)
    df.ellipse((cx - 34 * S, fy + 6 * S, cx + 34 * S, fy + 66 * S), fill=255)
    fp = np.zeros((H, W, 4), np.float32)
    core = np.asarray(flame.filter(ImageFilter.GaussianBlur(1.5 * S))).astype(np.float32)
    yy = np.arange(H, dtype=np.float32)[:, None]
    g = np.asarray(flame.filter(ImageFilter.GaussianBlur(16 * S))).astype(np.float32)
    flame_img = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    flame_img = Image.alpha_composite(flame_img, glow_from_alpha(Image.fromarray(g.astype('uint8')),
                                                                   (60, 130, 255), 6, 0.95))
    # inner flame: white core near bottom, azure tip
    t = np.clip((yy - (fy - 96 * S)) / (170 * S), 0, 1)
    fp[..., 0] = 235 - 150 * t
    fp[..., 1] = 245 - 100 * t
    fp[..., 2] = 255
    fp[..., 3] = core * 1.1
    flame_img = Image.alpha_composite(flame_img, Image.fromarray(np.clip(fp, 0, 255).astype('uint8'), 'RGBA'))

    # candle body + holder
    body = Image.new('L', (W, H), 0)
    db = ImageDraw.Draw(body)
    db.rounded_rectangle((cx - 62 * S, 286 * S, cx + 62 * S, 640 * S), radius=14 * S, fill=255)
    # drips
    for dx, dy, r in [(-46, 300, 18), (-20, 330, 12), (30, 310, 16), (48, 350, 11), (4, 300, 20)]:
        db.ellipse((cx + (dx - r) * S, (dy - r) * S, cx + (dx + r) * S, (dy + r * 1.7) * S), fill=255)
    # wick
    db.line((cx, 286 * S, cx, 244 * S), fill=255, width=5 * S)
    # saucer
    db.ellipse((cx - 130 * S, 620 * S, cx + 130 * S, 686 * S), fill=255)
    db.ellipse((cx - 108 * S, 620 * S, cx + 108 * S, 662 * S), fill=0)
    body_np = np.asarray(body.filter(ImageFilter.GaussianBlur(1.2 * S))).astype(np.float32) / 255.0
    bb = np.zeros((H, W, 4), np.float32)
    # vertical shading
    yy2 = np.linspace(0, 1, H, dtype=np.float32)[:, None]
    bb[..., 0] = 128 + 70 * (1 - yy2)
    bb[..., 1] = 168 + 55 * (1 - yy2)
    bb[..., 2] = 235 + 20 * (1 - yy2)
    bb[..., 3] = body_np * 235
    body_img = Image.fromarray(np.clip(bb, 0, 255).astype('uint8'), 'RGBA')

    out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    out = Image.alpha_composite(out, body_img)
    out = Image.alpha_composite(out, flame_img)
    out.resize((w, h), LANCZOS).save(os.path.join(CUT, 'candle.png'), optimize=True)
    print('cut candle.png')


make_candle()


# ---------------------------------------------------------------- halo
def make_halo():
    N = 600
    S = 2
    W = N * S
    m = Image.new('L', (W, W * S // 2 * 0 + W), 0)
    # canvas 600 x 240 logically
    Hh = 240 * S
    m = Image.new('L', (W, Hh), 0)
    d = ImageDraw.Draw(m)
    d.ellipse((W * 0.10, Hh * 0.16, W * 0.90, Hh * 0.84), outline=255, width=int(Hh * 0.07))
    core = m.filter(ImageFilter.GaussianBlur(W * 0.004)).resize((N, 240), LANCZOS)
    g1 = m.filter(ImageFilter.GaussianBlur(W * 0.02)).resize((N, 240), LANCZOS)
    g2 = m.filter(ImageFilter.GaussianBlur(W * 0.07)).resize((N, 240), LANCZOS)
    base = Image.new('RGBA', (N, 240), (0, 0, 0, 0))
    base = Image.alpha_composite(base, glow_from_alpha(g2, (60, 120, 255), 4, 0.85))
    base = Image.alpha_composite(base, glow_from_alpha(g1, (150, 196, 255), 2, 0.95))
    a = np.asarray(core).astype(np.float32)
    c = np.zeros((240, N, 4), np.float32)
    c[..., 0] = 225; c[..., 1] = 240; c[..., 2] = 255
    c[..., 3] = a * 1.05
    base = Image.alpha_composite(base, Image.fromarray(np.clip(c, 0, 255).astype('uint8'), 'RGBA'))
    base.save(os.path.join(CUT, 'halo.png'), optimize=True)
    print('cut halo.png')


make_halo()


# ---------------------------------------------------------------- thorny vine
def make_vine(name='branch.png', W=760, H=760, seed=5):
    rnd = random.Random(seed)
    S = 2
    w, h = W * S, H * S
    m = Image.new('L', (w, h), 0)
    d = ImageDraw.Draw(m)

    def curve(p0, p1, p2, p3, t):
        u = 1 - t
        x = u ** 3 * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t ** 3 * p3[0]
        y = u ** 3 * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t ** 3 * p3[1]
        return x, y

    def branch(p0, p1, p2, p3, width, depth):
        pts = [curve(p0, p1, p2, p3, i / 60) for i in range(61)]
        for i in range(60):
            t = i / 60
            wd = max(1, int(width * (1 - 0.75 * t) * S))
            d.line([pts[i], pts[i + 1]], fill=255, width=wd)
        # thorns
        for i in range(3, 58, 4):
            t = i / 60
            x, y = pts[i]
            x2, y2 = pts[i + 1]
            dx, dy = x2 - x, y2 - y
            L = math.hypot(dx, dy) + 1e-6
            nx, ny = -dy / L, dx / L
            side = 1 if (i // 4) % 2 == 0 else -1
            tl = rnd.uniform(16, 30) * S * (1 - 0.4 * t)
            d.polygon([(x, y), (x + nx * side * tl + dx / L * tl * 0.35, y + ny * side * tl + dy / L * tl * 0.35),
                       (x2, y2)], fill=255)
        if depth > 0:
            for k in range(2):
                t = rnd.uniform(0.3, 0.72)
                bx, by = curve(p0, p1, p2, p3, t)
                ang = rnd.uniform(-1.1, 1.1) + (math.pi if k == 0 else 0)
                l = rnd.uniform(0.14, 0.24) * W * S
                ex, ey = bx + math.cos(ang - 2.0) * l, by + math.sin(ang - 2.0) * l
                ex2, ey2 = bx + math.cos(ang + 0.4) * l * 0.9, by + math.sin(ang + 0.4) * l * 0.9
                branch((bx, by),
                       (bx + math.cos(ang - 1.2) * l * 0.4, by + math.sin(ang - 1.2) * l * 0.4),
                       (ex, ey), (ex2, ey2), width * 0.55, depth - 1)

    branch((0.03 * w, 0.97 * h), (0.28 * w, 0.95 * h), (0.42 * w, 0.30 * h), (0.94 * w, 0.06 * h),
           20 * S, 2)
    core = m.filter(ImageFilter.GaussianBlur(1.0 * S)).resize((W, H), LANCZOS)
    g = m.filter(ImageFilter.GaussianBlur(8 * S)).resize((W, H), LANCZOS)
    a = np.asarray(core).astype(np.float32) / 255.0
    base = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    base = Image.alpha_composite(base, glow_from_alpha(g, (60, 115, 240), 2, 0.55))
    c = np.zeros((H, W, 4), np.float32)
    c[..., 0] = 5; c[..., 1] = 10; c[..., 2] = 26
    c[..., 3] = a * 252
    base = Image.alpha_composite(base, Image.fromarray(np.clip(c, 0, 255).astype('uint8'), 'RGBA'))
    base.save(os.path.join(CUT, name), optimize=True)
    print('cut', name)


make_vine('branch.png')


# ---------------------------------------------------------------- gothic rosette (rose window)
def make_rosette():
    S = 2
    N = 800 * S
    cx = cy = N / 2
    line = Image.new('L', (N, N), 0)
    fill = Image.new('L', (N, N), 0)
    dl = ImageDraw.Draw(line)
    dfill = ImageDraw.Draw(fill)
    R = N * 0.46
    # rings
    for rr, wd in [(R, 7), (R * 0.93, 3), (R * 0.64, 5), (R * 0.30, 4), (R * 0.12, 3)]:
        dl.ellipse((cx - rr, cy - rr, cx + rr, cy + rr), outline=255, width=int(wd * S))
    # radial spokes
    for k in range(16):
        a = k * math.pi / 8
        dl.line((cx + math.cos(a) * R * 0.64, cy + math.sin(a) * R * 0.64,
                 cx + math.cos(a) * R * 0.93, cy + math.sin(a) * R * 0.93), fill=150, width=int(3 * S))
    # 12 petals in the outer band
    for k in range(12):
        a = k * math.pi / 6
        px, py = cx + math.cos(a) * R * 0.785, cy + math.sin(a) * R * 0.785
        pw, ph = R * 0.15, R * 0.28
        petal = Image.new('L', (int(pw * 2 + 20), int(ph * 2 + 20)), 0)
        dp = ImageDraw.Draw(petal)
        dp.ellipse((10, 10, pw * 2, ph * 2), fill=140)
        dp.ellipse((10, 10, pw * 2, ph * 2), outline=255, width=int(4 * S))
        petal = petal.rotate(-math.degrees(a) - 90, resample=Image.BICUBIC, expand=True)
        fill.paste(petal, (int(px - petal.width / 2), int(py - petal.height / 2)), petal)
        line.paste(petal, (int(px - petal.width / 2), int(py - petal.height / 2)), petal)
    # inner 8-point star polygon
    pts = []
    for i in range(16):
        a = -math.pi / 2 + i * math.pi / 8
        rad = R * 0.26 if i % 2 == 0 else R * 0.11
        pts.append((cx + math.cos(a) * rad, cy + math.sin(a) * rad))
    dl.polygon(pts, outline=255, fill=120)
    dl.ellipse((cx - R * 0.05, cy - R * 0.05, cx + R * 0.05, cy + R * 0.05), fill=255)
    # small circles at cardinal points
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        px, py = cx + math.cos(a) * R * 0.93, cy + math.sin(a) * R * 0.93
        dl.ellipse((px - R * 0.035, py - R * 0.035, px + R * 0.035, py + R * 0.035), fill=255)

    line_c = line.filter(ImageFilter.GaussianBlur(1.2 * S)).resize((800, 800), LANCZOS)
    fill_c = fill.filter(ImageFilter.GaussianBlur(2.0 * S)).resize((800, 800), LANCZOS)
    g = line.filter(ImageFilter.GaussianBlur(10 * S)).resize((800, 800), LANCZOS)
    base = Image.new('RGBA', (800, 800), (0, 0, 0, 0))
    base = Image.alpha_composite(base, glow_from_alpha(g, (60, 120, 255), 2, 0.75))
    # translucent azure fill
    fa = np.asarray(fill_c).astype(np.float32)
    farr = np.zeros((800, 800, 4), np.float32)
    farr[..., 0] = 64; farr[..., 1] = 118; farr[..., 2] = 236
    farr[..., 3] = fa * 0.62
    base = Image.alpha_composite(base, Image.fromarray(farr.astype('uint8'), 'RGBA'))
    la = np.asarray(line_c).astype(np.float32)
    larr = np.zeros((800, 800, 4), np.float32)
    larr[..., 0] = 206; larr[..., 1] = 228; larr[..., 2] = 255
    larr[..., 3] = np.clip(la * 1.25, 0, 255)
    base = Image.alpha_composite(base, Image.fromarray(larr.astype('uint8'), 'RGBA'))
    base.save(os.path.join(CUT, 'rosette.png'), optimize=True)
    print('cut rosette.png')


make_rosette()


# ---------------------------------------------------------------- sigil (cover emblem)
def make_sigil():
    S = 2
    N = 640 * S
    cx = cy = N / 2
    line = Image.new('L', (N, N), 0)
    d = ImageDraw.Draw(line)
    R = N * 0.44
    d.ellipse((cx - R, cy - R, cx + R, cy + R), outline=255, width=int(4 * S))
    d.ellipse((cx - R * 0.9, cy - R * 0.9, cx + R * 0.9, cy + R * 0.9), outline=180, width=int(2 * S))
    # tick marks
    for k in range(48):
        a = k * math.pi / 24
        r0 = R * (0.90 if k % 4 != 0 else 0.86)
        d.line((cx + math.cos(a) * r0, cy + math.sin(a) * r0,
                cx + math.cos(a) * R, cy + math.sin(a) * R), fill=200, width=int(2 * S))
    # crescent in center
    d.ellipse((cx - R * 0.34, cy - R * 0.34, cx + R * 0.34, cy + R * 0.34), fill=255)
    d.ellipse((cx - R * 0.44, cy - R * 0.44, cx + R * 0.44, cy + R * 0.44), fill=0)
    # restore outer ring area after crescent erase
    d.ellipse((cx - R, cy - R, cx + R, cy + R), outline=255, width=int(4 * S))
    d.ellipse((cx - R * 0.9, cy - R * 0.9, cx + R * 0.9, cy + R * 0.9), outline=180, width=int(2 * S))
    for k in range(48):
        a = k * math.pi / 24
        r0 = R * (0.90 if k % 4 != 0 else 0.86)
        d.line((cx + math.cos(a) * r0, cy + math.sin(a) * r0,
                cx + math.cos(a) * R, cy + math.sin(a) * R), fill=200, width=int(2 * S))
    # small stars / dots
    for k in range(8):
        a = k * math.pi / 4 + math.pi / 8
        px, py = cx + math.cos(a) * R * 0.66, cy + math.sin(a) * R * 0.66
        rr = R * 0.028
        d.ellipse((px - rr, py - rr, px + rr, py + rr), fill=255)
    # vertical alchemical line + cross
    d.line((cx, cy + R * 0.36, cx, cy + R * 0.70), fill=230, width=int(3 * S))
    d.line((cx - R * 0.10, cy + R * 0.52, cx + R * 0.10, cy + R * 0.52), fill=230, width=int(3 * S))
    # inner crescent rebuild (draw over)
    cres = Image.new('L', (N, N), 0)
    dc = ImageDraw.Draw(cres)
    dc.ellipse((cx - R * 0.30, cy - R * 0.34, cx + R * 0.30, cy + R * 0.26), fill=255)
    dc.ellipse((cx - R * 0.18, cy - R * 0.42, cx + R * 0.42, cy + R * 0.18), fill=0)
    line = ImageChops.lighter(line, ImageChops.multiply(cres, line.point(lambda p: 255)))
    # simply overlay crescent lines
    glow_line = ImageChops.lighter(line, cres)
    core = glow_line.filter(ImageFilter.GaussianBlur(1.0 * S)).resize((640, 640), LANCZOS)
    g = glow_line.filter(ImageFilter.GaussianBlur(7 * S)).resize((640, 640), LANCZOS)
    a = np.asarray(core).astype(np.float32)
    base = Image.new('RGBA', (640, 640), (0, 0, 0, 0))
    base = Image.alpha_composite(base, glow_from_alpha(g, (70, 130, 255), 2, 0.8))
    c = np.zeros((640, 640, 4), np.float32)
    c[..., 0] = 215; c[..., 1] = 232; c[..., 2] = 255
    c[..., 3] = np.clip(a * 1.15, 0, 255)
    base = Image.alpha_composite(base, Image.fromarray(np.clip(c, 0, 255).astype('uint8'), 'RGBA'))
    base.save(os.path.join(CUT, 'sigil.png'), optimize=True)
    print('cut sigil.png')


make_sigil()


# ---------------------------------------------------------------- preview contact sheet
names = sorted(f for f in os.listdir(CUT) if f.endswith('.png'))
cell = 240
cols = 6
rows = math.ceil(len(names) / cols)
sheet = Image.new('RGB', (cols * cell, rows * cell), (9, 16, 40))
# subtle checker
dr = ImageDraw.Draw(sheet)
for y in range(0, rows * cell, 24):
    for x in range(0, cols * cell, 24):
        if (x // 24 + y // 24) % 2 == 0:
            dr.rectangle((x, y, x + 24, y + 24), fill=(13, 22, 52))
for i, n in enumerate(names):
    im = Image.open(os.path.join(CUT, n)).convert('RGBA')
    im.thumbnail((cell - 28, cell - 28), LANCZOS)
    x = (i % cols) * cell + (cell - im.width) // 2
    y = (i // cols) * cell + (cell - im.height) // 2
    sheet.paste(im, (x, y), im)
prev = r'C:\Users\CLUO28\AppData\Local\Temp\opencode\cutouts_preview.png'
sheet.save(prev)
print('preview', prev, 'count', len(names))
