// يعمل مرة عند تشغيل الخادم: مؤقت يرسل رسائل صندوق الإرسال المعلّقة (واتساب / إيميل / n8n) ويعيد المحاولة للفاشلة
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  const { dispatchOutbox } = await import("./lib/notify");
  const tick = () => dispatchOutbox().catch((e) => console.error("[outbox]", e));
  setTimeout(tick, 10_000);
  setInterval(tick, 30_000);
}
