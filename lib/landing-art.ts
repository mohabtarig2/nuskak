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
.btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:0 24px;border-radius:12px;font-weight:600;text-decoration:none;font-size:16px;border:0;cursor:pointer;font-family:inherit;transition:transform .15s}
.btn:hover{transform:translateY(-2px)}
.btn:focus-visible,a:focus-visible,summary:focus-visible,input:focus-visible,select:focus-visible{outline:3px solid var(--gold2);outline-offset:3px}
.b-gold{background:var(--gold2);color:var(--g)}
.b-line{border:1.5px solid currentColor;color:inherit;background:transparent}
.b-dark{background:var(--g);color:var(--c)}

/* nav */
nav{position:sticky;top:0;z-index:10;background:color-mix(in srgb,var(--g) 94%,transparent);backdrop-filter:blur(8px);color:var(--c)}
nav .wrap{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:12px max(5vw,16px);flex-wrap:wrap}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;font-size:24px;text-decoration:none}
.links{display:flex;gap:24px;font-size:15px}
.links a{text-decoration:none;opacity:.85}.links a:hover{opacity:1;color:var(--gold2)}
@media(max-width:760px){.links{display:none}}

/* hero */
.hero{background:var(--g);color:var(--c);padding-top:clamp(32px,5vw,72px);padding-bottom:0;overflow:hidden}
.hero .wrap{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.05fr);gap:40px;align-items:end}
.hero-txt{padding-bottom:clamp(48px,7vw,104px)}
.kick{color:var(--gold2);font-weight:600;font-size:17px;margin-bottom:14px}
.hero h1{font-size:clamp(38px,6vw,64px);line-height:1.3;font-weight:800;text-wrap:balance}
.hero p{color:var(--mut2);font-size:19px;max-width:30em;margin:20px 0 32px}
.cta{display:flex;gap:12px;flex-wrap:wrap}
.gate{display:block;width:100%;height:auto;max-height:560px;overflow:visible}
.dot{animation:glow 3.5s ease-in-out infinite;transform-origin:center;transform-box:fill-box}
@keyframes glow{50%{transform:translateY(-6px)}}
@media(prefers-reduced-motion:reduce){.dot{animation:none}.btn{transition:none}html{scroll-behavior:auto}}
@media(max-width:820px){.hero .wrap{grid-template-columns:1fr}.hero-txt{padding-bottom:0}.gate{max-height:380px}}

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
footer .wrap{display:flex;justify-content:space-between;align-items:center;gap:16px;flex-wrap:wrap;padding:28px max(5vw,16px)}
footer .brand{color:var(--c);font-size:20px}
/* أقسام المحرر */
.alt{background:var(--p)}.alt .step:not(.last){background:var(--c)}
.prose{max-width:70ch}.prose p{margin:0 0 14px;color:var(--mut)}.prose .cta{margin-top:24px}
.acts{margin-top:32px}
.contact .col{display:flex;flex-direction:column;gap:12px;align-self:center}
p b,p strong{color:inherit}
`;

export const LANDING_SYMBOL = `<svg width="0" height="0" style="position:absolute" aria-hidden="true">
  <symbol id="mark" viewBox="0 0 112 120"><rect x="14" y="62" width="28" height="52" rx="14" transform="rotate(-18 28 88)"/><rect x="52" y="30" width="28" height="52" rx="14" transform="rotate(-18 66 56)"/><circle cx="96" cy="16" r="12" fill="#D9A852"/></symbol>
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
