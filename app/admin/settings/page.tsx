import { db } from "@/lib/db";
import { ShowWhen } from "@/components/show-when";
import { getSettings } from "@/lib/settings";
import { MARITAL } from "@/lib/options";
import { requireAdmin } from "@/lib/auth";
import { PageHead } from "@/components/shell";
import { Field, Flash } from "@/components/ui";
import { Submit } from "@/components/client";
import { ActionDialog } from "@/components/action-dialog";
import { UserPlus } from "lucide-react";
import { adminPasswordAction, adminUserAction, nationalityAction, pilgrimsAction, servicesAction, settingsAction } from "@/app/actions/admin";
import { SERVICE_KEYS, SERVICES } from "@/lib/services";
import { serviceOn } from "@/lib/settings";

export default async function Settings({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const me = await requireAdmin();
  const [s, nats, admins] = await Promise.all([
    getSettings(),
    db.nationality.findMany({ orderBy: [{ enabled: "desc" }, { nameAr: "asc" }] }),
    db.user.findMany({ where: { role: "ADMIN" }, orderBy: { createdAt: "asc" } }),
  ]);
  const [sellPairs, buyPairs] = await Promise.all([
    db.salePrice.groupBy({ by: ["nationality", "service"], where: { active: true } }),
    db.purchasePrice.groupBy({ by: ["nationality", "service"], where: { active: true } }),
  ]);
  const has = (rows: { nationality: string; service: string }[], code: string, k: string) => rows.some((r) => r.nationality === code && r.service === k);
  const [agentsTotal, ...agentsOn] = await Promise.all([
    db.account.count({ where: { kind: "AGENCY" } }),
    ...SERVICE_KEYS.map((k) => db.account.count({ where: { kind: "AGENCY", services: { has: k } } })),
  ]);
  const suppliersOn = await Promise.all(SERVICE_KEYS.map((k) => db.account.count({ where: { kind: "SUPPLIER", active: true, services: { has: k } } })));
  return (
    <>
      <PageHead title="الإعدادات" />
      <Flash sp={sp} />
      <section className="card stack">
        <div className="row between">
          <h2>التسجيل واستقبال المعتمرين</h2>
          {s.pilgrimsOpen ? <span className="nk-badge nk-badge-success"><span className="nk-dot" />مفتوح</span> : <span className="nk-badge nk-badge-danger"><span className="nk-dot" />متوقف</span>}
        </div>
        <p className="caption">عند الإيقاف: يتقفل تسجيل المعتمرين الجدد (بالبريد أو Google)، وما يقدر أي معتمر يقدّم أو يرسل طلباً جديداً. الطلبات المُرسلة قبل الإيقاف تكمل عادي، والمعتمر يقدر يدخل ويتابع ويعدّل الطلبات المُرجعة. الوكلاء والموردون ما بيتأثروا.</p>
        <form action={pilgrimsAction} className="stack">
          <Field label="عند فتح nuskak.com" name="homeMode" defaultValue={s.homeMode} options={[{ value: "login", label: "حوّل مباشرة لصفحة تسجيل الدخول" }, { value: "landing", label: "اعرض الصفحة التعريفية" }]} />
          <label className="nk-check"><input type="checkbox" name="registerOpen" defaultChecked={s.registerOpen} /> تسجيل المعتمرين الجدد مفتوح (صفحة «أنشئ حسابك» والدخول بـ Google لأول مرة)</label>
          <label className="nk-check"><input type="checkbox" name="joinOpen" defaultChecked={s.joinOpen} /> نموذج «سجّل بيانات وكالتك» مفتوح (تجيك بياناتهم وتنشئ حساباتهم يدوياً)</label>
          <label className="nk-check"><input type="checkbox" name="pilgrimsOpen" defaultChecked={s.pilgrimsOpen} /> المعتمرون يقدروا يقدّموا طلبات جديدة</label>
          <ShowWhen name="pilgrimsOpen" checked={false} keep initial={!s.pilgrimsOpen}><Field label="الرسالة التي تظهر للمعتمر عند الإيقاف" name="pilgrimsClosedMsg" defaultValue={s.pilgrimsClosedMsg} /></ShowWhen>
          <div><Submit>احفظ</Submit></div>
        </form>
      </section>
      <section className="card stack">
        <h2>الخدمات</h2>
        <p className="caption">كل خدمة لها مفتاحين: <b>للمنصة</b> (لو مقفولة ما تظهر لأي حد) و<b>لكل وكيل</b> (من هنا لكل الوكلاء دفعة واحدة، أو من صفحة الوكيل لوحده). الوكيل يشوف الخدمة لو مفتوحة في الاتنين. الطلبات القائمة ما بتتأثر بالقفل.</p>
        <div className="nk-svc-admin">
          {SERVICE_KEYS.map((k, i) => {
            const on = serviceOn(s, k);
            return (
              <div key={k} className={`nk-svc-row${on ? " is-on" : ""}`}>
                <div className="nk-svc-info">
                  <b>{SERVICES[k].label}</b>
                  <span className="caption">{SERVICES[k].hint}{SERVICES[k].pilgrims ? " · متاحة للمعتمرين كمان" : " · للوكلاء فقط"}</span>
                  <span className="caption">مفعّلة لـ <b className="num">{agentsOn[i]}</b> من <span className="num">{agentsTotal}</span> وكيل · <span className="num">{suppliersOn[i]}</span> مورّد{suppliersOn[i] ? "" : " — أضف مورّداً لها من صفحة المورّد"}</span>
                </div>
                <div className="nk-svc-acts">
                  <form action={servicesAction}>
                    <input type="hidden" name="op" value="platform" /><input type="hidden" name="service" value={k} />
                    <Submit size="sm" variant={on ? "secondary" : "primary"} confirm={on ? `تقفل «${SERVICES[k].label}» للمنصة كلها؟` : undefined}>{on ? "مفتوحة ✓ — اقفلها" : "مقفولة — افتحها"}</Submit>
                  </form>
                  <form action={servicesAction}>
                    <input type="hidden" name="op" value="agents_on" /><input type="hidden" name="service" value={k} />
                    <Submit size="sm" variant="ghost" confirm={`تفعّل «${SERVICES[k].label}» لكل الوكلاء (${agentsTotal})؟`}>فعّل لكل الوكلاء</Submit>
                  </form>
                  <form action={servicesAction}>
                    <input type="hidden" name="op" value="agents_off" /><input type="hidden" name="service" value={k} />
                    <Submit size="sm" variant="ghost" confirm={`تقفل «${SERVICES[k].label}» لكل الوكلاء؟`}>اقفل لكل الوكلاء</Submit>
                  </form>
                </div>
              </div>
            );
          })}
        </div>
        <form action={servicesAction} className="row" style={{ alignItems: "end" }}>
          <input type="hidden" name="op" value="residence" />
          <Field label="أقل صلاحية متبقية للإقامة الإماراتية (أشهر)" name="minResidenceMonths" type="number" min="0" defaultValue={s.minResidenceMonths} hint="طلب الإمارات ما يُرسل لو الإقامة تنتهي قبلها. 0 = بدون فحص." />
          <Submit variant="secondary" size="sm">احفظ</Submit>
        </form>
      </section>
      <div className="grid g2">
        <section className="card stack">
          <h2>قواعد المنصة</h2>
          <form action={settingsAction} className="stack">
            <Field label="أقل صلاحية للجواز عند التقديم (أشهر)" name="minPassportMonths" type="number" min="0" defaultValue={s.minPassportMonths} hint="الطلب ما يُرسل لو الجواز ينتهي قبلها. 0 = بدون فحص. راجع الشرط الحالي مع المورّد." />
            <Field label="تذكير قبل انتهاء التأشيرة (أيام)" name="visaExpiryRemindDays" type="number" min="0" defaultValue={s.visaExpiryRemindDays} hint="رسالة للعميل (واتساب/بريد حسب اختياره). 0 = بدون تذكير." />
            <Field label="مهلة تعديل الطلب المُرجع (أيام)" name="returnDeadlineDays" type="number" min="1" defaultValue={s.returnDeadlineDays} hint="بعدها يُلغى الطلب تلقائياً ويرجع المبلغ كاملاً." />
            <label className="nk-check"><input type="checkbox" name="directCancelBeforeSupplier" defaultChecked={s.directCancelBeforeSupplier} /> العميل يلغي مباشرة قبل التحويل للمورّد (بدون اعتماد الإدارة)</label>
            <label className="nk-check"><input type="checkbox" name="manualDelivery" defaultChecked={s.manualDelivery} /> التسليم يدوي: التأشيرة الصادرة تنتظر مراجعة الإدارة قبل وصولها للعميل</label>
            <label className="nk-check"><input type="checkbox" name="customerInvoiceOn" defaultChecked={s.customerInvoiceOn} /> فاتورة نُسُكَك تظهر للعملاء (الوكلاء والمعتمرين). لو قفلتها تختفي من بوابتهم، وإنت تشوفها دائماً</label>
            <label className="nk-check"><input type="checkbox" name="agencyInvoiceOn" defaultChecked={s.agencyInvoiceOn} /> الوكيل يطبع فاتورة باسم شركته لعملائه (بشعاره وهامشه، بدون ذكر نُسُكَك)</label>
            <Field label="مدة تثبيت سعر الجنيه (ساعات)" name="sdgLockHours" type="number" min="1" defaultValue={s.sdgLockHours} />
            <Field label="يتوقف الشحن بالجنيه بعد (ساعة بدون تحديث)" name="sdgStaleHours" type="number" min="1" defaultValue={s.sdgStaleHours} />
            <Field label="واتساب قسم الحسابات" name="accountsWhatsapp" defaultValue={s.accountsWhatsapp} ltr placeholder="9665xxxxxxxx" hint="يظهر للعميل في شاشة الشحن بالجنيه." />
            <div className="grid g2">
              <Field label="المهنة الافتراضية" name="defaultOccupation" defaultValue={s.defaultOccupation} hint="تُعبّأ تلقائياً في كل طلب جديد، ويقدر العميل يغيّرها." />
              <Field label="الحالة الاجتماعية الافتراضية" name="defaultMaritalStatus" defaultValue={s.defaultMaritalStatus} options={MARITAL} placeholder="بدون" />
            </div>
            <div><Submit>احفظ</Submit></div>
          </form>
        </section>

        <section className="card stack">
          <h2>الجنسيات</h2>
          <p className="caption">كل خدمة لها تفعيل منفصل. الجنسية لا تظهر في الخدمة إلا بعد تفعيلها فيها، ولا تُفعَّل قبل وجود سعر شراء وسعر بيع لها في نفس الخدمة.</p>
          <div className="stack-6">{nats.map((n) => (
            <div key={n.code} className="row between">
              <span>{n.nameAr} <span className="caption num">{n.code}</span></span>
              <div className="row" style={{ gap: 6 }}>
                {SERVICE_KEYS.map((k) => {
                  const on = k === "AE" ? n.enabledAe : n.enabled;
                  const missing = [!has(sellPairs, n.code, k) ? "سعر بيع" : "", !has(buyPairs, n.code, k) ? "سعر شراء" : ""].filter(Boolean);
                  return (
                    <form key={k} action={nationalityAction} className="nk-nat-svc">
                      <input type="hidden" name="op" value="toggle" /><input type="hidden" name="code" value={n.code} /><input type="hidden" name="service" value={k} />
                      <Submit variant={on ? "secondary" : missing.length ? "ghost" : "primary"} size="sm">{SERVICES[k].short}: {on ? "مفعّلة ✓" : missing.length ? "موقوفة" : "جاهزة — فعّل"}</Submit>
                      {!on && missing.length && (has(sellPairs, n.code, k) || has(buyPairs, n.code, k)) ? <span className="nk-nat-miss">ناقص {missing.join(" و")}</span> : null}
                    </form>
                  );
                })}
              </div>
            </div>
          ))}</div>
          <form action={nationalityAction} className="row" style={{ alignItems: "end" }}>
            <input type="hidden" name="op" value="add" />
            <Field label="الرمز" name="code" ltr placeholder="EG" required />
            <Field label="الاسم" name="nameAr" placeholder="مصر" required />
            <Submit variant="secondary" size="sm">أضف</Submit>
          </form>
        </section>

        <section className="card stack">
          <h2>فريق الإدارة</h2>
          {admins.map((a) => (
            <form key={a.id} action={adminUserAction} className="row between">
              <input type="hidden" name="op" value="toggle" /><input type="hidden" name="id" value={a.id} />
              <span>{a.name} <span className="caption ltr">{a.email}</span>{!a.active ? " — معطّل" : ""}</span>
              {a.id !== me.id ? <Submit variant="ghost" size="sm">{a.active ? "عطّل" : "فعّل"}</Submit> : <span className="caption">أنت</span>}
            </form>
          ))}
          <div><ActionDialog label="أضف مشرفاً" icon={<UserPlus size={16} aria-hidden />}>
            <form action={adminUserAction} className="stack">
              <input type="hidden" name="op" value="add" />
              <Field label="الاسم" name="name" required />
              <Field label="البريد" name="email" type="email" required ltr />
              <div><Submit variant="secondary" size="sm">أضف</Submit></div>
            </form>
          </ActionDialog></div>
        </section>

        <section className="card stack">
          <h2>كلمة مرورك</h2>
          <form action={adminPasswordAction} className="stack">
            <Field label="كلمة المرور الجديدة" name="password" type="password" required autoComplete="new-password" hint="10 أحرف على الأقل." />
            <div><Submit variant="secondary">غيّر</Submit></div>
          </form>
        </section>
      </div>
    </>
  );
}
