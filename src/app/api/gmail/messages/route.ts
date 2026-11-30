import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/gmail/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const admin = createAdminClient();
    const { data, error } = await admin
      .from("gmail_messages")
      .select(
        "id, gmail_message_id, thread_id, from_name, from_email, to_email, subject, snippet, received_at, is_unread, is_important, ai_analysis, ai_analyzed_at"
      )
      .eq("user_id", user.id)
      .order("received_at", { ascending: false })
      .limit(50);

    if (error) throw error;
    return NextResponse.json({ messages: data ?? [] });
  } catch (error) {
    console.error("Gmail message list failed:", error);
    return NextResponse.json(
      { error: "Couldn't load cached Gmail messages." },
      { status: 500 }
    );
  }
}
