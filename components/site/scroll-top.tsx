"use client";
import { useEffect } from "react";

/** بعد إجراء خادم من آخر الصفحة، المتصفح يبقى في نفس المكان: نبدأ من أعلى */
export function ScrollTop() {
  useEffect(() => window.scrollTo(0, 0), []);
  return null;
}
