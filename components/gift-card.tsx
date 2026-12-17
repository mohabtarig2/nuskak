import { Mark } from "./ui";

/** بطاقة الإهداء: تظهر في صفحة الهدية وعند المُهدي (وتُنزَّل صورة) */
export function GiftCard({ id, to, from, message }: { id?: string; to: string; from: string; message?: string | null }) {
  return (
    <article className="nk-gift" id={id}>
      <div className="nk-gift-brand"><Mark size={26} /><span>زائرون</span></div>
      <p className="nk-gift-kick">هدية تأشيرة عمرة</p>
      <h2 className="nk-gift-to">إلى {to}</h2>
      {message ? <p className="nk-gift-msg">{message}</p> : null}
      <p className="nk-gift-from">من {from}</p>
    </article>
  );
}
