"""Makes the WebP copies of the panel screenshots that the website shows.

Run after scripts/build-store.mjs:  python scripts/webp.py   (needs Pillow)
The PNG files stay: the README and the store images use them.
"""
from pathlib import Path

from PIL import Image

shots = Path(__file__).resolve().parent.parent / 'docs' / 'screenshots'
for name in ('searches', 'progress', 'results', 'datasets'):
    png = shots / f'panel-{name}.png'
    Image.open(png).save(png.with_suffix('.webp'), 'WEBP', quality=88, method=6)
    print(png.with_suffix('.webp').name)
