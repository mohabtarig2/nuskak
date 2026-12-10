import type { Metadata, Viewport } from "next";
import { Alexandria, IBM_Plex_Mono, IBM_Plex_Sans_Arabic } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";

const alexandria = Alexandria({ subsets: ["arabic", "latin"], weight: ["500", "700", "800"], variable: "--f-alexandria", display: "swap" });
const plex = IBM_Plex_Sans_Arabic({ subsets: ["arabic", "latin"], weight: ["400", "500", "600", "700"], variable: "--f-plex", display: "swap" });
const mono = IBM_Plex_Mono({ subsets: ["latin"], weight: ["500"], variable: "--f-mono", display: "swap" });

export const metadata: Metadata = {
  title: { default: "نُسُكَك", template: "%s — نُسُكَك" },
  description: "تأشيرات العمرة الإلكترونية للوكالات والمعتمرين",
  icons: { icon: "/favicon.svg" },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: [{ media: "(prefers-color-scheme: light)", color: "#14231C" }, { media: "(prefers-color-scheme: dark)", color: "#0B1410" }] };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const t = (await cookies()).get("nk-theme")?.value;
  const theme = t === "light" || t === "dark" ? t : undefined;
  return (
    <html lang="ar" dir="rtl" data-theme={theme} className={`${alexandria.variable} ${plex.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}
