import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/gmail/server";
import { createGoogleAuthorizationUrl } from "@/lib/gmail/google";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  try {
    const state = randomBytes(32).toString("hex");
    const response = NextResponse.redirect(createGoogleAuthorizationUrl(state));
    response.cookies.set("pcc_gmail_oauth_state", state, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 10 * 60,
      path: "/api/gmail/callback",
    });
    return response;
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Gmail OAuth is not configured.";
    const target = new URL("/dashboard/inbox", request.url);
    target.searchParams.set("gmail_error", message.includes("not configured") ? "config" : "start");
    return NextResponse.redirect(target);
  }
}
