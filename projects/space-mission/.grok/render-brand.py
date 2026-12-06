#!/usr/bin/env python3
"""Compose Apsis share cards from the sim palette. Staging only."""
from __future__ import annotations

import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path("/workspace/.grok")
FONT_PATH = ROOT / "fonts" / "Syne-variable.ttf"
SCALE = 2

INK = np.array([7, 9, 12], dtype=np.float32)
BONE = (231, 226, 214)
STAR = (227, 164, 69)
CORAL = (227, 106, 74)
ICE = (142, 182, 198)
COPPER = (208, 138, 76)
SAGE = (115, 150, 122)
MOON = (142, 182, 198)


def mix(color, toward, amount):
    return tuple(color[i] + (toward - color[i]) * amount for i in range(3))


def font_at(size: int) -> ImageFont.FreeTypeFont:
    font = ImageFont.truetype(str(FONT_PATH), size)
    font.set_variation_by_axes([700])
    return font


def tracked_width(font, text: str, tracking: float) -> float:
    width = 0.0
    for i, ch in enumerate(text):
        width += font.getlength(ch)
        if i < len(text) - 1:
            width += tracking
    return width


def fit_font(text: str, target: float, tracking_em: float):
    lo, hi = 8, 800
    best = font_at(lo)
    best_tracking = 0.0
    while lo <= hi:
        mid = (lo + hi) // 2
        font = font_at(mid)
        tracking = tracking_em * mid
        width = tracked_width(font, text, tracking)
        if width <= target:
            best = font
            best_tracking = tracking
            lo = mid + 1
        else:
            hi = mid - 1
    return best, best_tracking


def text_mask(text: str, font, tracking: float) -> Image.Image:
    widths = [font.getlength(ch) for ch in text]
    total = sum(widths) + tracking * (len(text) - 1)
    bbox = font.getbbox(text)
    ascent = -bbox[1]
    descent = bbox[3]
    # generous pad for blur
    pad = 48
    w = int(math.ceil(total)) + pad * 2
    h = int(math.ceil(ascent + descent)) + pad * 2
    mask = Image.new("L", (w, h), 0)
    draw = ImageDraw.Draw(mask)
    x = pad
    y = pad - bbox[1]
    for ch, cw in zip(text, widths):
        draw.text((x, y), ch, font=font, fill=255)
        x += cw + tracking
    ink = mask.point(lambda p: 255 if p > 16 else 0)
    ys, xs = np.nonzero(np.array(ink))
    return mask, (int(xs.min()) if len(xs) else 0, int(ys.min()) if len(ys) else 0, int(xs.max()) if len(xs) else 0, int(ys.max()) if len(ys) else 0)


def paste_title(base: Image.Image, text: str, font, tracking: float, origin, fill, shadow=8):
    """origin is the top-left of the ink bounding box in base pixels."""
    mask, (x0, y0, x1, y1) = text_mask(text, font, tracking)
    layer = Image.new("RGBA", base.size, (0, 0, 0, 0))
    # shadow
    shadow_mask = mask.filter(ImageFilter.GaussianBlur(shadow))
    shadow_layer = Image.new("RGBA", base.size, (0, 0, 0, 0))
    ox = int(round(origin[0] - x0))
    oy = int(round(origin[1] - y0))
    shadow_layer.paste((4, 6, 8, 180), (ox, oy), shadow_mask)
    layer = Image.alpha_composite(layer, shadow_layer)
    ink = Image.new("RGBA", base.size, (0, 0, 0, 0))
    ink.paste((*fill, 255), (ox, oy), mask)
    layer = Image.alpha_composite(layer, ink)
    out = Image.alpha_composite(base.convert("RGBA"), layer)
    return out.convert("RGB"), (ox + x0, oy + y0, ox + x1, oy + y1)


def dust(canvas, rng, count, warm_frac=0.16):
    h, w = canvas.shape[:2]
    ang = rng.random(count) * math.tau
    dist = np.power(rng.random(count), 0.62) * max(w, h) * 0.58
    xs = w * 0.5 + np.cos(ang) * dist
    ys = h * 0.5 + np.sin(ang) * dist * 0.78
    radii = np.where(rng.random(count) < 0.08, 1.7, 0.45 + rng.random(count) * 1.05) * (w / 1200)
    alphas = 0.16 + rng.random(count) * 0.42
    warm = rng.random(count) < warm_frac
    yy, xx = np.ogrid[:h, :w]
    for x, y, r, a, is_warm in zip(xs, ys, radii, alphas, warm):
        if x < -4 or y < -4 or x > w + 4 or y > h + 4:
            continue
        r = float(r)
        x0 = max(0, int(x - r - 2))
        x1 = min(w, int(x + r + 3))
        y0 = max(0, int(y - r - 2))
        y1 = min(h, int(y + r + 3))
        if x0 >= x1 or y0 >= y1:
            continue
        subx = xx[0, x0:x1]
        suby = yy[y0:y1, 0][:, None]
        d = np.sqrt((subx - x) ** 2 + (suby - y) ** 2)
        m = np.clip(1 - d / max(r, 0.4), 0, 1) ** 1.4
        color = np.array(STAR if is_warm else BONE, dtype=np.float32) / 255
        canvas[y0:y1, x0:x1] += m[..., None] * color * float(a)


def stamp_glow(canvas, cx, cy, radius, inner, outer):
    h, w = canvas.shape[:2]
    reach = radius * 3.6
    x0 = max(0, int(cx - reach - 1))
    x1 = min(w, int(cx + reach + 2))
    y0 = max(0, int(cy - reach - 1))
    y1 = min(h, int(cy + reach + 2))
    yy, xx = np.mgrid[y0:y1, x0:x1]
    d = np.sqrt((xx - cx) ** 2 + (yy - cy) ** 2)
    t = np.clip(d / reach, 0, 1)
    # amber core falling through coral into nothing
    amp = (1 - t) ** 1.85
    col = np.zeros(canvas[y0:y1, x0:x1].shape, dtype=np.float32)
    inner_a = np.array(inner, dtype=np.float32) / 255
    outer_a = np.array(outer, dtype=np.float32) / 255
    # blend inner->outer across the glow
    mix_t = np.clip(t / 0.55, 0, 1)[..., None]
    col = inner_a * (1 - mix_t) + outer_a * mix_t
    canvas[y0:y1, x0:x1] += col * (amp * 0.55)[..., None]


def stamp_body(canvas, cx, cy, radius, color, star=False):
    h, w = canvas.shape[:2]
    x0 = max(0, int(cx - radius - 2))
    x1 = min(w, int(cx + radius + 3))
    y0 = max(0, int(cy - radius - 2))
    y1 = min(h, int(cy + radius + 3))
    yy, xx = np.mgrid[y0:y1, x0:x1]
    dx = xx - cx
    dy = yy - cy
    rr = np.sqrt(dx * dx + dy * dy)
    mask = rr <= radius
    hi_amt = 0.72 if star else 0.48
    hi = np.array(mix(color, 255, hi_amt), dtype=np.float32) / 255
    mid = np.array(color, dtype=np.float32) / 255
    lo = np.array(mix(color, 0, 0.45), dtype=np.float32) / 255
    # highlight sits up-left, matching draw.ts
    hx = dx + radius * 0.34
    hy = dy + radius * 0.38
    hd = np.sqrt(hx * hx + hy * hy) / (radius * 1.25)
    hd = np.clip(hd, 0, 1)
    # 0 highlight, ~0.42 body color, 1 limb
    c = np.empty(xx.shape + (3,), dtype=np.float32)
    near = hd <= 0.42
    u = np.zeros_like(hd)
    u[near] = hd[near] / 0.42
    u[~near] = (hd[~near] - 0.42) / 0.58
    for i in range(3):
        a = hi[i] * (1 - u) + mid[i] * u
        b = mid[i] * (1 - u) + lo[i] * u
        c[..., i] = np.where(near, a, b)
    edge = np.clip((radius - rr) / 1.25, 0, 1)
    m = mask.astype(np.float32) * edge
    region = canvas[y0:y1, x0:x1]
    region[:] = region * (1 - m[..., None]) + c * m[..., None]


def ellipse_points(cx, cy, rx, ry, a0, a1, n):
    pts = []
    for i in range(n):
        t = a0 + (a1 - a0) * (i / max(1, n - 1))
        pts.append((cx + rx * math.cos(t), cy + ry * math.sin(t)))
    return pts


def draw_arc(draw, pts, color, width, alpha0, alpha1):
    for i in range(1, len(pts)):
        t = i / (len(pts) - 1)
        a = int(alpha0 + (alpha1 - alpha0) * t)
        draw.line([pts[i - 1], pts[i]], fill=(*color, a), width=width)


def vignette(canvas, strength=0.58, inner=0.32):
    h, w = canvas.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w]
    nx = (xx - w / 2) / (w * 0.72)
    ny = (yy - h / 2) / (h * 0.70)
    v = np.sqrt(nx * nx + ny * ny)
    edge = np.clip((v - inner) / 0.85, 0, 1) ** 1.25
    canvas *= (1 - strength * edge)[..., None]


def render_plate(w, h, spec):
    s = spec["scale"]
    canvas = np.zeros((h, w, 3), dtype=np.float32)
    canvas[:] = INK / 255
    dust(canvas, np.random.default_rng(spec["seed"]), spec["dust"], spec.get("warm", 0.14))

    # orbits + trails on a transparent plate
    plate = Image.fromarray(np.clip(canvas * 255, 0, 255).astype(np.uint8), "RGB").convert("RGBA")
    overlay = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    draw = ImageDraw.Draw(overlay)
    for orbit in spec["orbits"]:
        pts = ellipse_points(orbit["cx"], orbit["cy"], orbit["rx"], orbit["ry"], 0, math.tau, 240)
        draw_arc(draw, pts, orbit["color"], orbit["width"], orbit["alpha"], orbit["alpha"])
    for trail in spec["trails"]:
        pts = ellipse_points(
            trail["cx"], trail["cy"], trail["rx"], trail["ry"], trail["a0"], trail["a1"], trail["n"]
        )
        draw_arc(draw, pts, trail["color"], trail["width"], trail["a_tail"], trail["a_head"])
    plate = Image.alpha_composite(plate, overlay)
    canvas = np.asarray(plate.convert("RGB"), dtype=np.float32) / 255

    for glow in spec["glows"]:
        stamp_glow(canvas, glow["cx"], glow["cy"], glow["r"], glow["inner"], glow["outer"])
    # larger bodies first
    for body in sorted(spec["bodies"], key=lambda b: -b["r"]):
        stamp_body(canvas, body["cx"], body["cy"], body["r"], body["color"], body.get("star", False))

    vignette(canvas, spec.get("vig", 0.56), spec.get("vig_inner", 0.30))
    if spec.get("bottom_quiet"):
        yy = np.linspace(0, 1, h)[:, None]
        start = spec["bottom_quiet"]
        fade = np.clip((yy - start) / (1 - start), 0, 1) ** 1.1
        canvas *= (1 - 0.55 * fade)[..., None]

    img = Image.fromarray(np.clip(canvas * 255, 0, 255).astype(np.uint8), "RGB")
    return img


def build_og():
    W, H = 1200 * SCALE, 630 * SCALE
    text = "Apsis"
    target = 0.56 * W
    font, tracking = fit_font(text, target, 0.012)
    # measure ink
    mask, box = text_mask(text, font, tracking)
    ink_w = box[2] - box[0]
    ink_h = box[3] - box[1]
    ox = (W - ink_w) / 2
    oy = (H - ink_h) / 2 - 6 * SCALE  # optical center, a hair above
    title_box = (ox, oy, ox + ink_w, oy + ink_h)

    cx, cy = W * 0.50, H * 0.50
    rx, ry = W * 0.405, H * 0.33
    # bodies in final*scale space
    def ep(a, radius_px):
        return {
            "cx": cx + rx * math.cos(a),
            "cy": cy + ry * math.sin(a),
            "r": radius_px * SCALE,
        }

    # Gold star sits in the dark pocket under the word, inside the orbit,
    # with its halo kept clear of the ink.
    star_r = 20 * SCALE
    star_cy = title_box[3] + star_r * 4.05
    star = {
        "cx": W * 0.50,
        "cy": star_cy,
        "r": star_r,
        "color": STAR,
        "star": True,
    }
    # Halo must clear the ink; the body must stay inside the orbit.
    glow_top = star_cy - star_r * 3.6
    if glow_top < title_box[3] + 8:
        raise SystemExit(f"star halo clips title: glow_top={glow_top} title_bottom={title_box[3]}")
    nx = (star["cx"] - cx) / rx
    ny = (star["cy"] - cy) / ry
    if nx * nx + ny * ny > 0.92:
        raise SystemExit(f"star falls outside the orbit: {nx*nx+ny*ny:.3f}")
    print(
        "star",
        round(star["cx"], 1),
        round(star["cy"], 1),
        "title",
        tuple(round(v, 1) for v in title_box),
        "ellipse",
        round(cx, 1),
        round(cy, 1),
        round(rx, 1),
        round(ry, 1),
    )
    copper = {**ep(math.radians(18), 0), "r": 18 * SCALE, "color": COPPER}
    sage = {**ep(math.radians(196), 0), "r": 15 * SCALE, "color": SAGE}
    moon = {**ep(math.radians(-78), 0), "r": 8 * SCALE, "color": MOON}

    spec = {
        "scale": SCALE,
        "seed": 19,
        "dust": 210,
        "orbits": [
            {
                "cx": cx,
                "cy": cy,
                "rx": rx,
                "ry": ry,
                "color": ICE,
                "width": max(2, int(1.4 * SCALE)),
                "alpha": 42,
            }
        ],
        "trails": [
            {
                "cx": cx,
                "cy": cy,
                "rx": rx,
                "ry": ry,
                "a0": math.radians(18 - 128),
                "a1": math.radians(18),
                "n": 90,
                "color": COPPER,
                "width": max(2, int(2.2 * SCALE)),
                "a_tail": 0,
                "a_head": 168,
            },
            {
                "cx": cx,
                "cy": cy,
                "rx": rx,
                "ry": ry,
                "a0": math.radians(196 - 150),
                "a1": math.radians(196),
                "n": 100,
                "color": SAGE,
                "width": max(2, int(2.0 * SCALE)),
                "a_tail": 0,
                "a_head": 150,
            },
            {
                "cx": cx,
                "cy": cy,
                "rx": rx,
                "ry": ry,
                "a0": math.radians(-78 - 70),
                "a1": math.radians(-78),
                "n": 50,
                "color": MOON,
                "width": max(2, int(1.5 * SCALE)),
                "a_tail": 0,
                "a_head": 130,
            },
        ],
        "glows": [
            {"cx": star["cx"], "cy": star["cy"], "r": star["r"], "inner": STAR, "outer": CORAL}
        ],
        "bodies": [star, copper, sage, moon],
    }
    img = render_plate(W, H, spec)
    img, ink_box = paste_title(img, text, font, tracking, (ox, oy), BONE, shadow=10 * SCALE // 2)
    return img, ink_box, (W, H), font.size


def build_banner():
    W, H = 1200 * SCALE, 264 * SCALE
    text = "Apsis"
    target = 0.34 * W
    font, tracking = fit_font(text, target, 0.018)
    mask, box = text_mask(text, font, tracking)
    ink_w = box[2] - box[0]
    ink_h = box[3] - box[1]
    ox = 72 * SCALE
    # Lockup in the left half, raised above the midline, clear of the bottom strip.
    oy = 36 * SCALE
    cx, cy = W * 0.70, H * 0.40
    rx, ry = W * 0.24, H * 0.20

    def ep(a):
        return cx + rx * math.cos(a), cy + ry * math.sin(a)

    star = {"cx": W * 0.50, "cy": H * 0.40, "r": 16 * SCALE, "color": STAR, "star": True}
    copper_a = math.radians(16)
    sage_a = math.radians(168)
    moon_a = math.radians(-40)
    copper = {"cx": ep(copper_a)[0], "cy": ep(copper_a)[1], "r": 11 * SCALE, "color": COPPER}
    sage = {"cx": ep(sage_a)[0], "cy": ep(sage_a)[1], "r": 9 * SCALE, "color": SAGE}
    moon = {"cx": ep(moon_a)[0], "cy": ep(moon_a)[1], "r": 5.5 * SCALE, "color": MOON}

    spec = {
        "scale": SCALE,
        "seed": 23,
        "dust": 120,
        "warm": 0.12,
        "bottom_quiet": 0.74,
        "vig": 0.42,
        "vig_inner": 0.4,
        "orbits": [
            {
                "cx": cx,
                "cy": cy,
                "rx": rx,
                "ry": ry,
                "color": ICE,
                "width": max(2, int(1.3 * SCALE)),
                "alpha": 48,
            }
        ],
        "trails": [
            {
                "cx": cx,
                "cy": cy,
                "rx": rx,
                "ry": ry,
                "a0": copper_a - math.radians(110),
                "a1": copper_a,
                "n": 70,
                "color": COPPER,
                "width": max(2, int(2.0 * SCALE)),
                "a_tail": 0,
                "a_head": 170,
            },
            {
                "cx": cx,
                "cy": cy,
                "rx": rx,
                "ry": ry,
                "a0": sage_a - math.radians(130),
                "a1": sage_a,
                "n": 70,
                "color": SAGE,
                "width": max(2, int(1.8 * SCALE)),
                "a_tail": 0,
                "a_head": 150,
            },
        ],
        "glows": [
            {"cx": star["cx"], "cy": star["cy"], "r": star["r"], "inner": STAR, "outer": CORAL}
        ],
        "bodies": [star, copper, sage, moon],
    }
    img = render_plate(W, H, spec)
    img, ink_box = paste_title(img, text, font, tracking, (ox, oy), BONE, shadow=7)
    return img, ink_box, (W, H), font.size


def report(name, ink_box, size):
    x0, y0, x1, y1 = ink_box
    w, h = size
    print(
        f"{name} ink x={x0}:{x1} y={y0}:{y1} "
        f"wfrac={(x1-x0)/w:.3f} "
        f"margins L={x0} T={y0} R={w-1-x1} B={h-1-y1} "
        f"right_half={x1 > w/2} bottom_fifth={y1 > h*0.8} "
        f"center_y={(y0+y1)/2:.1f} midline={h/2:.1f}"
    )


def main():
    og, og_box, og_size, og_font = build_og()
    ban, ban_box, ban_size, ban_font = build_banner()
    og.save(ROOT / "og-raw.png")
    ban.save(ROOT / "x-banner-raw.png")
    print("og font", og_font, "banner font", ban_font)
    report("og", og_box, og_size)
    report("banner", ban_box, ban_size)


if __name__ == "__main__":
    main()
