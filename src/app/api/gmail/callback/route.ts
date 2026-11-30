import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { encryptToken } from "@/lib/gmail/crypto";
import {
  exchangeAuthorizationCode,
  getGmailProfile,
} from "@/lib/gmail/google";
import { getAuthenticatedUser } from "@/lib/gmail/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

function inboxRedirect(request: Request, key: string, value: string) {
  const target = new URL("/dashboard/inbox", request.url);
  target.searchParams.set(key, value);
  const response = NextResponse.redirect(target);
  response.cookies.set("pcc_gmail_oauth_state", "", {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 0,
    path: "/api/gmail/callback",
  });
  return response;
}

export async function GET(request: Request) {
  const url = new URL(request.url);
  const googleError = url.searchParams.get("error");
  if (googleError) return inboxRedirect(request, "gmail_error", "denied");

  const code = url.searchParams.get("code");
  const returnedState = url.searchParams.get("state");
  const cookieStore = await cookies();
  const savedState = cookieStore.get("pcc_gmail_oauth_state")?.value;

  if (!code || !returnedState || !savedState || returnedState !== savedState) {
    return inboxRedirect(request, "gmail_error", "state");
  }

  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.redirect(new URL("/login", request.url));

  try {
    const token = await exchangeAuthorizationCode(code);
    const profile = await getGmailProfile(token.access_token);
    const admin = createAdminClient();

    const { data: existing, error: existingError } = await admin
      .from("gmail_connections")
      .select("google_email, refresh_token_encrypted")
      .eq("user_id", user.id)
      .maybeSingle();

    if (existingError) throw existingError;

    // Google normally returns a refresh token because the authorization URL
    // requests offline access and explicit consent. Reuse an existing token
    // only when the same Google account is being re-authorized.
    const encryptedRefreshToken = token.refresh_token
      ? encryptToken(token.refresh_token)
      : existing?.google_email === profile.emailAddress
        ? existing.refresh_token_encrypted
        : null;

    if (!encryptedRefreshToken) {
      throw new Error(
        "Google did not return a refresh token. Revoke this app's access in your Google Account and connect again."
      );
    }

    if (existing?.google_email && existing.google_email !== profile.emailAddress) {
      const { error: deleteError } = await admin
        .from("gmail_messages")
        .delete()
        .eq("user_id", user.id);
      if (deleteError) throw deleteError;
    }

    const { error: saveError } = await admin.from("gmail_connections").upsert(
      {
        user_id: user.id,
        google_email: profile.emailAddress,
        refresh_token_encrypted: encryptedRefreshToken,
        scopes: (token.scope ?? "").split(" ").filter(Boolean),
        history_id: null,
        last_synced_at: null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" }
    );

    if (saveError) throw saveError;

    return inboxRedirect(request, "gmail_connected", "1");
  } catch (error) {
    console.error("Gmail OAuth callback failed:", error);
    return inboxRedirect(request, "gmail_error", "callback");
  }
}
