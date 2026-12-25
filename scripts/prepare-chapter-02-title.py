"""Render the supplied title in the locally installed FZShuTi face.

Only the seven-character artwork is published; no font file is redistributed.
Run with Pillow installed: python scripts/prepare-chapter-02-title.py [font_path]
"""

import sys
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

root = Path(__file__).resolve().parent.parent
font_path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('C:/Windows/Fonts/FZSTK.TTF')
font = ImageFont.truetype(str(font_path), 240)
title = '一江鸥影引客来'
left, top, right, bottom = font.getbbox(title)
image = Image.new('RGBA', (right - left + 48, bottom - top + 48))
ImageDraw.Draw(image).text((24 - left, 24 - top), title, font=font, fill=(0, 0, 0, 255))
output = root / 'public/assets/chapter-02/article-title.webp'
output.parent.mkdir(parents=True, exist_ok=True)
image.save(output, 'WEBP', lossless=True)
print(f'Title artwork saved: {output} ({image.width} x {image.height})')
