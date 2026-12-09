"use client";
export function PrintNowButton({ label = "اطبع / احفظ PDF" }: { label?: string }) {
  return <button type="button" className="nk-btn nk-btn-primary nk-btn-sm" onClick={() => window.print()}>{label}</button>;
}
