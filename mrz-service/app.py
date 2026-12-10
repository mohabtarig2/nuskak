"""Passport MRZ reader.

POST /read  {"image_base64": "...", "mime_type": "image/jpeg"}
  -> {"found": bool, "valid": bool, "fields": {...}, "checks": {...}, "viz": {...}}

"valid" means the check digits for the passport number, date of birth and
expiry date all verify — i.e. the OCR read is provably correct, not a guess.
"""
import base64
import io
from concurrent.futures import ThreadPoolExecutor

from fastapi import FastAPI
from passporteye import read_mrz
from PIL import Image
from pydantic import BaseModel

from face import crop_face
from checks import photo_check, receipt_text
from fallback import read_fallback
from viz import read_viz
from visa import read_visa

app = FastAPI()
POOL = ThreadPoolExecutor(max_workers=4)


class ReadRequest(BaseModel):
    image_base64: str
    mime_type: str | None = None


def clean(value):
    if value is None:
        return None
    text = str(value).replace("<", " ").strip()
    return " ".join(text.split()) or None


def clean_name(value):
    """OCR يقرأ < في الحشو أحياناً كحرف (K غالباً): «MOHAB<K<<<» ← نحذف الحروف المنفردة."""
    text = clean(value)
    if not text:
        return None
    return " ".join(w for w in text.split() if len(w) > 1) or None


@app.get("/health")
def health():
    return {"ok": True}


@app.post("/read")
def read(req: ReadRequest):
    raw = req.image_base64.split(",", 1)[-1]
    try:
        data = base64.b64decode(raw)
    except Exception:
        return {"found": False, "valid": False, "error": "bad_base64"}

    # نص الصفحة يُقرأ بالتوازي مع MRZ (كل قراءة Tesseract عملية منفصلة تأخذ نواة)
    try:
        page = Image.open(io.BytesIO(data))
        page.load()
        viz_job = POOL.submit(read_viz, page)
    except Exception:
        page, viz_job = None, None

    try:
        mrz = read_mrz(io.BytesIO(data), save_roi=False)
    except Exception as exc:  # PassportEye raises on undecodable images
        mrz = None
        error = f"read_failed: {exc}"
    else:
        error = None

    d = mrz.to_dict() if mrz is not None else None
    # PassportEye كثيراً ما يقصّ بداية السطرين في صور الجواز الملتقطة بالجوال،
    # فتنزاح كل الحقول. لو لم تتطابق أرقام التحقق نقرأ أسفل الصفحة بأنفسنا.
    if d is None or (d.get("valid_score") or 0) < 100:
        try:
            alt = read_fallback(Image.open(io.BytesIO(data)))
        except Exception:
            alt = None
        if alt is not None and alt[0].valid_score > ((d or {}).get("valid_score") or -1):
            d = alt[0].to_dict()
            d["raw_text"] = f"{alt[1]}\n{alt[2]}"

    if d is None:
        return {"found": False, "valid": False, **({"error": error} if error else {})}

    # الاسم الكامل ومكان الميلاد ومكان وتاريخ الإصدار من نص الصفحة نفسها
    try:
        viz = viz_job.result(timeout=40) if viz_job else {}
    except Exception:  # القراءة الإضافية لا تُفشل قراءة MRZ
        viz = {}
    checks = {
        "number": bool(d.get("valid_number")),
        "date_of_birth": bool(d.get("valid_date_of_birth")),
        "expiration_date": bool(d.get("valid_expiration_date")),
        "composite": bool(d.get("valid_composite")),
    }
    lines = (d.get("raw_text") or "").split("\n")
    return {
        "found": True,
        "valid": checks["number"] and checks["date_of_birth"] and checks["expiration_date"],
        "valid_score": d.get("valid_score"),
        "checks": checks,
        "fields": {
            "document_type": clean(d.get("type")),
            "issuing_country": clean(d.get("country")),
            "surname": clean_name(d.get("surname")),
            "given_names": clean_name(d.get("names")),
            "passport_number": clean(d.get("number")),
            "nationality": clean(d.get("nationality")),
            "date_of_birth": d.get("date_of_birth"),  # YYMMDD
            "sex": clean(d.get("sex")),
            "expiration_date": d.get("expiration_date"),  # YYMMDD
            "mrz_line_1": lines[0].strip() if len(lines) > 0 else None,
            "mrz_line_2": lines[1].strip() if len(lines) > 1 else None,
        },
        "viz": viz,
    }


@app.post("/face")
def face(req: ReadRequest):
    """الصورة الشخصية مقصوصة من صفحة الجواز (JPEG base64)، أو found=false لو ما في وجه."""
    try:
        out = crop_face(base64.b64decode(req.image_base64.split(",", 1)[-1]))
    except Exception as exc:
        return {"found": False, "error": f"read_failed: {exc}"}
    if out is None:
        return {"found": False}
    return {"found": True, "image_base64": base64.b64encode(out).decode(), "mime_type": "image/jpeg"}


@app.post("/visa")
def visa(req: ReadRequest):
    """رقم التأشيرة وتاريخا الإصدار والانتهاء من ملف التأشيرة (PDF أو صورة)."""
    raw = req.image_base64.split(",", 1)[-1]
    try:
        data = base64.b64decode(raw)
    except Exception:
        return {"found": False, "error": "bad_base64"}
    try:
        out = read_visa(data, req.mime_type or "")
    except Exception as exc:
        return {"found": False, "error": f"read_failed: {exc}"}
    fields = {k: out[k] for k in ("visa_number", "application_no", "issued_at", "expires_at") if k in out}
    return {"found": bool(fields), "fields": fields}


@app.post("/photo_check")
def photo(req: ReadRequest):
    """فحص الصورة الشخصية: المقاس، الوجه، الخلفية، الوضوح."""
    try:
        return {"ok": True, **photo_check(base64.b64decode(req.image_base64.split(",", 1)[-1]))}
    except Exception as exc:
        return {"ok": False, "error": f"read_failed: {exc}"}


@app.post("/receipt")
def receipt(req: ReadRequest):
    """نص إيصال التحويل والأرقام الظاهرة فيه (للمطابقة مع المبلغ)."""
    try:
        return {"ok": True, **receipt_text(base64.b64decode(req.image_base64.split(",", 1)[-1]), req.mime_type or "")}
    except Exception as exc:
        return {"ok": False, "error": f"read_failed: {exc}"}
