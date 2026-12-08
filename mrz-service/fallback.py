"""Second MRZ pass for when PassportEye's own read fails its check digits.

PassportEye finds the MRZ by looking for a dense text box; on photos of a
passport booklet (glare, hologram, slight angle) that box often starts a few
characters late, so every field slides along the line (e.g. "77SDN9611…"
instead of "P117459477SDN9611…"). Here we OCR the lower part of the page
ourselves, across its full width and at several contrasts, keep the lines
that look like MRZ text, and let PassportEye's parser score each pair by its
check digits. The best scoring pair wins.
"""
import re

import numpy as np
import pytesseract
from passporteye.mrz.text import MRZ
from PIL import Image, ImageFilter, ImageOps

WHITELIST = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789<"
CONFIG = f"--oem 1 --psm 6 -c tessedit_char_whitelist={WHITELIST}"


def _flatten(part: Image.Image) -> Image.Image:
    """Divide by the blurred background: removes shadows and glare gradients
    (a finger or the booklet's curve darkens one side and Tesseract then drops
    the first characters of each line)."""
    a = np.asarray(part, dtype=np.float32)
    bg = np.asarray(part.filter(ImageFilter.GaussianBlur(radius=max(8, part.width // 60))), dtype=np.float32)
    out = np.clip(a / (bg + 1.0) * 235.0, 0, 255).astype(np.uint8)
    return Image.fromarray(out)


def _variants(img: Image.Image):
    """Bottom of the page, upscaled, in a few contrasts."""
    img = ImageOps.exif_transpose(img).convert("L")
    w, h = img.size
    for top in (0.55, 0.35, 0.0):
        part = img.crop((0, int(h * top), w, h))
        scale = max(1.0, 2000 / part.width)
        if scale > 1:
            part = part.resize((int(part.width * scale), int(part.height * scale)), Image.LANCZOS)
        flat = _flatten(part)
        yield flat
        for t in (150, 190):
            yield flat.point(lambda p, t=t: 255 if p > t else 0)
        yield ImageOps.autocontrast(part, cutoff=2)


def _mrz_lines(text: str):
    out = []
    for line in text.splitlines():
        s = re.sub(r"\s+", "", line.upper())
        # سطر MRZ: طويل وفيه فواصل < ، أو طويل وكله أحرف/أرقام (السطر الثاني)
        if len(s) >= 30 and (s.count("<") >= 2 or re.fullmatch(r"[A-Z0-9<]{38,}", s)):
            out.append(s)
    return out


def _fix_line2(s: str) -> str:
    """Positions that can only be digits: undo common OCR letter swaps."""
    s = (s + "<" * 44)[:44]
    to_digit = str.maketrans({"O": "0", "Q": "0", "D": "0", "I": "1", "L": "1", "Z": "2", "S": "5", "B": "8", "G": "6"})
    chars = list(s)
    for i in [9, *range(13, 20), *range(21, 28)]:
        chars[i] = chars[i].translate(to_digit)
    return "".join(chars)


def _score(mrz) -> int:
    return int(mrz.valid_score) if mrz is not None else -1


def read_fallback(img: Image.Image):
    """Returns (mrz, line1, line2) for the best read found, or None."""
    best = None
    for part in _variants(img):
        try:
            text = pytesseract.image_to_string(part, lang="eng", config=CONFIG)
        except Exception:
            continue
        lines = _mrz_lines(text)
        for i in range(len(lines) - 1):
            l1 = lines[i]
            # OCR يضيف أحياناً حرفاً أو اثنين قبل بداية السطر (ظل أو حافة)
            start = l1.find("P", 0, 4)
            if start < 0:
                continue
            l1 = (l1[start:] + "<" * 44)[:44]
            l2 = _fix_line2(lines[i + 1])
            try:
                mrz = MRZ([l1, l2])
            except Exception:
                continue
            if _score(mrz) > _score(best[0] if best else None):
                best = (mrz, l1, l2)
            if mrz.valid_score >= 100:
                return best
    return best
