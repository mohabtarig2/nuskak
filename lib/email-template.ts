/**
 * قالب البريد الموحّد لكل رسائل زائرون (إشعارات، استعادة كلمة المرور، رسائل مخصصة، تجربة).
 * HTML بجداول وأنماط مضمّنة فقط — حتى يظهر صح في Gmail وOutlook وتطبيقات الجوال.
 */
import { mailboxes, mailDomain } from "./integrations";

export type MailTone = "info" | "success" | "warning" | "danger";
export type MailButton = { label: string; url: string };
export type MailContent = {
  subject: string;
  /** نص الرسالة. أسطر "العنوان: القيمة" تتحول لجدول تفاصيل لو facts = "auto" */
  text: string;
  facts?: "auto" | [string, string][] | null;
  kicker?: string | null;
  tone?: MailTone;
  button?: MailButton | null;
  secondary?: MailButton | null;
  /** سطر صغير تحت التوقيع: لماذا وصلت الرسالة */
  footnote?: string | null;
  from?: string | null;
  /** عنوان الموقع لصورة الشعار (للمعاينة المحلية) */
  base?: string | null;
};

const BASE = () => (process.env.APP_PUBLIC_URL || "https://zairoon.com").replace(/\/+$/, "");
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

const C = { ink: "#14231C", cream: "#F3EBDD", gold: "#D9A852", text: "#1d2b27", muted: "#6b7b76", line: "#e6ebe9", bg: "#f3f5f4", soft: "#f7f9f8" };
const TONES: Record<MailTone, { fg: string; bg: string }> = {
  info: { fg: "#1f5f8b", bg: "#e8f1f8" },
  success: { fg: "#1e6b45", bg: "#e5f4ec" },
  warning: { fg: "#8a5a00", bg: "#fbf1dc" },
  danger: { fg: "#a12d2d", bg: "#fbe9e9" },
};
const FONT = "Tahoma,'Segoe UI',Arial,sans-serif";

/** يفصل النص لفقرات وجدول تفاصيل */
function split(text: string, facts: MailContent["facts"]) {
  const lines = text.replace(/\r/g, "").split("\n");
  if (/^(زائرون|نُسُكَك) \|/.test(lines[0] ?? "")) lines.shift();
  const paras: string[] = [];
  const rows: [string, string][] = Array.isArray(facts) ? [...facts] : [];
  let buf: string[] = [];
  const flush = () => { if (buf.length) paras.push(buf.join("\n")); buf = []; };
  for (const l of lines) {
    const m = facts === "auto" ? /^([^:\n]{2,30}):\s+(.+)$/.exec(l.trim()) : null;
    if (m) { flush(); rows.push([m[1], m[2]]); }
    else if (!l.trim()) flush();
    else buf.push(l);
  }
  flush();
  return { paras, rows };
}

function senderLabel(from?: string | null) {
  const mb = mailboxes(from).find((m) => m.email === from);
  return mb ? `${mb.label} · ${mb.email}` : from || `support@${mailDomain()}`;
}

function btn(b: MailButton, primary: boolean) {
  const style = primary
    ? `background:${C.ink};color:${C.cream};border:1px solid ${C.ink}`
    : `background:#ffffff;color:${C.ink};border:1px solid #c9d3cf`;
  return `<a href="${esc(b.url)}" style="${style};text-decoration:none;font-family:${FONT};font-size:15px;font-weight:bold;line-height:20px;padding:12px 22px;border-radius:10px;display:inline-block;margin:0 0 8px 8px">${esc(b.label)}</a>`;
}

export function renderEmail(c: MailContent) {
  const { paras, rows } = split(c.text, c.facts ?? null);
  const tone = TONES[c.tone ?? "info"];
  const logo = `${(c.base || BASE()).replace(/\/+$/, "")}/logo.png`;
  const pre = esc((paras[0] ?? c.subject).replace(/\n/g, " ").slice(0, 110));

  const body = paras.map((p) => `<p style="margin:0 0 14px;font-family:${FONT};font-size:15px;line-height:1.9;color:${C.text}">${esc(p).replace(/\n/g, "<br>")}</p>`).join("");
  const table = rows.length
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border:1px solid ${C.line};border-radius:12px;background:${C.soft};margin:6px 0 20px">${rows
        .map(([k, v], i) => `<tr><td style="padding:11px 16px;font-family:${FONT};font-size:13px;color:${C.muted};white-space:nowrap;${i ? `border-top:1px solid ${C.line};` : ""}width:38%">${esc(k)}</td><td style="padding:11px 16px;font-family:${FONT};font-size:14px;font-weight:bold;color:${C.text};${i ? `border-top:1px solid ${C.line};` : ""}">${esc(v)}</td></tr>`)
        .join("")}</table>`
    : "";
  const buttons = c.button || c.secondary
    ? `<div style="margin:4px 0 8px">${c.button ? btn(c.button, true) : ""}${c.secondary ? btn(c.secondary, false) : ""}</div>${c.button ? `<p style="margin:6px 0 0;font-family:${FONT};font-size:12px;line-height:1.7;color:${C.muted}">لو الزر ما اشتغل، انسخ هذا الرابط في المتصفح:<br><a href="${esc(c.button.url)}" style="color:${C.muted};word-break:break-all" dir="ltr">${esc(c.button.url)}</a></p>` : ""}`
    : "";
  const kicker = c.kicker
    ? `<span style="display:inline-block;background:${tone.bg};color:${tone.fg};font-family:${FONT};font-size:12px;font-weight:bold;padding:5px 12px;border-radius:999px;margin-bottom:12px">${esc(c.kicker)}</span>`
    : "";

  return `<!doctype html>
<html dir="rtl" lang="ar"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(c.subject)}</title></head>
<body style="margin:0;padding:0;background:${C.bg}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${pre}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.bg}"><tr><td align="center" style="padding:28px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px">

<tr><td style="background:${C.ink};border-radius:16px 16px 0 0;padding:20px 28px">
  <table role="presentation" cellpadding="0" cellspacing="0"><tr>
    <td style="vertical-align:middle"><img src="${logo}" width="44" height="44" alt="زائرون" style="display:block;border:0;border-radius:10px"></td>
    <td style="vertical-align:middle;padding-right:12px">
      <div style="font-family:${FONT};font-size:21px;font-weight:bold;color:${C.cream};line-height:1.2">زائرون</div>
      <div style="font-family:${FONT};font-size:12px;color:${C.gold};line-height:1.6">منصة تأشيرات العمرة</div>
    </td>
  </tr></table>
</td></tr>
<tr><td style="height:4px;background:${C.gold};font-size:0;line-height:0">&nbsp;</td></tr>

<tr><td style="background:#ffffff;padding:30px 28px 8px">
  ${kicker}
  <h1 style="margin:0 0 16px;font-family:${FONT};font-size:20px;line-height:1.6;color:${C.ink}">${esc(c.subject)}</h1>
  ${body}${table}${buttons}
</td></tr>

<tr><td style="background:#ffffff;padding:18px 28px 26px">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${C.line}"><tr><td style="padding-top:18px">
    <table role="presentation" cellpadding="0" cellspacing="0"><tr>
      <td style="vertical-align:top;padding-left:12px"><div style="width:4px;height:58px;background:${C.gold};border-radius:4px"></div></td>
      <td style="vertical-align:top">
        <div style="font-family:${FONT};font-size:14px;color:${C.muted}">مع خالص التحية،</div>
        <div style="font-family:${FONT};font-size:15px;font-weight:bold;color:${C.ink};margin-top:2px">فريق زائرون</div>
        <div style="font-family:${FONT};font-size:12px;color:${C.muted};margin-top:2px" dir="rtl">${esc(senderLabel(c.from))}</div>
      </td>
    </tr></table>
  </td></tr></table>
</td></tr>

<tr><td style="background:${C.soft};border-top:1px solid ${C.line};border-radius:0 0 16px 16px;padding:18px 28px;font-family:${FONT};font-size:12px;line-height:1.8;color:${C.muted}">
  ${c.footnote ? `<div style="margin-bottom:6px">${esc(c.footnote)}</div>` : ""}
  <div><a href="${BASE()}" style="color:${C.ink};text-decoration:none;font-weight:bold">zairoon.com</a> &nbsp;·&nbsp; الدعم: <a href="mailto:support@${mailDomain(c.from)}" style="color:${C.ink};text-decoration:none">support@${mailDomain(c.from)}</a></div>
  <div style="margin-top:4px">© ${new Date().getFullYear()} زائرون. لا تشارك روابط هذه الرسالة مع أحد.</div>
  <div style="margin-top:4px">زائرون منصة مستقلة، غير تابعة لوزارة الحج والعمرة.</div>
</td></tr>

</table>
</td></tr></table>
</body></html>`;
}

/** نسخة نصية (لبرامج البريد التي لا تعرض HTML) */
export function renderText(c: MailContent) {
  const parts = [c.subject, "", c.text.replace(/^(?:زائرون|نُسُكَك) \| .*\n\n?/, "")];
  if (Array.isArray(c.facts)) parts.push("", ...c.facts.map(([k, v]) => `${k}: ${v}`));
  if (c.button) parts.push("", `${c.button.label}: ${c.button.url}`);
  if (c.secondary) parts.push(`${c.secondary.label}: ${c.secondary.url}`);
  parts.push("", "مع خالص التحية،", "فريق زائرون", senderLabel(c.from), "https://zairoon.com", "", "زائرون منصة مستقلة، غير تابعة لوزارة الحج والعمرة.");
  return parts.join("\n");
}
