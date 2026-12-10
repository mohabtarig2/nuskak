import { Ban, LogIn, MousePointerClick, Bell, CircleCheckBig, CircleX, FilePen, FilePlus2, Hourglass, Megaphone, ReceiptText, Tag, Undo2, UserPlus, Wallet } from "lucide-react";
import { NOTE_TYPES, noteType, type NoteType } from "@/lib/note-kind";

const ICON: Record<NoteType, typeof Bell> = {
  announcement: Megaphone, issued: CircleCheckBig, rejected: CircleX, returned: Undo2, new_request: FilePlus2,
  processing: Hourglass, cancel: Ban, money_in: Wallet, payment: ReceiptText, price: Tag, join: UserPlus,
  visa_update: FilePen, link: MousePointerClick, login: LogIn, general: Bell,
};

/** أيقونة ملوّنة حسب نوع الإشعار، ومعها شعار الجهة (لو موجود) كشارة صغيرة */
export function NoteIcon({ title, kind, from }: { title: string; kind?: string | null; from?: { name: string; logo: string | null } | null }) {
  const t = noteType(title, kind);
  const I = ICON[t];
  return (
    <span className={`nk-nt nk-nt-${t}`} title={NOTE_TYPES[t].label} aria-hidden>
      <I size={17} strokeWidth={2.2} />
      {from ? (from.logo
        ? <img className="nk-nt-from" src={from.logo} alt="" />
        : <span className="nk-nt-from nk-nt-from-txt">{from.name.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("")}</span>) : null}
    </span>
  );
}
