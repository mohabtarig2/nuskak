/** عد الزيارات: ما يُشترك بين الخادم والمتصفح والصفحة التعريفية */
const FIXED: Record<string, string> = { "/": "الصفحة التعريفية", "/offers": "العروض والأفواج", "/umrah": "دليل العمرة", "/counter": "عدّاد الأشواط", "/duas": "الأدعية", "/blog": "قائمة المقالات", "/login": "تسجيل الدخول", "/register": "حساب معتمر جديد", "/join": "انضمام وكالة", "/gift": "إهداء العمرة", "/gift/ready": "جهّز بطاقة إهداء" };
/** #tap ضغط العدّاد · #tawaf و #sai كمّل السبعة */
export const COUNTER_EVENTS = ["#tap", "#tawaf", "#sai"] as const;
export const pageLabel = (p: string) => FIXED[p] ?? p;

/** يقبل الصفحات العامة فقط. /gift/… روابط خاصة فلا تُسجَّل */
export function cleanPage(p: unknown): string | null {
  if (typeof p !== "string" || p.length > 400) return null;
  let s = p;
  try { s = decodeURIComponent(p); } catch {}
  if (s in FIXED || (COUNTER_EVENTS as readonly string[]).includes(s)) return s;
  return /^\/(blog|offers)\/[\p{L}\p{N}-]{1,80}$/u.test(s) ? s : null;
}

/** يعمل في الصفحة التعريفية (HTML خام) وفي باقي الموقع. الرقم العشوائي يعرّف الجهاز فقط */
export const HIT_JS = `window.zrHit=function(p){try{var k="zr-visitor",v=localStorage.getItem(k);if(!v){v=Array.from(crypto.getRandomValues(new Uint8Array(12)),function(b){return b.toString(16).padStart(2,"0")}).join("");localStorage.setItem(k,v)}navigator.sendBeacon("/api/hit",JSON.stringify({v:v,p:p}))}catch(e){}};`;
export const hit = (p: string) => (window as { zrHit?: (p: string) => void }).zrHit?.(p);
