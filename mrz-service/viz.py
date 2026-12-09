"""قراءة المنطقة المرئية من صفحة بيانات الجواز (فوق سطري MRZ).

سطرا MRZ لا يحويان مكان الميلاد ولا مكان/تاريخ الإصدار، والاسم فيهما يُقصّ
إذا طال. هنا نقرأ نص الصفحة بـ Tesseract مع موضع كل كلمة، نبحث عن العناوين
الإنجليزية («Place of Issue» …) ونأخذ القيمة المكتوبة تحت العنوان في نفس
العمود، أو بعده على نفس السطر إذا فُصلت بنقطتين.

النتيجة اجتهادية (لا أرقام تحقق)، فالتطبيق يعلّمها «تحقق منه».
"""
import re
from concurrent.futures import ThreadPoolExecutor
from datetime import date

import numpy as np
import pytesseract
from PIL import Image, ImageFilter, ImageOps

LABELS = {
    "surname": [["surname"]],
    "given_names": [["given", "names"], ["given", "name"], ["forenames"]],
    "full_name": [["full", "name"], ["name"]],
    "place_of_birth": [["place", "of", "birth"], ["birth", "place"], ["birthplace"]],
    "place_of_issue": [["place", "of", "issue"], ["issuing", "authority"], ["issuing", "office"], ["place", "of", "issuance"], ["issued", "at"], ["authority"]],
    "date_of_issue": [["date", "of", "issue"], ["issue", "date"], ["date", "of", "issuance"], ["issued", "on"]],
    # عناوين لا نأخذ قيمتها، لكنها تحدد حدود الأعمدة والأسطر
    "_expiry": [["date", "of", "expiry"], ["expiry", "date"], ["date", "of", "expiration"]],
    "_dob": [["date", "of", "birth"]],
    "_nat": [["nationality"]],
    "_sex": [["sex"]],
    "_no": [["passport", "no"], ["passport", "number"]],
    "_type": [["type"]],
}
# كلمات عناوين أخرى: تُوقف قراءة القيمة إن ظهرت
OTHER_LABEL_WORDS = {"type", "code", "passport", "no", "nationality", "sex", "date", "expiry", "birth", "place", "issue", "authority", "name", "surname", "given", "names", "country", "personal", "number"}

MONTHS = {m: i + 1 for i, m in enumerate(["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"])}
TOKEN = re.compile(r"^[A-Z][A-Z'\-]*$")


def _lev(a: str, b: str) -> int:
    prev = list(range(len(b) + 1))
    for i, ca in enumerate(a, 1):
        cur = [i]
        for j, cb in enumerate(b, 1):
            cur.append(min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (ca != cb)))
        prev = cur
    return prev[-1]


def _like(word: str, label: str, multi: bool) -> bool:
    """OCR يخطئ في حرف أو حرفين من العنوان («Bisth»، «fesue»). نتسامح فقط في
    الكلمات الطويلة، وبحرفين فقط داخل عنوان من عدة كلمات (Place of …)."""
    if word == label:
        return True
    if len(label) < 4:
        return False
    return _lev(word, label) <= (2 if multi and len(label) >= 5 else 1)


def _norm(w: str) -> str:
    return re.sub(r"[^a-z]", "", w.lower())


def _words(img: Image.Image):
    d = pytesseract.image_to_data(img, lang="eng", output_type=pytesseract.Output.DICT)
    out = []
    for i, text in enumerate(d["text"]):
        t = (text or "").strip()
        if not t or float(d["conf"][i]) < 0:
            continue
        out.append({
            "t": t, "n": _norm(t), "x": d["left"][i], "y": d["top"][i], "w": d["width"][i], "h": d["height"][i],
            "line": (d["block_num"][i], d["par_num"][i], d["line_num"][i]),
        })
    return out


def _lines(words):
    """تجميع الكلمات في أسطر بصرية حسب الارتفاع (Tesseract أحياناً يفصل نفس السطر لكتل)."""
    rows = []
    for w in sorted(words, key=lambda w: (w["y"] + w["h"] / 2, w["x"])):
        cy = w["y"] + w["h"] / 2
        for r in rows:
            if abs(r["cy"] - cy) < max(r["h"], w["h"]) * 0.6:
                r["words"].append(w)
                r["h"] = max(r["h"], w["h"])
                break
        else:
            rows.append({"cy": cy, "h": w["h"], "words": [w]})
    for r in rows:
        r["words"].sort(key=lambda w: w["x"])
    return sorted(rows, key=lambda r: r["cy"])


def _find_labels(rows):
    found = []  # (key, row_index, x_start, x_end, word_index_after)
    for ri, r in enumerate(rows):
        ws = r["words"]
        used = set()
        for key, variants in LABELS.items():
            for v in variants:
                for i in range(len(ws) - len(v) + 1):
                    if any(j in used for j in range(i, i + len(v))):
                        continue
                    if all(_like(ws[i + k]["n"], v[k], len(v) > 1) for k in range(len(v))):
                        # «Name» وحدها: تجاهلها إن سبقتها Given/Sur
                        if v == ["name"] and i > 0 and ws[i - 1]["n"] in ("given", "sur", "full"):
                            continue
                        found.append({"key": key, "ri": ri, "x0": ws[i]["x"], "x1": ws[i + len(v) - 1]["x"] + ws[i + len(v) - 1]["w"], "after": i + len(v)})
                        used.update(range(i, i + len(v)))
    return found


def _clean_tokens(words):
    toks = []
    for w in words:
        t = re.sub(r"[^A-Za-z0-9'/.\-]", "", w["t"])
        if not t:
            continue
        toks.append(t)
    return toks


def _value_words(rows, lab, labels, page_w, max_lines):
    """الكلمات تحت العنوان في نفس العمود، أو بعد «:» على نفس السطر."""
    row = rows[lab["ri"]]
    rest = row["words"][lab["after"]:]
    if rest and rest[0]["t"].startswith(":"):
        same = [w for w in rest if w["t"] != ":"]
        if same:
            return [same]
    # حدود العمود: من بداية العنوان إلى بداية العنوان التالي على نفس الصف
    right = page_w
    for other in labels:
        if other is not lab and other["ri"] == lab["ri"] and other["x0"] > lab["x0"]:
            right = min(right, other["x0"] - 10)
    left = lab["x0"] - 25
    label_ris = {l["ri"] for l in labels}
    out = []
    for ri in range(lab["ri"] + 1, min(len(rows), lab["ri"] + 1 + max_lines + 1)):
        if ri in label_ris:
            break
        ws = [w for w in rows[ri]["words"] if left <= w["x"] < right]
        if any("<<" in w["t"] for w in rows[ri]["words"]):
            break  # وصلنا لسطري MRZ
        if not ws:
            if out:
                break
            continue
        if out:
            # سطر تابع (اسم طويل انكسر): لازم يكون قريباً من السابق
            if rows[ri]["cy"] - rows[ri - 1]["cy"] > rows[ri]["h"] * 2.2:
                break
        out.append(ws)
        if len(out) >= max_lines:
            break
    return out


def _letters_value(lines, min_tokens=1):
    toks = []
    for ws in lines:
        for w in ws:
            raw = w["t"]
            if raw in ("/", "|", "!"):
                break  # فاصل القيمة الإنجليزية عن العربية: «KSA / السعودية»
            t = re.sub(r"[^A-Za-z'-]", "", raw)
            # القيم مكتوبة بأحرف كبيرة؛ الأحرف الصغيرة غالباً قراءة خاطئة للعربي
            if t and t == t.upper() and TOKEN.match(t) and len(t) >= 2 and t.lower() not in OTHER_LABEL_WORDS:
                toks.append(t)
            if re.search(r"[/|!]$", raw):
                break
        else:
            continue
        break
    return " ".join(toks) if len(toks) >= min_tokens else None


def _date_value(lines):
    text = " ".join(" ".join(_clean_tokens(ws)) for ws in lines).upper()
    m = re.search(r"\b(\d{1,2})\s*[ /.\-]?\s*([A-Z]{3})(?:\s*/\s*[A-Z]{3})?\s*[ /.\-]?\s*(\d{4})\b", text)
    try:
        if m and m.group(2) in MONTHS:
            return date(int(m.group(3)), MONTHS[m.group(2)], int(m.group(1))).isoformat()
        m = re.search(r"\b(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})\b", text)
        if m:
            return date(int(m.group(3)), int(m.group(2)), int(m.group(1))).isoformat()
        m = re.search(r"\b(\d{4})[/.\-](\d{1,2})[/.\-](\d{1,2})\b", text)
        if m:
            return date(int(m.group(1)), int(m.group(2)), int(m.group(3))).isoformat()
    except ValueError:
        return None
    return None


def _flatten(img: Image.Image) -> Image.Image:
    """يقسم على الخلفية المموّهة: يزيل الظل واللمعان (إصبع أو انحناء الجواز
    يُعتّم جانباً من الصفحة فيضيع نص العمود كله)."""
    a = np.asarray(img, dtype=np.float32)
    bg = np.asarray(img.filter(ImageFilter.GaussianBlur(radius=max(8, img.width // 60))), dtype=np.float32)
    return Image.fromarray(np.clip(a / (bg + 1.0) * 235.0, 0, 255).astype(np.uint8))


def read_viz(image: Image.Image) -> dict:
    img = ImageOps.exif_transpose(image).convert("L")
    if img.width < 1600:
        k = 1600 / img.width
        img = img.resize((1600, round(img.height * k)), Image.LANCZOS)
    # قراءتان بالتوازي: العادية، وأخرى بعد إزالة الظل تكمل الحقول الناقصة فقط
    with ThreadPoolExecutor(max_workers=2) as pool:
        plain = pool.submit(_read, ImageOps.autocontrast(img))
        flat = pool.submit(_read, _flatten(img))
        out = plain.result()
        for k, v in flat.result().items():
            out.setdefault(k, v)
    return {k: out[k] for k in ("full_name", "place_of_birth", "place_of_issue", "date_of_issue") if k in out}


def _read(img: Image.Image) -> dict:
    rows = _lines(_words(img))
    labels = _find_labels(rows)
    out = {}
    for lab in labels:
        key = lab["key"]
        if key in out or key.startswith("_"):
            continue
        if key == "date_of_issue":
            lines = _value_words(rows, lab, labels, img.width, 1)
            v = _date_value(lines)
            if not v and lines:
                # أحياناً Tesseract يلصق جزءاً من التاريخ (السنة غالباً) بسطر العنوان: نضمّه ونرتّب بالموضع
                right = min([l["x0"] - 10 for l in labels if l["ri"] == lab["ri"] and l["x0"] > lab["x0"]] or [img.width])
                stray = [w for w in rows[lab["ri"]]["words"][lab["after"]:] if re.fullmatch(r"\d{2,4}", w["t"]) and w["x"] < right]
                v = _date_value([sorted(lines[0] + stray, key=lambda w: w["x"])])
        elif key in ("full_name", "given_names"):
            v = _letters_value(_value_words(rows, lab, labels, img.width, 2), min_tokens=2 if key == "full_name" else 1)
        else:
            v = _letters_value(_value_words(rows, lab, labels, img.width, 1))
        if v:
            out[key] = v
    if "full_name" not in out and out.get("given_names") and out.get("surname"):
        out["full_name"] = f"{out['given_names']} {out['surname']}"
    return out
