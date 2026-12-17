import "server-only";
import { headers } from "next/headers";
import { db } from "./db";
import { notifyAdmin } from "./notify";

export type ActivityType = "link_opened" | "activated" | "password_reset" | "login" | "login_google" | "login_failed" | "contact_request" | "email_changed" | "phone_changed";

export const ACTIVITY_LABEL: Record<string, string> = {
  link_opened: "فتح رابط التفعيل",
  activated: "فعّل حسابه واختار كلمة المرور",
  password_reset: "عيّن كلمة مرور جديدة",
  login: "سجّل دخول",
  login_google: "سجّل دخول بحساب Google",
  login_failed: "محاولة دخول بكلمة مرور خاطئة",
  contact_request: "طلب تغيير بريده أو هاتفه",
  email_changed: "غيّر بريده بعد التأكيد",
  phone_changed: "غيّر هاتفه بعد التأكيد",
};

/** وصف مختصر للجهاز من User-Agent: «جوال · Chrome» */
export function deviceOf(ua: string | null | undefined) {
  if (!ua) return null;
  const mobile = /Mobile|Android|iPhone|iPad/i.test(ua);
  const os = /iPhone|iPad|iOS/i.test(ua) ? "iPhone" : /Android/i.test(ua) ? "Android" : /Windows/i.test(ua) ? "Windows" : /Mac OS X|Macintosh/i.test(ua) ? "Mac" : /Linux/i.test(ua) ? "Linux" : "";
  const br = /Edg\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /SamsungBrowser/.test(ua) ? "Samsung" : /CriOS|Chrome\//.test(ua) ? "Chrome" : /FxiOS|Firefox\//.test(ua) ? "Firefox" : /Safari\//.test(ua) ? "Safari" : "";
  return [mobile ? "جوال" : "كمبيوتر", os, br].filter(Boolean).join(" · ");
}

async function reqInfo() {
  try {
    const h = await headers();
    const ip = (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "").trim() || null;
    return { ip, device: deviceOf(h.get("user-agent")) };
  } catch {
    return { ip: null, device: null };
  }
}

const LOGIN_ALERT_GAP = 30 * 60 * 1000;

/**
 * يسجّل نشاط المستخدم، ويبلّغ الإدارة لو المستخدم من وكالة.
 * لا يرمي أخطاء أبداً: التتبع ما يوقف الدخول أو التفعيل.
 */
export async function logActivity(userId: string, type: ActivityType, detail?: string | null) {
  try {
    const u = await db.user.findUnique({ where: { id: userId }, include: { account: true } });
    if (!u) return;
    const { ip, device } = await reqInfo();
    const last = type === "login" || type === "login_google"
      ? await db.activity.findFirst({ where: { userId, type: { in: ["login", "login_google"] } }, orderBy: { createdAt: "desc" } })
      : null;
    await db.activity.create({ data: { userId, accountId: u.accountId, type, detail: detail ?? null, ip, device } });

    if (u.account?.kind !== "AGENCY") return;
    const who = u.isOwner ? `${u.name} — ${u.account.name}` : `${u.name} (موظف) — ${u.account.name}`;
    const link = `/admin/activity?account=${u.account.id}`;
    const lines = [`المستخدم: ${u.email}`, ...(device ? [`الجهاز: ${device}`] : []), ...(detail ? [detail] : [])];
    if (type === "link_opened") await notifyAdmin("agent_link", `${who} فتح رابط التفعيل`, lines, link);
    else if (type === "activated") await notifyAdmin("agent_link", `${who} فعّل حسابه`, lines, link);
    else if (type === "login" || type === "login_google") {
      if (last && Date.now() - last.createdAt.getTime() < LOGIN_ALERT_GAP) return;
      await notifyAdmin("agent_login", `${who} سجّل دخول`, [...lines, ...(type === "login_google" ? ["عن طريق Google"] : [])], link);
    }
  } catch (e) {
    console.error("[activity]", e);
  }
}
