import { requireCustomer } from "@/lib/auth";
import { PageHead } from "@/components/shell";
import { Avatar, Field, Flash } from "@/components/ui";
import { Submit } from "@/components/client";
import { agencyInvoiceAction, changePasswordAction, logoAction } from "@/app/actions/portal";
import { INVOICE_COLORS, invoiceCfgOf } from "@/lib/agency-invoice";
import { ColorPick } from "@/components/color-pick";
import { getSettings } from "@/lib/settings";

export const metadata = { title: "حسابي" };

export default async function Account({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const u = await requireCustomer();
  const inv = u.account.kind === "AGENCY" && (await getSettings()).agencyInvoiceOn ? invoiceCfgOf(u.account) : null;
  return (
    <>
      <PageHead title="حسابي" />
      <Flash sp={sp} />
      <section className="card" style={{ maxWidth: 720 }}>
        <dl className="dl">
          <dt>الاسم</dt><dd>{u.name}</dd>
          <dt>البريد</dt><dd className="ltr" style={{ textAlign: "right" }}>{u.email}</dd>
          <dt>الهاتف</dt><dd className="num" style={{ textAlign: "right" }}>{u.phone ?? "—"}</dd>
          {u.account.kind === "AGENCY" ? <><dt>الوكالة</dt><dd>{u.account.name}</dd></> : null}
        </dl>
      </section>
      {u.account.kind === "AGENCY" && u.isOwner ? (
        <section className="card stack" style={{ maxWidth: 720 }}>
          <h2>شعار وكالتك</h2>
          <div className="nk-logo-box">
            <Avatar name={u.account.name} logo={u.account.logoFileId ? `/api/files/${u.account.logoFileId}` : null} size={64} />
            <span className="caption">PNG أو JPG، حتى 2 ميجابايت. يساعد فريق نُسُكَك يتعرّف على طلباتكم بسرعة.</span>
          </div>
          <form action={logoAction} className="row">
            <input type="file" name="logoFile" accept="image/png,image/jpeg,image/webp" required className="nk-input" style={{ maxWidth: 320 }} />
            <Submit size="sm" variant="secondary">{u.account.logoFileId ? "غيّر الشعار" : "ارفع الشعار"}</Submit>
          </form>
          {u.account.logoFileId ? <form action={logoAction}><input type="hidden" name="op" value="remove" /><Submit size="sm" variant="ghost" confirm="تحذف الشعار؟">احذف الشعار</Submit></form> : null}
        </section>
      ) : null}
      {inv && u.isOwner ? (
        <form action={agencyInvoiceAction} className="card stack" style={{ maxWidth: 720 }}>
          <div>
            <h2 style={{ margin: 0 }}>فاتورة باسم شركتك</h2>
            <p className="caption" style={{ margin: "4px 0 0" }}>تطبع فاتورة لعميلك من أي طلب (زر «فاتورة باسم شركتك»)، بشعارك وبياناتك وسعرك أنت. سعر نُسُكَك ما يظهر فيها.</p>
          </div>
          <div className="grid g2">
            <Field wide label="اسم الشركة في الفاتورة" name="name" required defaultValue={inv.name} />
            <Field label="الهاتف" name="phone" ltr defaultValue={inv.phone} placeholder="+249…" />
            <Field label="البريد" name="email" type="email" ltr defaultValue={inv.email} />
            <Field label="العنوان" name="address" defaultValue={inv.address} placeholder="المدينة، الشارع" />
            <Field label="الرقم الضريبي أو السجل التجاري" name="taxNo" ltr defaultValue={inv.taxNo} hint="اختياري." />
          </div>
          <fieldset className="nk-margin">
            <legend className="nk-label">هامشك على سعر نُسُكَك</legend>
            <div className="row" style={{ gap: 10, flexWrap: "wrap", alignItems: "center" }}>
              <label className="nk-radio"><input type="radio" name="marginType" value="pct" defaultChecked={inv.marginType === "pct"} /> نسبة %</label>
              <label className="nk-radio"><input type="radio" name="marginType" value="fixed" defaultChecked={inv.marginType === "fixed"} /> مبلغ ثابت (بعملة الطلب)</label>
              <input className="nk-input num" name="margin" inputMode="decimal" defaultValue={String(inv.margin)} style={{ maxWidth: 140 }} aria-label="قيمة الهامش" />
            </div>
            <span className="caption">مثال: طلب سعره في نُسُكَك 680 SAR وهامشك 10% ← الفاتورة 748 SAR. صفر = نفس السعر.</span>
          </fieldset>
          <ColorPick name="color" value={inv.color} presets={INVOICE_COLORS} />
          <Field label="ملاحظة أسفل الفاتورة" name="note" textarea defaultValue={inv.note} placeholder="مثلاً: شكراً لتعاملكم معنا · الأسعار تشمل الرسوم" />
          {u.account.logoFileId ? null : <p className="caption">ارفع شعار وكالتك (فوق) عشان يظهر في الفاتورة.</p>}
          <div><Submit>احفظ بيانات الفاتورة</Submit></div>
        </form>
      ) : null}
      <form action={changePasswordAction} className="card" style={{ maxWidth: 720 }}>
        <h2>تغيير كلمة المرور</h2>
        <div className="grid g2">
          {u.passwordHash ? <Field label="كلمة المرور الحالية" name="current" type="password" ltr required autoComplete="current-password" /> : null}
          <Field label="كلمة المرور الجديدة" name="password" type="password" ltr required autoComplete="new-password" hint="8 أحرف على الأقل." />
        </div>
        <div><Submit>احفظ</Submit></div>
      </form>
    </>
  );
}
