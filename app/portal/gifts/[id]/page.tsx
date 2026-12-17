import Link from "next/link";
import { notFound } from "next/navigation";
import { requireCustomer } from "@/lib/auth";
import { db } from "@/lib/db";
import { giftNeed, giftNo, giftStage } from "@/lib/gifts";
import { appUrl } from "@/lib/google";
import { dateTime, money } from "@/lib/format";
import { PageHead } from "@/components/shell";
import { Button, Flash, Notice } from "@/components/ui";
import { Submit } from "@/components/client";
import { GiftCard } from "@/components/gift-card";
import { GiftSteps } from "@/components/gift-steps";
import { GiftShare } from "@/components/gift-share";
import { cancelGiftAction } from "@/app/actions/portal";
import { giftStartAction } from "@/app/actions/auth";

export const metadata = { title: "الإهداء" };

/** عند المُهدي: البطاقة والرابط ومرحلة عامة، بدون أي بيانات من طلب المُهدى له */
export default async function GiftDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string>> }) {
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const u = await requireCustomer();
  const g = await db.gift.findFirst({ where: { id, buyerId: u.account.id }, include: { requests: { where: { status: "approved" }, select: { status: true }, take: 1 } } });
  if (!g) notFound();
  const top = g.status === "AWAITING" ? await giftNeed(g) : null;
  const st = giftStage(g.status, g.requests[0]?.status);
  return (
    <>
      <PageHead title={`إهداء ${giftNo(g.number)}`} sub={`إلى ${g.greetName}`}><Button href="/portal/gifts" variant="ghost">كل الإهداءات</Button></PageHead>
      {g.status === "AWAITING" || g.status === "READY" ? <GiftSteps at={g.status === "READY" ? 3 : 2} /> : null}
      <Flash sp={sp} />
      <div className="cols">
        <section className="card wide">
          <div className="card-head"><h2>حالة الهدية</h2><span className={`nk-badge nk-badge-${st.tone}`}>{st.label}</span></div>
          {g.status === "AWAITING" ? (
            <>
              {top && top.need <= 0 ? <Notice tone="info" title="إشعار التحويل وصلنا">بنراجعه، وأول ما نعتمده تجهز الهدية ويظهر هنا رابطها.</Notice> : (
                <>
                  <p>باقي ليها <strong>{money(top?.need ?? g.amount, g.currency)}</strong>. السعر ثابت للهدية دي، وبتجهز تلقائياً بعد اعتماد الشحن.</p>
                  <Button variant="primary" size="lg" block href={`/portal/topup?currency=${g.currency}&gift=${g.id}`}>اشحن الرصيد وكمّل الهدية</Button>
                </>
              )}
              <form action={cancelGiftAction}><input type="hidden" name="id" value={g.id} /><Submit variant="ghost" size="sm" confirm="تلغي الإهداء؟ ما اتدفع فيه شي لسه.">ألغِ الإهداء</Submit></form>
            </>
          ) : null}
          {g.status === "READY" ? (
            <>
              <p>أرسل الرابط لصاحب الهدية فقط. أول حساب يستلمها، تتربط بيه.</p>
              <GiftShare url={`${appUrl()}/gift/${g.code}`} text={`${g.greetName}، وصلتك هدية عمرة من ${g.fromName}. افتح الرابط:`} cardId="gift-card" fileName={giftNo(g.number)} />
              <form action={giftStartAction}><input type="hidden" name="code" value={g.code} /><p className="caption" style={{ marginBottom: 8 }}>صاحب الهدية ما بيعرف يستخدم الموقع؟ قدّم مستنداته إنت من حسابك، والتأشيرة تطلع باسمه.</p><Submit variant="secondary" size="sm" confirm="تربط الهدية بحسابك وتقدّم بالنيابة عنه؟ بعدها الرابط ما بيشتغل لغيرك.">قدّم بالنيابة عنه</Submit></form>
            </>
          ) : null}
          {g.status === "CLAIMED" && g.claimedById === u.account.id ? <Notice tone="success" title="الهدية في حسابك">قدّم مستندات {g.greetName} من <Link href="/portal">الصفحة الرئيسية</Link>.</Notice> : null}
          <dl className="dl">
            <dt>الاسم كما في الجواز</dt><dd dir="ltr" style={{ textAlign: "right" }}>{g.recipientName}</dd>
            <dt>المبلغ</dt><dd>{money(g.amount, g.currency)}</dd>
            {g.paidAt ? <><dt>الدفع</dt><dd>{dateTime(g.paidAt)}</dd></> : null}
            {g.claimedAt ? <><dt>الاستلام</dt><dd>{dateTime(g.claimedAt)}</dd></> : null}
          </dl>
        </section>
        <div className="narrow"><GiftCard id="gift-card" to={g.greetName} from={g.fromName} message={g.message} /></div>
      </div>
    </>
  );
}
