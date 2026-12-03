import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/gmail/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getIndiaDayRange } from "@/lib/briefing/time";
import { loadCoreBriefingData } from "@/lib/briefing/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const admin = createAdminClient();
  const day = getIndiaDayRange().day;
  const { data, error } = await admin
    .from("daily_briefings")
    .select("content, generated_at, briefing_date, source_data")
    .eq("user_id", user.id)
    .eq("briefing_date", day)
    .eq("briefing_type", "morning")
    .maybeSingle();
  if (error) return NextResponse.json({ error: "Could not load today's briefing." }, { status: 500 });

  // The saved briefing is a morning snapshot. Overlay the parts that change during the day
  // (tasks, project progress, unread mail) so they always match the other pages.
  // The AI summary and calendar stay as written.
  if (data && data.source_data && typeof data.source_data === "object") {
    try {
      const live = await loadCoreBriefingData(user.id);
      data.source_data = { ...(data.source_data as Record<string, unknown>), ...live };
    } catch (liveError) {
      console.error("Live briefing data failed, using the saved snapshot:", liveError);
    }
  }

  return NextResponse.json({ briefing: data ?? null, date: day });
}
