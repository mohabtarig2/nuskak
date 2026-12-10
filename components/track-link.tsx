"use client";
import { useEffect } from "react";
import { trackLinkOpenAction } from "@/app/actions/auth";

/** يسجّل فتح رابط التفعيل من متصفح حقيقي */
export function TrackLink({ token }: { token: string }) {
  useEffect(() => { if (token) void trackLinkOpenAction(token).catch(() => {}); }, [token]);
  return null;
}
