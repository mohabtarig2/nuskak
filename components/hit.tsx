"use client";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { cleanPage, hit } from "@/lib/hits";

/** يسجّل فتح الصفحات العامة */
export function Hit() {
  const path = usePathname();
  useEffect(() => { if (cleanPage(path)) hit(path); }, [path]);
  return null;
}
