"use client";
import { useMemo } from "react";
import QRCode from "qrcode";

/**
 * رمز QR بهوية زائرون: نقاط دائرية، عيون بإطار مدوّر ونواة ذهبية، وشعار المنصة في المنتصف.
 * تصحيح الأخطاء عالي (H) فيتحمّل تغطية المنتصف بالشعار.
 * النقاط تظهر بموجة من المنتصف للأطراف كل ما يتجدّد الرمز.
 */
export function BrandQR({ value, size = 320 }: { value: string; size?: number }) {
  const qr = useMemo(() => QRCode.create(value, { errorCorrectionLevel: "H" }), [value]);
  const n = qr.modules.size;
  const quiet = 3;
  const total = n + quiet * 2;
  const c = (n - 1) / 2;
  // مساحة الشعار في المنتصف (~24% من العرض)
  const hole = Math.ceil(n * 0.24) | 1;
  const h0 = Math.floor((n - hole) / 2);
  const h1 = h0 + hole;
  const isEye = (r: number, col: number) => (r < 7 && col < 7) || (r < 7 && col >= n - 7) || (r >= n - 7 && col < 7);
  const dots: { x: number; y: number; d: number }[] = [];
  const maxD = Math.hypot(c, c);
  for (let r = 0; r < n; r++) {
    for (let col = 0; col < n; col++) {
      if (!qr.modules.get(r, col) || isEye(r, col)) continue;
      if (r >= h0 - 1 && r < h1 + 1 && col >= h0 - 1 && col < h1 + 1) continue;
      dots.push({ x: col + quiet, y: r + quiet, d: Math.hypot(r - c, col - c) / maxD });
    }
  }
  const eyes = [[0, 0], [0, n - 7], [n - 7, 0]].map(([r, col]) => ({ x: col + quiet, y: r + quiet }));
  const lx = h0 + quiet;
  const ls = hole;

  return (
    <svg className="nk-qr" viewBox={`0 0 ${total} ${total}`} width={size} height={size} role="img" aria-label="رمز QR لربط واتساب" key={value}>
      <rect width={total} height={total} rx={2.2} fill="#FFFDF8" />
      <g fill="#14231C">
        {dots.map((p, i) => (
          <circle key={i} className="nk-qr-dot" cx={p.x + 0.5} cy={p.y + 0.5} r={0.45} style={{ animationDelay: `${Math.round(p.d * 520)}ms` }} />
        ))}
      </g>
      {eyes.map((e, i) => (
        <g key={i} className="nk-qr-eye" style={{ animationDelay: `${560 + i * 90}ms` }}>
          <rect x={e.x + 0.5} y={e.y + 0.5} width={6} height={6} rx={1.9} fill="none" stroke="#14231C" strokeWidth={1} />
          <rect x={e.x + 2} y={e.y + 2} width={3} height={3} rx={0.95} fill="#7A5A1E" />
        </g>
      ))}
      {/* الشعار */}
      <g className="nk-qr-logo">
        <rect x={lx - 0.3} y={lx - 0.3} width={ls + 0.6} height={ls + 0.6} rx={ls * 0.24} fill="#FFFDF8" />
        <svg x={lx + 0.35} y={lx + 0.35} width={ls - 0.7} height={ls - 0.7} viewBox="0 0 140 140">
          <rect width="140" height="140" rx="30" fill="#14231C" />
          <g transform="translate(70 70) scale(.82) translate(-59 -60)">
            <rect x="14" y="62" width="28" height="52" rx="14" fill="#F3EBDD" transform="rotate(-18 28 88)" />
            <rect x="52" y="30" width="28" height="52" rx="14" fill="#F3EBDD" transform="rotate(-18 66 56)" />
            <circle className="nk-qr-sun" cx="96" cy="16" r="12" fill="#D9A852" />
          </g>
        </svg>
      </g>
    </svg>
  );
}
