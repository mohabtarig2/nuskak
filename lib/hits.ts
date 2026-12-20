/** عد الزيارات: ما يُشترك بين الخادم والمتصفح والصفحة التعريفية */
const FIXED: Record<string, string> = { "/": "الصفحة التعريفية", "/offers": "العروض والأفواج", "/umrah": "دليل العمرة", "/counter": "عدّاد الأشواط", "/duas": "الأدعية", "/blog": "قائمة المقالات", "/login": "تسجيل الدخول", "/register": "حساب معتمر جديد", "/join": "انضمام وكالة", "/gift": "إهداء العمرة", "/gift/ready": "جهّز بطاقة إهداء", "/tools": "أدوات المعتمر", "/dua-card": "كرت أدعو لي", "/passport-check": "فحص صلاحية الجواز", "/miqat": "ميقاتك وين؟", "/my-umrah": "رحلتي في العمرة", "/wasaya": "دفتر الوصايا", "/w": "رابط كتابة وصية", "/mabrook": "كرت تقبّل الله", "/contests": "المسابقات", "/miqat/dhul-hulaifa": "ميقات ذو الحليفة", "/miqat/juhfa": "ميقات الجحفة", "/miqat/qarn": "ميقات قرن المنازل", "/miqat/yalamlam": "ميقات يلملم", "/miqat/dhat-irq": "ميقات ذات عرق" };
/** #tap ضغط العدّاد · #tawaf و #sai كمّل السبعة · #card عمل كرت أدعو لي · #card-in فتح كرت وصله · #pass فحص جوازه · #miqat عرف ميقاته · #umrah-done كمّل خطوات العمرة · #mabrook-in فتح كرت تهنئة · #wasaya علّم إنه دعا لزول */
export const COUNTER_EVENTS = ["#tap", "#tawaf", "#sai", "#card", "#card-in", "#pass", "#miqat", "#umrah-done", "#mabrook-in", "#wasaya", "#wasaya-write", "#contest-start", "#contest-join"] as const;
export const pageLabel = (p: string) => FIXED[p] ?? p;

/** يقبل الصفحات العامة فقط. /gift/… روابط خاصة فلا تُسجَّل */
export function cleanPage(p: unknown): string | null {
  if (typeof p !== "string" || p.length > 400) return null;
  let s = p;
  try { s = decodeURIComponent(p); } catch {}
  if (s in FIXED || (COUNTER_EVENTS as readonly string[]).includes(s)) return s;
  return /^\/(blog|offers|contests)\/[\p{L}\p{N}-]{1,80}$/u.test(s) ? s : null;
}

/**
 * يعمل في الصفحة التعريفية (HTML خام) وفي باقي الموقع. الرقم العشوائي يعرّف الجهاز فقط.
 * أول صفحة في الجلسة ترسل المصدر (s): ?src أو utm_source أو الموقع الجابه (lib/sources.ts).
 * أول مصدر للجهاز يُحفظ 90 يوم في كوكي zr_src، ويتسجّل مع الحساب لو عمل حساب.
 */
export const HIT_JS = `window.zrHit=function(p){try{var k="zr-visitor",v=localStorage.getItem(k);if(!v){v=Array.from(crypto.getRandomValues(new Uint8Array(12)),function(b){return b.toString(16).padStart(2,"0")}).join("");localStorage.setItem(k,v)}var b={v:v,p:p};if(p.charAt(0)!=="#"&&!sessionStorage.getItem("zr-s")){sessionStorage.setItem("zr-s","1");var q=new URLSearchParams(location.search),c=q.get("src")||q.get("utm_source")||(q.get("fbclid")?"fbclid":q.get("ttclid")?"tiktok":q.get("gclid")?"google":""),r="";try{r=document.referrer?new URL(document.referrer).hostname:""}catch(e){}if(r===location.hostname)r="";b.s=c?"src:"+c.slice(0,40):r?"ref:"+r.slice(0,80):"direct";if(!/(^|; )zr_src=/.test(document.cookie))document.cookie="zr_src="+encodeURIComponent(b.s)+"; path=/; max-age=7776000; samesite=lax"}navigator.sendBeacon("/api/hit",JSON.stringify(b))}catch(e){}};`;
export const hit = (p: string) => (window as { zrHit?: (p: string) => void }).zrHit?.(p);
