/** تصميم الصفحة التعريفية (ثابت). المحتوى يُكتب من الإدارة: lib/landing.ts */
export const LANDING_CSS = `:root{color-scheme:light;--g:#14231C;--c:#F3EBDD;--p:#FBF7F0;--gold:#B8893B;--gold2:#D9A852;--line:#E2D7C3;--mut:#4A4436;--mut2:#D9C9A8}
*{box-sizing:border-box;min-width:0}
html{scroll-behavior:smooth;scroll-padding-top:80px}
body{margin:0;background:var(--c);color:var(--g);font:17px/1.7 'IBM Plex Sans Arabic',sans-serif;overflow-x:clip}
h1,h2,h3,.brand{font-family:Alexandria,sans-serif;margin:0}
h2{font-size:clamp(28px,4vw,42px);line-height:1.2;font-weight:800;text-wrap:balance}
a{color:inherit}
.wrap{max-width:1200px;margin:0 auto}
.band{padding:clamp(48px,7vw,104px) max(5vw,16px)}
.btn{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:50px;padding:0 26px;border-radius:14px;font-weight:700;text-decoration:none;font-size:16px;border:0;cursor:pointer;font-family:inherit;transition:transform .2s,box-shadow .2s,background-color .2s,color .2s}
.btn:hover{transform:translateY(-2px)}
.b-gold{box-shadow:0 10px 24px -12px rgba(217,168,82,.9),inset 0 1px 0 rgba(255,255,255,.35)}
.b-gold:hover{box-shadow:0 16px 30px -12px rgba(217,168,82,1),inset 0 1px 0 rgba(255,255,255,.35)}
.b-line:hover{background:color-mix(in srgb,currentColor 10%,transparent)}
.b-dark:hover{box-shadow:0 14px 28px -14px rgba(20,35,28,.8)}
.btn:focus-visible,a:focus-visible,summary:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid var(--gold2);outline-offset:3px}
.b-gold{background:linear-gradient(180deg,#E3B865,var(--gold2));color:var(--g)}
.b-line{border:1.5px solid currentColor;color:inherit;background:transparent}
.b-dark{background:var(--g);color:var(--c)}

/* nav */
nav{position:sticky;top:0;z-index:10;background:color-mix(in srgb,var(--g) 94%,transparent);backdrop-filter:blur(8px);color:var(--c)}
nav .wrap{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px max(5vw,16px);flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:24px;text-decoration:none}
.enter{color:inherit;text-decoration:none;font-size:15px;font-weight:600;padding:8px 14px;border-radius:99px;transition:background .2s,color .2s}.enter:hover{color:var(--gold2);background:rgba(243,235,221,.08)}
.links{display:flex;gap:4px;font-size:15px;background:rgba(243,235,221,.06);border:1px solid rgba(243,235,221,.1);border-radius:99px;padding:4px}
.links a{text-decoration:none;opacity:.88;padding:7px 16px;border-radius:99px;font-weight:600;position:relative;transition:background .2s,color .2s,opacity .2s}
.links a::after{content:"";position:absolute;inset-inline:16px;bottom:3px;height:2px;border-radius:2px;background:var(--gold2);transform:scaleX(0);transition:transform .25s}
.links a:hover{opacity:1;color:var(--gold2);background:rgba(243,235,221,.07)}.links a:hover::after{transform:scaleX(1)}
.links a.hot{color:var(--gold2);opacity:1;display:inline-flex;align-items:center;gap:7px}
.links a.hot i{width:8px;height:8px;border-radius:50%;background:var(--gold2);box-shadow:0 0 0 0 rgba(217,168,82,.7);animation:hot 2s ease-out infinite}
@keyframes hot{70%{box-shadow:0 0 0 7px rgba(217,168,82,0)}100%{box-shadow:0 0 0 0 rgba(217,168,82,0)}}
/* الموبايل: القائمة سطر تاني تحت الشعار، يتسحب بالإصبع */
@media(max-width:900px){
nav .wrap{row-gap:8px;padding-bottom:8px}
.links{order:3;width:100%;flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none;-webkit-overflow-scrolling:touch;border-radius:14px;mask-image:linear-gradient(to left,#000 85%,transparent)}
.links::-webkit-scrollbar{display:none}
.links a{white-space:nowrap;flex:none;padding:7px 14px;font-size:14px}
html{scroll-padding-top:130px}}
@media(prefers-reduced-motion:reduce){.links a.hot i{animation:none}}

/* hero */
.hero{background:var(--g);color:var(--c);position:relative;isolation:isolate;overflow:hidden}
.hero-bg{position:absolute;top:0;bottom:0;left:0;width:64%;z-index:-2}
.hero-bg img{width:100%;height:100%;object-fit:cover;object-position:46% 70%;display:block}
.hero::after{content:"";position:absolute;inset:0;z-index:-1;background:linear-gradient(to left,var(--g) 0%,var(--g) 36%,rgba(20,35,28,.55) 52%,rgba(20,35,28,0) 72%),linear-gradient(to top,var(--g) 0%,transparent 22%)}
.hero .wrap{display:flex;align-items:center;min-height:clamp(520px,calc(100vh - 160px),760px)}
.hero-txt{max-width:600px}
.kick{color:var(--gold2);font-weight:600;font-size:17px;margin-bottom:14px}
.hero h1{font-size:clamp(38px,6vw,64px);line-height:1.3;font-weight:800;text-wrap:balance}
.hero p{color:var(--mut2);font-size:19px;max-width:30em;margin:20px 0 32px}
.cta{display:flex;gap:12px;flex-wrap:wrap}
.gate{display:block;width:100%;height:auto;max-height:560px;overflow:visible}
.dot{animation:glow 3.5s ease-in-out infinite;transform-origin:center;transform-box:fill-box}
@keyframes glow{50%{transform:translateY(-6px)}}
@media(prefers-reduced-motion:reduce){.dot{animation:none}.btn{transition:none}html{scroll-behavior:auto}}
@media(max-width:820px){.hero{padding-top:0}.hero-bg{width:100%;bottom:auto;height:360px}.hero-bg img{object-position:50% 85%}.hero .wrap{display:block;min-height:0;padding-top:300px}.hero::after{background:linear-gradient(to bottom,rgba(20,35,28,0) 0,rgba(20,35,28,.2) 180px,var(--g) 350px)}}

/* strip */
.strip{background:var(--gold2);color:var(--g);font-family:Alexandria,sans-serif;font-weight:700}
.strip .wrap{display:flex;justify-content:space-around;gap:16px 32px;flex-wrap:wrap;padding:18px max(5vw,16px);font-size:17px;text-align:center}

/* steps */
.head{display:flex;flex-direction:column;gap:10px;margin-bottom:40px;max-width:640px}
.head .kick{color:#7A5A1E;margin:0}
.steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,260px),1fr));gap:20px}
.step{background:var(--p);border:1.5px solid var(--line);border-radius:24px;padding:32px 28px;display:flex;flex-direction:column;gap:12px}
.step.last{background:var(--g);color:var(--c);border-color:var(--g)}
.num{width:64px;height:64px;border-radius:50%;background:var(--g);color:var(--c);display:grid;place-items:center;font:800 30px Alexandria,sans-serif}
.step.last .num{background:var(--gold2);color:var(--g)}
.step h3{font-size:24px;font-weight:800}
.step p{margin:0;color:var(--mut)}.step.last p{color:var(--mut2)}

/* docs */
.docs{background:var(--p)}
.docs .wrap{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.2fr);gap:clamp(32px,6vw,80px);align-items:start}
.list{list-style:none;margin:0;padding:0}
.list li{display:flex;gap:20px;align-items:center;padding:24px 0;border-bottom:1.5px solid var(--line)}
.list li:last-child{border:0}
.list svg{flex:none}
.list b{display:block;font:800 21px Alexandria,sans-serif}
.list span{color:var(--mut)}
.note{margin-top:28px;display:flex;align-items:center;gap:16px;background:var(--g);color:var(--c);padding:22px 24px;border-radius:20px;font-size:18px}
@media(max-width:820px){.docs .wrap{grid-template-columns:1fr}}

/* faq */
.faq .wrap{max-width:860px}
details{border-bottom:1.5px solid var(--line)}
summary{cursor:pointer;list-style:none;padding:22px 0;font:700 19px Alexandria,sans-serif;display:flex;justify-content:space-between;gap:16px;align-items:center}
summary::-webkit-details-marker{display:none}
summary::after{content:"+";font-size:26px;color:var(--gold);flex:none;transition:transform .2s}
details[open] summary::after{transform:rotate(45deg)}
details p{margin:0 0 22px;color:var(--mut);max-width:62ch}

/* contact */
.contact{background:var(--g);color:var(--c);position:relative;overflow:hidden}
.contact .wrap{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:48px;align-items:center}
.contact p{color:var(--mut2)}
.ruqaa{font-family:'Aref Ruqaa',serif;font-size:clamp(30px,4vw,44px);color:var(--gold2);line-height:1.4}
@media(max-width:820px){.contact .wrap{grid-template-columns:1fr}}

footer{background:#0E1813;color:var(--mut2);font-size:14px}
footer .ft{display:grid;grid-template-columns:1.4fr repeat(3,1fr);gap:32px 40px;padding:clamp(40px,6vw,64px) max(5vw,16px) 32px}
.ft>div{display:flex;flex-direction:column;gap:10px;align-items:flex-start}
.ft h4{margin:0 0 4px;font:700 16px Alexandria,sans-serif;color:var(--gold2)}
.ft-about p{margin:6px 0 0;max-width:30em;line-height:1.8}
.ft-wa{display:inline-flex;align-items:center;gap:8px}
.ft-bot{border-top:1px solid rgba(243,235,221,.1)}
.ft-bot .wrap{display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap;padding:16px max(5vw,16px);font-size:13px}
.floats~footer .ft-bot .wrap{padding-bottom:96px}
@media(max-width:820px){footer .ft{grid-template-columns:1fr 1fr}.ft-about{grid-column:1/-1}}
footer .brand{color:var(--c);font-size:20px}
footer{border-top:3px solid var(--gold)}
footer a:not(.brand){color:var(--mut2);text-decoration:none;transition:color .2s}footer a:not(.brand):hover{color:var(--gold2)}
/* أقسام المحرر */
.alt{background:var(--p)}.alt .step:not(.last){background:var(--c)}
.prose{max-width:70ch}.prose p{margin:0 0 14px;color:var(--mut)}.prose .cta{margin-top:24px}
.acts{margin-top:32px}
.contact .col{display:flex;flex-direction:column;align-items:flex-start;gap:12px;align-self:center}
p b,p strong{color:inherit}
/* دليل العمرة */
.guide{background:var(--g);color:var(--c);overflow:hidden}
.guide .wrap{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:clamp(24px,5vw,72px);align-items:center}
.guide p:not(.kick){color:var(--mut2);font-size:18px;margin:16px 0 0;max-width:34em}
.guide .cta{margin-top:28px}
.guide svg.tawaf{width:100%;max-height:480px}
/* الطواف: الشوط ٨ ثواني، الدورة كاملة ٧ أشواط = ٥٦ ثانية */
.tw-lead{animation:tw 8s linear infinite;transform-origin:0 0}
.tw-trail{animation:trail 8s linear infinite}
.tw-c{transform-origin:0 0;animation:tw linear infinite}
.tw-c1{animation-duration:46s}.tw-c2{animation-duration:34s}.tw-c3{animation-duration:26s}
.tw-start{animation:dg 3s ease-in-out infinite}
.tw-stone{animation:stone 8s ease-out infinite;transform-origin:42.4px 0;transform-box:view-box}
.tw-n{opacity:0;animation:twn 56s linear infinite}
@keyframes tw{to{transform:rotate(-360deg)}}
@keyframes trail{to{stroke-dashoffset:0}}
@keyframes dg{50%{opacity:.4}}
@keyframes stone{0%{stroke:#D9A852;stroke-width:4}12%,100%{stroke:#E8E2D4;stroke-width:2.5}}
@keyframes twn{0%,14.2%{opacity:1}14.29%,100%{opacity:0}}
@media(max-width:820px){.guide .wrap{grid-template-columns:1fr}.guide svg.tawaf{max-height:380px}}
@media(prefers-reduced-motion:reduce){.tw-lead,.tw-trail,.tw-c,.tw-start,.tw-stone{animation:none}.tw-trail{stroke-dashoffset:0}.tw-n{animation:none}.tw-n:first-of-type{opacity:1}}
/* المقالات */
.posts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:0 40px}
.post{display:flex;flex-direction:column;gap:8px;padding:24px 0;border-top:3px solid var(--g);text-decoration:none}
.post img{width:100%;aspect-ratio:16/9;object-fit:cover;border-radius:16px;margin-bottom:8px;background:var(--line)}
.post small{color:#7A5A1E;font-weight:600;font-size:15px}
.post h3{font-size:22px;line-height:1.5;font-weight:800}
.post p{margin:0;color:var(--mut)}
.post span{margin-top:auto;padding-top:8px;font-weight:600;text-decoration:underline;text-decoration-color:var(--gold);text-decoration-thickness:2px;text-underline-offset:6px}
.post:hover h3{color:#7A5A1E}
.post img{transition:transform .4s}.post:hover img{transform:scale(1.02)}
/* أزرار ثابتة */
.floats{position:fixed;z-index:9;inset-inline:max(3vw,14px);bottom:calc(16px + env(safe-area-inset-bottom));display:flex;justify-content:space-between;gap:10px;pointer-events:none}
.floats{transition:opacity .3s,transform .3s}
.fl-js .floats:not(.on){opacity:0;transform:translateY(24px)}.fl-js .floats:not(.on) .fl{pointer-events:none}
.fl{pointer-events:auto;min-height:54px;padding:0 20px 0 22px;border-radius:99px;box-shadow:0 8px 24px -8px rgba(20,35,28,.55);animation:fl 3.2s ease-in-out infinite}
.fl svg{flex:none}
.fl-a{background:var(--gold2);color:var(--g)}
.fl-b{background:var(--g);color:var(--c);border:1.5px solid var(--gold2);animation-delay:-1.6s}
.fl:hover,.fl:focus-visible{animation-play-state:paused}
.fl .orb{transform-origin:12px 12px;animation:orb 6s linear infinite}
@keyframes fl{50%{transform:translateY(-7px)}}
@keyframes orb{to{transform:rotate(-360deg)}}
@media(prefers-reduced-motion:reduce){.fl,.fl .orb{animation:none}}
.floats~footer .wrap{padding-bottom:100px}
/* العروض والأفواج */
.trips{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr));gap:20px}
.trip{display:flex;flex-direction:column;gap:8px;max-width:560px;padding:0 24px 20px;border-radius:20px;overflow:hidden;background:var(--p);text-decoration:none;border:1.5px solid var(--line);transition:border-color .15s}
.alt .trip{background:var(--c)}
.trip:hover{border-color:var(--gold)}
.trip small{margin:0 -24px 10px;padding:14px 24px;background:var(--g);color:var(--c);font-weight:600;font-size:16px}
.trip h3{font-size:22px;line-height:1.5;font-weight:800}
.trip p{margin:0;color:var(--mut)}
.trip div{margin-top:auto;padding-top:12px;display:flex;align-items:baseline;gap:4px 10px;flex-wrap:wrap}
.trip b{font:800 24px Alexandria,sans-serif}
.trip s{color:var(--mut)}
.trip div span{margin-inline-start:auto;color:#7A5A1E;font-weight:600}
/* تذاكر البواخر */
.ferries{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:18px}
.fer{display:flex;flex-direction:column;gap:14px;padding:22px;border-radius:22px;background:var(--p);border:1.5px solid var(--line);text-decoration:none;color:var(--g);transition:border-color .15s,transform .15s}
.alt .fer{background:var(--c)}
.fer:hover{border-color:var(--gold);transform:translateY(-2px)}
.fer-top{display:flex;align-items:center;gap:12px}
.fer-top>svg{flex:none;width:48px;height:48px;padding:9px;border-radius:14px;background:var(--g);color:var(--gold2)}
.fer-top h3{font-size:21px;font-weight:800;line-height:1.4}
.fer-top small{color:var(--mut);font-size:13px}
.fer-route{margin-inline-start:auto;align-self:flex-start;background:#E4F1E8;color:#1F6B43;font-weight:700;font-size:11.5px;line-height:1.5;padding:2px 9px;border-radius:999px;white-space:nowrap}
.fer-k{margin:0;display:flex;flex-wrap:wrap;gap:6px}
.fer-k span{border:1px solid var(--line);border-radius:999px;padding:3px 10px;font-size:13px;color:var(--mut)}
.fer-d{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:6px}
.fer-d li{background:#fff;border:1px solid var(--line);border-radius:10px;padding:7px 10px;font-size:14px;font-weight:600}
.fer-d li.more{background:transparent;border-style:dashed;color:var(--mut);font-weight:500}
.fer-foot{margin-top:auto;display:flex;align-items:center;justify-content:space-between;gap:10px;border-top:1px solid var(--line);padding-top:12px}
.fer-foot b{font:800 22px Alexandria,sans-serif}
.fer-ask{color:var(--mut);font-weight:600}
.fer-foot em{font-style:normal;background:var(--g);color:var(--c);font-weight:700;padding:8px 18px;border-radius:999px}
.fer:hover .fer-foot em{background:var(--gold)}
/* أدوات المعتمر */
.tools{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:0 40px}
.tool{display:flex;align-items:flex-start;gap:16px;padding:22px 0;border-top:1.5px solid var(--line);text-decoration:none}
.tool svg{flex:none;padding:8px;width:52px;height:52px;border-radius:50%;background:#F1E3C4;transition:background .2s}
.tool:hover svg{background:var(--gold2)}.tool:hover h3{color:#7A5A1E}
.tool h3{font-size:20px;font-weight:800;transition:color .2s}
.tool p{margin:0;color:var(--mut);font-size:16px}
/* المسابقة المفتوحة */
.contest{background:var(--g);color:var(--c)}
.ct-in{display:flex;align-items:center;gap:20px 28px;flex-wrap:wrap;padding:28px;border:1.5px solid rgba(217,168,82,.5);border-radius:24px;background:linear-gradient(135deg,rgba(217,168,82,.14),transparent 60%)}
.ct-in>div{flex:1 1 300px}
.ct-in .kick{color:var(--gold2)}
.ct-in h2{color:var(--c)}
.ct-in p{margin:8px 0 0;color:var(--mut2)}
.ct-prize{font-size:19px}.ct-prize b{color:var(--gold2)}
.ct-when{font-size:15px}
.ct-in .btn{flex:none}
`;

export const LANDING_SYMBOL = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <symbol id="mark" viewBox="0 0 112 120"><rect x="14" y="62" width="28" height="52" rx="14" transform="rotate(-18 28 88)"/><rect x="52" y="30" width="28" height="52" rx="14" transform="rotate(-18 66 56)"/><circle cx="96" cy="16" r="12" fill="#D9A852"/></symbol>
</svg>`;

/** الطواف من فوق، والشمال لأعلى: الدوران عكس عقارب الساعة ابتداءً من الحجر الأسود */
/** حشود الطائفين: نقاط ثابتة المكان (بدون عشوائية) في ثلاث حلقات بسرعات مختلفة */
const crowd = (n: number, r0: number, r1: number, seed: number) => Array.from({ length: n }, (_, i) => {
  const a = ((i * 137.5 + seed * 53) % 360) * Math.PI / 180, r = r0 + ((i * 29 + seed * 7) % (r1 - r0));
  return `<circle cx="${(r * Math.cos(a)).toFixed(1)}" cy="${(r * Math.sin(a)).toFixed(1)}" r="${i % 3 ? 2.6 : 3.4}"/>`;
}).join("");
const C = 2 * Math.PI * 118; // محيط مسار الطائف الذهبي

/** رسم الطواف من فوق: الكعبة والحجر الأسود وحِجر إسماعيل، والناس يطوفوا عكس عقارب الساعة، وعدّاد الأشواط من ١ لـ ٧ */
export const LANDING_TAWAF = `<svg class="tawaf" viewBox="-175 -175 350 400" role="img" aria-label="رسم متحرك للطواف حول الكعبة سبعة أشواط عكس عقارب الساعة">
<defs>
<radialGradient id="tw-floor"><stop offset=".25" stop-color="#F3EBDD" stop-opacity=".10"/><stop offset="1" stop-color="#F3EBDD" stop-opacity=".02"/></radialGradient>
<radialGradient id="tw-h"><stop offset="0" stop-color="#D9A852" stop-opacity=".7"/><stop offset="1" stop-color="#D9A852" stop-opacity="0"/></radialGradient>
<linearGradient id="tw-k" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1B1F1C"/><stop offset="1" stop-color="#050806"/></linearGradient>
</defs>
<circle r="168" fill="url(#tw-floor)"/>
<g fill="none" stroke="#F3EBDD"><circle r="160" stroke-opacity=".07"/><circle r="135" stroke-opacity=".08" stroke-dasharray="2 6"/><circle r="100" stroke-opacity=".08" stroke-dasharray="2 6"/><circle r="72" stroke-opacity=".1"/></g>
<g fill="#F3EBDD" fill-opacity=".38"><g class="tw-c tw-c1">${crowd(26, 128, 158, 1)}</g><g class="tw-c tw-c2">${crowd(20, 96, 126, 2)}</g><g class="tw-c tw-c3">${crowd(12, 76, 94, 3)}</g></g>
<path class="tw-start" d="M40 0H166" stroke="#D9A852" stroke-width="2.5" stroke-dasharray="6 5"/>
<g transform="rotate(-45)">
<path d="M-38 -24A34 34 0 0 0 -38 24" fill="none" stroke="#F3EBDD" stroke-opacity=".7" stroke-width="4" stroke-linecap="round"/>
<rect x="-30" y="-30" width="60" height="60" rx="2.5" fill="url(#tw-k)" stroke="#F3EBDD" stroke-opacity=".25"/>
<rect x="-30" y="-12" width="60" height="7" fill="#D9A852" opacity=".9"/>
<rect x="-30" y="-12" width="60" height="7" fill="none" stroke="#7A5A1E" stroke-width=".6"/>
<rect x="18" y="-4" width="8" height="16" rx="1" fill="#D9A852" opacity=".85"/>
</g>
<circle class="tw-stone" cx="42.4" cy="0" r="5.5" fill="#0B0F0D" stroke="#E8E2D4" stroke-width="2.5"/>
<g transform="scale(1 -1)"><circle class="tw-trail" r="118" fill="none" stroke="#D9A852" stroke-width="4" stroke-linecap="round" stroke-opacity=".75" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${C.toFixed(1)}"/></g>
<g class="tw-lead"><circle cx="118" r="22" fill="url(#tw-h)"/><circle cx="118" r="8.5" fill="#D9A852" stroke="#F3EBDD" stroke-width="2"/></g>
<g class="tw-count" font-family="Alexandria,sans-serif" text-anchor="middle">
<rect x="-78" y="186" width="156" height="34" rx="17" fill="#F3EBDD" fill-opacity=".08" stroke="#D9A852" stroke-opacity=".5"/>
${["١", "٢", "٣", "٤", "٥", "٦", "٧"].map((d, i) => `<text class="tw-n" style="animation-delay:${i * 8}s" x="0" y="209" fill="#F3EBDD" font-size="16" font-weight="700">الشوط <tspan fill="#D9A852" font-size="19">${d}</tspan> من ٧</text>`).join("")}
</g>
</svg>`;

/** رسمة الواجهة: خطوات الشعار تصعد حتى الوجهة */
export const LANDING_GATE = `<svg class="gate" viewBox="0 0 560 520" role="img" aria-label="خطوات صاعدة تنتهي عند دائرة ذهبية ترمز للوجهة">
      <defs>
        <radialGradient id="halo" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#D9A852" stop-opacity=".55"/><stop offset="1" stop-color="#D9A852" stop-opacity="0"/></radialGradient>
        <rect id="st" x="-14" y="-26" width="28" height="52" rx="14" transform="rotate(-18)"/>
      </defs>
      <g transform="translate(171 62) scale(2.7)">
        <!-- faint trails -->
        <g fill="#1A2C23"><use href="#st" x="-18" y="52"/><use href="#st" x="-56" y="84"/><use href="#st" x="146" y="92"/><use href="#st" x="108" y="124"/><use href="#st" x="70" y="156"/></g>
        <!-- logo steps rising to the destination -->
        <use href="#st" x="-48" y="152" fill="#24392F"/><use href="#st" x="-10" y="120" fill="#3B5146"/><use href="#st" x="28" y="88" fill="#F3EBDD"/><use href="#st" x="66" y="56" fill="#F3EBDD"/>
      </g>
      <!-- destination -->
      <circle cx="430" cy="105" r="84" fill="url(#halo)"/>
      <circle class="dot" cx="430" cy="105" r="32" fill="#D9A852"/>
      <!-- stars -->
      <g fill="#D9A852" opacity=".7">
        <path d="M270 50q3 14 17 17q-14 3-17 17q-3-14-17-17q14-3 17-17z"/>
        <path d="M40 80q2 9 11 11q-9 2-11 11q-2-9-11-11q9-2 11-11z"/>
        <circle cx="400" cy="40" r="3"/><circle cx="150" cy="56" r="2.5"/><circle cx="520" cy="160" r="2"/>
      </g>
    </svg>`;
