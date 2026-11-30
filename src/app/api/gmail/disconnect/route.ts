import { NextResponse } from "next/server";
import { decryptToken } from "@/lib/gmail/crypto";
import { revokeGoogleToken } from "@/lib/gmail/google";
import { getAuthenticatedUser } from "@/lib/gmail/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function DELETE() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const admin = createAdminClient();
    const { data: connection, error: lookupError } = await admin
      .from("gmail_connections")
      .select("refresh_token_encrypted")
      .eq("user_id", user.id)
      .maybeSingle();
    if (lookupError) throw lookupError;

    if (connection?.refresh_token_encrypted) {
      try {
        await revokeGoogleToken(decryptToken(connection.refresh_token_encrypted));
      } catch (error) {
        // Remove local credentials and cached content even if Google's revoke
        // endpoint is temporarily unavailable.
        console.warn("Google token revocation did not complete:", error);
      }
    }

    const { error: messagesError } = await admin
      .from("gmail_messages")
      .delete()
      .eq("user_id", user.id);
    if (messagesError) throw messagesError;

    const { error: connectionError } = await admin
      .from("gmail_connections")
      .delete()
      .eq("user_id", user.id);
    if (connectionError) throw connectionError;

    return NextResponse.json({ disconnected: true });
  } catch (error) {
    console.error("Gmail disconnect failed:", error);
    return NextResponse.json(
      { error: "Couldn't disconnect Gmail. Please try again." },
      { status: 500 }
    );
  }
}
