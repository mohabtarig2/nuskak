import "server-only";
import nodemailer from "nodemailer";
import type { EmailCfg, WebhookCfg, WhatsappCfg } from "./integrations";
import { intlPhone, matchCode } from "./phone";
import { renderEmail, renderText, type MailContent } from "./email-template";

export class ChannelError extends Error {}

export type Attachment = { name: string; mime: string; data: Buffer };

// ─── واتساب (Evolution API) ──────────────────────────

/** رقم واتساب بالصيغة الدولية: أرقام فقط بدون 00 أو + */
/**
 * رقم واتساب للإرسال (أرقام بدون +). لازم يكون فيه رمز دولة صريح (+ أو 00)،
 * أو أرقام تبدأ برمز دولة معروف بطول دولي كامل (أرقام قديمة محفوظة بدون +).
 * رقم محلي زي 912345678 ما بنرسل ليهو — كان بيمشي لرقم غلط.
 */
export function waNumber(v: string | null | undefined) {
  const p = intlPhone(v);
  if (p) return p.slice(1);
  const d = String(v ?? "").replace(/\D/g, "");
  if (d.length >= 11 && d.length <= 15 && !d.startsWith("0") && matchCode(d)) return d;
  return null;
}

async function evo<T = unknown>(cfg: WhatsappCfg, path: string, init?: { method?: string; body?: unknown; timeout?: number }): Promise<T> {
  if (!cfg.url || !cfg.apiKey) throw new ChannelError("أكمل إعداد واتساب: الرابط ومفتاح API.");
  const url = cfg.url.replace(/\/+$/, "") + path;
  let res: Response;
  try {
    res = await fetch(url, {
      method: init?.method ?? (init?.body ? "POST" : "GET"),
      headers: { apikey: cfg.apiKey, "content-type": "application/json" },
      body: init?.body ? JSON.stringify(init.body) : undefined,
      signal: AbortSignal.timeout(init?.timeout ?? 20_000),
      cache: "no-store",
    });
  } catch {
    throw new ChannelError("خادم واتساب لا يرد. تأكد من الرابط.");
  }
  const text = await res.text();
  let data: unknown = text;
  try { data = JSON.parse(text); } catch { /* نص */ }
  if (!res.ok) {
    if (res.status === 401 || res.status === 403) throw new ChannelError("مفتاح API غير صحيح.");
    const msg = typeof data === "object" && data ? JSON.stringify((data as { response?: unknown; message?: unknown }).response ?? (data as { message?: unknown }).message ?? data) : String(text);
    throw new ChannelError(`واتساب رفض الطلب (${res.status}): ${msg.slice(0, 200)}`);
  }
  return data as T;
}

const inst = (cfg: WhatsappCfg) => encodeURIComponent(cfg.instance || "nuskak");

export type WaState = { state: "open" | "connecting" | "close" | "missing"; number?: string | null; name?: string | null };

export async function waState(cfg: WhatsappCfg): Promise<WaState> {
  type Inst = { name?: string; instanceName?: string; connectionStatus?: string; ownerJid?: string | null; profileName?: string | null; instance?: { instanceName?: string; state?: string; owner?: string; profileName?: string } };
  const list = await evo<Inst[]>(cfg, `/instance/fetchInstances?instanceName=${inst(cfg)}`).catch((e) => {
    if (e instanceof ChannelError && /\(404\)/.test(e.message)) return [] as Inst[];
    throw e;
  });
  const me = (Array.isArray(list) ? list : []).find((i) => (i.name ?? i.instanceName ?? i.instance?.instanceName) === (cfg.instance || "nuskak"));
  if (!me) return { state: "missing" };
  const s = await evo<{ instance?: { state?: string } }>(cfg, `/instance/connectionState/${inst(cfg)}`).catch(() => null);
  const state = (s?.instance?.state ?? me.connectionStatus ?? me.instance?.state ?? "close") as WaState["state"];
  const jid = me.ownerJid ?? me.instance?.owner ?? null;
  return { state: state === "open" || state === "connecting" ? state : "close", number: jid ? jid.split("@")[0] : null, name: me.profileName ?? me.instance?.profileName ?? null };
}

/** يجهّز الجلسة ويرجع نص رمز QR (نرسمه نحن مع الشعار) */
export async function waConnect(cfg: WhatsappCfg): Promise<{ state: "open" } | { state: "qr"; code: string; pairingCode?: string | null }> {
  const now = await waState(cfg);
  if (now.state === "open") return { state: "open" };
  if (now.state === "missing") {
    const made = await evo<{ qrcode?: { code?: string; pairingCode?: string } }>(cfg, "/instance/create", {
      body: { instanceName: cfg.instance || "nuskak", qrcode: true, integration: "WHATSAPP-BAILEYS" },
    });
    if (made.qrcode?.code) return { state: "qr", code: made.qrcode.code, pairingCode: made.qrcode.pairingCode };
  }
  const c = await evo<{ code?: string; pairingCode?: string; instance?: { state?: string } }>(cfg, `/instance/connect/${inst(cfg)}`);
  if (c.instance?.state === "open") return { state: "open" };
  if (!c.code) throw new ChannelError("ما وصلنا رمز QR. جرّب مرة ثانية بعد ثوانٍ.");
  return { state: "qr", code: c.code, pairingCode: c.pairingCode };
}

export async function waLogout(cfg: WhatsappCfg) {
  await evo(cfg, `/instance/logout/${inst(cfg)}`, { method: "DELETE" });
}

export async function waSend(cfg: WhatsappCfg, to: string, text: string, file?: Attachment | null) {
  const number = waNumber(to);
  if (!number) throw new ChannelError(`رقم واتساب غير صالح: ${to}. اكتبه بالصيغة الدولية مثل 9665xxxxxxxx.`);
  if (file) {
    await evo(cfg, `/message/sendMedia/${inst(cfg)}`, {
      timeout: 60_000,
      body: {
        number,
        mediatype: file.mime.startsWith("image/") ? "image" : "document",
        mimetype: file.mime,
        caption: text,
        fileName: file.name,
        media: file.data.toString("base64"),
      },
    });
  } else {
    await evo(cfg, `/message/sendText/${inst(cfg)}`, { body: { number, text } });
  }
}

// ─── البريد (SMTP) ───────────────────────────────────

export type MailOpts = Omit<MailContent, "subject" | "text"> & { file?: Attachment | null };

export async function mailSend(cfg: EmailCfg, to: string, subject: string, text: string, opts: MailOpts = {}) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) throw new ChannelError(`بريد غير صالح: ${to}`);
  if (!cfg.host || !cfg.user || !cfg.pass) throw new ChannelError("أكمل إعداد البريد: الخادم والمستخدم وكلمة المرور.");
  const { file, ...rest } = opts;
  const from = rest.from || cfg.fromEmail || cfg.user;
  const content = { ...rest, subject, text, from };
  const t = nodemailer.createTransport({
    host: cfg.host, port: Number(cfg.port) || 465, secure: !!cfg.secure,
    auth: { user: cfg.user, pass: cfg.pass },
    connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 60_000,
  });
  try {
    await t.sendMail({
      from: { name: cfg.fromName || "زائرون", address: from },
      replyTo: cfg.replyTo || undefined,
      to, subject, text: renderText(content), html: renderEmail(content),
      attachments: file ? [{ filename: file.name, content: file.data, contentType: file.mime }] : undefined,
    });
  } catch (e) {
    const m = e instanceof Error ? e.message : String(e);
    if (/auth|535|credentials/i.test(m)) throw new ChannelError("البريد رفض الدخول: تأكد من المستخدم وكلمة المرور.");
    throw new ChannelError(`تعذّر إرسال البريد: ${m.slice(0, 200)}`);
  }
}

/** إيميل تسويق جاهز (HTML من مصمم الحملات) مع زر إلغاء الاشتراك في Gmail */
export async function mailRaw(cfg: EmailCfg, to: string, m: { subject: string; html: string; text: string; unsubscribe: string }) {
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) throw new ChannelError(`بريد غير صالح: ${to}`);
  if (!cfg.host || !cfg.user || !cfg.pass) throw new ChannelError("أكمل إعداد البريد: الخادم والمستخدم وكلمة المرور.");
  const t = nodemailer.createTransport({
    host: cfg.host, port: Number(cfg.port) || 465, secure: !!cfg.secure,
    auth: { user: cfg.user, pass: cfg.pass },
    connectionTimeout: 15_000, greetingTimeout: 15_000, socketTimeout: 60_000,
  });
  try {
    await t.sendMail({
      from: { name: cfg.fromName || "زائرون", address: cfg.fromEmail || cfg.user },
      replyTo: cfg.replyTo || undefined,
      to, subject: m.subject, text: m.text, html: m.html,
      list: { unsubscribe: { url: m.unsubscribe, comment: "إلغاء الاشتراك" } },
      headers: { "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    if (/auth|535|credentials/i.test(msg)) throw new ChannelError("البريد رفض الدخول: تأكد من المستخدم وكلمة المرور.");
    throw new ChannelError(`تعذّر إرسال البريد: ${msg.slice(0, 200)}`);
  }
}

// ─── n8n (Webhook) ───────────────────────────────────

export async function hookSend(cfg: WebhookCfg, payload: unknown) {
  if (!cfg.url) throw new ChannelError("أكمل رابط n8n.");
  let res: Response;
  try {
    res = await fetch(cfg.url, {
      method: "POST",
      headers: { "content-type": "application/json", ...(cfg.secret ? { "x-zairoon-secret": cfg.secret, "x-nuskak-secret": cfg.secret /* الاسم القديم: لأي workflow لم يُحدَّث بعد */ } : {}) },
      body: typeof payload === "string" ? payload : JSON.stringify(payload),
      signal: AbortSignal.timeout(15_000),
    });
  } catch {
    throw new ChannelError("n8n لا يرد. تأكد من الرابط.");
  }
  if (!res.ok) throw new ChannelError(`n8n رد بـ ${res.status}.`);
}
