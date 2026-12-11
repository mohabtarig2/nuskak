import Link from "next/link";
import { SERVICES, type Service } from "@/lib/services";

/** اختيار الخدمة قبل فورم الطلب — يظهر لو عند الحساب أكثر من خدمة مفتوحة */
export function ServicePick({ services, current, href }: { services: Service[]; current?: Service | null; href: (s: Service) => string }) {
  return (
    <div className="nk-svc-pick">
      {services.map((k) => (
        <Link key={k} href={href(k)} className="nk-svc-card" aria-current={current === k ? "page" : undefined} style={current === k ? { borderColor: "var(--gold)" } : undefined}>
          <b>{SERVICES[k].label}</b>
          <span className="caption">{SERVICES[k].hint}</span>
        </Link>
      ))}
    </div>
  );
}
