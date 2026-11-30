"""Derive web assets from brand/ and reference/. Run: python -I tools/prepare-assets.py"""
import collections, json
from PIL import Image

OUT = 'src/img/'
opaque = Image.open('brand/LOGO FREEZIUM PNG.png').convert('RGB')
alpha = Image.open('brand/LOGO FREEZIUM PNG...png').convert('RGBA')

# Logo tiles (opaque master, Lanczos)
for n in (512, 192, 180):
    opaque.resize((n, n), Image.LANCZOS).save(f'{OUT}logo-{n}.png', optimize=True)

# Transparent master has pure-black RGB under alpha=0 -> premultiply before resize, un-premultiply after
bbox = alpha.split()[3].getbbox()
pad = 40
box = (bbox[0]-pad, bbox[1]-pad, bbox[2]+pad, bbox[3]+pad)
crop = alpha.crop(box)
side = max(crop.size)
sq = Image.new('RGBA', (side, side), (0, 0, 0, 0)); sq.paste(crop, ((side-crop.width)//2, (side-crop.height)//2))
sq.convert('RGBa').resize((960, 960), Image.LANCZOS).convert('RGBA').save(f'{OUT}flake.png', optimize=True)

# Palette: exact existing pixels
def lum(p): return 0.2126*p[0]+0.7152*p[1]+0.0722*p[2]
px = []
for f in ['reference/SAMPUL FREEZIUM JPG.jpg.jpeg'] + [f'reference/FREEZIUM {i}.jpg.jpeg' for i in range(1, 7)]:
    px += list(Image.open(f).convert('RGB').getdata())
c = collections.Counter(px)
ranked = sorted(c.items(), key=lambda kv: lum(kv[0]))
tot = len(ranked)
def hx(p): return '#%02x%02x%02x' % p
pal = {'brand_modal_opaque_logo': hx(collections.Counter(opaque.getdata()).most_common(1)[0][0]),
       'white_modal': hx(collections.Counter(opaque.getdata()).most_common(2)[1][0])}
# deepest well-populated colour: darkest pixel with >=200 occurrences
pal['deep'] = hx(next(p for p, n in ranked if n >= 200))
# brightest saturated blue with >=200 occurrences (blue channel high, not near white)
pal['bright'] = hx(next(p for p, n in reversed(ranked) if n >= 200 and p[0] < 60))
pal['banner_modal'] = hx(collections.Counter(Image.open('reference/SAMPUL FREEZIUM JPG.jpg.jpeg').convert('RGB').getdata()).most_common(1)[0][0])
# cyan accent used in slide subcopy
cy = [p for p, n in c.items() if n >= 40 and p[0] < 90 and p[1] > 200 and p[2] > 200]
pal['cyan'] = hx(max(cy, key=lambda p: c[p])) if cy else None
print(json.dumps(pal, indent=1))

# Favicon traced from the real 32x32 pixel grid of the opaque logo
g = opaque.resize((32, 32), Image.BOX)
bg = opaque.getpixel((5, 5)); wh = (254, 254, 254)
rows = []
for y in range(32):
    for x in range(32):
        t = (g.getpixel((x, y))[0]-bg[0])/(wh[0]-bg[0]); t = max(0, min(1, t))
        rows.append(round(t*4)/4)
paths = collections.defaultdict(list)
for y in range(32):
    x = 0
    while x < 32:
        v = rows[y*32+x]
        if v == 0: x += 1; continue
        e = x
        while e < 32 and rows[y*32+e] == v: e += 1
        paths[v].append(f'M{x} {y}h{e-x}v1h-{e-x}z'); x = e
svg = ['<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 32 32" shape-rendering="crispEdges">',
       f'<rect width="32" height="32" fill="{hx(bg)}"/>']
for v, ds in sorted(paths.items()):
    op = '' if v == 1 else f' fill-opacity="{v}"'
    svg.append(f'<path fill="#ffffff"{op} d="{"".join(ds)}"/>')
svg.append('</svg>')
s = '\n'.join(svg); assert '--' not in s
open(f'{OUT}favicon.svg', 'w').write(s)
print('favicon bytes', len(s))
