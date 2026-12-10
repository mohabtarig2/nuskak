import type { VisaRequest } from "@prisma/client";
import { AlertTriangle, CheckCircle2, XCircle } from "lucide-react";
import { reviewDocs } from "@/lib/doc-checks";
import { getSettings } from "@/lib/settings";

/** نتيجة فحص المستندات: الأخطاء تمنع الإرسال، والتنبيهات للمراجعة */
export async function DocChecks({ r, compute }: { r: VisaRequest; compute: boolean }) {
  const s = await getSettings();
  const issues = await reviewDocs(r, { minPassportMonths: s.minPassportMonths, compute }).catch(() => []);
  if (!issues.length) {
    return compute && (r.passportFileId || r.photoFileId) ? (
      <div className="nk-docchk is-ok"><CheckCircle2 size={18} aria-hidden /><span>فحص المستندات: البيانات مطابقة للجواز والصورة سليمة.</span></div>
    ) : null;
  }
  const errs = issues.filter((i) => i.level === "error");
  return (
    <div className={`nk-docchk ${errs.length ? "is-err" : "is-warn"}`} role="status">
      <strong>فحص المستندات {errs.length ? "— صلّح الأخطاء قبل الإرسال" : "— راجع الملاحظات"}</strong>
      <ul>
        {issues.map((i, k) => (
          <li key={k} className={i.level === "error" ? "is-err" : "is-warn"}>
            {i.level === "error" ? <XCircle size={15} aria-hidden /> : <AlertTriangle size={15} aria-hidden />}
            <span>{i.text}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
