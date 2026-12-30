#!/usr/bin/env python3
"""
The night of the shop's two photographs.

The home and the garage each stand on a photograph the owner gave: a car on a
mountain road, the sun going down. By day they are shown as they are. The dark
mode is black — #000000, not navy (the owner, December 25, 2026) — so this
makes, from the same two pictures, the same road after dark: no colour left,
the sky gone, the car drawn by its own reflections, and every edge ending in
pure black, so that the picture has no edge on a black page.

It also puts the light of the headlights on a picture of its own, transparent,
for the moment they come on (components/road-photo), and makes the garage's
hills alone, by moonlight.

    python3 -I scripts/make-night-photos.py      # writes assets/images/*-night.webp and *-lights.webp

Needs Pillow and numpy. Nothing here is drawn: every pixel is the owner's
photograph, darkened, plus the glow of the lamps already in it.
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

IMAGES = Path(__file__).resolve().parent.parent / 'assets' / 'images'

# Each car's outline and its lamps, in the picture's own pixels (1672 x 941).
SCENES = {
    'home-road': {
        'car': [
            (965, 553), (972, 537), (978, 518), (985, 510), (1003, 498), (1022, 492), (1037, 482), (1067, 476), (1067, 462), (1073, 459), (1088, 459), (1087, 470),
            (1117, 445), (1147, 423), (1173, 416), (1207, 411), (1240, 409), (1277, 409), (1307, 410), (1333, 414), (1357, 421), (1377, 431), (1397, 451), (1410, 464),
            (1420, 472), (1431, 486), (1436, 501), (1440, 521), (1439, 543), (1436, 558), (1433, 577), (1427, 597), (1418, 604), (1403, 605), (1390, 602), (1383, 592),
            (1377, 590), (1333, 598), (1293, 602), (1288, 607), (1282, 625), (1273, 632), (1265, 635), (1250, 631), (1237, 623), (1233, 615), (1207, 612), (1127, 615),
            (1050, 613), (1047, 620), (1040, 626), (1007, 627), (993, 622), (987, 612), (977, 610), (968, 600), (965, 577),
        ],
        'lamps': [((991, 530), 19), ((1189, 527), 33)],
        'ground': 612,
        'ridge': 372,
    },
    'garage-road': {
        'car': [
            (932, 542), (938, 527), (942, 508), (953, 499), (960, 489), (997, 473), (1010, 467), (1042, 460), (1040, 445), (1045, 440), (1066, 436), (1069, 442), (1063, 454),
            (1071, 451), (1097, 422), (1123, 397), (1143, 384), (1170, 375), (1203, 369), (1243, 366), (1277, 364), (1317, 364), (1327, 368), (1373, 371), (1400, 376), (1420, 384),
            (1443, 404), (1460, 422), (1477, 437), (1490, 449), (1501, 464), (1506, 486), (1511, 506), (1511, 532), (1507, 558), (1504, 578), (1499, 598), (1490, 605),
            (1460, 606), (1450, 601), (1443, 588), (1430, 590), (1377, 598), (1340, 606), (1336, 612), (1331, 628), (1321, 637), (1312, 640), (1297, 635), (1287, 628),
            (1280, 622), (1263, 622), (1200, 621), (1123, 620), (1043, 620), (1037, 631), (1027, 639), (980, 640), (968, 632), (960, 624), (953, 617), (938, 611), (933, 600), (931, 575),
        ],
        'lamps': [((962, 517), 22), ((1219, 507), 38)],
        'ground': 624,
        'ridge': 345,
    },
}


def outline(points, size):
    """A shape, filled, its edge as soft as the photograph's own."""
    big = Image.new('L', (size[0] * 4, size[1] * 4), 0)
    ImageDraw.Draw(big).polygon([(x * 4, y * 4) for x, y in points], fill=255)
    return np.asarray(big.resize(size, Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.1)), dtype=np.float32) / 255


def pool(size, centre, rx, ry, fall=4.0):
    """A pool of light. It ends without an edge, also once the screen has lifted its darkest part."""
    y, x = np.mgrid[0 : size[1], 0 : size[0]].astype(np.float32)
    d2 = ((x - centre[0]) / rx) ** 2 + ((y - centre[1]) / ry) ** 2
    return np.clip(1 - d2, 0, 1) ** fall


def step(v, a, b):
    t = np.clip((v - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def shown(linear, rng):
    """Linear light as a screen takes it. The last few levels go down to nothing rather than stop: a phone shows a contour there."""
    v = np.clip(linear, 0, 1) ** (1 / 2.2) * 255
    v = np.clip(v - 5, 0, None) * (255 / 250)
    return np.clip(v + (rng.random(v.shape) - 0.5) * np.clip(v, 0, 1), 0, 255)


def night(name, scene):
    rng = np.random.default_rng(7)
    day = np.asarray(Image.open(IMAGES / f'{name}.webp').convert('RGB'), dtype=np.float32) / 255
    h, w, _ = day.shape
    size = (w, h)
    light = (day**2.2) @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)  # linear light, no colour
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)

    car = outline(scene['car'], size)
    (left, small), (right, large) = scene['lamps']
    lo, hi = min(p[0] for p in scene['car']), max(p[0] for p in scene['car'])
    middle = ((lo + hi) / 2, scene['ground'] - 70)

    # The lamps, switched off: the glass is there, the light in it is not.
    glass = np.clip(sum(pool(size, c, r * 1.9, r * 0.95, 1.0) for c, r in scene['lamps']) * 1.6, 0, 1) * car

    # The car: black paint left black, its reflections kept. The land: a memory of it, and no sky.
    body = np.clip(light * 1.5 - 0.003, 0, 1) * (1 - 0.72 * glass)
    land = light * 0.13 * pool(size, middle, 700, 430, 2.2) * step(y, scene['ridge'] - 130, scene['ridge'] + 120)
    dark = land * (1 - car) + body * car

    # Where the beams fall: the road's own grain, lit, ahead of the car and to its side.
    ahead = pool(size, (left[0] - 150, scene['ground'] + 52), 560, 118, 3.2) + 0.5 * pool(size, (right[0] - 60, scene['ground'] + 48), 430, 92, 3.0)
    road = ahead * (0.011 + light * 1.25) * (1 - car) * step(y, scene['ground'] - 46, scene['ground'] + 16)

    rings = glass * np.clip(light * 3.4, 0, 1)
    # The glow hangs in the air in front of the car; over its own paint it would be a fog.
    bloom = sum(pool(size, c, r * 5.0, r * 4.0, 5.0) * 0.17 + pool(size, c, r * 15, r * 2.0, 5.0) * 0.06 for c, r in scene['lamps']) * (1 - 0.78 * car)
    warm = np.array([1.0, 0.965, 0.9], dtype=np.float32)
    lights = (road + rings + bloom)[..., None] * warm

    # Every edge of the picture is black.
    edge = (step(w - x, 0, 210) * step(h - y, 0, 250) * step(x, 300, 760) * step(y, 0, 160))[..., None]
    dark, lights = dark[..., None] * edge, lights * edge

    off = np.repeat(shown(dark, rng), 3, axis=2).astype(np.uint8)
    Image.fromarray(off).save(IMAGES / f'{name}-night.webp', quality=90, method=6)

    # The light alone: its colour whole, and as transparent as it is weak.
    peak = lights.max(axis=2, keepdims=True)
    alpha = shown(peak, rng)
    colour = np.clip(lights / np.maximum(peak, 1e-6), 0, 1) ** (1 / 2.2) * 255
    rgba = np.concatenate([np.where(alpha > 0, colour, 255), alpha], axis=2).astype(np.uint8)
    Image.fromarray(rgba, 'RGBA').save(IMAGES / f'{name}-lights.webp', quality=88, method=6)


def hills(name, until):
    """The land alone, under a moon: what the garage's card shows, where the car in the picture is not the customer's."""
    rng = np.random.default_rng(7)
    day = np.asarray(Image.open(IMAGES / f'{name}.webp').convert('RGB'), dtype=np.float32) / 255
    h, w, _ = day.shape
    light = (day**2.2) @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    # The left of the photograph is nearly black already: it is lifted, so that the ridge can be made out against the sky.
    lift = 1 + 3.2 * (1 - step(x, 420, 860))
    moon = np.clip(light * lift * 0.62, 0, 0.42) * step(y, -80, 330) * (1 - step(x, until - 40, until + 30))
    grey = np.repeat(shown(moon[..., None], rng), 3, axis=2).astype(np.uint8)
    Image.fromarray(grey).save(IMAGES / f'{name}-hills-night.webp', quality=88, method=6)


def skyline(name, left, foot):
    """
    The end of the day over the hills, from `left` to the picture's right edge and down to `foot`, where the car's
    roof begins: the head of a car's card in the garage. Its foot goes out into whatever it is laid on. Written
    twice, as the owner took it and the same an hour later.
    """
    rng = np.random.default_rng(7)
    day = np.asarray(Image.open(IMAGES / f'{name}.webp').convert('RGB'), dtype=np.float32)[:foot, left:] / 255
    h, w, _ = day.shape
    y, x = np.mgrid[0:h, 0:w].astype(np.float32)
    alpha = (1 - step(y, h - 66, h - 4))[..., None] * 255
    Image.fromarray(np.concatenate([day * 255, alpha], axis=2).astype(np.uint8), 'RGBA').save(IMAGES / f'{name[:-5]}-sky.webp', quality=90, method=6)
    light = (day**2.2) @ np.array([0.2126, 0.7152, 0.0722], dtype=np.float32)
    # What is left of the light is where the sun went; the top of the sky is the page's own black.
    dusk = np.clip(light * 0.34, 0, 0.2) * step(y, -30, h * 0.62) * step(x, -60, w * 0.5) * (1 - 0.55 * step(x, w - 130, w + 10))
    grey = np.repeat(shown(dusk[..., None], rng), 3, axis=2)
    Image.fromarray(np.concatenate([grey, alpha], axis=2).astype(np.uint8), 'RGBA').save(IMAGES / f'{name[:-5]}-sky-night.webp', quality=90, method=6)


if __name__ == '__main__':
    for name, scene in SCENES.items():
        night(name, scene)
    hills('garage-road', 1000)
    skyline('garage-road', 760, 362)
    for path in sorted([*IMAGES.glob('*-night.webp'), *IMAGES.glob('*-lights.webp'), *IMAGES.glob('*-sky.webp')]):
        print(path.name, f'{path.stat().st_size // 1024} KB')
