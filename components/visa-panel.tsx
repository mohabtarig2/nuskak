import type { VisaEdit, VisaRequest } from "@prisma/client";
import { Field } from "./ui";
import { Submit } from "./client";
import { VisaDrop } from "./upload";
import { ActionDialog } from "./action-dialog";
import { Pencil } from "lucide-react";
import { dateOnly, dateTime, isoDate } from "@/lib/format";

const FIELD_LABELS: Record<string, string> = {
  visaNumber: "رقم التأشيرة",
  visaApplicationNo: "رقم طلب التأشيرة",
  visaIssuedAt: "تاريخ الإصدار",
  visaExpiresAt: "تاريخ الانتهاء",
  visaFileId: "ملف التأشيرة",
};

const show = (field: string, v: string | null) => {
  if (!v) return "—";
  if (field === "visaFileId") return "ملف";
  if (field === "visaNumber" || field === "visaApplicationNo") return v;
  return dateOnly(new Date(v));
};

/** تعديل بيانات تأشيرة صادرة: الحقول بقيمها الحالية + رفع ملف بديل (يُقرأ آلياً) */
export function VisaEditForm({ r, action, hidden }: { r: VisaRequest; action: (fd: FormData) => Promise<void>; hidden: Record<string, string> }) {
  return (
    <div><ActionDialog label="عدّل بيانات التأشيرة" icon={<Pencil size={16} aria-hidden />} wide desc="لو الرقم أو التواريخ غلط.">
      <form action={action} className="stack">
        {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
        <VisaDrop name="visaFile" label="ملف تأشيرة بديل (اختياري)" hint="لو رفعت ملفاً جديداً نقرأ منه الرقم والتواريخ تلقائياً." />
        <div className="grid g2">
          <Field label="رقم التأشيرة" name="visaNumber" required ltr autoComplete="off" defaultValue={r.visaNumber} />
          <Field label="رقم طلب التأشيرة (Application No.)" name="visaApplicationNo" required ltr autoComplete="off" defaultValue={r.visaApplicationNo} />
          <Field label="تاريخ الإصدار" name="visaIssuedAt" type="date" defaultValue={isoDate(r.visaIssuedAt)} />
          <Field label="صالحة حتى" name="visaExpiresAt" type="date" required defaultValue={isoDate(r.visaExpiresAt)} />
        </div>
        <p className="caption">كل تعديل يُحفظ في سجل التأشيرة بالقيمة القديمة والجديدة واسم من عدّل، ويُخطَر العميل.</p>
        <div><Submit confirm="تحفظ التعديل على بيانات التأشيرة؟">احفظ التعديل</Submit></div>
      </form>
    </ActionDialog></div>
  );
}

/** سجل التأشيرة: كل قيمة دخلت أو تغيّرت، ومصدرها (قراءة آلية أو يدوي) */
export function VisaHistory({ edits }: { edits: VisaEdit[] }) {
  if (!edits.length) return null;
  return (
    <div className="stack-6">
      <h3>سجل التأشيرة</h3>
      <div className="tbl-wrap">
        <table className="tbl">
          <thead>
            <tr><th>الوقت</th><th>الحقل</th><th>من</th><th>إلى</th><th>المصدر</th><th>بواسطة</th></tr>
          </thead>
          <tbody>
            {edits.map((e) => (
              <tr key={e.id}>
                <td>{dateTime(e.createdAt)}</td>
                <td>{FIELD_LABELS[e.field] ?? e.field}</td>
                <td className={e.field === "visaNumber" || e.field === "visaApplicationNo" ? "num" : undefined}>{show(e.field, e.oldValue)}</td>
                <td className={e.field === "visaNumber" || e.field === "visaApplicationNo" ? "num" : undefined}><strong>{show(e.field, e.newValue)}</strong></td>
                <td>
                  {e.source === "ocr" ? <span className="nk-badge nk-badge-info">قراءة آلية</span> : <span className="nk-badge nk-badge-neutral">يدوي</span>}
                  {e.note ? <div className="caption">{e.note}</div> : null}
                </td>
                <td>{e.actorName}<div className="caption">{e.actorKind === "admin" ? "الإدارة" : "المورّد"}</div></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
