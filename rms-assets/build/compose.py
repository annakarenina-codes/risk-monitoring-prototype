"""Composes per-asset renders into one preview sheet (white cards on #EEF1F8, DejaVu Sans labels)."""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont

spec = json.load(open(sys.argv[1]))
F = '/usr/share/fonts/truetype/dejavu/'
title_f = ImageFont.truetype(F + 'DejaVuSans-Bold.ttf', 40)
label_f = ImageFont.truetype(F + 'DejaVuSans-Bold.ttf', 28)
sub_f = ImageFont.truetype(F + 'DejaVuSans.ttf', 21)

cards, cols = spec['cards'], spec['cols']
first = Image.open(cards[0]['png'])
cw, ch = first.width, first.height + 96
pad, top = 32, 110
rows = (len(cards) + cols - 1) // cols
sheet = Image.new('RGB', (pad + cols * (cw + pad), top + rows * (ch + pad)), '#EEF1F8')
d = ImageDraw.Draw(sheet)
d.text((pad, 34), spec['title'], font=title_f, fill='#1B2340')
for i, c in enumerate(cards):
    x = pad + (i % cols) * (cw + pad)
    y = top + (i // cols) * (ch + pad)
    d.rounded_rectangle([x, y, x + cw, y + ch], 18, fill='#FFFFFF', outline='#DCE5FA', width=2)
    img = Image.open(c['png']).convert('RGBA')
    sheet.paste(img, (x, y + 8), img)
    d.text((x + 24, y + ch - 82), c['label'], font=label_f, fill='#1B2340')
    d.text((x + 24, y + ch - 42), c['sub'], font=sub_f, fill='#6B7391')
os.makedirs(os.path.dirname(spec['out']), exist_ok=True)
sheet.save(spec['out'])
print('preview ->', spec['out'])
