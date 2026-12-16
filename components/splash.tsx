import { SPLASH_BOOT, SPLASH_CSS, SPLASH_HTML } from "@/lib/splash";

/** شاشة البداية (انظر lib/splash.ts) */
export function Splash() {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: SPLASH_CSS }} />
      <script dangerouslySetInnerHTML={{ __html: SPLASH_BOOT }} />
      <div className="zr-splash" aria-hidden dangerouslySetInnerHTML={{ __html: SPLASH_HTML }} />
    </>
  );
}
