import { ShieldCheck } from "lucide-react";
import { requireAdmin } from "@/lib/auth";
import { getPrivacy, purgeCandidates } from "@/lib/privacy";
import { dateTime } from "@/lib/format";
import { PageHead } from "@/components/shell";
import { Field, Flash, Notice } from "@/components/ui";
import { Submit } from "@/components/client";
import { privacyCodeAction, privacySaveAction } from "@/app/actions/admin";

export const metadata = { title: "الخصوصية والحذف التلقائي" };

const mb = (n: number) => (n / 1024 / 1024).toFixed(1);

export default async function Privacy({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireAdmin();
  const cfg = await getPrivacy();
  const preview = await purgeCandidates(cfg);
  const size = preview.reduce((a, f) => a + f.size, 0);
  const sent = sp.sent === "1";
  return (
    <>
      <PageHead title="الخصوصية والحذف التلقائي" sub="حذف صور الجوازات والهويات والصور الشخصية تلقائياً بعد انتهاء الطلب بمدة تحددها. بيانات الطلب النصية تبقى." />
      <Flash sp={sp} />

      <section className="card stack">
        <div className="card-head">
          <h2 className="nk-h-icon"><ShieldCheck size={20} aria-hidden /> الحالة</h2>
          <span className={`nk-badge nk-badge-${cfg.enabled ? "success" : "neutral"}`}><span className="nk-dot" />{cfg.enabled ? "مفعّل" : "موقوف"}</span>
        </div>
        <dl className="dl">
          <dt>المدة</dt><dd>{cfg.months} شهر بعد انتهاء الطلب (وانتهاء التأشيرة إن وُجدت)</dd>
          <dt>يشمل</dt><dd>صورة الجواز، الصورة الشخصية، هوية الضامن{cfg.includeExtra ? "، الملفات الإضافية" : ""}{cfg.includeVisa ? "، ملف التأشيرة" : ""}</dd>
          {cfg.changedBy ? <><dt>آخر تغيير</dt><dd>{cfg.changedBy} · {dateTime(new Date(cfg.changedAt!))}</dd></> : null}
          {cfg.lastRunAt ? <><dt>آخر تشغيل</dt><dd>{dateTime(new Date(cfg.lastRunAt))} · حُذف {cfg.lastPurged ?? 0} ملف</dd></> : null}
          <dt>{cfg.enabled ? "سيُحذف في التشغيل القادم" : "لو فعّلته الآن يُحذف"}</dt><dd><span className="num">{preview.length}</span> ملف (<span className="num">{mb(size)}</span> ميجابايت)</dd>
        </dl>
        <Notice tone="warning" title="الحذف نهائي">المحتوى يُمسح من قاعدة البيانات ولا يرجع (إلا من نسخة احتياطية أقدم). الطلبات المفتوحة لا تُلمس أبداً.</Notice>
      </section>

      <section className="card stack" id="confirm">
        <h2>تغيير الإعداد</h2>
        <p className="caption">لأمان أكثر: أي تغيير يحتاج كلمة مرور المدير ورمزاً يصل على بريدك.</p>
        {!sent ? (
          <form action={privacyCodeAction}><Submit>أرسل رمز التأكيد لبريدي</Submit></form>
        ) : (
          <form action={privacySaveAction} className="stack">
            <label className="nk-switch">
              <input type="checkbox" name="enabled" defaultChecked={cfg.enabled} role="switch" />
              <span className="nk-switch-track" aria-hidden><span /></span>
              <span>تشغيل الحذف التلقائي (Enable)</span>
            </label>
            <div className="grid g2">
              <Field label="المدة بالأشهر" name="months" type="number" min="1" defaultValue={cfg.months} ltr required hint="تُحسب من آخر تحديث للطلب المنتهي ومن انتهاء التأشيرة." />
            </div>
            <label className="nk-check"><input type="checkbox" name="includeExtra" defaultChecked={cfg.includeExtra} /> يشمل الملفات الإضافية المرفقة بالطلب</label>
            <label className="nk-check"><input type="checkbox" name="includeVisa" defaultChecked={cfg.includeVisa} /> يشمل ملف التأشيرة نفسه (العميل ما حيقدر ينزّله بعدها)</label>
            <div className="grid g2">
              <Field label="كلمة مرور المدير" name="password" type="password" ltr required autoComplete="current-password" />
              <Field label="الرمز من البريد" name="code" ltr required inputMode="numeric" placeholder="6 أرقام" autoComplete="one-time-code" />
            </div>
            <div className="row">
              <Submit confirm="تأكيد تغيير إعداد الحذف التلقائي؟">تأكيد</Submit>
              <a className="nk-btn nk-btn-ghost" href="/admin/privacy">إلغاء</a>
            </div>
          </form>
        )}
      </section>
    </>
  );
}
