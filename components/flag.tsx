/* علم الدولة كصورة SVG (ويندوز ما بيعرض أعلام الإيموجي). الأعلام من flag-icons (MIT) في public/flags */
export function Flag({ iso, size = 20 }: { iso?: string | null; size?: number }) {
  const c = (iso ?? "").toLowerCase();
  if (!/^[a-z]{2}$/.test(c)) return null;
  return <img className="nk-flag" src={`/flags/${c}.svg`} alt="" width={size} height={Math.round(size * 0.75)} loading="lazy" decoding="async" />;
}
