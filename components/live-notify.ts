"use client";
import { noteType } from "@/lib/note-kind";
/**
 * اتصال واحد مشترك للإشعارات اللحظية (حتى لو في أكثر من شريط مستخدم في الصفحة)
 * + نغمة التنبيه + بطاقة منبثقة + تنبيه سطح المكتب + العدد في عنوان التبويب.
 */
export type LiveItem = { id: string; title: string; body: string | null; link: string | null; read: boolean; createdAt: string; unread: number; from?: { name: string; logo: string | null } | null; kind?: string | null };
type Listener = (n: LiveItem) => void;

const listeners = new Set<Listener>();
let es: EventSource | null = null;
let since = "";
let baseTitle = "";

const SOUND_KEY = "nk-sound";
const LAST_KEY = "nk-last-alert";

export const soundOn = () => typeof window !== "undefined" && localStorage.getItem(SOUND_KEY) !== "off";
export function setSound(on: boolean) {
  localStorage.setItem(SOUND_KEY, on ? "on" : "off");
  if (on) chime();
}

// ── النغمة (Web Audio: بدون ملفات صوت) ──
let ctx: AudioContext | null = null;
function audio() {
  if (!ctx) {
    const A = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!A) return null;
    ctx = new A();
  }
  return ctx;
}
/** المتصفحات تسمح بالصوت بعد أول تفاعل من المستخدم */
function unlockOnGesture() {
  const go = () => { audio()?.resume().catch(() => {}); window.removeEventListener("pointerdown", go); window.removeEventListener("keydown", go); };
  window.addEventListener("pointerdown", go);
  window.addEventListener("keydown", go);
}
export function chime() {
  const a = audio();
  if (!a) return;
  if (a.state === "suspended") a.resume().catch(() => {});
  const t = a.currentTime + 0.02;
  // نغمتان ناعمتان صاعدتان
  [[880, 0], [1318.5, 0.13]].forEach(([f, d]) => {
    const o = a.createOscillator(), g = a.createGain();
    o.type = "sine";
    o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t + d);
    g.gain.exponentialRampToValueAtTime(0.22, t + d + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.55);
    o.connect(g).connect(a.destination);
    o.start(t + d);
    o.stop(t + d + 0.6);
  });
}

// ── بطاقة منبثقة ──
function toast(n: LiveItem) {
  let box = document.getElementById("nk-toasts");
  if (!box) {
    box = document.createElement("div");
    box.id = "nk-toasts";
    box.setAttribute("aria-live", "polite");
    document.body.appendChild(box);
  }
  const el = document.createElement(n.link ? "a" : "div");
  el.className = `nk-toast nk-toast-typed nk-nt-${noteType(n.title, n.kind)}`;
  if (n.link) (el as HTMLAnchorElement).href = n.link;
  const row = document.createElement("div");
  row.className = "nk-toast-row";
  if (n.from) {
    if (n.from.logo) { const img = document.createElement("img"); img.src = n.from.logo; img.alt = n.from.name; row.appendChild(img); }
    else { const av = document.createElement("span"); av.className = "nk-toast-av"; av.textContent = n.from.name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join(""); row.appendChild(av); }
  }
  const txt = document.createElement("div");
  txt.className = "nk-toast-txt";
  const b = document.createElement("b");
  b.textContent = n.title;
  txt.appendChild(b);
  if (n.from) { const who = document.createElement("small"); who.textContent = n.from.name; who.style.opacity = ".75"; txt.appendChild(who); }
  if (n.body) {
    const s = document.createElement("span");
    s.textContent = n.body.length > 140 ? n.body.slice(0, 140) + "…" : n.body;
    txt.appendChild(s);
  }
  row.appendChild(txt);
  el.appendChild(row);
  box.appendChild(el);
  requestAnimationFrame(() => el.classList.add("in"));
  setTimeout(() => { el.classList.remove("in"); setTimeout(() => el.remove(), 400); }, 6500);
  while (box.children.length > 3) box.firstElementChild?.remove();
}

// ── تنبيه سطح المكتب (لو التبويب في الخلفية وسُمح بذلك) ──
function desktop(n: LiveItem) {
  if (!("Notification" in window) || Notification.permission !== "granted" || !document.hidden) return;
  const x = new Notification(n.title, { body: n.body ?? undefined, icon: n.from?.logo ?? "/logo.png", tag: n.id, lang: "ar", dir: "rtl" });
  x.onclick = () => { window.focus(); if (n.link) location.href = n.link; x.close(); };
}
export const desktopState = () => (typeof window === "undefined" || !("Notification" in window) ? "unsupported" : Notification.permission);
export async function askDesktop() {
  if (!("Notification" in window)) return "unsupported";
  return Notification.requestPermission();
}

let tabCount = 0;
let watching = false;
function applyTitle() {
  baseTitle = document.title.replace(/^\(\d+\+?\)\s*/, "");
  const want = tabCount ? `(${tabCount > 99 ? "99+" : tabCount}) ${baseTitle}` : baseTitle;
  if (document.title !== want) document.title = want;
}
/** العدد في عنوان التبويب — يبقى حتى لو غيّرت الصفحة عنوانها عند التنقل أو التحديث */
export function setTabCount(unread: number) {
  tabCount = unread;
  applyTitle();
  if (!watching) {
    watching = true;
    new MutationObserver(applyTitle).observe(document.head, { subtree: true, childList: true, characterData: true });
  }
}

function onMessage(e: MessageEvent) {
  let n: LiveItem;
  try { n = JSON.parse(e.data); } catch { return; }
  since = n.createdAt;
  listeners.forEach((l) => l(n));
  setTabCount(n.unread);
  // تنبيه واحد فقط حتى لو المنصة مفتوحة في أكثر من تبويب
  if (localStorage.getItem(LAST_KEY) === n.id) return;
  localStorage.setItem(LAST_KEY, n.id);
  if (soundOn()) chime();
  toast(n);
  desktop(n);
}

function connect() {
  if (es) return;
  es = new EventSource(`/api/notifications/stream${since ? `?since=${encodeURIComponent(since)}` : ""}`);
  es.addEventListener("notification", onMessage as EventListener);
}

/** يشترك في الإشعارات اللحظية. latest = وقت أحدث إشعار عرضته الصفحة (حتى لا يفوت شيء) */
export function subscribe(fn: Listener, latest?: string | null) {
  if (latest && (!since || latest > since)) since = latest;
  if (!since) since = new Date().toISOString();
  listeners.add(fn);
  if (listeners.size === 1) { unlockOnGesture(); connect(); }
  return () => {
    listeners.delete(fn);
    if (!listeners.size && es) { es.close(); es = null; }
  };
}
