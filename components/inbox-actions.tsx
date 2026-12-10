"use client";
import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCheck } from "lucide-react";
import { setNotificationRead } from "@/app/actions/notifications";

export function MarkAllRead() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button type="button" className="nk-btn nk-btn-secondary nk-btn-md" disabled={pending} onClick={() => start(async () => { await setNotificationRead(null, true); router.refresh(); })}>
      <CheckCheck size={16} aria-hidden />تحديد الكل كمقروء
    </button>
  );
}
