import { requireAdmin } from "@/lib/auth";
import { EVENTS, getIntegrations } from "@/lib/integrations";
import { fillTemplate, messageFor, TEMPLATE_VARS } from "@/lib/notify";
import { PageHead } from "@/components/shell";
import { Flash } from "@/components/ui";
import { Submit } from "@/components/client";
import { templatesAction } from "@/app/actions/admin";

export const metadata = { title: "قوالب الرسائل" };

// طلب مثال للمعاينة
const SAMPLE = {
  id: "x", number: 10234, fullName: "MOHAMED AHMED ALI", passportNo: "P01234567", nationality: "SD", status: "approved" as const, reason: "صورة الجواز غير واضحة",
  visaNumber: "6012345678", visaApplicationNo: "E1234567", visaIssuedAt: new Date(), visaExpiresAt: new Date(Date.now() + 5 * 864e5), currency: "SAR", salePrice: null, returnDeadline: new Date(Date.now() + 7 * 864e5),
};

export default async function Messages({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  await requireAdmin();
  const { templates } = await getIntegrations();
  const link = "https://zairoon.com/portal/requests/…";
  return (
    <>
      <PageHead title="قوالب الرسائل" sub="نص الرسالة التي تصل للعميل على واتساب والبريد لكل حدث. اترك القالب فاضي لاستخدام النص الافتراضي." />
      <Flash sp={sp} />
      <section className="card stack">
        <h2>المتغيرات</h2>
        <p className="caption">اكتبها بين قوسين معقوفين وتُستبدل تلقائياً ببيانات الطلب:</p>
        <div className="row" style={{ gap: 6, flexWrap: "wrap" }}>
          {TEMPLATE_VARS.map((v) => <code key={v.key} className="chip" title={v.hint}>{`{${v.key}}`}</code>)}
        </div>
      </section>
      <form action={templatesAction} className="stack">
        {EVENTS.map((e) => {
          const def = messageFor(e.key, SAMPLE, null, null, link).text;
          const cur = templates[e.key] ?? "";
          return (
            <section key={e.key} className="card stack">
              <div className="card-head"><h2>{e.label}</h2>{cur ? <span className="chip chip-success">مخصّص</span> : <span className="chip">افتراضي</span>}</div>
              <div className="grid g2" style={{ alignItems: "start" }}>
                <div className="nk-field">
                  <label className="nk-label" htmlFor={`tpl_${e.key}`}>القالب</label>
                  <textarea id={`tpl_${e.key}`} name={`tpl_${e.key}`} className="nk-input" rows={8} defaultValue={cur} placeholder={def} style={{ minHeight: 170 }} />
                </div>
                <div className="nk-field">
                  <span className="nk-label">معاينة (طلب مثال)</span>
                  <pre className="nk-wa-preview">{cur ? fillTemplate(cur, e.key, SAMPLE, null, link) : def}</pre>
                </div>
              </div>
            </section>
          );
        })}
        <div><Submit size="lg">احفظ القوالب</Submit></div>
      </form>
    </>
  );
}
