"""قص الصورة الشخصية من صفحة بيانات الجواز.

نكشف الوجوه بـ Haar cascade (OpenCV)، ونأخذ أكبر وجه — الصورة الرئيسية؛ الصورة
الشبحية الصغيرة في بعض الجوازات أصغر منها. ثم نقص حوله بنسبة صورة الجواز 3.5×4.5
مع الرأس والكتفين، ونرجعها JPEG.
"""
import io

import cv2
import numpy as np
from PIL import Image, ImageOps

CASCADES = [cv2.CascadeClassifier(cv2.data.haarcascades + n) for n in ("haarcascade_frontalface_alt2.xml", "haarcascade_frontalface_default.xml")]
CLAHE = cv2.createCLAHE(clipLimit=2.0, tileGridSize=(8, 8))
RATIO = 3.5 / 4.5  # عرض / ارتفاع


def _faces(gray: np.ndarray):
    """أول محاولة تلقى وجهاً بحجم معقول. (تسوية الهيستوجرام الكاملة تُضيّع الوجه على خلفية الجواز.)"""
    side = min(gray.shape[:2])
    lo, hi = max(36, side // 16), side * 0.5
    for cascade in CASCADES:
        for im in (gray, CLAHE.apply(gray)):
            found = [f for f in cascade.detectMultiScale(im, scaleFactor=1.05, minNeighbors=5, minSize=(lo, lo)) if f[2] <= hi]
            if found:
                return found
    return []


def crop_face(data: bytes) -> bytes | None:
    img = ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert("RGB")
    # نكشف على نسخة مصغّرة (أسرع)، ونقص من الأصل
    k = min(1.0, 1200 / max(img.size))
    small = img.resize((round(img.width * k), round(img.height * k))) if k < 1 else img
    gray = cv2.cvtColor(np.asarray(small), cv2.COLOR_RGB2GRAY)
    found = _faces(gray)
    if len(found) == 0:
        return None
    x, y, w, h = (v / k for v in max(found, key=lambda f: f[2] * f[3]))

    # الوجه ≈ 55% من عرض الصورة، ومركزه أعلى من المنتصف قليلاً
    cw = w / 0.55
    ch = cw / RATIO
    cx, cy = x + w / 2, y + h / 2
    left, top = cx - cw / 2, cy - ch * 0.45
    # لا نخرج عن الصفحة: نزيح المربع، وإن كان أكبر منها نصغّره
    cw = min(cw, img.width, img.height * RATIO)
    ch = cw / RATIO
    left = min(max(0, left), img.width - cw)
    top = min(max(0, top), img.height - ch)
    out = img.crop((round(left), round(top), round(left + cw), round(top + ch)))
    if out.width > 700:
        out = out.resize((700, round(700 / RATIO)), Image.LANCZOS)
    buf = io.BytesIO()
    out.save(buf, "JPEG", quality=88)
    return buf.getvalue()
