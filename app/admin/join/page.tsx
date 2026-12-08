import Link from "next/link";
import { db } from "@/lib/db";
import { dateTime } from "@/lib/format";
import { PageHead } from "@/components/shell";
import { Button, Empty, Field, FileThumb, Flash, Notice } from "@/components/ui";
import { Submit } from "@/components/client";
import { AccountCreateForm } from "@/components/account-form";
import { joinStatusAction } from "@/app/actions/admin";

const STATUS = { NEW: "جديد", CONTACTED: "تم التواصل", ACCEPTED: "مقبول — أُنشئ الحساب", REJECTED: "مرفوض" } as const;
const TONE = { NEW: "info", CONTACTED: "warning", ACCEPTED: "success", REJECTED: "neutral" } as const;

export default async function Join({ searchParams }: { searchParams: Promise<Record<string, string>> }) {
  const sp = await searchParams;
  const j = sp.id ? await db.joinRequest.findUnique({ where: { id: sp.id } }) : null;
  if (j) {
    const files = await db.storedFile.findMany({ where: { id: { in: [j.idFileId, j.crFileId, j.licenseFileId].filter(Boolean) as string[] } }, select: { id: true, mime: true } });
    const mime = (id?: string | null) => files.find((f) => f.id === id)?.mime;
    return (
      <>
        <PageHead title={j.name} sub={`${j.agencyType === "COMPANY" ? "شركة" : "فري لانسر"} · ${dateTime(j.createdAt)}`}><Button href="/admin/join" variant="ghost">كل الطلبات</Button></PageHead>
        <Flash sp={sp} />
        <div className="cols">
          <section className="card wide stack">
            <span className={`nk-badge nk-badge-${TONE[j.status]}`}><span className="nk-dot" />{STATUS[j.status]}</span>
            <dl className="dl">
              {j.contactName ? <><dt>المسؤول</dt><dd>{j.contactName}</dd></> : null}
              <dt>الهاتف</dt><dd className="num"><a href={`https://wa.me/${j.phone.replace(/\D/g, "")}`} target="_blank" rel="noreferrer">{j.phone}</a></dd>
              <dt>البريد</dt><dd className="ltr">{j.email}</dd>
              <dt>الموقع</dt><dd>{j.country} — {j.city}{j.address ? ` — ${j.address}` : ""}</dd>
              {j.crNumber ? <><dt>السجل التجاري</dt><dd className="num">{j.crNumber}</dd></> : null}
              <dt>الحجم الشهري</dt><dd>{j.monthlyVolume}</dd>
              <dt>العملة</dt><dd>{j.currency}</dd>
              {j.source ? <><dt>عرفنا من</dt><dd>{j.source}</dd></> : null}
            </dl>
            <div className="thumbs">
              {j.idFileId ? <FileThumb id={j.idFileId} label="الهوية / الجواز" mime={mime(j.idFileId)} /> : null}
              {j.crFileId ? <FileThumb id={j.crFileId} label="السجل التجاري" mime={mime(j.crFileId)} /> : null}
              {j.licenseFileId ? <FileThumb id={j.licenseFileId} label="ترخيص السياحة" mime={mime(j.licenseFileId)} /> : null}
            </div>
          </section>
          <section className="card narrow stack">
            <h2>الحالة</h2>
            {j.accountId ? <Notice tone="success">أُنشئ الحساب. <Link href={`/admin/accounts/${j.accountId}`}>افتحه</Link></Notice> : (
              <form action={joinStatusAction} className="stack">
                <input type="hidden" name="id" value={j.id} />
                <Field label="الحالة" name="status" defaultValue={j.status} options={[{ value: "NEW", label: "جديد" }, { value: "CONTACTED", label: "تم التواصل" }, { value: "REJECTED", label: "مرفوض" }]} />
                <Field label="ملاحظة داخلية" name="note" textarea defaultValue={j.adminNote} />
                <div><Submit variant="secondary" size="sm">احفظ</Submit></div>
              </form>
            )}
          </section>
        </div>
        {!j.accountId && j.status !== "REJECTED" ? (
          <section className="card stack">
            <h2>اقبل وأنشئ الحساب</h2>
            <AccountCreateForm kind="AGENCY" join={{ id: j.id, name: j.name, contactName: j.contactName, email: j.email, phone: j.phone, country: j.country, city: j.city, agencyType: j.agencyType }} />
          </section>
        ) : null}
      </>
    );
  }

  const rows = await db.joinRequest.findMany({ orderBy: { createdAt: "desc" }, take: 200 });
  return (
    <>
      <PageHead title="طلبات الانضمام" sub="تواصل مع الوكيل، ثم أنشئ حسابه من داخل الطلب." />
      <Flash sp={sp} />
      <section className="card">
        {rows.length ? (
          <div className="tbl-wrap"><table className="tbl">
            <thead><tr><th>الاسم</th><th>النوع</th><th>الموقع</th><th>الحجم</th><th>الحالة</th><th>التاريخ</th></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}>
                <td><Link className="rowlink" href={`/admin/join?id=${r.id}`}>{r.name}</Link><div className="caption num">{r.phone}</div></td>
                <td>{r.agencyType === "COMPANY" ? "شركة" : "فري لانسر"}</td>
                <td className="caption">{r.country} — {r.city}</td>
                <td className="caption">{r.monthlyVolume}</td>
                <td><span className={`nk-badge nk-badge-${TONE[r.status]}`}><span className="nk-dot" />{STATUS[r.status]}</span></td>
                <td className="caption">{dateTime(r.createdAt)}</td>
              </tr>))}
            </tbody></table></div>
        ) : <Empty>لا توجد طلبات انضمام.</Empty>}
      </section>
    </>
  );
}
