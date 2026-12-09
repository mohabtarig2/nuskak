"""قراءة رقم التأشيرة وتاريخي الإصدار والانتهاء من ملف التأشيرة (PDF أو صورة).

التأشيرة الإلكترونية غالباً PDF فيه نص حقيقي: نقرأ النص مباشرة. لو PDF ممسوح
(بدون نص) أو صورة، نحوّله لصورة ونقرأه بـ Tesseract.

نبحث عن العناوين الإنجليزية/العربية الشائعة (Visa No، Valid until، تاريخ الإصدار…)
ونأخذ أول قيمة بعدها. لو ما لقينا عنواناً: الرقم = أطول رقم من 8–12 خانة،
والتاريخان = أقدم وأحدث تاريخ ميلادي معقول في الملف.

النتيجة اجتهادية؛ التطبيق يعرضها للمراجعة ويسمح بتعديلها.
"""
import io
import re
from datetime import date

import fitz  # PyMuPDF
import pytesseract
from PIL import Image, ImageOps

MONTHS = {m: i + 1 for i, m in enumerate(["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"])}

# التاريخ: 25/03/2024 · 2024-03-25 · 25 MAR 2024 · 25-Mar-2024
DATE = re.compile(
    r"(?P<d1>\d{1,2})\s*[/.\-]\s*(?P<m1>\d{1,2})\s*[/.\-]\s*(?P<y1>(?:19|20)\d{2})"
    r"|(?P<y2>(?:19|20)\d{2})\s*[/.\-]\s*(?P<m2>\d{1,2})\s*[/.\-]\s*(?P<d2>\d{1,2})"
    r"|(?P<d3>\d{1,2})\s*[ \-/.]?\s*(?P<m3>[A-Za-z]{3})[A-Za-z]*\.?\s*[ \-/.,]?\s*(?P<y3>(?:19|20)\d{2})"
)

NUMBER_LABELS = [r"visa\s*(?:no|number|num|#)\.?", r"رقم\s*التأشير[ةه]", r"e[\s\-]?visa\s*(?:no|number)", r"application\s*(?:no|number)"]
ISSUE_LABELS = [r"date\s*of\s*issue", r"issu(?:e|ing|ed)\s*(?:date|on)?", r"valid\s*from", r"تاريخ\s*الإصدار", r"تاريخ\s*الاصدار", r"صدرت"]
EXPIRY_LABELS = [r"date\s*of\s*expiry", r"expir(?:y|es|ation)\s*(?:date|on)?", r"valid\s*(?:until|till|to|thru|through)", r"تاريخ\s*الانتهاء", r"صالحة\s*حتى", r"تنتهي", r"انتهاء"]


def _to_date(m: re.Match):
    g = m.groupdict()
    try:
        if g["y1"]:
            return date(int(g["y1"]), int(g["m1"]), int(g["d1"]))
        if g["y2"]:
            return date(int(g["y2"]), int(g["m2"]), int(g["d2"]))
        if g["y3"] and g["m3"][:3].upper() in MONTHS:
            return date(int(g["y3"]), MONTHS[g["m3"][:3].upper()], int(g["d3"]))
    except ValueError:
        return None
    return None


def _dates_after(text: str, labels, window=80):
    """أول تاريخ يأتي بعد أي عنوان من القائمة (في حدود نافذة قصيرة)."""
    best = None
    for lab in labels:
        for m in re.finditer(lab, text, re.I):
            seg = text[m.end(): m.end() + window]
            d = next((x for x in (_to_date(dm) for dm in DATE.finditer(seg)) if x), None)
            if d and (best is None or m.start() < best[0]):
                best = (m.start(), d)
    return best[1] if best else None


def _number(text: str):
    for lab in NUMBER_LABELS:
        m = re.search(lab + r"[\s:：#\-]*([A-Z]?\d[\d\s]{6,14}\d)", text, re.I)
        if m:
            return re.sub(r"\s", "", m.group(1))
    # بدون عنوان: أكثر رقم طويل تكراراً (الرقم يتكرر عادة في الباركود والنص)
    nums = re.findall(r"(?<![\d/.\-])(\d{8,12})(?![\d/.\-])", text)
    if not nums:
        return None
    return max(set(nums), key=lambda n: (nums.count(n), len(n)))


def _ocr(img: Image.Image) -> str:
    img = ImageOps.exif_transpose(img).convert("L")
    if img.width < 1600:
        k = 1600 / img.width
        img = img.resize((1600, round(img.height * k)), Image.LANCZOS)
    return pytesseract.image_to_string(ImageOps.autocontrast(img), lang="eng")


def _text(data: bytes, mime: str) -> str:
    if mime == "application/pdf" or data[:4] == b"%PDF":
        doc = fitz.open(stream=data, filetype="pdf")
        pages = list(doc)[:3]
        text = "\n".join(p.get_text() for p in pages)
        if len(re.sub(r"\s", "", text)) >= 40:
            return text
        # PDF ممسوح: نرسم الصفحات ونقرأها
        out = []
        for p in pages:
            pix = p.get_pixmap(dpi=200)
            out.append(_ocr(Image.open(io.BytesIO(pix.tobytes("png")))))
        return "\n".join(out)
    return _ocr(Image.open(io.BytesIO(data)))


def read_visa(data: bytes, mime: str) -> dict:
    text = _text(data, mime)
    out = {}
    n = _number(text)
    if n:
        out["visa_number"] = n
    issued = _dates_after(text, ISSUE_LABELS)
    expires = _dates_after(text, EXPIRY_LABELS)
    if not (issued and expires):
        # بدون عناوين: أقدم تاريخ قريب = الإصدار، وأحدث تاريخ = الانتهاء
        today = date.today()
        all_dates = sorted({d for d in (_to_date(m) for m in DATE.finditer(text)) if d and abs((d - today).days) < 3 * 365})
        if not issued:
            past = [d for d in all_dates if d <= today]
            issued = past[-1] if past else None
        if not expires:
            future = [d for d in all_dates if issued is None or d > issued]
            expires = future[-1] if future else None
    if issued and expires and expires <= issued:
        expires = None
    if issued:
        out["issued_at"] = issued.isoformat()
    if expires:
        out["expires_at"] = expires.isoformat()
    out["text_found"] = bool(text.strip())
    return out
