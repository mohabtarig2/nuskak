import { currentUser } from "@/lib/auth";
import { renderEmail, type MailContent } from "@/lib/email-template";
import { mailLook, messageFor } from "@/lib/notify";
import { accessContent, resetText } from "@/lib/password-reset";
import { getIntegrations } from "@/lib/integrations";

export const dynamic = "force-dynamic";

const KINDS = ["issued", "returned", "rejected", "processing", "reset", "welcome", "custom", "test"] as const;
const BASE = () => (process.env.APP_PUBLIC_URL || "https://zairoon.com").replace(/\/+$/, "");

/** معاينة شكل رسائل البريد ببيانات تجريبية — للإدارة فقط، لا يُرسل شيء */
export async function GET(req: Request) {
  const u = await currentUser();
  if (u?.role !== "ADMIN") return new Response("Not found", { status: 404 });
  const kind = (new URL(req.url).searchParams.get("kind") ?? "issued") as (typeof KINDS)[number];
  const mail = (await getIntegrations()).email;
  const from = mail.fromEmail;
  const sample = {
    id: "demo", number: 10042, fullName: "MOHAMED AHMED ALI", passportNo: "P01234567", nationality: "SDN", status: "approved" as const,
    reason: "صورة الجواز غير واضحة، ارفع صورة أوضح.", visaNumber: "6012345678", visaApplicationNo: "E123456789",
    visaIssuedAt: new Date("2026-12-09"), visaExpiresAt: new Date("2027-03-09"), currency: "SAR", salePrice: null, returnDeadline: new Date("2026-12-12"),
  };
  const link = `${BASE()}/portal/requests/demo`;
  let c: MailContent;
  if (kind === "welcome") {
    c = accessContent({ name: "شركة الريان للخدمات", email: "supplier@example.com", role: "MEMBER", isOwner: true, account: { name: "شركة الريان للخدمات", kind: "SUPPLIER" } }, "welcome", `${BASE()}/reset?token=demo&welcome=1`, null, mail.senders, from);
  } else if (kind === "reset") {
    c = { subject: "استعادة كلمة المرور", text: resetText("محمد"), kicker: "أمان الحساب", tone: "warning", from,
      facts: [["الحساب", "pilgrim@example.com"], ["صلاحية الرابط", "ساعة واحدة، لمرة واحدة"]],
      button: { label: "عيّن كلمة مرور جديدة", url: `${BASE()}/reset?token=demo` },
      footnote: "لو ما طلبت تغيير كلمة المرور، تجاهل الرسالة — حسابك آمن وما حيتغير شيء." };
  } else if (kind === "custom") {
    c = { subject: "تحديث مواعيد العمل في رمضان", text: "أهلاً وكالة النور،\nنحيطكم علماً بأن مواعيد معالجة الطلبات خلال رمضان من 10 صباحاً حتى 4 مساءً بتوقيت مكة.\nشكراً لتعاونكم.",
      from: "info@zairoon.com", ...mailLook({ event: "custom", requestId: null, broadcastId: "demo", manual: false }, "/portal") };
  } else if (kind === "test") {
    c = { subject: "رسالة تجربة من زائرون", text: "إعداد البريد يعمل بنجاح. هكذا ستظهر رسائل المنصة لعملائك.", kicker: "تجربة", tone: "success", from,
      facts: [["أرسلها", u.name], ["المرسِل", from]] };
  } else {
    const msg = messageFor(kind, sample, kind === "rejected" ? "منع سابق من دخول المملكة" : null);
    c = { subject: msg.subject, text: msg.text, from, ...mailLook({ event: kind, requestId: "demo", broadcastId: null, manual: false }, link) };
  }
  return new Response(renderEmail({ ...c, base: new URL(req.url).origin }), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
