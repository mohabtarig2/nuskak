import Link from "next/link";
import { Mark } from "@/components/ui";

export default function NotFound() {
  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", padding: 24, textAlign: "center" }}>
      <div className="stack" style={{ alignItems: "center" }}>
        <Mark size={48} onDark={false} />
        <h1>الصفحة غير موجودة</h1>
        <p className="caption">الرابط غير صحيح أو ليس لديك صلاحية لفتحه.</p>
        <Link className="nk-btn nk-btn-primary nk-btn-md" href="/login">ارجع لحسابك</Link>
      </div>
    </main>
  );
}
