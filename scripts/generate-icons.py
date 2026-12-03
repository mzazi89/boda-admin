"""Renders the PWA icon set from the brand mark (no external deps beyond Pillow)."""
from PIL import Image, ImageDraw

INK = (11, 13, 18, 255)
VOLT = (0, 200, 83, 255)
ELECTRIC = (51, 102, 255, 255)

# Lightning bolt from the logo SVG, in a 24x24 viewBox.
BOLT = [(13.5, 2), (4, 13.2), (9.2, 13.2), (8.6, 22), (20, 10.4), (14.4, 10.4)]


def draw_icon(size: int, *, maskable: bool) -> Image.Image:
    scale = 4
    s = size * scale
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)

    if maskable:
        d.rectangle([0, 0, s, s], fill=INK)
        box = s * 0.30  # safe zone: bolt stays inside the central 40%
        origin = (s - box) / 2
        bolt_scale = box / 24
    else:
        radius = int(s * 0.22)
        d.rounded_rectangle([0, 0, s - 1, s - 1], radius=radius, fill=INK)
        bolt_scale = (s * 0.56) / 24
        origin = (s - 24 * bolt_scale) / 2

    # electric-blue glow behind the bolt
    glow = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    gd = ImageDraw.Draw(glow)
    cx, cy = s / 2, s / 2
    r = s * 0.34
    steps = 60
    for i in range(steps, 0, -1):
        t = i / steps
        alpha = int(26 * (1 - t) ** 2)
        rr = r * t
        gd.ellipse([cx - rr, cy - rr, cx + rr, cy + rr], fill=ELECTRIC[:3] + (alpha,))
    img.alpha_composite(glow)

    pts = [((x * bolt_scale) + origin, (y * bolt_scale) + origin) for x, y in BOLT]
    d.polygon(pts, fill=VOLT)

    return img.resize((size, size), Image.LANCZOS)


def save(img: Image.Image, path: str) -> None:
    img.save(path, "PNG", optimize=True)
    print("wrote", path, img.size)


if __name__ == "__main__":
    import os

    os.makedirs("public/icons", exist_ok=True)
    for size in (192, 512):
        save(draw_icon(size, maskable=False), f"public/icons/icon-{size}.png")
        save(draw_icon(size, maskable=True), f"public/icons/maskable-{size}.png")

    save(draw_icon(180, maskable=False), "public/icons/apple-touch-icon.png")
    save(draw_icon(512, maskable=False), "src/app/icon.png")
    save(draw_icon(180, maskable=False), "src/app/apple-icon.png")
