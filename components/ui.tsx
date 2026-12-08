import Link from "next/link";
import type { ReactNode } from "react";
import type { RequestStatus } from "@prisma/client";
import { SearchSelect } from "./search-select";
import { DateParts, type DateCheck } from "./date-parts";

const cx = (...a: (string | false | null | undefined)[]) => a.filter(Boolean).join(" ");

type BtnProps = {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
  block?: boolean;
  href?: string;
  children: ReactNode;
  className?: string;
} & Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "className">;

export function Button({ variant = "secondary", size = "md", block, href, children, className, ...rest }: BtnProps) {
  const cls = cx("nk-btn", `nk-btn-${variant}`, `nk-btn-${size}`, block && "nk-btn-block", className);
  if (href) return <Link href={href} className={cls}>{children}</Link>;
  return <button type="button" className={cls} {...rest}>{children}</button>;
}

type Opt = string | { value: string; label: string; hint?: string };
type FieldProps = {
  /** يأخذ عرض الصف كاملاً داخل الشبكة */
  wide?: boolean;
  label: string;
  name: string;
  id?: string;
  type?: string;
  defaultValue?: string | number | null;
  placeholder?: string;
  hint?: ReactNode;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  ltr?: boolean;
  inputMode?: React.HTMLAttributes<HTMLInputElement>["inputMode"];
  autoComplete?: string;
  options?: Opt[];
  textarea?: boolean;
  accept?: string;
  step?: string;
  min?: string;
  flag?: boolean;
  /** نجمة إلزامي بدون منع حفظ المسودة */
  star?: boolean;
  /** قائمة بحث بالكتابة — تلقائياً عند أكثر من 6 خيارات */
  search?: boolean;
  /** تاريخ بثلاث خانات (يوم/شهر/سنة) مع فحص المعنى: ميلاد، إصدار، انتهاء */
  parts?: DateCheck | true;
};

export function Field(p: FieldProps) {
  const id = p.id ?? `f-${p.name}`;
  const desc = [p.hint && `${id}-hint`, p.error && `${id}-err`].filter(Boolean).join(" ") || undefined;
  const common = {
    id, name: p.name, required: p.required, disabled: p.disabled, placeholder: p.placeholder,
    "aria-invalid": p.error ? true : undefined, "aria-describedby": desc,
    defaultValue: p.type === "file" ? undefined : (p.defaultValue ?? undefined) as string | undefined,
  };
  let control: ReactNode;
  if (p.type === "date" && p.parts) {
    control = (
      <DateParts id={id} name={p.name} defaultValue={p.defaultValue == null ? null : String(p.defaultValue)} required={p.required}
        disabled={p.disabled} check={p.parts === true ? undefined : p.parts} describedBy={desc} invalid={!!p.error} />
    );
  } else if (p.options && (p.search ?? p.options.length > 6)) {
    control = (
      <SearchSelect id={id} name={p.name} required={p.required} disabled={p.disabled} placeholder={p.placeholder} describedBy={desc} invalid={!!p.error}
        defaultValue={p.defaultValue == null ? null : String(p.defaultValue)}
        options={p.options.map((o) => (typeof o === "string" ? { value: o, label: o } : o))} />
    );
  } else if (p.options) {
    control = (
      <select {...common} className="nk-input">
        <option value="">{p.placeholder || "اختر"}</option>
        {p.options.map((o) => {
          const v = typeof o === "string" ? o : o.value;
          const l = typeof o === "string" ? o : o.label;
          return <option key={v} value={v}>{l}</option>;
        })}
      </select>
    );
  } else if (p.textarea) {
    control = <textarea {...common} className="nk-input" />;
  } else {
    control = (
      <input {...common} type={p.type || "text"} dir={p.ltr ? "ltr" : undefined} inputMode={p.inputMode}
        autoComplete={p.autoComplete} accept={p.accept} step={p.step} min={p.min}
        className={cx("nk-input", p.ltr && "ltr")} />
    );
  }
  return (
    <div className={cx("nk-field", p.error && "nk-field-error", p.wide && "span-all")}>
      <label htmlFor={id} className="nk-label">
        <span className={p.flag ? "field-flag" : undefined}>{p.label}</span>
        {p.required || p.star ? <span className="nk-req" aria-hidden> *</span> : null}
      </label>
      {control}
      {p.hint ? <div id={`${id}-hint`} className="nk-hint">{p.hint}</div> : null}
      {p.error ? <div id={`${id}-err`} className="nk-error" role="alert">{p.error}</div> : null}
    </div>
  );
}

export function Notice({ tone = "info", title, children }: { tone?: "info" | "success" | "warning" | "danger"; title?: ReactNode; children?: ReactNode }) {
  return (
    <div className={`nk-notice nk-notice-${tone}`} role={tone === "danger" ? "alert" : "status"}>
      {title ? <div className="nk-notice-title">{title}</div> : null}
      {children ? <div className="nk-notice-body">{children}</div> : null}
    </div>
  );
}

/** رسائل نتيجة الإجراء (?ok= / ?error=) */
export function Flash({ sp }: { sp: Record<string, string | string[] | undefined> }) {
  const ok = typeof sp.ok === "string" ? sp.ok : null;
  const err = typeof sp.error === "string" ? sp.error : null;
  if (!ok && !err) return null;
  return err ? <Notice tone="danger" title="لم يتم">{err}</Notice> : <Notice tone="success">{ok}</Notice>;
}

// ── StatusBadge: التسمية تختلف حسب البوابة ──
type Aud = "customer" | "admin" | "supplier";
const STATUS: Record<RequestStatus, { tone: string; customer: string; admin: string; supplier: string | null; en?: string }> = {
  draft: { tone: "neutral", customer: "مسودة", admin: "مسودة", supplier: null },
  awaiting_balance: { tone: "warning", customer: "بانتظار شحن الرصيد", admin: "بانتظار الرصيد", supplier: null },
  under_review: { tone: "info", customer: "قيد المراجعة", admin: "قيد المراجعة — لم يُحوَّل", supplier: null },
  returned: { tone: "warning", customer: "مُرجعة للتعديل", admin: "مُرجعة للوكيل", supplier: null },
  in_progress: { tone: "info", customer: "قيد الإجراء", admin: "قيد الإجراء — عند المورّد", supplier: "قيد الإجراء" },
  supplier_returned: { tone: "warning", customer: "قيد الإجراء", admin: "مُرجعة من المورّد", supplier: "مُرجعة" },
  issued: { tone: "success", customer: "قيد الإجراء", admin: "صادرة — بانتظار التسليم", supplier: "مقبولة" },
  approved: { tone: "success", customer: "مقبولة", admin: "مقبولة — مُسلّمة", supplier: "مقبولة", en: "APPROVED" },
  rejected: { tone: "danger", customer: "مرفوضة", admin: "مرفوضة", supplier: "مرفوضة", en: "REJECTED" },
  cancelled: { tone: "neutral", customer: "ملغية", admin: "ملغية", supplier: "ملغية", en: "CANCELLED" },
};
const CUSTOMER_TONE: Partial<Record<RequestStatus, string>> = { supplier_returned: "info", issued: "info" };
export const statusLabel = (s: RequestStatus, a: Aud) => STATUS[s][a] ?? STATUS[s].admin;
export const STATUS_KEYS = Object.keys(STATUS) as RequestStatus[];

export function StatusBadge(p: { status: RequestStatus; audience?: Aud; supplierName?: string | null; reason?: string | null; refunded?: boolean; cancelRequested?: boolean; inUmrahSystem?: boolean }) {
  const a = p.audience ?? "customer";
  const s = STATUS[p.status];
  let label = s[a];
  if (!label) return null;
  if (a === "admin" && p.status === "in_progress" && p.supplierName) label = `قيد الإجراء — عند ${p.supplierName}`;
  const tone = a === "customer" && CUSTOMER_TONE[p.status] ? CUSTOMER_TONE[p.status] : s.tone;
  return (
    <span className="nk-badge-wrap">
      <span className={`nk-badge nk-badge-${tone}`} title={p.reason ?? undefined}>
        <span className="nk-dot" aria-hidden />
        {label}
        {s.en ? <span className="nk-badge-en" dir="ltr">{s.en}</span> : null}
      </span>
      {p.inUmrahSystem && !["approved", "rejected"].includes(p.status) ? <span className="nk-badge nk-badge-neutral">{a === "customer" ? "قُدِّم رسمياً" : "في نظام العمرة"}</span> : null}
      {p.cancelRequested ? <span className="nk-badge nk-badge-warning">طلب إلغاء معلّق</span> : null}
      {p.refunded ? <span className="nk-badge nk-badge-neutral">مُسترجَع</span> : null}
      {p.reason ? <span className="nk-badge-reason">{p.reason}</span> : null}
    </span>
  );
}

const CUR: Record<string, string> = { SAR: "ريال سعودي", AED: "درهم إماراتي" };
const fmt = (n: number) => Number(n || 0).toLocaleString("en-US", { maximumFractionDigits: 2 });

export function WalletBalance({ balances, topUpHref }: { balances: { currency: string; amount: number; pending?: number }[]; topUpHref?: (c: string) => string }) {
  return (
    <div className="nk-wallets">
      {balances.map((b) => (
        <div key={b.currency} className="nk-wallet">
          <div className="nk-wallet-cur">{CUR[b.currency] ?? b.currency}</div>
          <div className="nk-wallet-amt" dir="ltr">{fmt(b.amount)}<span> {b.currency}</span></div>
          {b.pending ? <div className="nk-wallet-pend">بانتظار الاعتماد: <span dir="ltr">{fmt(b.pending)} {b.currency}</span></div> : null}
          {topUpHref ? <Button size="sm" href={topUpHref(b.currency)}>اشحن الرصيد</Button> : null}
        </div>
      ))}
    </div>
  );
}

export function Mark({ size = 30, onDark = true }: { size?: number; onDark?: boolean }) {
  return (
    <svg viewBox="0 0 120 140" width={size} height={size * 140 / 120} aria-hidden>
      <path d="M10 140 V60 A50 50 0 0 1 110 60 V140 Z" fill={onDark ? "#F3EBDD" : "#14231C"} />
      <path d="M34 140 V64 A26 26 0 0 1 86 64 V140 Z" fill={onDark ? "#14231C" : "#FBF7F0"} />
      <circle cx="60" cy="102" r="11" fill={onDark ? "#D9A852" : "#B8893B"} />
    </svg>
  );
}

export function BankAccountCard(p: { id?: string; type?: string; bankName: string; accountName: string; accountNumber?: string | null; iban?: string | null; phone?: string | null; branch?: string | null; currency: string; note?: string | null }) {
  const Row = ({ k, v, ltr }: { k: string; v: string; ltr?: boolean }) => (
    <div className="nk-bank-row"><div className="nk-bank-k">{k}</div><div className={cx("nk-bank-v", ltr && "nk-num")} dir={ltr ? "ltr" : undefined}>{v}</div></div>
  );
  return (
    <div className="nk-bank" id={p.id}>
      <div className="nk-bank-head">
        <div className="nk-bank-brand"><Mark /><span>نُسُكَك</span></div>
        <span className="nk-bank-cur" dir="ltr">{p.currency}</span>
      </div>
      <div className="nk-bank-bank">{p.bankName}{p.type && p.type !== "حساب بنكي" ? ` · ${p.type}` : ""}</div>
      <Row k="اسم الحساب" v={p.accountName} />
      {p.accountNumber ? <Row k={p.type && p.type !== "حساب بنكي" ? "رقم الحساب / المحفظة" : "رقم الحساب"} v={p.accountNumber} ltr /> : null}
      {p.iban ? <Row k="IBAN" v={p.iban} ltr /> : null}
      {p.phone ? <Row k="رقم الهاتف" v={p.phone} ltr /> : null}
      {p.branch ? <Row k="الفرع" v={p.branch} /> : null}
      {p.note ? <div className="nk-bank-note">{p.note}</div> : null}
      <div className="nk-bank-foot" dir="ltr">nuskak.com · @nusk_ak</div>
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}

export function FileThumb({ id, label, mime }: { id?: string | null; label: string; mime?: string }) {
  if (!id) return <div className="thumb"><div className="pdf">—</div><span>{label}: غير مرفوع</span></div>;
  const isPdf = mime === "application/pdf";
  return (
    <a className="thumb" href={`/api/files/${id}`} target="_blank" rel="noreferrer">
      {isPdf ? <div className="pdf">PDF</div> : <img src={`/api/files/${id}`} alt={label} />}
      <span>{label}</span>
    </a>
  );
}
