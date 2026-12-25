"""
The families' studio renders, their shadows let go before the edge.

Each render (assets/renders) stands on a soft shadow, and the shadow was cut
where the picture ends: a faint straight line beside every part, unseen on a
white page and plain on a grey one. This fades what is translucent with its
distance from the middle, so the shadow ends as a pool of light would; the
part itself, which is opaque, is not touched.

    python3 -I scripts/soften-renders.py

Run it again on a render that is replaced; it does nothing to one it has done.
"""
import glob
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))

# Their shadow stops short of the edge, and stops dead all the same.
WIDE = ('allumage-prechauffage.webp', 'cardan-et-transmission.webp')


def smooth(lo, hi, v):
    t = np.clip((v - lo) / (hi - lo), 0, 1)
    return t * t * (3 - 2 * t)


for path in sorted(glob.glob(os.path.join(HERE, '..', 'assets', 'renders', '*.webp'))):
    name = os.path.basename(path)
    if name == 'hero.webp':  # a photograph, edge to edge
        continue
    im = np.asarray(Image.open(path).convert('RGBA')).astype(np.float64)
    h, w = im.shape[:2]
    alpha = im[..., 3] / 255
    if max(alpha[:, 0].max(), alpha[:, -1].max(), alpha[0].max(), alpha[-1].max()) * 255 < 1.5 and name not in WIDE:
        continue
    x = np.linspace(-1, 1, w)[None, :]
    y = np.linspace(-1, 1, h)[:, None]
    keep = 1 - smooth(0.5, 0.99, np.sqrt((x * 0.98) ** 2 + (y * 0.94) ** 2))
    solid = smooth(0.7, 0.97, alpha)
    im[..., 3] = 255 * alpha * (solid + (1 - solid) * keep)
    Image.fromarray(np.clip(im + 0.5, 0, 255).astype(np.uint8), 'RGBA').save(path, 'WEBP', quality=88, alpha_quality=100, method=6)
    sys.stdout.write(f'{name}\n')
