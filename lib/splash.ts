/**
 * شاشة البداية: تظهر مرة واحدة لكل جلسة متصفح عند أول فتح للموقع (المنصة والصفحة التعريفية).
 * الخطوتان تمتلئان بالأبيض من تحت لفوق، ثم تضيء النقطة الذهبية ويظهر الاسم.
 * مخفية أصلاً، والسكربت يفعّلها قبل الرسم — فبدون JavaScript لا تحجب الصفحة.
 * لا تظهر في أوراق الطباعة (فاتورة الوكيل لا تحمل اسم المنصة).
 */
export const SPLASH_BOOT = `try{var d=document.documentElement;if(!sessionStorage.getItem("zr-splash")&&!/^\\/(invoice|export)/.test(location.pathname)){sessionStorage.setItem("zr-splash","1");d.setAttribute("data-splash","");setTimeout(function(){d.removeAttribute("data-splash")},2500)}}catch(e){}`;

export const SPLASH_CSS = `.zr-splash { display: none; }
html[data-splash] .zr-splash { position: fixed; inset: 0; z-index: 9999; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; background: #14231C; animation: zr-out .4s 2s ease-in both; }
html[data-splash] { overflow: hidden; }
.zr-splash svg { overflow: visible; }
.zr-step { fill: #F3EBDD; opacity: .13; }
.zr-fill { fill: #F3EBDD; transform-box: fill-box; transform-origin: 50% 100%; animation: zr-rise .55s cubic-bezier(.45, 0, .25, 1) both; }
.zr-s1 { animation-delay: .15s; }
.zr-s2 { animation-delay: .62s; }
.zr-sun { fill: #D9A852; transform-box: fill-box; transform-origin: center; animation: zr-pop .45s 1.12s cubic-bezier(.2, 1.6, .4, 1) both; }
.zr-ring { fill: none; stroke: #D9A852; stroke-width: 2; transform-box: fill-box; transform-origin: center; animation: zr-ring .7s 1.2s ease-out both; }
.zr-name { font-family: var(--font-display, Alexandria, sans-serif); font-weight: 800; font-size: 34px; line-height: 1.3; color: #F3EBDD; animation: zr-name .45s 1.25s ease-out both; }
@keyframes zr-rise { from { transform: scaleY(0); } to { transform: scaleY(1); } }
@keyframes zr-pop { from { transform: scale(0); } to { transform: scale(1); } }
@keyframes zr-ring { from { transform: scale(1); opacity: .8; } to { transform: scale(2.3); opacity: 0; } }
@keyframes zr-name { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }
@keyframes zr-out { to { opacity: 0; visibility: hidden; } }
@media (prefers-reduced-motion: reduce) { .zr-fill, .zr-sun, .zr-ring, .zr-name { animation: none; } .zr-ring { opacity: 0; } html[data-splash] .zr-splash { animation-delay: .7s; } }
@media print { html[data-splash] .zr-splash { display: none; } }`;

export const SPLASH_HTML = `<svg viewBox="0 0 112 120" width="132" height="141"><g transform="rotate(-18 28 88)"><clipPath id="zr-s1"><rect x="14" y="62" width="28" height="52" rx="14"/></clipPath><rect x="14" y="62" width="28" height="52" rx="14" class="zr-step"/><g clip-path="url(#zr-s1)"><rect x="14" y="62" width="28" height="52" class="zr-fill zr-s1"/></g></g><g transform="rotate(-18 66 56)"><clipPath id="zr-s2"><rect x="52" y="30" width="28" height="52" rx="14"/></clipPath><rect x="52" y="30" width="28" height="52" rx="14" class="zr-step"/><g clip-path="url(#zr-s2)"><rect x="52" y="30" width="28" height="52" class="zr-fill zr-s2"/></g></g><circle cx="96" cy="16" r="12" class="zr-step"/><circle cx="96" cy="16" r="12" class="zr-ring"/><circle cx="96" cy="16" r="12" class="zr-sun"/></svg><div class="zr-name">زائرون</div>`;
