import type { ReactNode } from "react";
import { Mark } from "./ui";
import { PrintNowButton } from "./print-now";

/** رأس الأوراق المطبوعة (فواتير، تقارير PDF): شعار نُسُكَك والعنوان */
export function BrandHeader({ title, sub }: { title: string; sub?: ReactNode }) {
  return (
    <header className="sheet-head">
      <div className="sheet-brand"><Mark size={44} onDark={false} /><div><div className="sheet-name">نُسُكَك</div><div className="caption">تأشيرات العمرة الإلكترونية</div></div></div>
      <div className="sheet-title"><h1>{title}</h1>{sub ? <div className="caption">{sub}</div> : null}</div>
    </header>
  );
}

export function PrintNow() {
  return <div className="sheet-actions"><PrintNowButton /></div>;
}

/** bare: هوامش الصفحة صفر فالمتصفح ما يطبع رأسه وتذييله (الرابط وعنوان الصفحة)، والمسافة داخل الورقة */
export function PrintSheetStyle({ landscape, bare }: { landscape?: boolean; bare?: boolean }) {
  return (
    <style>{`
      @page { size: A4 ${landscape ? "landscape" : "portrait"}; margin: ${bare ? "0" : "12mm"}; }
      body { background: #fff; }
      .sheet { max-width: ${landscape ? "1100px" : "800px"}; margin: 24px auto; padding: 32px; background: #fff; color: #14231C; font-family: var(--font-body); }
      .sheet-head { display: flex; justify-content: space-between; align-items: center; gap: 16px; padding-bottom: 16px; border-bottom: 3px solid #14231C; }
      .sheet-brand { display: flex; align-items: center; gap: 12px; }
      .sheet-name { font-family: var(--font-display); font-weight: 800; font-size: 26px; line-height: 1.1; }
      .sheet-title { text-align: left; }
      .sheet-title h1 { margin: 0; font-size: 22px; }
      .sheet-parties { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; margin: 20px 0; }
      .sheet-parties .k, .sheet-meta dt { color: #5B5446; font-size: 12px; }
      .sheet-parties .v { font-weight: 700; font-size: 15px; }
      .sheet-tbl { width: 100%; border-collapse: collapse; font-size: 13px; }
      .sheet-tbl th { background: #14231C; color: #F3EBDD; font-weight: 600; text-align: right; padding: 8px; }
      .sheet-tbl td { padding: 8px; border-bottom: 1px solid #E2D7C3; vertical-align: top; }
      .sheet-tbl .n { text-align: left; white-space: nowrap; }
      .sheet-tbl tbody tr:nth-child(even) td { background: #FBF7F0; }
      .sheet-tbl tfoot td { font-weight: 600; }
      .sheet-tbl tfoot .total td { font-size: 16px; font-weight: 800; border-top: 2px solid #14231C; border-bottom: 0; }
      .sheet-meta { display: grid; grid-template-columns: max-content 1fr; gap: 6px 16px; margin-top: 20px; }
      .sheet-meta dd { margin: 0; }
      .sheet-foot { margin-top: 32px; padding-top: 12px; border-top: 1px solid #E2D7C3; color: #5B5446; font-size: 12px; text-align: center; }
      .sheet-actions { display: flex; justify-content: flex-end; margin-bottom: 12px; }
      * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
      @media print { .sheet { margin: 0; padding: ${bare ? "14mm" : "0"}; max-width: none; } .sheet-actions { display: none; } }
    `}</style>
  );
}
