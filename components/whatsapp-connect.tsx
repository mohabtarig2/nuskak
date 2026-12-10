"use client";
import { askConfirm } from "./confirm-dialog";
import { useCallback, useEffect, useRef, useState } from "react";
import { CheckCircle2, Link2Off, Loader2, QrCode, RefreshCw, Send, Smartphone } from "lucide-react";
import { BrandQR } from "./brand-qr";

type State =
  | { kind: "loading" }
  | { kind: "unset" }
  | { kind: "error"; msg: string }
  | { kind: "off"; expired?: boolean }
  | { kind: "qr"; code: string; pairing?: string | null; at: number }
  | { kind: "open"; number?: string | null; name?: string | null; fresh?: boolean };

const QR_TTL = 40; // ثانية قبل تجديد الرمز
const MAX_ROUNDS = 3; // بعدها نوقف التجديد التلقائي (نخفف على الخادم لو المشرف ترك الصفحة)
const POLL_MS = 4000;

async function api(body?: object) {
  const res = await fetch("/api/admin/whatsapp", body ? { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) } : { cache: "no-store" });
  return res.json();
}

/** ربط واتساب: حالة الاتصال، رمز QR بالشعار مع عدّاد تجديد، وتجربة إرسال */
export function WhatsappConnect({ configured }: { configured: boolean }) {
  const [s, setS] = useState<State>({ kind: configured ? "loading" : "unset" });
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(QR_TTL);
  const [testTo, setTestTo] = useState("");
  const [testMsg, setTestMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const rounds = useRef(0);
  const sRef = useRef(s);
  sRef.current = s;

  const refresh = useCallback(async () => {
    const d = await api().catch(() => ({ error: "تعذّر الاتصال بالخادم." }));
    if (d.error) return setS({ kind: "error", msg: d.error });
    if (d.state === "unset") return setS({ kind: "unset" });
    if (d.state === "open") return setS((p) => ({ kind: "open", number: d.number, name: d.name, fresh: p.kind === "qr" }));
    if (sRef.current.kind !== "qr") setS({ kind: "off" });
  }, []);

  const connect = useCallback(async (auto = false) => {
    if (auto && ++rounds.current >= MAX_ROUNDS) return setS({ kind: "off", expired: true });
    if (!auto) rounds.current = 0;
    setBusy(true);
    const d = await api({ op: "connect" }).catch(() => ({ error: "تعذّر الاتصال بالخادم." }));
    setBusy(false);
    if (d.error) return setS({ kind: "error", msg: d.error });
    if (d.state === "open") return refresh();
    setLeft(QR_TTL);
    setS({ kind: "qr", code: d.code, pairing: d.pairingCode, at: Date.now() });
  }, [refresh]);

  useEffect(() => { if (configured) refresh(); }, [configured, refresh]);

  // الرمز يُطلب فقط عند الضغط على «اربط واتساب».
  // أثناء عرضه: نسأل عن الحالة كل 4 ثوانٍ (والصفحة ظاهرة فقط)، ونجدّده عند انتهائه حتى 3 مرات
  useEffect(() => {
    if (s.kind !== "qr") return;
    const poll = setInterval(() => { if (!document.hidden) refresh(); }, POLL_MS);
    const tick = setInterval(() => {
      const l = QR_TTL - Math.floor((Date.now() - s.at) / 1000);
      setLeft(Math.max(0, l));
      if (l <= 0) connect(true);
    }, 500);
    return () => { clearInterval(poll); clearInterval(tick); };
  }, [s, refresh, connect]);

  async function logout() {
    if (!(await askConfirm("فصل رقم واتساب عن المنصة؟ الرسائل التلقائية تتوقف حتى تربط من جديد.", { ok: "افصل" }))) return;
    setBusy(true);
    const d = await api({ op: "logout" });
    setBusy(false);
    if (d.error) return setS({ kind: "error", msg: d.error });
    setS({ kind: "off" });
  }

  async function test() {
    setTestMsg(null);
    setBusy(true);
    const d = await api({ op: "test", to: testTo });
    setBusy(false);
    setTestMsg(d.error ? { ok: false, text: d.error } : { ok: true, text: "وصلت الرسالة ✓" });
  }

  if (s.kind === "unset") return <div className="nk-wa-panel is-muted"><Smartphone size={22} aria-hidden /><p>احفظ رابط Evolution API ومفتاحه أولاً، بعدها يظهر هنا زر الربط برمز QR.</p></div>;
  if (s.kind === "loading") return <div className="nk-wa-panel is-muted"><Loader2 className="nk-spin" size={22} aria-hidden /><p>نتحقق من حالة واتساب…</p></div>;

  if (s.kind === "open") {
    return (
      <div className={`nk-wa-panel is-open${s.fresh ? " is-fresh" : ""}`}>
        <div className="nk-wa-ok"><CheckCircle2 size={34} aria-hidden /></div>
        <div className="stack-6" style={{ flex: 1 }}>
          <strong>واتساب مربوط</strong>
          <span className="caption">{s.name ? `${s.name} · ` : ""}<span className="num ltr">{s.number ? `+${s.number}` : ""}</span></span>
          <div className="row" style={{ gap: 8, alignItems: "end", marginTop: 6 }}>
            <input className="nk-input ltr" style={{ maxWidth: 220, height: 40 }} value={testTo} onChange={(e) => setTestTo(e.target.value)} placeholder="9665xxxxxxxx" aria-label="رقم لتجربة الإرسال" />
            <button type="button" className="nk-btn nk-btn-secondary nk-btn-sm" disabled={busy || !testTo} onClick={test}><Send size={15} aria-hidden />رسالة تجربة</button>
            <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" disabled={busy} onClick={logout}><Link2Off size={15} aria-hidden />افصل</button>
          </div>
          {testMsg ? <span className={testMsg.ok ? "nk-ok-text" : "nk-err-text"}>{testMsg.text}</span> : null}
        </div>
      </div>
    );
  }

  if (s.kind === "qr") {
    const pct = (left / QR_TTL) * 100;
    return (
      <div className="nk-wa-panel is-qr">
        <div className="nk-qr-frame" style={{ ["--qr-left" as string]: `${pct}%` }}>
          <BrandQR value={s.code} size={340} />
          <span className="nk-qr-scan" aria-hidden />
        </div>
        <div className="stack-6" style={{ flex: 1, minWidth: 220 }}>
          <strong>امسح الرمز من واتساب</strong>
          <ol className="nk-wa-steps">
            <li>افتح واتساب في جوال الرقم المطلوب</li>
            <li>الإعدادات ← الأجهزة المرتبطة ← ربط جهاز</li>
            <li>وجّه الكاميرا على الرمز</li>
          </ol>
          {s.pairing ? <span className="caption">أو رمز الربط: <b className="num ltr">{s.pairing}</b></span> : null}
          <span className="caption nk-qr-timer" aria-live="polite">يتجدّد الرمز بعد <b className="num">{left}</b> ث</span>
          <div><button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" disabled={busy} onClick={() => connect()}><RefreshCw size={15} aria-hidden />رمز جديد</button></div>
        </div>
      </div>
    );
  }

  return (
    <div className="nk-wa-panel">
      <div className="nk-wa-off"><QrCode size={30} aria-hidden /></div>
      <div className="stack-6" style={{ flex: 1 }}>
        <strong>{s.kind === "error" ? "تعذّر الوصول لواتساب" : "واتساب غير مربوط"}</strong>
        <span className={s.kind === "error" ? "nk-err-text" : "caption"}>{s.kind === "error" ? s.msg : s.kind === "off" && s.expired ? "انتهت صلاحية الرمز. اضغط «اربط واتساب» لرمز جديد." : "اربط رقم المنصة برمز QR عشان تشتغل الرسائل التلقائية وزر الإرسال."}</span>
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="nk-btn nk-btn-primary nk-btn-sm" disabled={busy} onClick={() => connect()}>{busy ? <Loader2 className="nk-spin" size={15} aria-hidden /> : <QrCode size={15} aria-hidden />}اربط واتساب</button>
          {s.kind === "error" ? <button type="button" className="nk-btn nk-btn-ghost nk-btn-sm" onClick={refresh}><RefreshCw size={15} aria-hidden />أعد المحاولة</button> : null}
        </div>
      </div>
    </div>
  );
}
