"""Compose the AstroBox cover using an unmodified app UI capture."""
import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageOps


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('capture', type=Path)
parser.add_argument('font', type=Path, help='Bold Chinese font (e.g. Noto Sans CJK SC)')
parser.add_argument('output', type=Path)
args = parser.parse_args()

screen = Image.open(args.capture).convert('RGB')
if screen.size != (432, 514):
    parser.error('Expected an original 432×514 REDMI Watch 5 app capture')

canvas = Image.new('RGB', (1200, 800), '#171814')
draw = ImageDraw.Draw(canvas)
accent = '#ffb36d'


def font(size):
    return ImageFont.truetype(str(args.font), size)


draw.rounded_rectangle((81, 132, 180, 146), radius=7, fill=accent)
draw.text((76, 238), '开炼', font=font(200), fill='#f8f6ed', anchor='lt')
draw.text((84, 464), '抬腕记组', font=font(81), fill=accent, anchor='lt')
draw.text((88, 656), 'REDMI WATCH 5', font=font(36), fill='#c1c0b5', anchor='lt')

# The dark frame indicates a watch display without implying a device photograph.
draw.rounded_rectangle((661, 87, 1133, 721), radius=72, fill='#0e0f0c', outline='#7e7e6b', width=3)
draw.rounded_rectangle((1119, 227, 1145, 304), radius=12, fill='#444438', outline='#7e7e6b', width=2)
draw.rounded_rectangle((673, 100, 1121, 708), radius=60, fill='#000000')
screen = ImageOps.contain(screen, (432, 514), Image.Resampling.LANCZOS)
canvas.paste(screen, (897 - screen.width // 2, 404 - screen.height // 2))

args.output.parent.mkdir(parents=True, exist_ok=True)
canvas.save(args.output, optimize=True)
if args.output.stat().st_size > 600_000:
    canvas.quantize(colors=256, method=Image.Quantize.MEDIANCUT).save(args.output, optimize=True)
if args.output.stat().st_size > 600_000:
    raise RuntimeError('Cover exceeds the AstroBox 600 KB limit')
canvas.resize((240, 160), Image.Resampling.LANCZOS).save(args.output.with_name('cover-feed-240.png'))
