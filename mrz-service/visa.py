"""قراءة رقم التأشيرة وتاريخي الإصدار والانتهاء من ملف التأشيرة (PDF أو صورة).

التأشيرة السعودية الإلكترونية (KSA eVisa) جدول: عنوان إنجليزي يسار، القيمة في
الوسط، عنوان عربي يمين — «Visa No. / رقم التأشيرة»، «Date of Issue / صالحة اعتبارا من»،
«Valid Until / صالحة لغاية». فنقرأ صفاً صفاً: الصف الذي فيه العنوان، والقيمة في نفس الصف.

PDF فيه نص: نجمع كلماته في صفوف حسب مواضعها. PDF ممسوح أو صورة: نقرأه بـ Tesseract
وكل سطر صف. لو ما لقينا العناوين: الرقم = أكثر رقم طويل تكراراً، والتاريخان = أقرب
تاريخ ماضٍ وأبعد تاريخ قادم.

النتيجة اجتهادية؛ التطبيق يعرضها للمراجعة ويسمح بتعديلها، وكل تعديل يُسجَّل.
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
LONG_NUMBER = re.compile(r"(?<![\d/.\-])(\d{8,12})(?![\d/.\-])")

# PDF أحياناً يُخرج الإنجليزي معكوس الترتيب («Until Valid»، «.No Visa»)، فنقبل الترتيبين
NUMBER_LABELS = [r"visa\s*(?:no|number|num|#)", r"no\.?\s*visa\b", r"رقم\s*التأشير[ةه]", r"e[\s\-]?visa\s*(?:no|number)"]
ISSUE_LABELS = [r"date\s*of\s*issue", r"issue\s*of\s*date", r"issu(?:e|ing)\s*date", r"valid\s*from", r"صالحة\s*اعتبار\S*\s*من", r"تاريخ\s*ال[إا]صدار"]
EXPIRY_LABELS = [r"valid\s*(?:until|till|to|thru|through)", r"(?:until|till)\s*valid", r"date\s*of\s*expiry", r"expir(?:y|ation)\s*date", r"صالحة\s*(?:لغاية|حتى|إلى|الى)", r"تاريخ\s*الانتهاء"]
# رقم طلب التأشيرة (Application No.): حرف ثم أرقام، مثل E829976816
APPLICATION_LABELS = [r"application\s*(?:no|number|#)", r"no\.?\s*application", r"رقم\s*الطلب"]
APPLICATION_NO = re.compile(r"\b([A-Z]\d{7,11})\b")
# صفوف فيها رقم طويل لكنه ليس رقم التأشيرة
NOT_NUMBER_ROW = re.compile(r"application|رقم\s*الطلب|passport|جواز", re.I)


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


def _first_date(s: str):
    return next((d for d in (_to_date(m) for m in DATE.finditer(s)) if d), None)


def _rows_with(rows, labels):
    """الصفوف التي فيها أحد العناوين (نجرب الصف ومعكوسه للعربي المكتوب بالترتيب المرئي)."""
    for row in rows:
        if any(re.search(lab, row, re.I) or re.search(lab, row[::-1], re.I) for lab in labels):
            yield row


def _row_date(rows, labels):
    for row in _rows_with(rows, labels):
        d = _first_date(row)
        if d:
            return d
    return None


def _row_number(rows):
    for row in _rows_with(rows, NUMBER_LABELS):
        if NOT_NUMBER_ROW.search(row):
            continue
        m = LONG_NUMBER.search(row)
        if m:
            return m.group(1)
    return None


def _application(rows, text: str):
    for row in _rows_with(rows, APPLICATION_LABELS):
        if re.search(r"passport|جواز", row, re.I):
            continue
        m = APPLICATION_NO.search(row.upper())
        if m:
            return m.group(1)
    for lab in APPLICATION_LABELS:
        m = re.search(lab + r"[\s.:：#\-]*([A-Z]\d{7,11})\b", text, re.I)
        if m:
            return m.group(1).upper()
    return None


def _dates_after(text: str, labels, window=60):
    """احتياطي على النص المتصل: أول تاريخ بعد العنوان."""
    best = None
    for lab in labels:
        for m in re.finditer(lab, text, re.I):
            d = _first_date(text[m.end(): m.end() + window])
            if d and (best is None or m.start() < best[0]):
                best = (m.start(), d)
    return best[1] if best else None


def _number(text: str):
    for lab in NUMBER_LABELS:
        m = re.search(lab + r"[\s.:：#\-]*(\d{8,12})\b", text, re.I)
        if m:
            return m.group(1)
    # بدون عنوان: أكثر رقم طويل تكراراً (الرقم يتكرر في الجدول وتحت الباركود)
    nums = LONG_NUMBER.findall(text)
    if not nums:
        return None
    return max(set(nums), key=lambda n: (nums.count(n), len(n)))


def _pdf_rows(page) -> list[str]:
    """كلمات الصفحة مجمّعة في صفوف حسب الارتفاع، ومرتبة من اليسار لليمين."""
    rows = []
    for x0, y0, x1, y1, w, *_ in sorted(page.get_text("words"), key=lambda t: ((t[1] + t[3]) / 2, t[0])):
        cy, h = (y0 + y1) / 2, y1 - y0
        for r in rows:
            if abs(r["cy"] - cy) < max(r["h"], h) * 0.5:
                r["w"].append((x0, w))
                break
        else:
            rows.append({"cy": cy, "h": h, "w": [(x0, w)]})
    return [" ".join(w for _, w in sorted(r["w"])) for r in rows]


def _ocr(img: Image.Image) -> str:
    img = ImageOps.exif_transpose(img).convert("L")
    if img.width < 1600:
        k = 1600 / img.width
        img = img.resize((1600, round(img.height * k)), Image.LANCZOS)
    return pytesseract.image_to_string(ImageOps.autocontrast(img), lang="eng")


def _text(data: bytes, mime: str):
    """(النص كاملاً، الصفوف). صفوف OCR هي أسطره؛ صفوف PDF من مواضع الكلمات."""
    if mime == "application/pdf" or data[:4] == b"%PDF":
        doc = fitz.open(stream=data, filetype="pdf")
        pages = list(doc)[:3]
        text = "\n".join(p.get_text() for p in pages)
        if len(re.sub(r"\s", "", text)) >= 40:
            return text, [r for p in pages for r in _pdf_rows(p)]
        # PDF ممسوح: نرسم الصفحات ونقرأها
        text = "\n".join(_ocr(Image.open(io.BytesIO(p.get_pixmap(dpi=200).tobytes("png")))) for p in pages)
        return text, text.splitlines()
    text = _ocr(Image.open(io.BytesIO(data)))
    return text, text.splitlines()


def parse_visa(text: str, rows: list[str]) -> dict:
    out = {}
    n = _row_number(rows) or _number(text)
    if n:
        out["visa_number"] = n
    a = _application(rows, text)
    if a:
        out["application_no"] = a
    issued = _row_date(rows, ISSUE_LABELS) or _dates_after(text, ISSUE_LABELS)
    expires = _row_date(rows, EXPIRY_LABELS) or _dates_after(text, EXPIRY_LABELS)
    if not (issued and expires):
        # بدون عناوين: أقرب تاريخ ماضٍ = الإصدار، وأبعد تاريخ قادم = الانتهاء (نتجاهل الميلاد البعيد)
        today = date.today()
        near = sorted({d for d in (_to_date(m) for m in DATE.finditer(text)) if d and abs((d - today).days) < 3 * 365})
        if not issued:
            past = [d for d in near if d <= today]
            issued = past[-1] if past else None
        if not expires:
            future = [d for d in near if issued is None or d > issued]
            expires = future[-1] if future else None
    if issued and expires and expires <= issued:
        expires = None
    if issued:
        out["issued_at"] = issued.isoformat()
    if expires:
        out["expires_at"] = expires.isoformat()
    return out


def read_visa(data: bytes, mime: str) -> dict:
    text, rows = _text(data, mime)
    return parse_visa(text, rows)
