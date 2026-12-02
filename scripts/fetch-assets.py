#!/usr/bin/env python3
"""Download CC0 Poly Haven assets, build plates and linen tints for the preview."""
import base64, json, os, sys, urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
UA = {"User-Agent": "RolanPro-3d-preview/1.0 (GitHub Pages build; CC0 assets)"}
OUT = ROOT / "assets"

def get(url, dest: Path):
    dest.parent.mkdir(parents=True, exist_ok=True)
    print("GET", url, "->", dest.relative_to(ROOT), flush=True)
    req = urllib.request.Request(url, headers=UA)
    with urllib.request.urlopen(req, timeout=180) as r:
        dest.write_bytes(r.read())
    print("  ", dest.stat().st_size, "bytes", flush=True)

def main():
    OUT.mkdir(parents=True, exist_ok=True)
    manifest = json.loads((ROOT / "assets-manifest.json").read_text())
    for rel, url in manifest.items():
        get(url, OUT / rel)

    from PIL import Image, ImageOps
    # 3k backplates (names used by main.js)
    plates = {
        "hdri/umhlanga_sunrise_tonemapped.jpg": "hdri/umhlanga_plate_3k.jpg",
        "hdri/lakeside_night_tonemapped.jpg": "hdri/lakeside_night_plate_3k.jpg",
    }
    for src, dst in plates.items():
        im = Image.open(OUT / src)
        im.resize((3072, 1536), Image.LANCZOS).save(OUT / dst, quality=84)
        print("plate", dst, (OUT / dst).stat().st_size, flush=True)
        (OUT / src).unlink()  # drop the huge 8k source

    linen = Image.open(OUT / "tex/rough_linen_diff_1k.jpg").convert("L")
    linen = ImageOps.autocontrast(linen, cutoff=1).point(lambda v: int(150 + (v - 128) * 0.45))
    ImageOps.colorize(linen, (150, 138, 120), (242, 234, 220)).save(OUT / "tex/linen_oat_diff_1k.jpg", quality=90)
    ImageOps.colorize(linen, (120, 108, 92), (214, 202, 182)).save(OUT / "tex/linen_sand_diff_1k.jpg", quality=90)

    poster_b64 = ROOT / "poster.jpg.b64"
    (OUT / "poster.jpg").write_bytes(base64.b64decode(poster_b64.read_text()))
    print("ok", flush=True)

if __name__ == "__main__":
    try:
        main()
    except Exception as e:
        print("FAILED:", type(e).__name__, e, file=sys.stderr)
        sys.exit(1)
