/**
 * إيميلات حملات التسويق: مكعّبات (عنوان، نص، صورة، زر، عرض…) تتحول لـ HTML يشتغل في Gmail و Outlook والجوال.
 * الملف ده بيشتغل في المتصفح (المعاينة) وفي السيرفر (الإرسال)، فما فيه أي حاجة خاصة بالسيرفر.
 */

export type Block =
  | { type: "hero"; image: string; title: string; text: string }
  | { type: "heading"; text: string }
  | { type: "text"; text: string }
  | { type: "image"; src: string; alt: string; href: string }
  | { type: "button"; label: string; href: string }
  | { type: "offer"; title: string; price: string; note: string; label: string; href: string }
  | { type: "list"; items: string }
  | { type: "divider" }
  | { type: "html"; html: string };

export type BlockType = Block["type"];

export const BLOCK_LABEL: Record<BlockType, string> = {
  hero: "صورة كبيرة بعنوان", heading: "عنوان", text: "فقرة", image: "صورة", button: "زر",
  offer: "كرت عرض بسعر", list: "قائمة نقاط", divider: "خط فاصل", html: "HTML بيدك",
};

export const EMPTY_BLOCK: { [K in BlockType]: Extract<Block, { type: K }> } = {
  hero: { type: "hero", image: "/img/email-kaaba.jpg", title: "", text: "" },
  heading: { type: "heading", text: "" },
  text: { type: "text", text: "" },
  image: { type: "image", src: "", alt: "", href: "" },
  button: { type: "button", label: "", href: "" },
  offer: { type: "offer", title: "", price: "", note: "", label: "احجز الآن", href: "" },
  list: { type: "list", items: "" },
  divider: { type: "divider" },
  html: { type: "html", html: "" },
};

/** قوالب جاهزة تبدأ منها الحملة */
export const TEMPLATES: { key: string; name: string; subject: string; preheader: string; blocks: Block[]; waText: string; appTitle: string; appBody: string; link: string }[] = [
  {
    key: "offer", name: "عرض عمرة", subject: "{name}، عرض عمرة جديد من زائرون", preheader: "تأشيرة ومتابعة لحدي موعد سفرك، بسعر واضح.", link: "/offers",
    blocks: [
      { type: "hero", image: "/img/email-kaaba.jpg", title: "لبّيك اللهمّ عمرة", text: "السلام عليكم يا {name}، جهّزنا ليك عرض عمرة جديد." },
      { type: "offer", title: "عمرة شهر رجب", price: "{السعر}", note: "تأشيرة العمرة ومتابعة لحدي موعد سفرك.", label: "احجز مقعدك", href: "/offers" },
      { type: "list", items: "تقديم إلكتروني بالكامل\nمتابعة شخصية في الواتساب\nسعر معلن بدون رسوم مخفية" },
      { type: "text", text: "المقاعد محدودة، وأول ما تكتمل بنقفل الحجز." },
    ],
    waText: "السلام عليكم يا {name} 🤍\nعرض عمرة جديد من زائرون: تأشيرة العمرة بـ {السعر} ومتابعة لحدي موعد سفرك.\nالتفاصيل والحجز:", appTitle: "عرض عمرة جديد", appBody: "تأشيرة العمرة بـ {السعر} ومتابعة لحدي موعد سفرك. شوف التفاصيل واحجز.",
  },
  {
    key: "contest", name: "مسابقة جديدة", subject: "{name}، مسابقة جديدة والجائزة عمرة", preheader: "المشاركة مجانية، جاوب وادخل القرعة.", link: "/contests",
    blocks: [
      { type: "hero", image: "/img/email-kaaba.jpg", title: "مسابقة جديدة، والجائزة عمرة", text: "يا {name}، فتحنا مسابقة جديدة. المشاركة مجانية ومرة واحدة لكل زول." },
      { type: "list", items: "ادخل بحساب Gmail\nجاوب على أسئلة بسيطة عن العمرة\nادعُ أهلك برابطك الخاص" },
      { type: "button", label: "شارك مجاناً", href: "/contests" },
    ],
    waText: "يا {name} 🤍 فتحنا مسابقة جديدة في زائرون والجائزة عمرة. المشاركة مجانية:", appTitle: "مسابقة جديدة", appBody: "المشاركة مجانية، والجائزة عمرة. شارك هسي.",
  },
  {
    key: "occasion", name: "تهنئة بمناسبة", subject: "{name}، كل سنة وانت طيب", preheader: "تهنئة من أسرة زائرون.", link: "/",
    blocks: [
      { type: "hero", image: "/img/email-kaaba.jpg", title: "كل عام وأنتم بخير", text: "أسرة زائرون بتهنيك يا {name}، وربنا يكتب ليك زيارة بيته الحرام." },
      { type: "text", text: "ولو ناوي العمرة السنة دي، نحن جاهزين نساعدك من التأشيرة لحدي موعد سفرك." },
      { type: "button", label: "ابدأ تأشيرتك", href: "/" },
    ],
    waText: "يا {name}، كل عام وأنتم بخير 🤍 من أسرة زائرون.", appTitle: "كل عام وأنتم بخير", appBody: "تهنئة من أسرة زائرون.",
  },
  { key: "blank", name: "فاضي", subject: "", preheader: "", link: "/", blocks: [{ type: "heading", text: "" }, { type: "text", text: "" }], waText: "", appTitle: "", appBody: "" },
];

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
/** {name} = الاسم الأول للمستلم · {السعر} = سعر تأشيرة المعتمر من صفحة الأسعار */
export const PRICE_TOKEN = "{السعر}";
export const fillName = (s: string, name: string, price?: string | null) => s.replace(/\{name\}/g, name || "حبيبنا").replace(/\{السعر\}/g, price || "");
const abs = (u: string, base: string) => (!u ? "" : /^https?:\/\//i.test(u) ? u : u.startsWith("/") ? base + u : "");
/** صور الموقع المرفوعة (WebP) نرسلها JPG عشان Outlook */
const imgUrl = (u: string, base: string) => abs(u.replace(/^\/media\/([^/]+)\/[^/?]+$/, "/media/$1/email.jpg"), base);

export type RenderOpts = {
  base: string; name: string; price?: string | null;
  unsubscribe: string; // رابط إلغاء الاشتراك (أو # في المعاينة)
  pixel?: string; // صورة تتبع الفتح
  wrap?: (url: string) => string; // تتبع الضغط
};

const G = "#14231C", GOLD = "#D9A852", CREAM = "#F3EBDD", PAPER = "#FBF7F0", MUT = "#4A4436", FONT = "Tahoma, 'Segoe UI', Arial, sans-serif";

function btn(label: string, href: string) {
  return `<table role="presentation" cellspacing="0" cellpadding="0" border="0" align="right" style="margin:8px 0"><tr><td style="border-radius:12px;background:${GOLD}"><a href="${esc(href)}" style="display:inline-block;padding:14px 28px;font:bold 16px ${FONT};color:${G};text-decoration:none;border-radius:12px">${esc(label)}</a></td></tr></table><div style="clear:both"></div>`;
}

function blockHtml(b: Block, o: RenderOpts) {
  const t = (s: string) => esc(fillName(s, o.name, o.price));
  const link = (h: string) => { const a = abs(h, o.base); return a ? (o.wrap ? o.wrap(a) : a) : ""; };
  const pad = (inner: string) => `<tr><td style="padding:12px 32px">${inner}</td></tr>`;
  switch (b.type) {
    case "hero": {
      const src = imgUrl(b.image, o.base);
      return `<tr><td style="padding:0">${src ? `<img src="${esc(src)}" width="600" alt="" style="display:block;width:100%;max-width:600px;height:auto;border:0">` : ""}</td></tr>`
        + `<tr><td style="background:${G};padding:28px 32px 30px;color:${CREAM}">${b.title ? `<h1 style="margin:0 0 10px;font:bold 28px/1.4 ${FONT};color:${CREAM}">${t(b.title)}</h1>` : ""}${b.text ? `<p style="margin:0;font:17px/1.8 ${FONT};color:#D9C9A8">${t(b.text).replace(/\n/g, "<br>")}</p>` : ""}</td></tr>`;
    }
    case "heading": return b.text ? pad(`<h2 style="margin:8px 0 0;font:bold 23px/1.5 ${FONT};color:${G}">${t(b.text)}</h2>`) : "";
    case "text": return b.text ? pad(`<p style="margin:0;font:16px/1.9 ${FONT};color:${MUT}">${t(b.text).replace(/\n/g, "<br>")}</p>`) : "";
    case "image": {
      const src = imgUrl(b.src, o.base); if (!src) return "";
      const img = `<img src="${esc(src)}" alt="${t(b.alt)}" width="536" style="display:block;width:100%;height:auto;border:0;border-radius:14px">`;
      const h = link(b.href);
      return pad(h ? `<a href="${esc(h)}">${img}</a>` : img);
    }
    case "button": { const h = link(b.href); return b.label && h ? pad(btn(fillName(b.label, o.name, o.price), h)) : ""; }
    case "offer": {
      const h = link(b.href);
      return pad(`<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:${PAPER};border:2px solid ${GOLD};border-radius:16px"><tr><td style="padding:22px 24px">`
        + `${b.title ? `<p style="margin:0;font:bold 20px/1.5 ${FONT};color:${G}">${t(b.title)}</p>` : ""}`
        + `${b.price ? `<p style="margin:6px 0 0;font:bold 30px/1.3 ${FONT};color:#7A5A1E">${t(b.price)}</p>` : ""}`
        + `${b.note ? `<p style="margin:8px 0 0;font:15px/1.8 ${FONT};color:${MUT}">${t(b.note)}</p>` : ""}`
        + `${b.label && h ? btn(fillName(b.label, o.name, o.price), h) : ""}</td></tr></table>`);
    }
    case "list": {
      const items = b.items.split("\n").map((x) => x.trim()).filter(Boolean);
      return items.length ? pad(items.map((x) => `<p style="margin:0 0 8px;font:16px/1.8 ${FONT};color:${MUT}"><span style="color:${GOLD};font-weight:bold">✓</span>&nbsp; ${t(x)}</p>`).join("")) : "";
    }
    case "divider": return pad(`<div style="border-top:1px solid #E2D7C3;margin:6px 0"></div>`);
    case "html": return b.html ? pad(fillName(b.html, esc(o.name), o.price)) : "";
  }
}

/** الإيميل كامل: الشعار فوق، المكعّبات، وتحت سطر لماذا وصلتك ورابط إلغاء الاشتراك */
export function renderCampaignHtml(c: { subject: string; preheader: string; blocks: Block[] }, o: RenderOpts) {
  const logo = `${o.base}/logo.png`;
  const pre = esc(fillName(c.preheader || c.subject, o.name, o.price)).slice(0, 140);
  const body = c.blocks.map((b) => blockHtml(b, o)).join("");
  return `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(fillName(c.subject, o.name, o.price))}</title></head>
<body style="margin:0;padding:0;background:${CREAM}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${pre}&#8204;&nbsp;&#8204;&nbsp;&#8204;&nbsp;</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:${CREAM}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellspacing="0" cellpadding="0" border="0" dir="rtl" style="width:100%;max-width:600px;background:#ffffff;border-radius:18px;overflow:hidden;text-align:right">
<tr><td style="background:${G};padding:18px 32px"><a href="${esc(o.wrap ? o.wrap(o.base) : o.base)}" style="text-decoration:none"><img src="${esc(logo)}" width="40" height="40" alt="" style="vertical-align:middle;border:0"> <span style="font:bold 22px ${FONT};color:${CREAM};vertical-align:middle">زائرون</span></a></td></tr>
${body}
<tr><td style="padding:22px 32px 26px"><div style="border-top:1px solid #E2D7C3;padding-top:16px;font:13px/1.9 ${FONT};color:#8A8170">
وصلتك الرسالة دي لأنك وافقت تستقبل عروض زائرون.<br>
ما عايز رسائل تانية؟ <a href="${esc(o.unsubscribe)}" style="color:#7A5A1E">ألغِ الاشتراك</a> · <a href="${esc(o.base)}" style="color:#7A5A1E">zairoon.com</a><br>
زائرون منصة مستقلة، غير تابعة لوزارة الحج والعمرة.</div></td></tr>
</table></td></tr></table>${o.pixel ? `<img src="${esc(o.pixel)}" width="1" height="1" alt="" style="display:block;border:0">` : ""}</body></html>`;
}

/** نسخة نص للإيميل (للبرامج القديمة وفلاتر السبام) */
export function renderCampaignText(c: { blocks: Block[] }, o: { base: string; name: string; unsubscribe: string; price?: string | null }) {
  const lines: string[] = [];
  for (const b of c.blocks) {
    if (b.type === "hero") lines.push(b.title, b.text);
    else if (b.type === "heading" || b.type === "text") lines.push(b.text);
    else if (b.type === "list") lines.push(...b.items.split("\n").map((x) => `• ${x}`));
    else if (b.type === "offer") lines.push(b.title, b.price, b.note, b.href ? `${b.label}: ${abs(b.href, o.base)}` : "");
    else if (b.type === "button" && b.href) lines.push(`${b.label}: ${abs(b.href, o.base)}`);
  }
  return [...lines.filter(Boolean).map((l) => fillName(l, o.name, o.price)), "", `إلغاء الاشتراك: ${o.unsubscribe}`].join("\n");
}

/** تنظيف المكعّبات الجاية من المتصفح */
export function cleanBlocks(v: unknown): Block[] {
  if (!Array.isArray(v)) return [];
  const s = (x: unknown, n = 400) => (typeof x === "string" ? x.slice(0, n) : "");
  return v.slice(0, 40).flatMap((b): Block[] => {
    if (!b || typeof b !== "object") return [];
    const x = b as Record<string, unknown>;
    switch (x.type) {
      case "hero": return [{ type: "hero", image: s(x.image, 500), title: s(x.title, 150), text: s(x.text, 600) }];
      case "heading": return [{ type: "heading", text: s(x.text, 150) }];
      case "text": return [{ type: "text", text: s(x.text, 3000) }];
      case "image": return [{ type: "image", src: s(x.src, 500), alt: s(x.alt, 150), href: s(x.href, 500) }];
      case "button": return [{ type: "button", label: s(x.label, 60), href: s(x.href, 500) }];
      case "offer": return [{ type: "offer", title: s(x.title, 120), price: s(x.price, 60), note: s(x.note, 400), label: s(x.label, 60), href: s(x.href, 500) }];
      case "list": return [{ type: "list", items: s(x.items, 2000) }];
      case "divider": return [{ type: "divider" }];
      case "html": return [{ type: "html", html: s(x.html, 20000) }];
      default: return [];
    }
  });
}
