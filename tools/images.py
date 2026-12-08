"""Bildpipeline: _raw/ (Originale von der alten Jimdo-Seite) -> img/ (WebP, zwei Größen).

Aufruf:  py -3.12 tools/images.py
Benötigt Pillow. Die Originale liegen nicht im Repo (_raw/ ist in .gitignore).
"""
from pathlib import Path
from PIL import Image, ImageOps, ImageFilter, ImageEnhance

ROOT = Path(__file__).resolve().parent.parent
RAW, OUT = ROOT / "_raw", ROOT / "img"
OUT.mkdir(exist_ok=True)

# name im Projekt  <- Quelldatei
PHOTOS = {
    "park": "header.jpg",          # Park mit Rhododendron
    "spaziergang": "home.jpg",     # Gruppe im Park
    "spaziergang-2": "g10.jpg",
    "strand": "g11.jpg",           # Ausflug an den Strand
    "bus": "leistung.jpg",         # Fahrdienst
    "eingang": "kontakt.jpg",
    "speiseraum": "g1.jpg",
    "wohnstube": "g2.jpg",
    "kueche": "g3.jpg",
    "ruhesessel": "g4.jpg",
    "ruheraum": "g5.jpg",
    "bad": "g7.jpg",
    "lounge": "g8.jpg",
    "lounge-2": "g9.jpg",
}

# Teamfotos: Name/Funktion sind in die Originale eingebrannt -> unten abschneiden,
# Text steht stattdessen im HTML.
# optional: horizontaler Bildmittelpunkt (0..1), falls die Person nicht mittig steht
CENTER = {"andreas": 0.74}

TEAM = {
    "reske": ("t1.png", 0.80),
    "eileen": ("t2.png", 0.80),
    "susanne": ("t3.png", 0.80),
    "diana": ("t4.jpg", 0.76),
    "sabrina": ("t5.png", 0.80),
    "mariana": ("t6.png", 0.80),
    "andreas": ("t7.png", 0.80),
    "torsten": ("t8.png", 0.80),
}


def warm(im: Image.Image, amount=1.0) -> Image.Image:
    """Leichte, einheitliche Farbstimmung: etwas wärmer, minimal mehr Kontrast."""
    r, g, b = im.split()
    r = r.point(lambda v: min(255, int(v * (1 + 0.03 * amount) + 2)))
    b = b.point(lambda v: int(v * (1 - 0.04 * amount)))
    im = Image.merge("RGB", (r, g, b))
    im = ImageEnhance.Contrast(im).enhance(1 + 0.04 * amount)
    return ImageEnhance.Color(im).enhance(1 + 0.05 * amount)


def save(im: Image.Image, name: str, widths=(1920, 960), q=78):
    for w in widths:
        x = im.copy()
        if x.width > w:
            x = x.resize((w, round(x.height * w / x.width)), Image.LANCZOS)
        suffix = "" if w == widths[0] else f"-{w}"
        p = OUT / f"{name}{suffix}.webp"
        x.save(p, "WEBP", quality=q, method=6)
        print(f"{p.name:28s} {x.size}  {p.stat().st_size // 1024} KB")


def photos():
    for name, src in PHOTOS.items():
        im = ImageOps.exif_transpose(Image.open(RAW / src)).convert("RGB")
        save(warm(im), name)


def team():
    for name, (src, keep) in TEAM.items():
        im = ImageOps.exif_transpose(Image.open(RAW / src)).convert("RGB")
        w, h = im.size
        im = im.crop((0, 0, w, int(h * keep)))
        # auf 4:5 zuschneiden, Gesicht sitzt im oberen Drittel -> oben bündig
        tw = min(im.width, int(im.height * 4 / 5))
        th = int(tw * 5 / 4)
        cx = CENTER.get(name, 0.5)
        left = max(0, min(im.width - tw, int(im.width * cx - tw / 2)))
        im = im.crop((left, 0, left + tw, min(th, im.height)))
        save(warm(im, 0.6), f"team-{name}", widths=(720, 360), q=80)


def logo():
    """Schwan aus dem Logo ausschneiden -> Favicon/Apple-Touch-Icon."""
    im = Image.open(RAW / "logo.png").convert("RGBA")
    a = im.split()[3]
    w, h = im.size
    # unterer Teil enthält den Schwan, oberer den Schriftzug
    lower = a.crop((0, int(h * 0.535), w, h))
    bbox = lower.getbbox()
    swan = im.crop((bbox[0], bbox[1] + int(h * 0.535), bbox[2], bbox[3] + int(h * 0.535)))
    side = max(swan.size) + 80
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(swan, ((side - swan.width) // 2, (side - swan.height) // 2), swan)
    canvas.save(OUT / "swan-logo.png")
    for s in (32, 180, 512):
        bg = Image.new("RGBA", (s, s), (246, 240, 228, 255) if s > 32 else (0, 0, 0, 0))
        icon = canvas.resize((int(s * 0.86), int(s * 0.86)), Image.LANCZOS)
        bg.alpha_composite(icon, ((s - icon.width) // 2, (s - icon.height) // 2))
        bg.save(OUT / f"icon-{s}.png")
    print("logo ok", swan.size)


def og():
    """Vorschaubild für Messenger/Suchmaschinen, 1200x630: Logo + Titel, ohne Gästefotos."""
    from PIL import ImageDraw, ImageFont
    W, H = 1200, 630
    paper, green, deep, muted, clay = (246, 240, 228), (44, 106, 83), (27, 69, 54), (79, 93, 85), (160, 82, 45)
    im = Image.new("RGB", (W, H), paper)
    d = ImageDraw.Draw(im)
    # weicher Teich unten rechts
    pond = Image.new("L", (W, H), 0)
    ImageDraw.Draw(pond).ellipse((560, 380, 1500, 860), fill=255)
    pond = pond.filter(ImageFilter.GaussianBlur(60))
    im = Image.composite(Image.new("RGB", (W, H), (219, 230, 220)), im, pond)
    d = ImageDraw.Draw(im)
    swan = Image.open(OUT / "swan-logo.png").convert("RGBA")
    swan = swan.resize((360, round(swan.height * 360 / swan.width)), Image.LANCZOS)
    im.paste(swan, (W - 360 - 70, H - swan.height - 150), swan)
    def serif(size, italic=False):
        f = ImageFont.truetype(str(ROOT / "fonts" / ("fraunces-i.woff2" if italic else "fraunces.woff2")), size)
        f.set_variation_by_axes([144, 400])  # opsz, wght – wie auf der Website (Gewicht 400)
        return f
    sans = lambda s, bold=False: ImageFont.truetype(str(ROOT / "fonts" / ("atkinson-700.woff2" if bold else "atkinson-400.woff2")), s)
    d.line((80, 112, 130, 112), fill=green, width=3)
    d.text((148, 112), "TAGESPFLEGE IN ROSTOCK-REUTERSHAGEN", font=sans(24, True), fill=green, anchor="lm")
    d.text((76, 170), "Tagsüber in", font=serif(104), fill=(19, 40, 31))
    d.text((76, 280), "guten Händen.", font=serif(104, True), fill=green)
    d.text((80, 452), "Mo–Fr 8–16 Uhr · Hol- und Bringdienst", font=sans(30), fill=muted)
    d.text((80, 500), "0381 29461204", font=sans(34, True), fill=deep)
    d.text((80, 560), "Reutershäger Tagespflege · Goerdelerstraße 18a", font=sans(24), fill=muted)
    im.save(OUT / "og.jpg", quality=88)
    print("og ok")


if __name__ == "__main__":
    photos(); team(); logo(); og()
