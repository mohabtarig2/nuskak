import Link from "next/link";
import { Search } from "lucide-react";
import { db } from "@/lib/db";
import { PAGE_SIZE, type SP } from "@/lib/request-list";
import { PrintLink } from "./print";
import { DateRangePicker } from "./date-range-picker";

/** رابط بنفس الفلترة مع تغيير بعض القيم (undefined = تُحذف) */
export function withParams(path: string, sp: SP, patch: SP = {}) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...sp, ...patch })) if (v) p.set(k, v);
  const qs = p.toString();
  return `${path}${qs ? `?${qs}` : ""}`;
}

/** خانة البحث النصي بأيقونة */
export function SearchBox({ q, placeholder }: { q?: string; placeholder: string }) {
  return (
    <label className="nk-searchq">
      <Search size={18} aria-hidden />
      <input className="nk-input" name="q" defaultValue={q} placeholder={placeholder} aria-label="بحث" />
    </label>
  );
}

/** البحث بالتاريخ (داخل فورم البحث): اختيارات جاهزة + تقويم لفترة مخصصة */
export function DateRange({ sp, label = "تاريخ الطلب", allowAll = true }: { sp: SP; label?: string; allowAll?: boolean }) {
  return <DateRangePicker label={label} from={sp.from} to={sp.to} allowAll={allowAll} />;
}

/** تنزيل الجدول بالفلترة الحالية: Excel، أو PDF (نافذة الطباعة ← «حفظ PDF») */
export function ExportBar({ sp, total }: { sp: SP; total: number }) {
  const filters = { ...sp, p: undefined, ok: undefined, error: undefined };
  return (
    <div className="nk-export">
      <span className="caption"><span className="num">{total}</span> طلب بالفلترة الحالية</span>
      <a className="nk-btn nk-btn-secondary nk-btn-sm" href={withParams("/api/export/requests", filters)} download>نزّل Excel</a>
      <PrintLink url={withParams("/export/requests", filters)}>اطبع / PDF</PrintLink>
    </div>
  );
}

export function Pager({ path, sp, page, total }: { path: string; sp: SP; page: number; total: number }) {
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  if (pages <= 1) return null;
  const nums = [...new Set([1, page - 2, page - 1, page, page + 1, page + 2, pages])].filter((n) => n >= 1 && n <= pages).sort((a, b) => a - b);
  const href = (n: number) => withParams(path, { ...sp, ok: undefined, error: undefined }, { p: n > 1 ? String(n) : undefined });
  return (
    <nav className="nk-pager" aria-label="الصفحات">
      {page > 1 ? <Link href={href(page - 1)}>السابق</Link> : <span className="is-off">السابق</span>}
      {nums.map((n, i) => (
        <span key={n} className="nk-pager-group">
          {i > 0 && n - nums[i - 1] > 1 ? <span className="caption">…</span> : null}
          {n === page ? <span aria-current="page" className="num">{n}</span> : <Link href={href(n)} className="num">{n}</Link>}
        </span>
      ))}
      {page < pages ? <Link href={href(page + 1)}>التالي</Link> : <span className="is-off">التالي</span>}
      <span className="caption">صفحة <span className="num">{page}</span> من <span className="num">{pages}</span></span>
    </nav>
  );
}

/** نوع ملفات التأشيرات في الصفحة (للطباعة الصحيحة للصور وPDF) */
export async function visaMimes(rows: { visaFileId: string | null }[]) {
  const ids = rows.map((r) => r.visaFileId).filter(Boolean) as string[];
  if (!ids.length) return {} as Record<string, string>;
  const files = await db.storedFile.findMany({ where: { id: { in: ids } }, select: { id: true, mime: true } });
  return Object.fromEntries(files.map((f) => [f.id, f.mime])) as Record<string, string>;
}
