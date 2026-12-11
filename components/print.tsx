"use client";
import { useState } from "react";
import { FileText, Printer, Stamp } from "lucide-react";

/**
 * طباعة مباشرة: نحمّل الصفحة أو الملف في إطار مخفي ونفتح نافذة الطباعة عليه،
 * فيطبع المستخدم (أو يحفظ PDF) بدون ما يفتح تبويب جديد.
 */
export function printUrl(url: string, image = false) {
  return new Promise<void>((resolve, reject) => {
    const f = document.createElement("iframe");
    f.setAttribute("aria-hidden", "true");
    f.style.cssText = "position:fixed;width:0;height:0;border:0;inset-inline-start:-9999px";
    const done = () => {
      try {
        f.contentWindow?.focus();
        f.contentWindow?.print();
        resolve();
      } catch (e) {
        reject(e);
      }
      setTimeout(() => f.remove(), 60_000);
    };
    if (image) {
      // صورة: صفحة صغيرة فيها الصورة بعرض الورقة
      f.srcdoc = `<!doctype html><html><head><style>@page{margin:0}html,body{margin:0}body{padding:10mm}img{width:100%;height:auto}</style></head><body><img src="${url}"></body></html>`;
      f.onload = () => {
        const img = f.contentDocument?.querySelector("img");
        if (!img || img.complete) return done();
        img.onload = done;
        img.onerror = () => reject(new Error("img"));
      };
    } else {
      f.src = url;
      f.onload = () => setTimeout(done, 300);
    }
    document.body.appendChild(f);
  });
}

export function PrintLink({ url, image, children, small, icon }: { url: string; image?: boolean; children: React.ReactNode; small?: boolean; icon?: "invoice" | "visa" | "print" }) {
  const Icon = icon === "invoice" ? FileText : icon === "visa" ? Stamp : Printer;
  const [busy, setBusy] = useState(false);
  return (
    <button type="button" className={`nk-btn nk-btn-ghost nk-btn-sm no-print${small ? " nk-btn-xs" : ""}`} disabled={busy}
      onClick={async () => {
        setBusy(true);
        try { await printUrl(url, image); } catch { window.open(url, "_blank", "noopener"); }
        setTimeout(() => setBusy(false), 1500);
      }}>
      <Icon size={small ? 14 : 16} aria-hidden />{busy ? "نجهّز…" : children}
    </button>
  );
}

/** أزرار الطباعة لطلب: فاتورة العميل، فاتورة الشركة، والتأشيرة */
export function PrintMenu({ id, visaFileId, visaMime, supplier, admin, party, small, agency }: {
  id: string; visaFileId?: string | null; visaMime?: string | null; supplier?: boolean; admin?: boolean; party?: "customer" | "supplier"; small?: boolean;
  /** وكيل: يضيف فاتورة باسم شركته لعميله */
  agency?: boolean;
}) {
  const parties = admin ? (["customer", ...(supplier ? ["supplier"] : [])] as const) : party ? [party] : [];
  return (
    <span className="nk-print-menu">
      {parties.map((p) => (
        <PrintLink key={p} url={`/invoice/${id}?party=${p}`} small={small} icon="invoice">{admin ? (p === "customer" ? "فاتورة العميل" : "فاتورة الشركة") : "الفاتورة"}</PrintLink>
      ))}
      {agency ? <PrintLink url={`/invoice/${id}?party=agency`} small={small} icon="invoice">فاتورة باسم شركتك</PrintLink> : null}
      {visaFileId ? <PrintLink url={`/api/files/${visaFileId}`} image={!!visaMime && visaMime !== "application/pdf"} small={small} icon="visa">التأشيرة</PrintLink> : null}
    </span>
  );
}
