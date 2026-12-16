import "server-only";
import { getIntegrations, type GoogleCfg } from "./integrations";

export const appUrl = () => process.env.APP_PUBLIC_URL ?? "http://localhost:3000";
/** الرابط الذي يُسجَّل في Google Cloud حرفياً */
export const googleRedirectUri = () => `${appUrl()}/api/auth/google/callback`;

/** إعداد Google لو مفعّل ومكتمل، وإلا null */
export async function googleConfig(): Promise<GoogleCfg | null> {
  const { google } = await getIntegrations();
  return google.enabled && google.clientId && google.clientSecret ? google : null;
}

type TokenReply = { access_token?: string; error?: string };
async function exchange(cfg: GoogleCfg, code: string): Promise<TokenReply> {
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ code, client_id: cfg.clientId, client_secret: cfg.clientSecret, redirect_uri: googleRedirectUri(), grant_type: "authorization_code" }),
    signal: AbortSignal.timeout(15_000),
  });
  return r.json();
}

export type GoogleProfile = { sub: string; email: string; name?: string };
/** يستبدل الرمز ببيانات صاحب الحساب. null لو فشل أو البريد غير موثّق */
export async function googleProfile(cfg: GoogleCfg, code: string): Promise<GoogleProfile | null> {
  try {
    const tok = await exchange(cfg, code);
    if (!tok.access_token) {
      console.error("[google] token:", tok.error);
      return null;
    }
    const r = await fetch("https://openidconnect.googleapis.com/v1/userinfo", { headers: { Authorization: `Bearer ${tok.access_token}` }, signal: AbortSignal.timeout(15_000) });
    const info = r.ok ? await r.json() : null;
    if (!info?.sub || !info.email || info.email_verified !== true) return null;
    return { sub: String(info.sub), email: String(info.email).toLowerCase(), name: info.name ? String(info.name) : undefined };
  } catch (e) {
    console.error("[google]", e);
    return null;
  }
}

/** يفحص المفتاحين برمز وهمي: Google ترفض الرمز (سليم) أو ترفض المفتاحين (خطأ). ترجع رسالة الخطأ أو null */
export async function checkGoogleKeys(cfg: GoogleCfg): Promise<string | null> {
  const { error } = await exchange(cfg, "check").catch(() => ({ error: "network" }));
  if (error === "network") return "تعذّر الاتصال بـ Google. جرّب مرة أخرى.";
  if (error === "invalid_client" || error === "unauthorized_client") return "Google رفضت المفتاحين. انسخ Client ID و Client secret من جديد من نفس العميل (Client).";
  if (error === "redirect_uri_mismatch") return `أضف هذا الرابط في Google ضمن Authorized redirect URIs: ${googleRedirectUri()}`;
  return null;
}
