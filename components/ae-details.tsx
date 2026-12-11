import type { VisaRequest } from "@prisma/client";
import { FileThumb } from "@/components/ui";
import { dateOnly } from "@/lib/format";
import { AE_FILES, fmtEid } from "@/lib/services";

/** بيانات الإقامة الإماراتية ومستنداتها — لطلبات خدمة «مقيمي الإمارات» */
export function AeDetails({ r, mime, big }: { r: VisaRequest; mime?: (id?: string | null) => string | undefined; big?: boolean }) {
  const files = AE_FILES.filter((f) => r[f.key]);
  const fs = big ? { fontSize: 18 } : undefined;
  return (
    <div className="nk-compare">
      {files.length ? (
        <div className="thumbs">
          {files.map((f) => <FileThumb key={f.key} id={r[f.key]} label={f.label} mime={mime?.(r[f.key])} />)}
        </div>
      ) : null}
      <dl className="dl">
        <dt>رقم الهوية الإماراتية</dt><dd className="num" dir="ltr" style={{ textAlign: "right", ...fs }}>{r.eidNo ? fmtEid(r.eidNo) : "—"}</dd>
        <dt>انتهاء الهوية / الإقامة</dt><dd style={fs}>{r.eidExpiry ? dateOnly(r.eidExpiry) : "—"}</dd>
        <dt>الإمارة</dt><dd>{r.emirate ?? "—"}</dd>
        <dt>مستندات اختيارية</dt><dd>{AE_FILES.filter((f) => !f.required).map((f) => `${f.label}: ${r[f.key] ? "✓" : "—"}`).join(" · ")}</dd>
      </dl>
    </div>
  );
}
