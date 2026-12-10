// يعمل مرة عند تشغيل الخادم: مؤقت يرسل رسائل صندوق الإرسال المعلّقة (واتساب / إيميل / n8n) ويعيد المحاولة للفاشلة،
// ومهام دورية: تذكير انتهاء التأشيرة، وحذف الملفات القديمة (لو الخصوصية مفعّلة).
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NEXT_PHASE === "phase-production-build") return;
  const { dispatchOutbox } = await import("./lib/notify");
  const tick = () => dispatchOutbox().catch((e) => console.error("[outbox]", e));
  setTimeout(tick, 10_000);
  setInterval(tick, 30_000);

  const { sweepVisaExpiry } = await import("./lib/reminders");
  const { runPurge } = await import("./lib/privacy");
  const hourly = () => {
    sweepVisaExpiry().catch((e) => console.error("[visa-expiry]", e));
    runPurge().catch((e) => console.error("[privacy]", e));
  };
  setTimeout(hourly, 60_000);
  setInterval(hourly, 60 * 60_000);
}
