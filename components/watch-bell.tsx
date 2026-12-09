import { Bell, BellRing } from "lucide-react";
import { watchAction } from "@/app/actions/portal";

/** جرس متابعة جواز: يضيفه أو يشيله من قائمة الإشعارات */
export function WatchBell({ passportNo, on, back }: { passportNo: string; on: boolean; back: string }) {
  return (
    <form action={watchAction} className="no-print">
      <input type="hidden" name="op" value={on ? "remove" : "add"} />
      <input type="hidden" name="passportNo" value={passportNo} />
      <input type="hidden" name="back" value={back} />
      <button className={`nk-bell${on ? " is-on" : ""}`} aria-pressed={on} title={on ? "تتابع هذا الجواز — اضغط للإيقاف" : "تابع هذا الجواز بالإشعارات"} aria-label={on ? `أوقف متابعة ${passportNo}` : `تابع ${passportNo}`}>
        {on ? <BellRing size={16} aria-hidden /> : <Bell size={16} aria-hidden />}
      </button>
    </form>
  );
}
