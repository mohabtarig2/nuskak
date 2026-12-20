"use client";
import { useEffect } from "react";
import { hit } from "@/lib/hits";

/** يحسب فتح كرت التهنئة */
export function MabrookSeen() {
  useEffect(() => { hit("#mabrook-in"); }, []);
  return null;
}
