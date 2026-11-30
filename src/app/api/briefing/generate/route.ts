import { NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/gmail/server";
import { generateMorningBriefing } from "@/lib/briefing/service";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST() {
  const user = await getAuthenticatedUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    const briefing = await generateMorningBriefing(user.id, { force: true, sendTelegram: false });
    return NextResponse.json({ briefing });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Briefing generation failed.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
