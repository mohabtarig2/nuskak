/**
 * شاشة البداية: تظهر مرة واحدة لكل جلسة متصفح عند أول فتح للموقع.
 * الخطوتان تمتلئان بالأبيض من تحت لفوق، ثم تضيء النقطة الذهبية ويظهر الاسم.
 * مخفية أصلاً، والسكربت يفعّلها قبل الرسم — فبدون JavaScript لا تحجب الصفحة.
 * لا تظهر في أوراق الطباعة (فاتورة الوكيل لا تحمل اسم المنصة).
 */
const BOOT = `try{var d=document.documentElement;if(!sessionStorage.getItem("zr-splash")&&!/^\\/(invoice|export)/.test(location.pathname)){sessionStorage.setItem("zr-splash","1");d.setAttribute("data-splash","");setTimeout(function(){d.removeAttribute("data-splash")},2500)}}catch(e){}`;

const STEPS = [
  { id: "zr-s1", x: 14, y: 62, turn: "rotate(-18 28 88)" },
  { id: "zr-s2", x: 52, y: 30, turn: "rotate(-18 66 56)" },
];

export function Splash() {
  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: BOOT }} />
      <div className="zr-splash" aria-hidden>
        <svg viewBox="0 0 112 120" width="132" height="141">
          {STEPS.map((s) => (
            <g key={s.id} transform={s.turn}>
              <clipPath id={s.id}><rect x={s.x} y={s.y} width="28" height="52" rx="14" /></clipPath>
              <rect x={s.x} y={s.y} width="28" height="52" rx="14" className="zr-step" />
              <g clipPath={`url(#${s.id})`}><rect x={s.x} y={s.y} width="28" height="52" className={`zr-fill ${s.id}`} /></g>
            </g>
          ))}
          <circle cx="96" cy="16" r="12" className="zr-step" />
          <circle cx="96" cy="16" r="12" className="zr-ring" />
          <circle cx="96" cy="16" r="12" className="zr-sun" />
        </svg>
        <div className="zr-name">زائرون</div>
      </div>
    </>
  );
}
