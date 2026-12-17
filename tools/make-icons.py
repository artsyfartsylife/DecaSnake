# Draws the Deca Snake home screen icon: an orange tile with a snake of
# number tiles (3 + 5 + 2) ending in a green 10.
import sys
from PIL import Image, ImageDraw, ImageFont, ImageFilter
B = '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf'
def icon(size, pad=0.0):
    S = 1024
    im = Image.new('RGB', (S, S))
    top, bot = (255, 166, 92), (226, 85, 59)
    d = ImageDraw.Draw(im)
    for y in range(S):
        t = y / S
        d.line([(0, y), (S, y)], fill=tuple(int(top[i] + (bot[i] - top[i]) * t) for i in range(3)))
    im = im.convert('RGBA')
    # snake path through tile centres
    pts = [(250, 290), (512, 290), (774, 520), (512, 750)]
    line = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    ld = ImageDraw.Draw(line)
    ld.line(pts, fill=(255, 255, 255, 120), width=110, joint='curve')
    for p in pts:
        ld.ellipse([p[0] - 55, p[1] - 55, p[0] + 55, p[1] + 55], fill=(255, 255, 255, 120))
    im = Image.alpha_composite(im, line)
    sh = Image.new('RGBA', (S, S), (0, 0, 0, 0))
    sd = ImageDraw.Draw(sh)
    for (x, y) in pts:
        sd.rounded_rectangle([x - 112, y - 100, x + 112, y + 124], radius=46, fill=(120, 30, 10, 110))
    im = Image.alpha_composite(im, sh.filter(ImageFilter.GaussianBlur(16)))
    d = ImageDraw.Draw(im)
    f = ImageFont.truetype(B, 150)
    f10 = ImageFont.truetype(B, 124)
    labels = ['3', '5', '2', '10']
    for k, (x, y) in enumerate(pts):
        head = k == len(pts) - 1
        d.rounded_rectangle([x - 112, y - 112, x + 112, y + 112], radius=46, fill=(31, 163, 122, 255) if head else (255, 255, 255, 255))
        d.text((x, y + 6), labels[k], font=f10 if head else f, fill=(255, 255, 255, 255) if head else (226, 85, 59, 255), anchor='mm')
    im = im.convert('RGB')
    if pad:
        bg = Image.new('RGB', (S, S), bot)
        inner = int(S * (1 - pad * 2))
        bg.paste(im.resize((inner, inner), Image.LANCZOS), ((S - inner) // 2,) * 2)
        im = bg
    return im.resize((size, size), Image.LANCZOS)
out = sys.argv[1]
icon(180).save(out + '/apple-touch-icon.png')
icon(192).save(out + '/icon-192.png')
icon(512).save(out + '/icon-512.png')
icon(512, pad=0.1).save(out + '/icon-maskable-512.png')
