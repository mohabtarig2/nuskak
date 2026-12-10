import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { getIntegrations, saveIntegration } from "@/lib/integrations";
import { ChannelError, waConnect, waLogout, waSend, waState } from "@/lib/channels";

export const dynamic = "force-dynamic";

async function guard() {
  const u = await currentUser();
  return u?.role === "ADMIN" ? u : null;
}

function fail(e: unknown) {
  const msg = e instanceof ChannelError ? e.message : "حدث خطأ غير متوقع.";
  if (!(e instanceof ChannelError)) console.error("[whatsapp]", e);
  return NextResponse.json({ error: msg }, { status: 200 });
}

/** حالة الربط */
export async function GET() {
  if (!(await guard())) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { whatsapp } = await getIntegrations();
  if (!whatsapp.url || !whatsapp.apiKey) return NextResponse.json({ state: "unset" });
  try {
    const st = await waState(whatsapp);
    // الخادم الجاهز: أول ما يرتبط الرقم يتفعّل الإرسال
    if (st.state === "open" && whatsapp.preset && !whatsapp.enabled) await saveIntegration("int.whatsapp", { enabled: true, url: "", apiKey: "", instance: whatsapp.instance });
    return NextResponse.json(st);
  } catch (e) {
    return fail(e);
  }
}

/** op: connect (رمز QR) · logout · test */
export async function POST(req: Request) {
  const u = await guard();
  if (!u) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as { op?: string; to?: string };
  const { whatsapp } = await getIntegrations();
  try {
    if (body.op === "connect") return NextResponse.json(await waConnect(whatsapp));
    if (body.op === "logout") {
      await waLogout(whatsapp);
      return NextResponse.json({ ok: true });
    }
    if (body.op === "test") {
      await waSend(whatsapp, body.to ?? "", `نُسُكَك ✅\nرسالة تجربة من الإعدادات المتقدمة.\nأرسلها: ${u.name}`);
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "عملية غير معروفة." }, { status: 400 });
  } catch (e) {
    return fail(e);
  }
}
