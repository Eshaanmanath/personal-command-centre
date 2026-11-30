import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/gmail/server";
import { createAdminClient, isAdminConfigured } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isAdminConfigured()) {
    return NextResponse.json({
      connected: false,
      email: null,
      lastSyncedAt: null,
      unreadCount: 0,
      messageCount: 0,
      setupNeeded: true,
    });
  }

  try {
    const admin = createAdminClient();
    const { data: connection, error: connectionError } = await admin
      .from("gmail_connections")
      .select("google_email, last_synced_at")
      .eq("user_id", user.id)
      .maybeSingle();

    if (connectionError) throw connectionError;

    if (!connection) {
      return NextResponse.json({
        connected: false,
        email: null,
        lastSyncedAt: null,
        unreadCount: 0,
        messageCount: 0,
      });
    }

    const [unreadResult, totalResult] = await Promise.all([
      admin
        .from("gmail_messages")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("is_unread", true),
      admin
        .from("gmail_messages")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id),
    ]);

    if (unreadResult.error) throw unreadResult.error;
    if (totalResult.error) throw totalResult.error;

    return NextResponse.json({
      connected: true,
      email: connection.google_email,
      lastSyncedAt: connection.last_synced_at,
      unreadCount: unreadResult.count ?? 0,
      messageCount: totalResult.count ?? 0,
    });
  } catch (error) {
    console.error("Gmail status failed:", error);
    return NextResponse.json(
      { error: "Couldn't load Gmail connection status. Check the database setup." },
      { status: 500 }
    );
  }
}
