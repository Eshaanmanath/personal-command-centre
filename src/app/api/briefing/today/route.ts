import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/gmail/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getIndiaDayRange } from "@/lib/briefing/time";

export const runtime = "nodejs";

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
  return NextResponse.json({ briefing: data ?? null, date: day });
}
