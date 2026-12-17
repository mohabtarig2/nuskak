"use client";
import { useState } from "react";
import { arDigits } from "@/lib/articles";

/**
 * رسوم المناسك المتحركة (400×340). المعتمر نقطة ذهبية، بدون صور أشخاص.
 * الطواف مرسوم من فوق والشمال لأعلى: الحجر الأسود شرقاً، والدوران عكس عقارب الساعة.
 * الحركة كلها CSS (site.css)، وعدّاد الأشواط يتقدم مع نهاية كل دورة فلا يختلفان.
 */
const T = ({ x, y, children, s = 14, gold }: { x: number; y: number; children: React.ReactNode; s?: number; gold?: boolean }) => (
  <text x={x} y={y} fontSize={s} textAnchor="middle" className={gold ? "zs-t gold" : "zs-t"}>{children}</text>
);
const Dot = ({ r = 10 }: { r?: number }) => <><circle r={r * 2.1} fill="url(#zs-halo)" /><circle r={r} fill="#D9A852" /></>;

/** الكعبة من فوق، وحجر إسماعيل على جهتها الشمالية الغربية */
function Kaaba({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s}) rotate(45)`}>
      <path d="M-40 -28 A30 30 0 0 0 -40 28" fill="none" stroke="#F3EBDD" strokeWidth="5" strokeLinecap="round" opacity=".75" />
      <rect x="-32" y="-32" width="64" height="64" rx="3" fill="#070C09" stroke="#F3EBDD" strokeOpacity=".35" />
      <rect x="-24" y="-24" width="48" height="48" fill="none" stroke="#D9A852" strokeWidth="3" />
      <path d="M10 -32h13" stroke="#D9A852" strokeWidth="5" />
      <circle cx="32" cy="-32" r="6" fill="#F3EBDD" stroke="#070C09" strokeWidth="2" />
    </g>
  );
}

function Rounds({ n, of = 7 }: { n: number; of?: number }) {
  return (
    <g className="zs-rounds">
      <T x={52} y={20} s={13}>الشوط</T><T x={52} y={60} s={42} gold>{arDigits(n)}</T>
      <T x={52} y={82} s={13}>{`من ${arDigits(of)}`}</T>
    </g>
  );
}

function Ihram() {
  return (
    <>
      <path d="M0 250 Q100 226 200 250 T400 250 V340 H0Z" fill="#1C3027" />
      <path d="M200 52 Q168 160 200 290" fill="none" stroke="#D9A852" strokeWidth="2.5" strokeDasharray="7 8" />
      <T x={200} y={38} gold>الميقات</T>
      <g opacity=".9"><Kaaba x={52} y={176} s={0.5} /></g>
      <T x={52} y={226} s={13}>مكة</T>
      <g className="zs-cross"><g className="zs-cloth"><path d="M-21 -7 A22 22 0 0 1 21 -7 L13 -2 A14 14 0 0 0 -13 -2Z" fill="#F3EBDD" /><path d="M-21 7 A22 22 0 0 0 21 7 L13 3 A14 14 0 0 1 -13 3Z" fill="#F3EBDD" /></g><Dot /></g>
      <g className="zs-say"><T x={98} y={110} s={22} gold>لبيك عمرة</T></g>
    </>
  );
}

function Talbiyah() {
  return (
    <>
      <path className="zs-hill a" d="M-400 240 q50 -60 100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 t100 0 V340 H-400Z" fill="#1A2C23" />
      <path className="zs-hill b" d="M-400 268 q100 -50 200 0 t200 0 t200 0 t200 0 V340 H-400Z" fill="#24392F" />
      <path className="zs-road" d="M-40 300 H440" stroke="#F3EBDD" strokeOpacity=".5" strokeWidth="4" strokeDasharray="22 18" />
      <g transform="translate(200 200)">
        {[0, 1, 2].map((i) => <circle key={i} className="zs-wave" style={{ animationDelay: `${i}s` }} r="22" fill="none" stroke="#D9A852" strokeWidth="2" />)}
        <g className="zs-bob"><Dot r={13} /></g>
      </g>
      <T x={200} y={66} s={26} gold>لبيك اللهم لبيك</T>
    </>
  );
}

function Tawaf({ fixed }: { fixed?: boolean }) {
  const [n, setN] = useState(1);
  return (
    <>
      <circle cx="200" cy="172" r="118" fill="none" stroke="#F3EBDD" strokeOpacity=".22" strokeWidth="20" />
      <path d="M200 290 A118 118 0 0 0 318 172" fill="none" stroke="#D9A852" strokeOpacity=".45" strokeWidth="20" />
      <path d="M248 172 H334" stroke="#D9A852" strokeWidth="3" />
      <Kaaba x={200} y={172} />
      <circle cx="249" cy="134" r="5" fill="#D9A852" /><T x={262} y={118} s={11}>المقام</T>
      <T x={361} y={166} s={13} gold>الحجر</T><T x={361} y={183} s={13} gold>الأسود</T>
      <T x={200} y={243} s={12}>الركن اليماني</T>
      <path d="M152 124 L118 52" stroke="#F3EBDD" strokeOpacity=".4" /><T x={132} y={42} s={12}>حِجر إسماعيل</T>
      <T x={332} y={296} s={12} gold>ربنا آتنا…</T>
      <g transform="translate(200 172)"><g className="zs-orbit" onAnimationIteration={() => setN((x) => (x % 7) + 1)}>
        <path d="M118 0 A118 118 0 0 1 59 102" fill="none" stroke="#D9A852" strokeWidth="5" strokeLinecap="round" opacity=".7" />
        <g transform="translate(118 0)"><Dot /></g>
      </g></g>
      <Rounds n={fixed ? 7 : n} />
    </>
  );
}

function Maqam() {
  return (
    <>
      <Kaaba x={130} y={214} s={1.25} />
      <path className="zs-road" d="M318 62 L176 178" stroke="#D9A852" strokeWidth="2.5" strokeDasharray="6 8" />
      <g transform="translate(236 128)"><path d="M-13 12 V-6 A13 13 0 0 1 13 -6 V12Z" fill="#D9A852" fillOpacity=".25" stroke="#D9A852" strokeWidth="2.5" /><path d="M-17 13h34" stroke="#D9A852" strokeWidth="4" strokeLinecap="round" /></g>
      <T x={268} y={166}>مقام إبراهيم</T>
      <g transform="translate(318 62)"><g className="zs-bow"><Dot r={12} /></g></g>
      {["١", "٢"].map((x, i) => <g key={x} className="zs-tick" style={{ animationDelay: `${i * 1.4}s` }}><circle cx={60 + i * 56} cy={62} r="22" fill="none" stroke="#D9A852" strokeWidth="2.5" /><T x={60 + i * 56} y={70} s={22} gold>{x}</T></g>)}
      <T x={88} y={112} s={13}>ركعتان</T>
    </>
  );
}

function Zamzam() {
  return (
    <>
      <clipPath id="zs-cup"><path d="M146 138 H254 L240 272 Q239 284 227 284 H173 Q161 284 160 272Z" /></clipPath>
      <g clipPath="url(#zs-cup)"><rect x="140" y="130" width="120" height="160" fill="#F3EBDD" opacity=".1" />
        <g className="zs-fill-up"><path className="zs-swell" d="M0 160 q20 -9 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 V320 H0Z" fill="#8FC3CF" /></g>
      </g>
      <path d="M146 138 H254 L240 272 Q239 284 227 284 H173 Q161 284 160 272Z" fill="none" stroke="#F3EBDD" strokeWidth="4" strokeLinejoin="round" />
      {[0, 1, 2].map((i) => <path key={i} className="zs-drop" style={{ animationDelay: `${i * 0.55}s` }} d="M200 34 q13 18 0 28 q-13 -10 0 -28z" fill="#8FC3CF" />)}
      <T x={200} y={318} s={17} gold>ماء زمزم</T>
    </>
  );
}

function Sai({ fixed }: { fixed?: boolean }) {
  const [s, setS] = useState({ n: 1, loop: 0 });
  return (
    <>
      <path d="M272 250 Q300 168 336 170 Q372 168 400 236 V340 H250Z" fill="#24392F" />
      <path d="M0 236 Q28 168 64 170 Q100 168 128 250 L150 340 H0Z" fill="#24392F" />
      <path d="M0 250 H400 V340 H0Z" fill="#1C3027" />
      <rect x="247" y="196" width="39" height="54" fill="#3FA06B" opacity=".28" />
      <path d="M247 190v60M286 190v60" stroke="#5CC98D" strokeWidth="4" strokeLinecap="round" />
      <T x={266} y={180} s={12}>العلمان الأخضران</T>
      <path d="M64 250 H336" stroke="#F3EBDD" strokeOpacity=".4" strokeWidth="3" strokeDasharray="4 8" />
      <T x={336} y={146} s={19} gold>الصفا</T><T x={64} y={146} s={19} gold>المروة</T>
      <g key={s.loop} className="zs-run" onAnimationIteration={() => setS((x) => (x.n === 7 ? { n: 1, loop: x.loop + 1 } : { ...x, n: x.n + 1 }))}><Dot r={11} /></g>
      <T x={200} y={300} s={14}>{fixed ? "سبعة أشواط" : s.n % 2 ? "من الصفا إلى المروة" : "من المروة إلى الصفا"}</T>
      <g transform="translate(148 4)"><Rounds n={fixed ? 7 : s.n} /></g>
    </>
  );
}

function Halq() {
  return (
    <>
      {[0, 1, 2, 3, 4].map((i) => <g key={i} transform={`translate(${120 + i * 22} 0)`}><path d="M0 60 V148" stroke="#F3EBDD" strokeWidth="4" strokeLinecap="round" opacity=".8" /><path className="zs-cut" style={{ animationDelay: `${i * 0.16}s` }} d="M0 160 V206" stroke="#F3EBDD" strokeWidth="4" strokeLinecap="round" opacity=".8" /></g>)}
      <g className="zs-snip"><g transform="translate(262 154)" fill="none" stroke="#D9A852" strokeWidth="6" strokeLinecap="round">
        <g className="zs-b1"><path d="M0 0 L-72 -10" /><path d="M0 0 L48 22" /><circle cx="62" cy="30" r="15" /></g>
        <g className="zs-b2"><path d="M0 0 L-72 10" /><path d="M0 0 L48 -22" /><circle cx="62" cy="-30" r="15" /></g>
      </g></g>
      <T x={200} y={286} s={19} gold>حلق أو تقصير</T>
    </>
  );
}

/** الختام: الخطوتان والنقطة الذهبية يكوّنون الشعار */
function Done() {
  return (
    <>
      <g transform="translate(116 44) scale(1.5)">
        <g transform="rotate(-18 28 88)"><rect className="zs-up" x="14" y="62" width="28" height="52" rx="14" fill="#F3EBDD" /></g>
        <g transform="rotate(-18 66 56)"><rect className="zs-up u2" x="52" y="30" width="28" height="52" rx="14" fill="#F3EBDD" /></g>
        <g className="zs-rise"><circle cx="96" cy="16" r="30" fill="url(#zs-halo)" /><circle cx="96" cy="16" r="12" fill="#D9A852" /></g>
      </g>
      <T x={200} y={278} s={26} gold>تمت عمرتك</T><T x={200} y={308} s={16}>تقبّل الله منا ومنك</T>
    </>
  );
}

const ALL = [Ihram, Talbiyah, Tawaf, Maqam, Zamzam, Sai, Halq, Done];

/** مشهد واحد ظاهر في كل مرة؛ يبدأ من أوله كلما وصلته */
export function Scene({ at, paused, fixed }: { at: number; paused?: boolean; fixed?: boolean }) {
  const S = ALL[at];
  return (
    <svg className={`zs-scene${paused ? " is-paused" : ""}`} viewBox="0 0 400 340" aria-hidden>
      <defs><radialGradient id="zs-halo"><stop offset="0" stopColor="#D9A852" stopOpacity=".6" /><stop offset="1" stopColor="#D9A852" stopOpacity="0" /></radialGradient></defs>
      <g key={at} className="zs-in"><S fixed={fixed} /></g>
    </svg>
  );
}
