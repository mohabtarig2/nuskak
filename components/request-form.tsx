import type { Nationality, VisaRequest } from "@prisma/client";
import { Field, Notice } from "./ui";
import { EligibilityCheck, Submit } from "./client";
import { FileDrop, PassportDrop } from "./upload";
import { PassportViewer } from "./viewer";
import { isoDate } from "@/lib/format";
import { MARITAL } from "@/lib/options";
import { ContactFields } from "./contact-fields";
import { FormGuard } from "./form-guard";
import { PassportDates } from "./passport-dates";
import { ReadBadges, ReviewConfirm, ReviewTabs } from "./ocr-review";
import { AE_FILES, EMIRATES, SERVICES, fmtEid, type Service } from "@/lib/services";

type Mode = "new" | "draft" | "returned";

const DATE_KEYS = ["birthDate", "passportIssuedAt", "passportExpiry"] as const;

const GENDERS = [{ value: "M", label: "ذكر" }, { value: "F", label: "أنثى" }];

/**
 * فورم بيانات المتقدم — الحقول بترتيب القسم 1 من قواعد المنصة.
 * عند الإرجاع: الحقول المحددة فقط قابلة للتعديل.
 */
export function RequestForm({ action, r, mode, nationalities, prices, agencyName, defaults, contact, hidden, service: svc, gift }: {
  action: (fd: FormData) => Promise<void>;
  r?: VisaRequest | null;
  mode: Mode;
  nationalities: Nationality[];
  prices?: { currency: string; amount: number | null }[] | null;
  agencyName?: string | null;
  /** قيم افتراضية للطلب الجديد (من إعدادات الإدارة) */
  defaults?: { occupation?: string; maritalStatus?: string };
  /** واتساب وبريد الحساب: يُستعملان افتراضياً للمتقدم (يقدر يلغي ويكتب غيرهم) */
  contact?: { email: string | null; phone: string | null } | null;
  /** حقول مخفية إضافية (مثلاً الحساب عند تقديم الإدارة باسم وكالة) */
  hidden?: Record<string, string>;
  /** الخدمة: SD عمرة من السودان (افتراضي) · AE مقيم الإمارات */
  service?: Service;
  /** طلب مدفوع بإهداء: اسم المُهدى له، وبدون قسم الدفع */
  gift?: { recipientName: string } | null;
}) {
  const service: Service = r?.service ?? svc ?? "SD";
  const ae = service === "AE";
  const editable = (k: string) => mode !== "returned" || (r?.returnedFields ?? []).includes(k);
  const dis = (k: string) => !editable(k);
  const flag = (k: string) => mode === "returned" && editable(k);
  const d = (k: keyof VisaRequest) => (r ? (r[k] instanceof Date ? isoDate(r[k] as Date) : (r[k] as string | null)) : null);
  const enabled = nationalities.filter((n) => (ae ? n.enabledAe : n.enabled));
  const currencies = prices?.length ? prices : [{ currency: "SAR", amount: null }, { currency: "AED", amount: null }];

  return (
    <form action={action} className="stack-6">
      <FormGuard storeKey={r ? r.id : `new${hidden?.accountId || hidden?.giftId ? `:${hidden.accountId || hidden.giftId}` : ""}`} />
      {r ? <input type="hidden" name="id" value={r.id} /> : null}
      {hidden ? Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />) : null}
      <input type="hidden" name="service" value={service} />
      {ae ? <div className="nk-svc-banner"><b>{SERVICES.AE.label}</b><span className="caption">{SERVICES.AE.hint}. الإقامة لازم تكون سارية 3 أشهر على الأقل.</span></div> : null}

      <section className="card nk-pp">
        <header className="nk-pp-head">
          <div>
            <h2>الجواز والصورة</h2>
            <p className="caption">ابدأ بصورة الجواز: نقرأ منها الاسم ورقم الجواز والتواريخ تلقائياً. قارن كل حقل بالصورة، واضغطها لتكبيرها.</p>
          </div>
          <ReadBadges />
        </header>
        <div className="nk-compare">
        {/* الجواز وملخص القراءة ثابتين جنب الحقول للمقارنة، والصورة الشخصية تحتهم */}
        <aside className="nk-passport-side stack-6" aria-label="صورة الجواز والصورة الشخصية">
          <div className="nk-side-card">
            <PassportDrop variant="tall" name="passportFileId" label="صورة صفحة بيانات الجواز" required={!r?.passportFileId} disabled={dis("passportFileId")} flag={flag("passportFileId")}
              existing={r?.passportFileId ? { id: r.passportFileId } : null} />
            <PassportViewer bare initialId={r?.passportFileId} />
          </div>
          <div className="nk-side-card nk-photo-card">
            <FileDrop variant="portrait" name="photoFileId" kind="photo" label="الصورة الشخصية" required={!r?.photoFileId} disabled={dis("photoFileId")} flag={flag("photoFileId")}
              existing={r?.photoFileId ? { id: r.photoFileId } : null} />
          </div>
        </aside>
        <div className="nk-rv stack-6">
          <ReviewTabs total={9} />
          <div className="nk-rv-group">
            <div className="nk-rv-gh"><h3>بيانات الهوية والجواز</h3><span className="caption">البيانات الشخصية ومعلومات الإصدار</span></div>
            <div className="grid g2">
              <Field wide label="الاسم الكامل كما في الجواز" name="fullName" ltr star defaultValue={d("fullName")} disabled={dis("fullName")} flag={flag("fullName")} hint="بالأحرف اللاتينية، مطابق لسطر MRZ." autoComplete="off" />
              <Field label="رقم الجواز" name="passportNo" ltr star defaultValue={d("passportNo")} disabled={dis("passportNo")} flag={flag("passportNo")} hint="أحرف وأرقام فقط." autoComplete="off" />
              <Field label="الجنسية" name="nationality" star defaultValue={d("nationality") ?? enabled[0]?.code} disabled={mode === "returned"}
                search options={enabled.map((n) => ({ value: n.code, label: n.nameAr, hint: n.code, flag: n.code.toLowerCase() }))} />
              <Field label="الجنس" name="gender" star defaultValue={d("gender")} disabled={dis("gender")} flag={flag("gender")} options={GENDERS} />
              <Field label="جهة الإصدار" name="issuer" star defaultValue={d("issuer")} disabled={dis("issuer")} flag={flag("issuer")} />
              <Field wide label="مكان الميلاد" name="birthPlace" star defaultValue={d("birthPlace")} disabled={dis("birthPlace")} flag={flag("birthPlace")} placeholder="المدينة أو البلد كما في الجواز" hint="ما موجود في سطر MRZ، فاكتبه يدوياً." />
            </div>
          </div>
          <div className="nk-rv-group">
            <div className="nk-rv-gh"><h3>التواريخ والصلاحية</h3><span className="caption">الميلاد، الإصدار، والانتهاء</span></div>
            <div className="grid g2">
              <PassportDates values={{ birthDate: d("birthDate"), passportIssuedAt: d("passportIssuedAt"), passportExpiry: d("passportExpiry") }}
                sources={(r?.fieldSources ?? undefined) as Record<string, string> | undefined} editable={DATE_KEYS.filter(editable)} flagged={DATE_KEYS.filter(flag)} />
            </div>
          </div>
          <ReviewConfirm />
        </div>
        </div>
      </section>

      <section className="card">
        <h2>بيانات إضافية</h2>
        <div className="grid g2">
          <Field label="المهنة" name="occupation" star defaultValue={d("occupation") ?? (r ? null : defaults?.occupation || null)} disabled={dis("occupation")} flag={flag("occupation")} />
          <Field label="الحالة الاجتماعية" name="maritalStatus" star defaultValue={d("maritalStatus") ?? (r ? null : defaults?.maritalStatus || null)} disabled={dis("maritalStatus")} flag={flag("maritalStatus")} options={MARITAL} />
          {!contact || mode === "returned" ? (
            <>
              <Field label="البريد الإلكتروني" name="email" type="email" ltr star defaultValue={d("email")} disabled={dis("email")} flag={flag("email")} hint="للمتقدم نفسه أو للوكالة." />
              <Field label="رقم الهاتف" name="phone" type="tel" ltr star defaultValue={d("phone")} disabled={dis("phone")} flag={flag("phone")} placeholder="+249..." hint="مع رمز الدولة. واتساب مفضّل." />
            </>
          ) : null}
        </div>
        {contact && mode !== "returned" ? (
          <div className="grid g2" style={{ marginTop: 16 }}>
            <ContactFields account={contact} email={d("email")} phone={d("phone")} isNew={!r} />
          </div>
        ) : null}
      </section>

      {ae ? (
        <>
          <section className="card stack">
            <div>
              <h2>الإقامة الإماراتية</h2>
              <p className="caption">الهوية الإماراتية هي الإقامة: ارفع الوجه والظهر، واكتب رقمها وتاريخ انتهائها كما فيها.</p>
            </div>
            <div className="grid g2">
              {AE_FILES.filter((f) => f.required).map((f) => (
                <FileDrop key={f.key} name={f.key} kind="doc" label={f.label} required={!r?.[f.key] && mode !== "returned"} disabled={dis(f.key)} flag={flag(f.key)}
                  existing={r?.[f.key] ? { id: r[f.key] as string } : null} hint="صورة واضحة أو PDF." />
              ))}
              <Field label="رقم الهوية الإماراتية" name="eidNo" ltr star inputMode="numeric" defaultValue={r?.eidNo ? fmtEid(r.eidNo) : null} disabled={dis("eidNo")} flag={flag("eidNo")} placeholder="784-XXXX-XXXXXXX-X" hint="15 رقم يبدأ بـ 784." autoComplete="off" />
              <Field label="تاريخ انتهاء الهوية / الإقامة" name="eidExpiry" type="date" parts star defaultValue={d("eidExpiry")} disabled={dis("eidExpiry")} flag={flag("eidExpiry")} hint="لازم تكون سارية 3 أشهر على الأقل من تاريخ التقديم." />
              <Field label="الإمارة" name="emirate" defaultValue={d("emirate")} disabled={dis("emirate")} flag={flag("emirate")} options={EMIRATES} placeholder="اختر الإمارة" />
            </div>
          </section>
          <section className="card stack">
            <div>
              <h2>مستندات إضافية (اختيارية)</h2>
              <p className="caption">لو متوفرة تساعد في سرعة الإصدار. الطلب يمشي من غيرها.</p>
            </div>
            <div className="grid g3">
              {AE_FILES.filter((f) => !f.required).map((f) => (
                <FileDrop key={f.key} name={f.key} kind="doc" label={f.label} disabled={dis(f.key)} flag={flag(f.key)}
                  existing={r?.[f.key] ? { id: r[f.key] as string } : null} hint="صورة أو PDF." />
              ))}
            </div>
          </section>
        </>
      ) : (
      <section className="card stack">
        <div>
          <h2>بيانات الضامن</h2>
          <p className="caption">مطلوبة لسند نفاذ: الضامن بيوصله طلب تحقق على جواله المربوط بالإقامة (أبشر) ويوافق عليه.</p>
        </div>
        <div className="grid g2">
          <FileDrop name="guarantorIdFileId" kind="doc" label="صورة هوية / إقامة الضامن" required={!r?.guarantorIdFileId && mode !== "returned"} disabled={dis("guarantorIdFileId")} flag={flag("guarantorIdFileId")}
            existing={r?.guarantorIdFileId ? { id: r.guarantorIdFileId } : null} hint="صورة واضحة للوجه الأمامي، أو PDF." />
          <div className="stack">
            <Field label="رقم هوية / إقامة الضامن" name="guarantorIdNo" ltr star inputMode="numeric" defaultValue={d("guarantorIdNo")} disabled={dis("guarantorIdNo")} flag={flag("guarantorIdNo")} placeholder="2XXXXXXXXX" hint="10 أرقام: يبدأ بـ 1 للمواطن أو 2 للمقيم." autoComplete="off" />
            <Field label="جوال الضامن المربوط بالإقامة" name="guarantorPhone" type="tel" local ltr star defaultValue={d("guarantorPhone")} disabled={dis("guarantorPhone")} flag={flag("guarantorPhone")} placeholder="05XXXXXXXX" hint="نفس الرقم المسجّل في أبشر — عليه بيوصل طلب نفاذ." autoComplete="off" />
          </div>
        </div>
      </section>
      )}

      {mode !== "returned" ? (
        <section className="card stack">
          <Field label="علامة العميل (اختياري)" name="clientMark" defaultValue={r?.clientMark ?? ""} placeholder="مثلاً: عميل أحمد — رحلة رمضان" hint="لك أنت فقط: تساعدك تتذكر التأشيرة تبع منو من عملائك. تظهر في قائمة الطلبات وتقدر تبحث بها." />
        </section>
      ) : null}

      {mode === "returned" ? (
        <div className="row">
          <Submit size="lg" name="intent" value="resubmit">أعد الإرسال</Submit>
          <Submit variant="secondary" size="lg" name="intent" value="save" noValidate>احفظ التعديلات</Submit>
        </div>
      ) : (
        <EligibilityCheck
          agencyName={agencyName}
          defaultValue={r ? { deported: r.eligDeported, activeVisa: r.eligActiveVisa, ack: r.eligAck } : undefined}
          submitLabel="أرسل الطلب"
          draftLabel="احفظ مسودة"
          extra={gift ? (
            <Notice tone="success" title="التأشيرة مدفوعة بإهداء">ما عليك أي مبلغ. الطلب لازم يكون باسم صاحب الهدية كما في الجواز: <strong className="ltr">{gift.recipientName}</strong></Notice>
          ) : (
            <section className="card">
              <h2>الدفع</h2>
              <div className="grid g2">
                <Field label="الخصم من محفظة" name="currency" defaultValue={r?.currency ?? currencies[0].currency}
                  options={currencies.map((c) => ({ value: c.currency, label: c.amount != null ? `${c.currency} — ${c.amount} ${c.currency}` : c.currency }))} />
              </div>
              <Notice tone="warning" title="المبلغ لا يُسترجع بعد دخول نظام العمرة">يُخصم سعر الطلب من محفظتك عند الإرسال. إذا ما كفى الرصيد، يبقى الطلب «بانتظار شحن الرصيد» ويكمل تلقائياً بعد الشحن.</Notice>
            </section>
          )}
        />
      )}
    </form>
  );
}
