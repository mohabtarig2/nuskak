import type { Metadata, Viewport } from "next";
import { Alexandria, IBM_Plex_Mono, IBM_Plex_Sans_Arabic } from "next/font/google";
import { Splash } from "@/components/splash";
import { Hit } from "@/components/hit";
import { HIT_JS } from "@/lib/hits";
import "./globals.css";

const alexandria = Alexandria({ subsets: ["arabic", "latin"], weight: ["500", "700", "800"], variable: "--f-alexandria", display: "swap" });
const plex = IBM_Plex_Sans_Arabic({ subsets: ["arabic", "latin"], weight: ["400", "500", "600", "700"], variable: "--f-plex", display: "swap" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["500"], variable: "--f-mono", display: "swap" });

export const metadata: Metadata = {
  title: { default: "زائرون", template: "%s — زائرون" },
  description: "تأشيرات العمرة الإلكترونية للوكالات والمعتمرين",
  metadataBase: new URL(process.env.APP_PUBLIC_URL ?? "https://zairoon.com"),
  openGraph: { siteName: "زائرون", locale: "ar", images: [{ url: "/img/og.jpg", width: 1200, height: 630, alt: "زائرون: تأشيرة عمرتك تبدأ من هنا" }] },
  twitter: { card: "summary_large_image" },
  icons: { icon: "/favicon.svg" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#14231C" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" suppressHydrationWarning className={`${alexandria.variable} ${plex.variable} ${mono.variable}`}>
      <body><script dangerouslySetInnerHTML={{ __html: HIT_JS }} /><Splash />{children}<Hit /></body>
    </html>
  );
}
