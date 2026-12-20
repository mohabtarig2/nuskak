import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { randomBytes } from "crypto";
import { appUrl, googleConfig, googleRedirectUri } from "@/lib/google";
import { contestNext } from "@/lib/contests";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const cfg = await googleConfig();
  if (!cfg) return NextResponse.redirect(new URL("/login", appUrl()));
  // من www: نبدأ من الدومين الأساسي، لأن Google ترجع عليه والكوكي لازم تكون على نفس الدومين
  const host = req.headers.get("host");
  if (host && host === `www.${new URL(appUrl()).host}`) return NextResponse.redirect(new URL("/api/auth/google", appUrl()));
  const next = contestNext(new URL(req.url).searchParams.get("next"));
  if (next) (await cookies()).set("g_next", next, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 600, path: "/" });
  const state = randomBytes(16).toString("hex");
  (await cookies()).set("g_state", state, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 600, path: "/" });
  const p = new URLSearchParams({
    client_id: cfg.clientId,
    redirect_uri: googleRedirectUri(),
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  });
  return NextResponse.redirect(`https://accounts.google.com/o/oauth2/v2/auth?${p}`);
}
