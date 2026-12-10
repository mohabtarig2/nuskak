"""فحوصات آلية بسيطة: الصورة الشخصية ونص إيصال التحويل.

photo_check: المقاس، وجود وجه واحد واضح وحجمه، الخلفية (فاتحة ومتجانسة)، والوضوح (حدة الصورة).
receipt_text: نص الإيصال (PDF نصي أو صورة عبر Tesseract) والأرقام الظاهرة فيه — للمطابقة مع المبلغ.
"""
import io
import re

import cv2
import numpy as np
import pytesseract
from PIL import Image, ImageOps

from face import _faces


def photo_check(data: bytes) -> dict:
    img = ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert("RGB")
    w, h = img.size
    k = min(1.0, 900 / max(w, h))
    small = img.resize((round(w * k), round(h * k))) if k < 1 else img
    arr = np.asarray(small)
    gray = cv2.cvtColor(arr, cv2.COLOR_RGB2GRAY)
    faces = _faces(gray)
    face_ratio = 0.0
    if len(faces):
        fx, fy, fw, fh = max(faces, key=lambda f: f[2] * f[3])
        face_ratio = float(fw) / small.width
    # الخلفية: شريط ضيق على الحواف العليا والجانبية (الأسفل غالباً ملابس)
    b = max(4, round(min(small.size) * 0.06))
    border = np.concatenate([arr[:b].reshape(-1, 3), arr[:, :b].reshape(-1, 3), arr[:, -b:].reshape(-1, 3)])
    lum = border.mean(axis=1)
    sharp = float(cv2.Laplacian(gray, cv2.CV_64F).var())
    return {
        "width": w, "height": h,
        "faces": int(len(faces)), "face_ratio": round(face_ratio, 3),
        "bg_brightness": round(float(lum.mean()), 1), "bg_uniformity": round(float(lum.std()), 1),
        "sharpness": round(sharp, 1),
    }


NUM = re.compile(r"\d{1,3}(?:[,٬]\d{3})+(?:[.٫]\d{1,2})?|\d+(?:[.٫]\d{1,2})?")
AR = str.maketrans("٠١٢٣٤٥٦٧٨٩", "0123456789")


def receipt_text(data: bytes, mime: str) -> dict:
    text = ""
    if "pdf" in mime:
        import fitz
        with fitz.open(stream=data, filetype="pdf") as doc:
            text = "\n".join(p.get_text() for p in doc)[:20000]
            if len(text.strip()) < 20 and len(doc):
                pix = doc[0].get_pixmap(dpi=200)
                data = pix.tobytes("png")
                mime = "image/png"
    if not text.strip() and mime.startswith("image/"):
        img = ImageOps.exif_transpose(Image.open(io.BytesIO(data))).convert("L")
        if max(img.size) < 1400:
            s = 1400 / max(img.size)
            img = img.resize((round(img.width * s), round(img.height * s)))
        text = pytesseract.image_to_string(img, config="--psm 6")[:20000]
    text = text.translate(AR)
    nums = []
    for m in NUM.findall(text):
        try:
            nums.append(float(m.replace(",", "").replace("٬", "").replace("٫", ".")))
        except ValueError:
            pass
    return {"text": text, "numbers": sorted(set(nums))}
