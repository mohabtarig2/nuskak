import { BankMark } from "./bank-mark";
import Link from "next/link";
import type { ReactNode } from "react";
import type { RequestStatus } from "@prisma/client";
import { SearchSelect } from "./search-select";
import { DateParts, type DateCheck } from "./date-parts";
import { DatePicker } from "./date-picker";
import { PasswordInput } from "./password-input";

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

type Opt = string | { value: string; label: string; hint?: string; flag?: string };
type FieldProps = {
  /** جوال محلي (مثل جوال الضامن السعودي): خانة عادية بدون قائمة رمز الدولة */
  local?: boolean;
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
  // كل حقول التاريخ: يوم / شهر / سنة في خانات منفصلة (parts يضيف فحص المعنى: ميلاد، إصدار، انتهاء)
  if (p.type === "tel" && !p.local) {
    control = <PhoneInput id={id} name={p.name} required={p.required || p.star} disabled={p.disabled} defaultValue={p.defaultValue == null ? null : String(p.defaultValue)} describedBy={desc} invalid={!!p.error} />;
  } else if (p.type === "date" && !p.parts) {
    // تاريخ عادي (يسري من، السفر…): زر وتقويم
    control = <DatePicker id={id} name={p.name} defaultValue={p.defaultValue == null ? null : String(p.defaultValue)} required={p.required} disabled={p.disabled}
      min={p.min} clearable={!p.required} placeholder={p.placeholder} describedBy={desc} invalid={!!p.error} />;
  } else if (p.type === "date") {
    // تواريخ المستندات: يوم / شهر / سنة للكتابة من الجواز، وزر تقويم
    control = (
      <DateParts id={id} name={p.name} defaultValue={p.defaultValue == null ? null : String(p.defaultValue)} required={p.required}
        disabled={p.disabled} check={p.parts === true ? undefined : p.parts} describedBy={desc} invalid={!!p.error} />
    );
  } else if (p.options) {
    // قائمة بشكل الموقع: بحث بالكتابة لو الخيارات كتيرة، وقائمة بسيطة لو قليلة
    const opts = p.options.map((o) => (typeof o === "string" ? { value: o, label: o } : o));
    const searchable = p.search ?? p.options.length > 6;
    control = (
      <SearchSelect id={id} name={p.name} required={p.required} disabled={p.disabled} placeholder={p.placeholder} describedBy={desc} invalid={!!p.error}
        searchable={searchable} defaultValue={p.defaultValue == null ? null : String(p.defaultValue)}
        options={!searchable && !p.required && !opts.some((o) => o.value === "") ? [{ value: "", label: p.placeholder || "—" }, ...opts] : opts} />
    );
  } else if (p.textarea) {
    control = <textarea {...common} className="nk-input" />;
  } else if (p.type === "password") {
    control = <PasswordInput {...common} dir="ltr" autoComplete={p.autoComplete} className="nk-input ltr" />;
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
import { PhoneInput } from "./phone-input";
import { CUSTOMER_TONE, STATUS, type Aud } from "@/lib/status";
export { statusLabel, STATUS_KEYS } from "@/lib/status";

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
    <svg viewBox="0 0 112 120" width={size} height={size * 120 / 112} aria-hidden>
      <rect x="14" y="62" width="28" height="52" rx="14" transform="rotate(-18 28 88)" fill={onDark ? "#F3EBDD" : "#14231C"} />
      <rect x="52" y="30" width="28" height="52" rx="14" transform="rotate(-18 66 56)" fill={onDark ? "#F3EBDD" : "#14231C"} />
      <circle cx="96" cy="16" r="12" fill={onDark ? "#D9A852" : "#B8893B"} />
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
        <div className="nk-bank-brand"><Mark /><span>زائرون</span></div>
        <span className="nk-bank-cur" dir="ltr">{p.currency}</span>
      </div>
      <div className="nk-bank-bank nk-bankmark"><BankMark name={p.bankName} iban={p.iban} type={p.type} /><span>{p.bankName}{p.type && p.type !== "حساب بنكي" ? ` · ${p.type}` : ""}</span></div>
      <Row k="اسم الحساب" v={p.accountName} />
      {p.accountNumber ? <Row k={p.type && p.type !== "حساب بنكي" ? "رقم الحساب / المحفظة" : "رقم الحساب"} v={p.accountNumber} ltr /> : null}
      {p.iban ? <Row k="IBAN" v={p.iban} ltr /> : null}
      {p.phone ? <Row k="رقم الهاتف" v={p.phone} ltr /> : null}
      {p.branch ? <Row k="الفرع" v={p.branch} /> : null}
      {p.note ? <div className="nk-bank-note">{p.note}</div> : null}
      <div className="nk-bank-foot" dir="ltr">zairoon.com</div>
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

/** شعار الحساب، أو أول حرفين من اسمه لو ما عنده شعار */
export function Avatar({ name, logo, size = 32 }: { name: string; logo?: string | null; size?: number }) {
  const initials = name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("");
  return logo
    ? <img className="nk-avatar" src={logo} alt={name} width={size} height={size} style={{ width: size, height: size }} />
    : <span className="nk-avatar nk-avatar-txt" style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }} aria-label={name}>{initials}</span>;
}
