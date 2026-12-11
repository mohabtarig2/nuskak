import { FileUp, Paperclip } from "lucide-react";
import type { RequestFile } from "@prisma/client";
import { dateTime } from "@/lib/format";
import { ActionBar, ActionDialog } from "./action-dialog";
import { FilePlus2 } from "lucide-react";
import { Submit } from "./client";

const WHO: Record<string, string> = { admin: "نُسُكَك", customer: "العميل", supplier: "المورّد" };

/**
 * ملفات إضافية للطلب.
 * who: admin = يطلب ويرفع ويحذف، customer = يرفع المطلوب أو ملفاً جديداً، supplier = يرفع ويشوف
 */
export function ExtraFiles({ id, rows, action, who, open = true }: {
  id: string; rows: RequestFile[]; action: (fd: FormData) => Promise<void>; who: "admin" | "customer" | "supplier"; open?: boolean;
}) {
  const pending = rows.filter((r) => !r.fileId);
  const done = rows.filter((r) => r.fileId);
  const by = (r: RequestFile) => (who === "customer" && r.uploaderKind !== "customer" ? "نُسُكَك" : r.uploadedBy ?? WHO[r.uploaderKind ?? ""] ?? "");
  return (
    <section className="card stack" id="extra-files">
      <div className="card-head">
        <h2><Paperclip size={18} aria-hidden style={{ verticalAlign: -3, marginInlineEnd: 6 }} />ملفات إضافية</h2>
        {pending.length ? <span className="nk-badge nk-badge-warning"><span className="nk-dot" />{pending.length} مطلوب</span> : null}
      </div>
      <p className="caption">لو طُلبت مستندات زيادة للتأشيرة (كشف حساب، حجز فندق، خطاب…) تترفع هنا وتوصل للكل.</p>

      {pending.map((r) => (
        <div key={r.id} className="nk-xf nk-xf-pending">
          <div>
            <b>{r.label}</b> <span className="chip">مطلوب</span>
            {r.note ? <div className="caption">{r.note}</div> : null}
            <div className="caption">طُلب {dateTime(r.createdAt)}</div>
          </div>
          {who !== "supplier" && open ? (
            <form action={action} className="nk-xf-up">
              <input type="hidden" name="id" value={id} />
              <input type="hidden" name="slotId" value={r.id} />
              <input type="file" name="file" required accept="image/jpeg,image/png,image/webp,application/pdf" className="nk-input" />
              <Submit size="sm"><FileUp size={15} aria-hidden />ارفع</Submit>
            </form>
          ) : null}
          {who === "admin" ? (
            <form action={action}><input type="hidden" name="id" value={id} /><input type="hidden" name="op" value="remove" /><input type="hidden" name="rowId" value={r.id} />
              <Submit size="sm" variant="ghost" confirm={`تلغي طلب «${r.label}»؟`}>إلغاء الطلب</Submit></form>
          ) : null}
        </div>
      ))}

      {done.length ? (
        <ul className="nk-xf-list">
          {done.map((r) => (
            <li key={r.id} className="nk-xf">
              <div>
                <a href={`/api/files/${r.fileId}`} target="_blank" rel="noreferrer"><b>{r.label}</b></a>
                <div className="caption">رفعه {by(r)} · {dateTime(r.uploadedAt)}</div>
              </div>
              <a className="nk-btn nk-btn-secondary nk-btn-sm" href={`/api/files/${r.fileId}?download`}>تحميل</a>
              {who === "admin" ? (
                <form action={action}><input type="hidden" name="id" value={id} /><input type="hidden" name="op" value="remove" /><input type="hidden" name="rowId" value={r.id} />
                  <Submit size="sm" variant="ghost" confirm={`تحذف «${r.label}» نهائياً؟`}>حذف</Submit></form>
              ) : null}
            </li>
          ))}
        </ul>
      ) : !pending.length ? <p className="caption">ما في ملفات إضافية.</p> : null}

      {open ? (
        <ActionBar>
        <ActionDialog label="ارفع ملفاً إضافياً" icon={<FileUp size={16} aria-hidden />}>
          <form action={action} className="stack">
            <input type="hidden" name="id" value={id} />
            <input className="nk-input" name="label" required maxLength={80} placeholder="اسم الملف — مثال: كشف حساب بنكي" />
            <input type="file" name="file" required accept="image/jpeg,image/png,image/webp,application/pdf" className="nk-input" />
            <div><Submit><FileUp size={15} aria-hidden />ارفع</Submit></div>
          </form>
        </ActionDialog>
      {who === "admin" ? (
        <ActionDialog label="اطلب ملفاً من العميل" icon={<FilePlus2 size={16} aria-hidden />}>
          <form action={action} className="stack">
            <input type="hidden" name="id" value={id} />
            <input type="hidden" name="op" value="ask" />
            <input className="nk-input" name="label" required maxLength={80} placeholder="الملف المطلوب — مثال: صورة الإقامة" />
            <input className="nk-input" name="note" maxLength={300} placeholder="ملاحظة للعميل (اختياري)" />
            <div><Submit>أرسل الطلب للعميل</Submit></div>
          </form>
        </ActionDialog>
      ) : null}
        </ActionBar>
      ) : null}
    </section>
  );
}
