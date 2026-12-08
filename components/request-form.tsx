import type { Nationality, VisaRequest } from "@prisma/client";
import { Field, FileThumb, Notice } from "./ui";
import { EligibilityCheck, Submit } from "./client";
import { isoDate } from "@/lib/format";

type Mode = "new" | "draft" | "returned";

const GENDERS = [{ value: "M", label: "ذكر" }, { value: "F", label: "أنثى" }];
const MARITAL = ["أعزب", "متزوج", "مطلّق", "أرمل"];

/**
 * فورم بيانات المتقدم — الحقول بترتيب القسم 1 من قواعد المنصة.
 * عند الإرجاع: الحقول المحددة فقط قابلة للتعديل.
 */
export function RequestForm({ action, r, mode, nationalities, prices, agencyName }: {
  action: (fd: FormData) => Promise<void>;
  r?: VisaRequest | null;
  mode: Mode;
  nationalities: Nationality[];
  prices?: { currency: string; amount: number | null }[] | null;
  agencyName?: string | null;
}) {
  const editable = (k: string) => mode !== "returned" || (r?.returnedFields ?? []).includes(k);
  const dis = (k: string) => !editable(k);
  const flag = (k: string) => mode === "returned" && editable(k);
  const d = (k: keyof VisaRequest) => (r ? (r[k] instanceof Date ? isoDate(r[k] as Date) : (r[k] as string | null)) : null);
  const enabled = nationalities.filter((n) => n.enabled);
  const currencies = prices?.length ? prices : [{ currency: "SAR", amount: null }, { currency: "AED", amount: null }];

  return (
    <form action={action} className="stack-6">
      {r ? <input type="hidden" name="id" value={r.id} /> : null}

      <section className="card">
        <h2>المستندات</h2>
        <div className="grid g2">
          <Field label="صورة صفحة بيانات الجواز" name="passportFile" type="file" accept="image/jpeg,image/png,application/pdf" star disabled={dis("passportFileId")} flag={flag("passportFileId")}
            hint={r?.passportFileId ? "مرفوعة. ارفع ملفاً جديداً لاستبدالها." : "واضحة، كاملة الحواف، بدون انعكاس. JPG أو PNG أو PDF."} />
          <Field label="صورة شخصية" name="photoFile" type="file" accept="image/jpeg,image/png" star disabled={dis("photoFileId")} flag={flag("photoFileId")}
            hint={r?.photoFileId ? "مرفوعة. ارفع صورة جديدة لاستبدالها." : "حديثة، بخلفية بيضاء وإضاءة واضحة. JPG أو PNG."} />
        </div>
        {r?.passportFileId || r?.photoFileId ? (
          <div className="thumbs"><FileThumb id={r.passportFileId} label="الجواز" /><FileThumb id={r.photoFileId} label="الصورة الشخصية" /></div>
        ) : null}
      </section>

      <section className="card">
        <h2>بيانات الجواز</h2>
        <div className="grid g2">
          <Field label="الاسم الكامل كما في الجواز" name="fullName" ltr star defaultValue={d("fullName")} disabled={dis("fullName")} flag={flag("fullName")} hint="بالأحرف اللاتينية، مطابق لسطر MRZ." autoComplete="off" />
          <Field label="رقم الجواز" name="passportNo" ltr star defaultValue={d("passportNo")} disabled={dis("passportNo")} flag={flag("passportNo")} hint="أحرف وأرقام فقط." autoComplete="off" />
          <Field label="الجنسية" name="nationality" star defaultValue={d("nationality") ?? enabled[0]?.code} disabled={mode === "returned"}
            options={enabled.map((n) => ({ value: n.code, label: n.nameAr }))} />
          <Field label="تاريخ الميلاد" name="birthDate" type="date" ltr star defaultValue={d("birthDate")} disabled={dis("birthDate")} flag={flag("birthDate")} />
          <Field label="الجنس" name="gender" star defaultValue={d("gender")} disabled={dis("gender")} flag={flag("gender")} options={GENDERS} />
          <Field label="مكان الميلاد" name="birthPlace" star defaultValue={d("birthPlace")} disabled={dis("birthPlace")} flag={flag("birthPlace")} />
          <Field label="تاريخ إصدار الجواز" name="passportIssuedAt" type="date" ltr star defaultValue={d("passportIssuedAt")} disabled={dis("passportIssuedAt")} flag={flag("passportIssuedAt")} />
          <Field label="تاريخ انتهاء الجواز" name="passportExpiry" type="date" ltr star defaultValue={d("passportExpiry")} disabled={dis("passportExpiry")} flag={flag("passportExpiry")} hint="المعتاد صلاحية 6 أشهر على الأقل." />
          <Field label="جهة الإصدار" name="issuer" star defaultValue={d("issuer")} disabled={dis("issuer")} flag={flag("issuer")} />
        </div>
      </section>

      <section className="card">
        <h2>بيانات إضافية</h2>
        <div className="grid g2">
          <Field label="المهنة" name="occupation" star defaultValue={d("occupation")} disabled={dis("occupation")} flag={flag("occupation")} />
          <Field label="الحالة الاجتماعية" name="maritalStatus" star defaultValue={d("maritalStatus")} disabled={dis("maritalStatus")} flag={flag("maritalStatus")} options={MARITAL} />
          <Field label="البريد الإلكتروني" name="email" type="email" ltr star defaultValue={d("email")} disabled={dis("email")} flag={flag("email")} hint="للمتقدم نفسه أو للوكالة." />
          <Field label="رقم الهاتف" name="phone" type="tel" ltr star defaultValue={d("phone")} disabled={dis("phone")} flag={flag("phone")} placeholder="+249..." hint="مع رمز الدولة. واتساب مفضّل." />
        </div>
      </section>

      {mode === "returned" ? (
        <div className="row">
          <Submit size="lg" name="intent" value="resubmit">أعد الإرسال</Submit>
          <Submit variant="secondary" size="lg" name="intent" value="save">احفظ التعديلات</Submit>
        </div>
      ) : (
        <EligibilityCheck
          agencyName={agencyName}
          defaultValue={r ? { deported: r.eligDeported, activeVisa: r.eligActiveVisa, ack: r.eligAck } : undefined}
          submitLabel="أرسل الطلب"
          draftLabel="احفظ مسودة"
          extra={
            <section className="card">
              <h2>الدفع</h2>
              <div className="grid g2">
                <Field label="الخصم من محفظة" name="currency" defaultValue={r?.currency ?? currencies[0].currency}
                  options={currencies.map((c) => ({ value: c.currency, label: c.amount != null ? `${c.currency} — ${c.amount} ${c.currency}` : c.currency }))} />
              </div>
              <Notice tone="warning" title="المبلغ لا يُسترجع بعد دخول نظام العمرة">يُخصم سعر الطلب من محفظتك عند الإرسال. إذا ما كفى الرصيد، يبقى الطلب «بانتظار شحن الرصيد» ويكمل تلقائياً بعد الشحن.</Notice>
            </section>
          }
        />
      )}
    </form>
  );
}
